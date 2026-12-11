const cfg = require('./config');

const UA = 'SehatkuBot/1.0 (tugas kuliah; whatsapp-web.js)';
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const LABEL = { puskesmas: 'Puskesmas', klinik: 'Klinik', apotek: 'Apotek', rs: 'Rumah Sakit' };
const IKON = { puskesmas: '🏛️', klinik: '🩺', apotek: '💊', rs: '🏥' };

const KATA_KUNCI = {
  apotek: ['apotek', 'pharmacy'],
  puskesmas: ['puskesmas'],
  klinik: ['klinik', 'clinic'],
  rs: ['rumah sakit', 'hospital'],
  semua: ['puskesmas', 'klinik', 'apotek', 'rumah sakit'],
};

const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const cache = new Map(); 
const cacheAlamat = new Map();
let antreanAlamat = Promise.resolve();
let terakhirAlamat = 0;
const koordinatValid = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
function simpanCache(map, key, data) {
  map.set(key, { waktu: Date.now(), data });
  if (map.size > 200) map.delete(map.keys().next().value);
}
function batasArea(lat, lon, radius) {
  const dLat = radius / 111000;
  const dLon = dLat / Math.max(Math.cos(lat * Math.PI / 180), 0.01);
  return { selatan: Math.max(-90, lat - dLat), utara: Math.min(90, lat + dLat), barat: Math.max(-180, lon - dLon), timur: Math.min(180, lon + dLon) };
}

function jarakMeter(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}

function formatJarak(m) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

function klasifikasi(tags) {
  const nama = (tags.name || '').toLowerCase();
  const amenity = tags.amenity || '';
  const hc = tags.healthcare || '';
  if (/puskesmas|pusat kesehatan masyarakat/.test(nama)) return 'puskesmas';
  if (amenity === 'pharmacy' || hc === 'pharmacy' || /apotek|apotik|kimia farma|k-24|k24|guardian|century/.test(nama)) return 'apotek';
  if (amenity === 'hospital' || hc === 'hospital' || /rumah sakit|^rs\b|^rsu|^rsud|^rsia/.test(nama)) return 'rs';
  if (['clinic', 'doctors'].includes(amenity) || ['clinic', 'doctor', 'centre'].includes(hc) || /klinik|clinic|dokter|praktek|praktik/.test(nama)) return 'klinik';
  return null;
}

function formatAlamat(a = {}) {
  const jalan = [a.road, a.house_number].filter(Boolean).join(' ');
  const kel = a.village || a.suburb || a.neighbourhood || a.hamlet;
  const kec = a.city_district || a.district;
  const kota = a.city || a.town || a.county || a.regency;
  return [jalan, kel, kec, kota].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(', ');
}

function cocokJenis(kat, jenis) {
  return kat && (jenis === 'semua' || kat === jenis);
}

async function cariGoogle(lat, lon, jenis, radius) {
  if (!cfg.GOOGLE_MAPS_API_KEY) return [];
  const hasil = [];
  for (const kata of KATA_KUNCI[jenis].filter((k) => !/^(pharmacy|clinic|hospital)$/.test(k))) {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': cfg.GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.currentOpeningHours.openNow,places.nationalPhoneNumber,places.googleMapsUri',
      },
      body: JSON.stringify({
        textQuery: kata,
        languageCode: 'id',
        maxResultCount: 10,
        rankPreference: 'DISTANCE',
        locationRestriction: { rectangle: {
          low: { latitude: batasArea(lat, lon, radius).selatan, longitude: batasArea(lat, lon, radius).barat },
          high: { latitude: batasArea(lat, lon, radius).utara, longitude: batasArea(lat, lon, radius).timur },
        } },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Google Places ${res.status}`);
    const data = await res.json();
    for (const p of data.places || []) {
      const nama = p.displayName?.text;
      const kat = klasifikasi({ name: nama }) || (kata === 'apotek' ? 'apotek' : kata === 'rumah sakit' ? 'rs' : kata === 'puskesmas' ? 'puskesmas' : 'klinik');
      if (!nama || !cocokJenis(kat, jenis) || !koordinatValid(p.location?.latitude, p.location?.longitude)) continue;
      hasil.push({
        nama, kategori: kat, lat: p.location.latitude, lon: p.location.longitude,
        alamat: p.formattedAddress || '', telepon: p.nationalPhoneNumber || '',
        buka: p.currentOpeningHours?.openNow, rating: p.rating, ulasan: p.userRatingCount,
        maps: p.googleMapsUri, sumber: 'Google Places',
      });
    }
  }
  return hasil;
}

function nominatim(params) {
  const url = new URL(cfg.NOMINATIM_URL);
  url.search = new URLSearchParams({ format: 'jsonv2', countrycodes: 'id', ...params }).toString();
  const key = url.toString();
  const lama = cacheAlamat.get(key);
  if (lama && Date.now() - lama.waktu < 30 * 60000) return Promise.resolve(lama.data);
  const tugas = antreanAlamat.catch(() => {}).then(async () => {
    const ulang = cacheAlamat.get(key);
    if (ulang && Date.now() - ulang.waktu < 30 * 60000) return ulang.data;
    const tunggu = 1100 - (Date.now() - terakhirAlamat);
    if (tunggu > 0) await tidur(tunggu);
    terakhirAlamat = Date.now();
    const res = await fetch(key, { headers: { 'User-Agent': UA, 'Accept-Language': 'id' }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('Format Nominatim tidak valid');
    simpanCache(cacheAlamat, key, data);
    return data;
  });
  antreanAlamat = tugas;
  return tugas;
}

async function cariNominatim(lat, lon, jenis, radius) {
  const b = batasArea(lat, lon, radius);
  const viewbox = [b.barat, b.utara, b.timur, b.selatan].join(',');
  const hasil = [];
  const kataList = KATA_KUNCI[jenis].filter(k => !/^(pharmacy|clinic|hospital)$/.test(k));
  for (let i = 0; i < kataList.length; i++) {
    const data = await nominatim({ q: kataList[i], viewbox, bounded: '1', limit: '40', addressdetails: '1', extratags: '1' });
    for (const r of data) {
      const tags = { name: r.name, ...(r.extratags || {}) };
      if (r.category === 'amenity') tags.amenity = r.type;
      if (r.category === 'healthcare') tags.healthcare = r.type;
      if (!r.name) continue;
      const kat = klasifikasi(tags);
      if (!cocokJenis(kat, jenis)) continue;
      hasil.push({
        nama: r.name, kategori: kat, lat: parseFloat(r.lat), lon: parseFloat(r.lon),
        alamat: formatAlamat(r.address),
        telepon: tags.phone || tags['contact:phone'] || '',
        jam: tags.opening_hours || '', sumber: 'OpenStreetMap',
      });
    }
  }
  return hasil;
}

async function cariOverpass(lat, lon, jenis, radius) {
  const sel = {
    apotek: ['["amenity"="pharmacy"]'],
    rs: ['["amenity"="hospital"]'],
    klinik: ['["amenity"="clinic"]', '["amenity"="doctors"]'],
    puskesmas: ['["amenity"="clinic"]'],
    semua: ['["amenity"~"^(clinic|hospital|pharmacy|doctors)$"]'],
  }[jenis];
  const q = `[out:json][timeout:8];(${sel.map((t) => `nw${t}(around:${radius},${lat},${lon});`).join('')});out center tags 100;`;
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
        body: 'data=' + encodeURIComponent(q),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const { elements = [] } = await res.json();
      return elements.filter((el) => el.tags?.name).map((el) => {
        const t = el.tags;
        return {
          nama: t.name, kategori: klasifikasi(t), lat: el.lat ?? el.center?.lat, lon: el.lon ?? el.center?.lon,
          alamat: [t['addr:street'], t['addr:housenumber'], t['addr:city']].filter(Boolean).join(' '),
          telepon: t.phone || t['contact:phone'] || '', jam: t.opening_hours || '', sumber: 'OpenStreetMap',
        };
      }).filter((f) => f.lat != null && cocokJenis(f.kategori, jenis));
    } catch { /* coba server berikutnya */ }
  }
  return [];
}

function gabung(lat, lon, daftar, radius) {
  const unik = [];
  for (const item of daftar) {
    if (!item.nama || !koordinatValid(item.lat, item.lon) || !LABEL[item.kategori]) continue;
    const f = { ...item, jarak: jarakMeter(lat, lon, item.lat, item.lon) };
    if (f.jarak > radius) continue;
    const nama = f.nama.toLowerCase().replace(/[^a-z0-9]/g, '');
    const indeks = unik.findIndex(lama => lama.nama.toLowerCase().replace(/[^a-z0-9]/g, '') === nama && jarakMeter(lama.lat, lama.lon, f.lat, f.lon) <= 100);
    if (indeks < 0) unik.push(f);
    else {
      const lama = unik[indeks];
      unik[indeks] = { ...f, ...lama, alamat: lama.alamat || f.alamat, telepon: lama.telepon || f.telepon, jam: lama.jam || f.jam };
    }
  }
  return unik.sort((a, b) => a.jarak - b.jarak);
}

async function cobaSumber(nama, fn) {
  try {
    const h = await fn();
    console.log(`[Faskes] ${nama}: ${h.length} hasil`);
    return h;
  } catch (e) {
    console.warn(`[Faskes] ${nama} gagal: ${e.message}`);
    return [];
  }
}

async function cariFaskes(lat, lon, jenis = 'semua', radius = cfg.RADIUS_METER) {
  if (!koordinatValid(lat, lon) || !KATA_KUNCI[jenis] || !Number.isFinite(radius) || radius < 100 || radius > cfg.MAX_RADIUS_METER) throw new Error('Lokasi, jenis, atau radius tidak valid');
  const kunciCache = `${lat},${lon},${jenis},${radius}`;
  const c = cache.get(kunciCache);
  if (c && Date.now() - c.waktu < 30 * 60000) return c.data;

  const semua = await cobaSumber('Google', () => cariGoogle(lat, lon, jenis, radius));
  if (gabung(lat, lon, semua, radius).length < cfg.MAX_HASIL) semua.push(...await cobaSumber('Overpass', () => cariOverpass(lat, lon, jenis, radius)));
  if (gabung(lat, lon, semua, radius).length < cfg.MAX_HASIL) semua.push(...await cobaSumber('Nominatim', () => cariNominatim(lat, lon, jenis, radius)));
  const data = { hasil: gabung(lat, lon, semua, radius).slice(0, cfg.MAX_HASIL), radius };
  if (data.hasil.length) simpanCache(cache, kunciCache, data);
  return data;
}

const normal = teks => String(teks || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function pilihAlamat(teks, data) {
  const kata = normal(teks).split(' ').filter(k => k.length > 1 && !/^(jl|jln|jalan|raya|no|nomor|kota|kabupaten|kab|kecamatan|kec|kelurahan|kel|provinsi|indonesia|di|dekat|sekitar|samping|seberang)$/.test(k));
  const cariJalan = /\b(?:jl\.?|jln\.?|jalan)\s/i.test(teks);
  const jalanSaja = cariJalan && !/\b(?:no|nomor)\.?\s*\d|\b(?:dekat|sekitar|samping|seberang)\b|\d/i.test(teks);
  const cocok = data.filter(r => {
    const nama = normal([r.display_name, r.name, ...Object.values(r.address || {})].join(' '));
    return koordinatValid(Number.parseFloat(r.lat), Number.parseFloat(r.lon)) && kata.every(k => nama.split(' ').includes(k)) &&
      (!cariJalan || r.category === 'highway' || r.class === 'highway' || !!r.address?.road);
  }).filter(r => !jalanSaja || r.category === 'highway' || r.class === 'highway').map(r => ({
    lat: Number.parseFloat(r.lat), lon: Number.parseFloat(r.lon), nama: r.display_name || r.name,
    acuan: { kueri: teks, presisi: r.category === 'highway' || r.class === 'highway' ? 'jalan' : /^(city|town|village|administrative)$/.test(r.type) ? 'wilayah' : 'titik' },
  }));
  const pilihan = cocok.filter((r, i) => !cocok.slice(0, i).some(lama => jarakMeter(r.lat, r.lon, lama.lat, lama.lon) < 500)).slice(0, 5);
  if (!pilihan.length) return null;
  // Segmen jalan atau tempat senama yang terpisah harus dipilih pengguna.
  return { ...pilihan[0], ...(pilihan.length > 1 ? { pilihan } : {}) };
}

async function geocode(teks) {
  const q = teks.replace(/\b(?:jl|jln)\.?\s+/gi, 'Jalan ').trim();
  // Pencarian jalan bebas kadang memilih POI/gedung. Prioritaskan alamat jalan
  // terstruktur ketika kota disebut, kemudian periksa kecocokan semua kata.
  if (/^jalan\s/i.test(q) && !/\b(?:dekat|sekitar|samping|seberang)\b/i.test(q)) {
    const bagian = q.split(',').map(t => t.trim()).filter(Boolean);
    const kata = q.split(/\s+/);
    const panjangKota = /^(?:utara|selatan|timur|barat|pusat)$/i.test(kata.at(-1)) ? 2 : 1;
    const city = bagian.length > 1 ? bagian.slice(1).join(', ') : kata.slice(-panjangKota).join(' ');
    const street = bagian.length > 1 ? bagian[0] : kata.slice(0, -panjangKota).join(' ');
    if (street.replace(/^jalan\s*/i, '').trim()) {
      const data = await nominatim({ street, city, layer: 'address', limit: '8', addressdetails: '1' });
      const hasil = pilihAlamat(teks, data);
      if (hasil) return hasil;
    }
  }
  const data = await nominatim({ q, limit: '8', addressdetails: '1', ...(/^jalan\s/i.test(q) ? { layer: 'address' } : {}) });
  return pilihAlamat(teks, data);
}

function namaLengkap(f) {
  const kata = { apotek: /apotek|apotik|pharmacy|farma|k-?24/i, puskesmas: /puskesmas/i, klinik: /klinik|clinic|dokter|praktik|praktek|dr\./i, rs: /rumah sakit|hospital|^rs/i }[f.kategori];
  return kata.test(f.nama) ? f.nama : `${LABEL[f.kategori]} ${f.nama}`;
}

function formatHasil({ hasil, radius }, jenis, namaLokasi, lat, lon, dariGps = false, acuan = {}) {
  const target = jenis === 'semua' ? 'faskes' : LABEL[jenis].toLowerCase();
  const kata = jenis === 'semua' ? 'klinik puskesmas apotek rumah sakit' : LABEL[jenis].toLowerCase();
  const nama = namaLokasi || acuan.kueri || (dariGps ? 'lokasi GPS Anda' : 'alamat yang dipilih');
  const titik = `📌 *Titik acuan:* ${nama}\n🗺️ https://www.google.com/maps/search/?api=1&query=${lat},${lon}\n`;
  const catatan = dariGps ? 'Jarak garis lurus dari titik GPS, bukan jarak/waktu perjalanan.'
    : 'Jarak garis lurus dari perkiraan titik pada alamat/jalan, bukan dari posisi Anda atau seluruh ruas jalan. Kirim GPS atau nomor bangunan/patokan untuk lebih tepat.';
  if (!hasil.length) {
    return titik + `\nBelum ada data ${target} yang dapat ditampilkan dalam radius ${formatJarak(radius)}. Ini bukan berarti fasilitas tidak ada.\n\n` +
      `Silakan cek langsung di Google Maps:\n🗺️ https://www.google.com/maps/search/${encodeURIComponent(kata)}/@${lat},${lon},15z\n\n` +
      catatan + '\n\nKetik *perluas radius*, *radius 1 km*, atau pilih jenis lain: *apotek*, *puskesmas*, *klinik*, *rs*.\nSumber pencarian: Google Places (opsional), OpenStreetMap.';
  }
  let teks = `📍 *${hasil.length} hasil ${target} di sekitar titik acuan*\n${titik}\nRadius ${formatJarak(radius)}; diurutkan menurut jarak.\n`;
  hasil.forEach((f, i) => {
    teks += `\n*${i + 1}. ${namaLengkap(f)}*\n`;
    const jarak = jarakMeter(lat, lon, f.lat, f.lon);
    teks += `${IKON[f.kategori]} ${LABEL[f.kategori]} • ±${formatJarak(jarak)} dari titik acuan\n`;
    if (f.alamat) teks += `🏠 ${f.alamat}\n`;
    if (f.rating) teks += `⭐ ${f.rating} (${f.ulasan || 0} ulasan)\n`;
    if (f.buka === true) teks += '🟢 Sedang buka\n';
    else if (f.buka === false) teks += '🔴 Sedang tutup\n';
    else if (f.jam) teks += `🕒 ${f.jam}\n`;
    if (f.telepon) teks += `📞 ${f.telepon}\n`;
    teks += `🗺️ https://www.google.com/maps/dir/?api=1&origin=${lat},${lon}&destination=${f.lat},${f.lon}\n`;
  });
  teks += '\n' + catatan;
  teks += '\nSumber: ' + ([...new Set(hasil.map(f => f.sumber).filter(Boolean))].join(', ') || 'layanan peta') + '. Data/jam buka perlu dikonfirmasi.';
  teks += '\nKetik *radius 1 km* untuk mempersempit atau *perluas radius*. Jenis lain: *apotek*, *puskesmas*, *klinik*, *rs*.';
  return teks;
}

module.exports = { cariFaskes, geocode, formatHasil, jarakMeter, klasifikasi, LABEL, gabung, pilihAlamat };

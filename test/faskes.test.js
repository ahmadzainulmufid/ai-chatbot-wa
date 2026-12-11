const { test } = require('node:test');
const assert = require('node:assert/strict');
const cfg = require('../src/config');
cfg.GEMINI_API_KEY = ''; cfg.ANTHROPIC_API_KEY = ''; cfg.GOOGLE_MAPS_API_KEY = '';
const F = require('../src/faskes');
const { handle } = require('../src/handler');
const store = require('../src/session');
// Seluruh nama fasilitas dan koordinat pada fixture ini adalah data uji.
const lat = -6.38, lon = 106.83;
const fasilitas = (nama, utara, ekstra = {}) => ({ nama, kategori: 'apotek', lat: lat + utara, lon, ...ekstra });
const jalan = (utara, nama = 'Jalan Raya Margonda, Depok, Jawa Barat') => ({ lat: String(lat + utara), lon: String(lon), display_name: nama, category: 'highway', type: 'primary', address: { road: 'Jalan Raya Margonda', city: 'Depok' } });

test('hasil di luar radius ditolak, koordinat rusak dibuang, dan urutan mengikuti jarak', () => {
  const hasil = F.gabung(lat, lon, [fasilitas('Apotek Jauh', .04), fasilitas('Apotek B', .01), fasilitas('Apotek A', .001),
    fasilitas('Rusak', NaN), fasilitas('Tidak valid', 0, { lat: 999 }), fasilitas('Kosong', 0, { lon: null })], 3000);
  assert.deepEqual(hasil.map(h => h.nama), ['Apotek A', 'Apotek B']);
  assert.ok(hasil.every(h => Number.isFinite(h.jarak) && h.jarak <= 3000));
});

test('duplikasi sumber digabung tanpa menghapus cabang senama yang lokasinya berbeda', () => {
  const asli = fasilitas('Apotek Uji', .001, { alamat: 'Alamat uji' });
  const hasil = F.gabung(lat, lon, [asli, fasilitas('Apotek Uji', .0011, { telepon: 'nomor-uji' }), fasilitas('Apotek Uji', .012)], 3000);
  assert.equal(hasil.length, 2);
  assert.equal(hasil[0].telepon, 'nomor-uji');
  assert.equal(asli.jarak, undefined);
});

test('alamat jalan tidak diganti gedung, pusat kota, atau kota lain yang tidak diminta', () => {
  const hasil = F.pilihAlamat('Jl. Margonda Depok', [
    { ...jalan(0), category: 'office', name: 'Gedung uji', display_name: 'Gedung di Jalan Margonda, Depok' },
    { lat: '-6.4', lon: '106.8', category: 'boundary', display_name: 'Depok, Jawa Barat' },
    { ...jalan(.01, 'Jalan Margonda, Jakarta'), address: { road: 'Jalan Margonda', city: 'Jakarta' } }, jalan(0),
  ]);
  assert.match(hasil.nama, /Jalan Raya Margonda/);
  assert.equal(hasil.acuan.presisi, 'jalan');
  assert.equal(F.pilihAlamat('Jl. Margonda Depok', [{ ...jalan(0), category: 'office' }]), null);
});

test('segmen jalan yang terpisah ditawarkan sebagai pilihan, titik nyaris sama tidak diulang', () => {
  const hasil = F.pilihAlamat('Jl. Margonda Depok', [jalan(0), jalan(.0001), jalan(.012)]);
  assert.equal(hasil.pilihan.length, 2);
  assert.equal(hasil.pilihan[1].lat, lat + .012);
});

test('jarak tampil juga untuk alamat ketikan dan navigasi berawal dari titik acuan', () => {
  const hasil = F.gabung(lat, lon, [fasilitas('Apotek Uji', .01, { sumber: 'OpenStreetMap' })], 3000);
  const teks = F.formatHasil({ hasil, radius: 3000 }, 'apotek', 'Jalan Margonda, Depok', lat, lon, false, { kueri: 'Jl. Margonda Depok' });
  assert.match(teks, /Titik acuan:[\s\S]*Jalan Margonda, Depok/);
  assert.match(teks, /±1,1 km dari titik acuan/);
  assert.match(teks, /origin=-6.38,106.83&destination=/);
  assert.match(teks, /bukan dari posisi Anda atau seluruh ruas jalan/);
  assert.match(teks, /OpenStreetMap/);
});

test('hasil kosong memakai radius yang benar dan tidak mengklaim fasilitas tidak ada', () => {
  const teks = F.formatHasil({ hasil: [], radius: 3000 }, 'semua', 'Margonda', lat, lon);
  assert.match(teks, /radius 3,0 km/);
  assert.match(teks, /bukan berarti fasilitas tidak ada/);
  assert.match(teks, /perluas radius/);
  assert.doesNotMatch(teks, /radius 0 m|radius 27/);
});

test('Google memakai batas area dan hasil yang melewati radius tetap ditolak di aplikasi', async () => {
  const lama = global.fetch, max = cfg.MAX_HASIL;
  cfg.GOOGLE_MAPS_API_KEY = 'dummy'; cfg.MAX_HASIL = 1;
  let panggilan = 0;
  global.fetch = async (url, opsi) => {
    panggilan++;
    assert.match(String(url), /places:searchText/);
    const body = JSON.parse(opsi.body);
    assert.ok(body.locationRestriction.rectangle);
    assert.equal(body.locationBias, undefined);
    return { ok: true, json: async () => ({ places: [
      { displayName: { text: 'Apotek Dekat Uji' }, location: { latitude: lat + .001, longitude: lon } },
      { displayName: { text: 'Apotek Jauh Uji' }, location: { latitude: lat + .04, longitude: lon } },
      { displayName: { text: 'Apotek Koordinat Hilang' } },
    ] }) };
  };
  try {
    const hasil = await F.cariFaskes(lat, lon, 'apotek', 2000);
    assert.equal(panggilan, 1);
    assert.deepEqual(hasil.hasil.map(h => h.nama), ['Apotek Dekat Uji']);
  } finally { global.fetch = lama; cfg.GOOGLE_MAPS_API_KEY = ''; cfg.MAX_HASIL = max; }
});

test('cache tidak mencampur titik berdekatan atau radius berbeda', async () => {
  const lama = global.fetch, max = cfg.MAX_HASIL; cfg.MAX_HASIL = 1;
  let panggilan = 0;
  global.fetch = async url => {
    assert.match(String(url), /overpass/); panggilan++;
    return { ok: true, json: async () => ({ elements: [{ tags: { name: 'Apotek Cache Uji', amenity: 'pharmacy' }, lat: lat + .001, lon: lon + .1 }] }) };
  };
  try {
    const a = await F.cariFaskes(lat, lon + .1, 'apotek', 1000);
    const b = await F.cariFaskes(lat + .0001, lon + .1, 'apotek', 1000);
    await F.cariFaskes(lat, lon + .1, 'apotek', 1500);
    await F.cariFaskes(lat, lon + .1, 'apotek', 1000);
    assert.equal(panggilan, 3);
    assert.notEqual(a.hasil[0].jarak, b.hasil[0].jarak);
  } finally { global.fetch = lama; cfg.MAX_HASIL = max; }
});

test('pencarian kosong tidak memperluas radius otomatis', async () => {
  const lama = global.fetch; const permintaan = [];
  global.fetch = async (url, opsi) => {
    permintaan.push([String(url), opsi?.body]);
    return { ok: true, json: async () => String(url).includes('overpass') ? { elements: [] } : [] };
  };
  try {
    const data = await F.cariFaskes(lat, lon + .2, 'apotek', 3000);
    assert.equal(data.radius, 3000);
    assert.equal(data.hasil.length, 0);
    assert.equal(permintaan.filter(([url]) => url.includes('overpass')).length, 1);
    assert.ok(permintaan.some(([, body]) => body && decodeURIComponent(body).includes('around:3000')));
  } finally { global.fetch = lama; }
});

test('geocoding jalan memakai street/city, cache, dan bukan pencarian POI bebas', async () => {
  const lama = global.fetch; let panggilan = 0;
  global.fetch = async url => {
    const parsed = new URL(url); panggilan++;
    assert.equal(parsed.searchParams.get('street'), 'Jalan Margonda');
    assert.equal(parsed.searchParams.get('city'), 'Depok');
    assert.equal(parsed.searchParams.get('layer'), 'address');
    assert.equal(parsed.searchParams.get('q'), null);
    return { ok: true, json: async () => [jalan(0), jalan(.012)] };
  };
  try {
    const a = await F.geocode('Jl. Margonda Depok');
    const b = await F.geocode('Jl. Margonda Depok');
    assert.equal(a.pilihan.length, 2);
    assert.deepEqual(a, b);
    assert.equal(panggilan, 1);
  } finally { global.fetch = lama; }
});

test('permintaan geocoding dari pengguna berbeda tetap dibatasi satu antrean', async () => {
  const lama = global.fetch, waktu = [];
  global.fetch = async () => { waktu.push(Date.now()); return { ok: true, json: async () => [] }; };
  try {
    await Promise.all([F.geocode('Lokasi Uji Antrean A'), F.geocode('Lokasi Uji Antrean B')]);
    assert.equal(waktu.length, 2);
    assert.ok(waktu[1] - waktu[0] >= 1000);
  } finally { global.fetch = lama; }
});

test('pilihan lokasi dan perubahan radius menjaga titik acuan yang dipilih pengguna', async () => {
  const lamaGeo = F.geocode, lamaCari = F.cariFaskes;
  const panggilan = [];
  const pilihan = [0, .012].map((d, i) => ({ lat: lat + d, lon, nama: `Jalan Margonda, Segmen Uji ${i + 1}, Depok`, acuan: { kueri: 'Jl. Margonda Depok', presisi: 'jalan' } }));
  F.geocode = async () => ({ ...pilihan[0], pilihan });
  F.cariFaskes = async (...args) => { panggilan.push(args); return { hasil: [], radius: args[3] }; };
  try {
    const id = 'pilihan-margonda';
    await handle(id, { teks: '2' });
    const awal = await handle(id, { teks: 'Jl. Margonda Depok' });
    assert.match(awal[0], /lokasi 1/);
    assert.equal(panggilan.length, 0);
    const dipilih = await handle(id, { teks: 'lokasi 2' });
    assert.match(dipilih[0], /Titik acuan:[\s\S]*Segmen Uji 2/);
    await handle(id, { teks: 'perluas radius' });
    await handle(id, { teks: 'radius 1 km' });
    await handle(id, { teks: 'apotek' });
    assert.ok(panggilan.every(p => p[0] === pilihan[1].lat && p[1] === lon));
    assert.deepEqual(panggilan.map(p => p[3]), [3000, 9000, 1000, 1000]);
    assert.equal(store.ambil(id).lokasi.acuan.kueri, 'Jl. Margonda Depok');
    assert.match((await handle(id, { teks: 'radius 99 km' }))[0], /Radius harus/);
    await handle(id, { teks: 'reset' });
    assert.equal(store.ambil(id).pilihanLokasi, null);
    assert.equal(store.ambil(id).radiusFaskes, null);
  } finally { F.geocode = lamaGeo; F.cariFaskes = lamaCari; }
});

test('kembali ke menu membatalkan pilihan alamat yang lama', async () => {
  const id = 'batal-pilihan-alamat';
  const s = store.ambil(id);
  s.mode = 'faskes'; s.pilihanLokasi = { tujuan: 'faskes', daftar: [] };
  await handle(id, { teks: 'menu' });
  assert.equal(s.pilihanLokasi, null);
});

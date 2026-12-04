// Dokumentasi: https://open-meteo.com/en/docs (current weather, WMO weather codes).
const cache = new Map();
const KONDISI = {
  0: 'Cerah', 1: 'Umumnya cerah', 2: 'Berawan sebagian', 3: 'Mendung',
  45: 'Berkabut', 48: 'Kabut berembun beku',
  51: 'Gerimis ringan', 53: 'Gerimis sedang', 55: 'Gerimis lebat',
  56: 'Gerimis beku ringan', 57: 'Gerimis beku lebat',
  61: 'Hujan ringan', 63: 'Hujan sedang', 65: 'Hujan lebat',
  66: 'Hujan beku ringan', 67: 'Hujan beku lebat',
  71: 'Salju ringan', 73: 'Salju sedang', 75: 'Salju lebat', 77: 'Butiran salju',
  80: 'Hujan lokal ringan', 81: 'Hujan lokal sedang', 82: 'Hujan lokal lebat',
  85: 'Hujan salju ringan', 86: 'Hujan salju lebat',
  95: 'Badai petir', 96: 'Badai petir dengan hujan es ringan', 99: 'Badai petir dengan hujan es lebat',
};

async function cekCuaca(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new Error('Koordinat tidak valid');
  }
  const kunci = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const lama = cache.get(kunci);
  if (lama && Date.now() - lama.waktu < 10 * 60000) return lama.data;
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto',
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
    temperature_unit: 'celsius', wind_speed_unit: 'kmh', precipitation_unit: 'mm',
  }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`Cuaca HTTP ${res.status}`);
  const json = await res.json();
  const c = json.current;
  if (!c || !Number.isFinite(c.temperature_2m)) throw new Error('Data cuaca kosong');
  const data = { ...c, zona: json.timezone || 'waktu setempat' };
  if (cache.size >= 500) cache.delete(cache.keys().next().value);
  cache.set(kunci, { waktu: Date.now(), data });
  return data;
}

function formatCuaca(d, namaLokasi) {
  const angka = v => Number.isFinite(v) ? v.toFixed(1).replace('.', ',') : '-';
  const tempat = namaLokasi ? namaLokasi.split(',').slice(0, 2).join(',').trim() : 'lokasi Anda';
  const waktu = d.time ? `\nData: ${d.time.replace('T', ' ')} (${d.zona})` : '';
  const anjuran = [];
  if (d.weather_code >= 95) anjuran.push('Berlindung di dalam bangunan saat petir; tunda aktivitas luar ruangan.');
  else if (d.precipitation > 0 || [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(d.weather_code)) {
    anjuran.push('Siapkan payung atau jas hujan sebelum keluar.');
  }
  if (d.temperature_2m >= 32 || d.apparent_temperature >= 35) {
    anjuran.push('Cuaca panas: cukup minum, cari tempat teduh, dan kurangi aktivitas berat di luar.');
  }
  if (!anjuran.length) anjuran.push('Sesuaikan aktivitas luar ruangan dengan kondisi cuaca dan kualitas udara.');
  return `🌦️ *Cuaca Terkini — ${tempat}*${waktu}\n\n` +
    `• Kondisi: ${KONDISI[d.weather_code] || 'Belum tersedia'}\n` +
    `• Suhu: ${angka(d.temperature_2m)} °C (terasa ${angka(d.apparent_temperature)} °C)\n` +
    `• Kelembapan: ${angka(d.relative_humidity_2m)}%\n` +
    `• Curah hujan: ${angka(d.precipitation)} mm\n` +
    `• Angin: ${angka(d.wind_speed_10m)} km/jam\n\n` +
    `✅ *Anjuran aktivitas*\n${anjuran.map(a => '• ' + a).join('\n')}\n\n` +
    '_Perkiraan model cuaca via Open-Meteo, bukan peringatan resmi BMKG._';
}

module.exports = { cekCuaca, formatCuaca };

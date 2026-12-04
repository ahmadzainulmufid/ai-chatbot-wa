const { test } = require('node:test');
const assert = require('node:assert/strict');
const cfg = require('../src/config');
cfg.GEMINI_API_KEY = ''; cfg.ANTHROPIC_API_KEY = '';
const { handle } = require('../src/handler');
const faskes = require('../src/faskes');
const udara = require('../src/udara');
const P = require('../src/pesan');

function palsuFetch(aqi = 135) {
  const panggilan = [];
  const lama = global.fetch;
  global.fetch = async (url) => {
    panggilan.push(String(url));
    if (String(url).includes('air-quality-api.open-meteo.com')) {
      return { ok: true, json: async () => ({ current: { time: '2026-11-14T19:00', us_aqi: aqi, pm2_5: 48.3, pm10: 61.2 } }) };
    }
    if (String(url).includes('api.open-meteo.com/v1/forecast')) {
      return { ok: true, json: async () => ({ timezone: 'Asia/Jakarta', current: { time: '2026-11-14T19:00', temperature_2m: 32, apparent_temperature: 36, weather_code: 61, precipitation: 1.2, relative_humidity_2m: 80, wind_speed_10m: 8 } }) };
    }
    throw new Error('tidak terduga: ' + url);
  };
  return { panggilan, pulihkan: () => { global.fetch = lama; } };
}

test('menu berurutan sesuai polling', () => {
  const urutan = ['Konsultasi Kesehatan', 'Lokasi Fasilitas Kesehatan', 'Cuaca & Kualitas Udara', 'Pengaduan Masyarakat'];
  const pos = urutan.map(t => P.MENU.indexOf(t));
  assert.ok(pos.every(p => p > 0), JSON.stringify(pos));
  assert.deepEqual([...pos].sort((a, b) => a - b), pos);
  assert.match(P.SAPAAN, /Virtual Assistant #SELARAS/);
});

test('empat menu sesuai gambar, layanan tambahan memakai perintah kata', async () => {
  assert.match((await handle('m-kons', { teks: '1' })).join(''), /Konsultasi Kesehatan/);
  assert.match((await handle('m-faskes', { teks: '2' })).join(''), /kirim lokasi/i);
  assert.match((await handle('m-aduan', { teks: '4' })).join(''), /Pengaduan Masyarakat/);
  assert.match((await handle('m-ring', { teks: 'ringkasan' })).join(''), /Belum ada konsultasi/);
  assert.match((await handle('m-darurat', { teks: 'darurat' })).join(''), /119/);
  assert.match((await handle('m-about', { teks: 'tentang' })).join(''), /About Me[\s\S]*Rara/);
  assert.match((await handle('m-tips', { teks: 'tips' })).join(''), /Tips Hidup Sehat/);
});

test('3 → lokasi WhatsApp dipakai untuk cuaca dan kualitas udara', async () => {
  const f = palsuFetch(135);
  try {
    assert.match((await handle('udara-gps', { teks: '3' })).join(''), /kirim lokasi/i);
    const hasil = (await handle('udara-gps', { lokasi: { lat: -6.4, lon: 106.82 } })).join('');
    assert.match(hasil, /Kualitas Udara/);
    assert.match(hasil, /AQI \*135\*/);
    assert.match(hasil, /Tidak sehat bagi kelompok sensitif/);
    assert.match(hasil, /PM2\.5: 48,3/);
    assert.match(hasil, /Cuaca Terkini/);
    assert.match(hasil, /Hujan ringan/);
    assert.match(hasil, /32,0 °C/);
    assert.match(hasil, /Cuaca panas/);
    assert.ok(f.panggilan[0].includes('latitude=-6.4'));
  } finally { f.pulihkan(); }
});

test('"kualitas udara di Depok" langsung dicek tanpa lewat menu', async () => {
  const f = palsuFetch(42);
  const lamaGeo = faskes.geocode;
  faskes.geocode = async (alamat) => { assert.equal(alamat, 'Depok'); return { lat: -6.39, lon: 106.81, nama: 'Depok, Jawa Barat' }; };
  try {
    const hasil = (await handle('udara-teks', { teks: 'kualitas udara di Depok' })).join('');
    assert.match(hasil, /Kualitas Udara — Depok/);
    assert.match(hasil, /Baik/);
  } finally { f.pulihkan(); faskes.geocode = lamaGeo; }
});

test('keluhan kesehatan saat di menu udara tetap dijawab sebagai konsultasi', async () => {
  await handle('udara-keluhan', { teks: '3' });
  const hasil = (await handle('udara-keluhan', { teks: 'batuk berdahak sejak 3 hari, usia 25' })).join('');
  assert.doesNotMatch(hasil, /Kualitas Udara —/);
  assert.match(hasil, /Batuk/);
});

test('kategori AQI sesuai rentang', () => {
  assert.equal(udara.kategori(30).label, 'Baik');
  assert.equal(udara.kategori(100).label, 'Sedang');
  assert.equal(udara.kategori(180).label, 'Tidak sehat');
  assert.equal(udara.kategori(350).label, 'Berbahaya');
});

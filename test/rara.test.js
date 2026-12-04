const { test } = require('node:test');
const assert = require('node:assert/strict');
const cfg = require('../src/config');
cfg.GEMINI_API_KEY = ''; cfg.ANTHROPIC_API_KEY = '';
const { handle } = require('../src/handler');
const store = require('../src/session');
const cuaca = require('../src/cuaca');
const udara = require('../src/udara');
const faskes = require('../src/faskes');
const { buatPenerima } = require('../src/whatsapp');

test('pengaduan utuh melalui transport WhatsApp menghasilkan draf tanpa pencarian/AI', async () => {
  const lamaFetch = global.fetch;
  global.fetch = async () => { throw new Error('Pengaduan tidak boleh memanggil layanan luar'); };
  const terkirim = [];
  const terima = buatPenerima({
    client: { sendMessage: async (_, teks) => terkirim.push(teks) }, handle,
    log: { log() {}, error() {} },
  });
  const from = 'pengaduan-utuh@lid';
  const inputs = [
    { type: 'chat', body: '4' },
    { type: 'chat', body: 'Sampah menumpuk dan dibakar setiap sore sejak kemarin' },
    { type: 'location', location: { latitude: -6.4, longitude: 106.8, description: 'Pasar Depok' } },
    { type: 'chat', body: 'Mohon angkut sampah dan hentikan pembakaran' },
  ];
  try {
    const hasil = await Promise.all(inputs.map((input, i) => terima({ ...input, from, id: { _serialized: `aduan-${i}` } })));
    assert.ok(hasil.every(h => h.status === 'sent'));
    const draf = terkirim.at(-1);
    assert.match(draf, /Sampah menumpuk/);
    assert.match(draf, /Pasar Depok — -6.4, 106.8/);
    assert.match(draf, /Mohon angkut sampah/);
    assert.match(draf, /belum dikirim/);
    assert.match(draf, /sementara/);
    assert.equal(store.ambil(from).pengaduan.tahap, 'selesai');
    assert.deepEqual(store.ambil(from).keluhan, []);
    assert.deepEqual(store.ambil(from).history, []);
    assert.match((await handle(from, { teks: 'ringkasan pengaduan' })).join(''), /Sampah menumpuk/);
    assert.match((await handle(from, { teks: 'ringkasan' })).join(''), /Belum ada konsultasi/);
  } finally { global.fetch = lamaFetch; }
});

test('pengaduan bahasa bebas diprioritaskan atas polusi dan pencarian fasilitas', async () => {
  for (const teks of ['Saya mau lapor polusi udara akibat pembakaran sampah', 'Komplain pelayanan puskesmas, petugas tidak ramah sejak pagi']) {
    const id = 'aduan-bebas-' + teks;
    const hasil = (await handle(id, { teks })).join('');
    assert.match(hasil, /Di mana kejadian/);
    assert.equal(store.ambil(id).pengaduan.isi, teks);
    assert.deepEqual(store.ambil(id).keluhan, []);
  }
});

test('pengaduan dapat dijeda, dilanjutkan, dibatalkan, dan dihapus bersama sesi', async () => {
  const id = 'aduan-jeda';
  await handle(id, { teks: '4' });
  await handle(id, { teks: 'Pelayanan klinik kurang ramah kemarin' });
  await handle(id, { teks: 'menu' });
  assert.equal(store.ambil(id).mode, null);
  assert.match((await handle(id, { teks: 'lanjut pengaduan' })).join(''), /alamat/);
  assert.match((await handle(id, { lokasi: { lat: NaN, lon: 106 } })).join(''), /tidak valid/);
  assert.equal(store.ambil(id).pengaduan.tahap, 'lokasi');
  await handle(id, { teks: 'Klinik Contoh di Depok' });
  assert.equal(store.ambil(id).pengaduan.tahap, 'harapan');
  await handle(id, { teks: 'batal' });
  assert.equal(store.ambil(id).pengaduan, null);
  await handle(id, { teks: '4' });
  await handle(id, { teks: 'hapus data' });
  assert.equal(store.ambil(id).pengaduan, null);
});

test('beralih konsultasi ke pengaduan menghentikan pertanyaan klinis tanpa menghapus keluhan', async () => {
  const id = 'konsultasi-ke-aduan';
  await handle(id, { teks: 'demam sejak kemarin, usia 25' });
  const keluhan = [...store.ambil(id).keluhan];
  await handle(id, { teks: '4' });
  assert.equal(store.ambil(id).lanjutan, null);
  await handle(id, { teks: 'Keluhan pelayanan puskesmas kemarin' });
  assert.deepEqual(store.ambil(id).keluhan, keluhan);
  assert.match((await handle(id, { teks: 'sesak napas berat' })).join(''), /KONDISI DARURAT/);
});

test('AI dapat mengenali pengaduan tanpa mencampurkannya ke asesmen', async () => {
  const lamaFetch = global.fetch;
  cfg.GEMINI_API_KEY = 'dummy-test-key';
  const id = 'aduan-ai';
  global.fetch = async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ intent: 'pengaduan', reply: 'Rara membantu membuat draf.' }) }] } }] }) });
  try {
    const hasil = (await handle(id, { teks: 'Petugas klinik bersikap kasar kemarin' })).join('');
    assert.match(hasil, /Di mana kejadian/);
    assert.deepEqual(store.ambil(id).keluhan, []);
    assert.deepEqual(store.ambil(id).profil, {});
    assert.deepEqual(store.ambil(id).history, []);
  } finally { global.fetch = lamaFetch; cfg.GEMINI_API_KEY = ''; }
});

test('cuaca di nama daerah menggunakan geocode dan tetap mengirim AQI bila cuaca gagal', async () => {
  const lamaGeo = faskes.geocode, lamaCuaca = cuaca.cekCuaca, lamaUdara = udara.cekUdara;
  faskes.geocode = async teks => { assert.equal(teks, 'Bandung'); return { lat: -6.9, lon: 107.6, nama: 'Bandung' }; };
  cuaca.cekCuaca = async () => { throw new Error('timeout'); };
  udara.cekUdara = async () => ({ aqi: 80, pm25: 12, pm10: 30, waktu: '2026-12-04T10:00' });
  try {
    const hasil = await handle('cuaca-parsial', { teks: 'cuaca dan kualitas udara di Bandung' });
    assert.equal(hasil.length, 2);
    assert.match(hasil[0], /cuaca sedang tidak tersedia/);
    assert.match(hasil[1], /AQI \*80\*/);
    cuaca.cekCuaca = async () => ({ temperature_2m: 25, weather_code: 95, zona: 'Asia/Jakarta' });
    udara.cekUdara = async () => { throw new Error('gagal'); };
    const kebalikan = await handle('cuaca-parsial', { teks: '3' });
    assert.match(kebalikan[0], /Badai petir/);
    assert.match(kebalikan[1], /kualitas udara sedang tidak tersedia/);
  } finally { faskes.geocode = lamaGeo; cuaca.cekCuaca = lamaCuaca; udara.cekUdara = lamaUdara; }
});

test('gejala akibat polusi tetap konsultasi dan pencarian apotek dapat keluar dari mode cuaca', async () => {
  const lamaGeo = faskes.geocode;
  faskes.geocode = async () => { throw new Error('Tidak seharusnya dianggap alamat'); };
  try {
    const klinis = (await handle('polusi-klinis', { teks: 'batuk karena polusi sejak 2 hari, usia 25' })).join('');
    assert.match(klinis, /Batuk/);
    assert.equal(store.ambil('polusi-klinis').mode, 'konsultasi');
    await handle('cuaca-ke-faskes', { teks: '3' });
    assert.match((await handle('cuaca-ke-faskes', { teks: 'cari apotek' })).join(''), /carikan apotek/);
    assert.equal(store.ambil('cuaca-ke-faskes').mode, 'faskes');
  } finally { faskes.geocode = lamaGeo; }
});

test('cuaca memvalidasi data, unit, zona waktu dan memakai cache tanpa mengarang angka kosong', async () => {
  const lamaFetch = global.fetch;
  let jumlah = 0;
  global.fetch = async url => {
    jumlah++;
    const u = new URL(url);
    assert.equal(u.searchParams.get('timezone'), 'auto');
    assert.equal(u.searchParams.get('temperature_unit'), 'celsius');
    return { ok: true, json: async () => ({ timezone: 'Asia/Makassar', current: { temperature_2m: 30, weather_code: 0, time: '2026-12-04T14:00' } }) };
  };
  try {
    const d = await cuaca.cekCuaca(-5.14, 119.42);
    await cuaca.cekCuaca(-5.14, 119.42);
    assert.equal(jumlah, 1);
    assert.match(cuaca.formatCuaca(d, 'Makassar'), /Asia\/Makassar/);
    assert.match(cuaca.formatCuaca(d), /Kelembapan: -%/);
    await assert.rejects(cuaca.cekCuaca(100, 0), /tidak valid/);
    global.fetch = async () => ({ ok: true, json: async () => ({ current: { temperature_2m: null } }) });
    await assert.rejects(cuaca.cekCuaca(0.1, 110.2), /kosong/);
    global.fetch = async () => ({ ok: false, status: 503 });
    await assert.rejects(cuaca.cekCuaca(0.1, 110.2), /HTTP 503/);
  } finally { global.fetch = lamaFetch; }
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { pasangPemulihan } = require('../src/pemulihan');
const flush = () => new Promise(resolve => setImmediate(resolve));

function siapkan() {
  const client = new EventEmitter();
  client.pupBrowser = new EventEmitter();
  client.pupPage = new EventEmitter();
  client.pupPage.evaluate = async () => true;
  const proses = new EventEmitter();
  const keluar = [], log = [], timeout = new Map();
  let sekarang = 0, tutup = 0, logout = 0, cek = 0, keadaan = 'CONNECTED';
  let periksaOtomatis;
  const timer = {
    setInterval(fn) { periksaOtomatis = fn; return { unref() {} }; },
    clearInterval() { periksaOtomatis = null; },
    setTimeout(fn, ms) { const id = {}; timeout.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timeout.delete(id); },
  };
  client.initialize = async () => {};
  client.getState = async () => { cek++; return keadaan; };
  client.destroy = async () => { tutup++; client.pupBrowser.emit('disconnected'); };
  client.logout = async () => { logout++; };
  proses.exit = kode => keluar.push(kode);
  const pemulihan = pasangPemulihan(client, {
    proses, timer, waktu: () => sekarang,
    log: { warn: pesan => log.push(pesan), error: pesan => log.push(pesan) },
  });
  return {
    client, proses, pemulihan, keluar, log,
    keadaan(nilai) { keadaan = nilai; },
    maju(ms) { sekarang += ms; },
    timeout(ms) {
      for (const [id, tugas] of timeout) {
        if (tugas.ms === ms) { timeout.delete(id); tugas.fn(); }
      }
    },
    otomatis() { periksaOtomatis?.(); },
    get tutup() { return tutup; }, get logout() { return logout; }, get cek() { return cek; },
  };
}

test('bot sepi selama sehari tetap hidup bila koneksi sehat; pemeriksaan berjalan otomatis', async () => {
  const s = siapkan();
  await s.pemulihan.mulai();
  s.client.emit('ready');
  s.maju(24 * 60 * 60000);
  s.otomatis();
  await flush();
  assert.equal(s.cek, 1);
  assert.deepEqual(s.keluar, []);
  assert.equal(s.tutup, 0);
});

test('progres sinkronisasi sesudah ready tidak memicu restart startup palsu', async () => {
  const s = siapkan();
  s.client.emit('authenticated');
  s.client.emit('ready');
  for (const persen of [60, 70, 80, 90, 95, 99]) s.client.emit('loading_screen', persen);
  s.maju(600000);
  await s.pemulihan.periksa();
  assert.equal(s.cek, 1);
  assert.deepEqual(s.keluar, []);
  assert.doesNotMatch(s.log.join('\n'), /WA_MULAI_MACET/);
});

test('socket CONNECTED dengan fungsi kirim/terima hilang tetap dipulihkan', async () => {
  const s = siapkan();
  s.client.emit('ready');
  s.client.pupPage.evaluate = async () => false;
  for (let i = 0; i < 3; i++) await s.pemulihan.periksa();
  assert.equal(s.cek, 3);
  assert.deepEqual(s.keluar, [1]);
  assert.match(s.log.join('\n'), /WA_KONEKSI_MACET/);
});

test('tiga kegagalan berturut-turut memicu satu penutupan; koneksi pulih mereset hitungan', async () => {
  const s = siapkan();
  s.client.emit('ready');
  s.keadaan('TIMEOUT');
  await s.pemulihan.periksa();
  await s.pemulihan.periksa();
  assert.deepEqual(s.keluar, []);
  s.keadaan('CONNECTED');
  await s.pemulihan.periksa();
  s.keadaan(null);
  await s.pemulihan.periksa();
  await s.pemulihan.periksa();
  assert.deepEqual(s.keluar, []);
  await s.pemulihan.periksa();
  assert.deepEqual(s.keluar, [1]);
  assert.equal(s.tutup, 1);
  assert.equal(s.logout, 0);
  assert.match(s.log.join('\n'), /WA_KONEKSI_MACET/);
});

test('getState macet dibatasi waktu dan pemeriksaan yang masih berjalan tidak ditumpuk', async () => {
  const s = siapkan();
  s.client.emit('ready');
  let panggilan = 0;
  s.client.getState = () => { panggilan++; return new Promise(() => {}); };
  for (let i = 0; i < 3; i++) {
    const tugas = s.pemulihan.periksa();
    await flush();
    await s.pemulihan.periksa();
    assert.equal(panggilan, i + 1);
    s.timeout(15000);
    await tugas;
  }
  assert.deepEqual(s.keluar, [1]);
});

test('kegagalan getState ditangani tanpa mencatat pesan error mentah', async () => {
  const s = siapkan();
  s.client.emit('ready');
  s.client.getState = async () => { throw new Error('nomor-atau-data-pribadi'); };
  for (let i = 0; i < 3; i++) await s.pemulihan.periksa();
  assert.deepEqual(s.keluar, [1]);
  assert.doesNotMatch(s.log.join('\n'), /nomor-atau-data-pribadi/);
});

test('menunggu QR/kode tidak memicu restart; setelah autentikasi pemuatan tetap dibatasi', async () => {
  for (const event of ['qr', 'code']) {
    const s = siapkan();
    s.client.emit(event, 'rahasia-login');
    s.maju(24 * 60 * 60000);
    await s.pemulihan.periksa();
    assert.deepEqual(s.keluar, []);
    assert.equal(s.cek, 0);
    s.client.emit('authenticated');
    s.maju(299000);
    s.client.emit('loading_screen', 99);
    await s.pemulihan.periksa();
    assert.deepEqual(s.keluar, []);
    s.maju(2000);
    await s.pemulihan.periksa();
    assert.deepEqual(s.keluar, [1]);
    assert.match(s.log.join('\n'), /WA_MULAI_MACET/);
  }
});

test('initialize gagal atau macet tidak meninggalkan proses hidup tanpa layanan', async () => {
  const gagal = siapkan();
  gagal.client.initialize = async () => { throw new Error('launch gagal'); };
  await gagal.pemulihan.mulai();
  assert.deepEqual(gagal.keluar, [1]);
  const macet = siapkan();
  macet.client.initialize = () => new Promise(() => {});
  void macet.pemulihan.mulai();
  macet.maju(300000);
  await macet.pemulihan.periksa();
  assert.deepEqual(macet.keluar, [1]);
});

test('putus koneksi, login gagal, dan browser/halaman mati memicu pemulihan', async () => {
  for (const event of ['disconnected', 'auth_failure', 'browser', 'halaman', 'tutup']) {
    const s = siapkan();
    s.client.emit('ready');
    if (event === 'browser') s.client.pupBrowser.emit('disconnected');
    else if (event === 'halaman') s.client.pupPage.emit('error', new Error('crash'));
    else if (event === 'tutup') s.client.pupPage.emit('close');
    else s.client.emit(event, 'TIMEOUT');
    await flush();
    assert.deepEqual(s.keluar, [1], event);
    assert.equal(s.tutup, 1, event);
    assert.equal(s.logout, 0, event);
  }
});

test('LOGOUT memberi kesempatan library membuat QR baru untuk ditautkan ulang', async () => {
  const s = siapkan();
  s.client.emit('ready');
  s.client.emit('disconnected', 'LOGOUT');
  s.client.emit('qr', 'qr-baru');
  s.maju(24 * 60 * 60000);
  await s.pemulihan.periksa();
  assert.deepEqual(s.keluar, []);
  assert.equal(s.logout, 0);
  assert.match(s.log.join('\n'), /Tautkan ulang/);
});

test('SIGINT/SIGTERM menutup browser sekali tanpa logout; hasil pemeriksaan lama diabaikan', async () => {
  for (const sinyal of ['SIGINT', 'SIGTERM']) {
    const s = siapkan();
    s.client.emit('ready');
    let selesaiCek;
    s.client.getState = () => new Promise(resolve => { selesaiCek = resolve; });
    const tugas = s.pemulihan.periksa();
    await flush();
    s.proses.emit(sinyal);
    s.proses.emit('SIGTERM');
    await flush();
    selesaiCek(null);
    await tugas;
    assert.deepEqual(s.keluar, [0]);
    assert.equal(s.tutup, 1);
    assert.equal(s.logout, 0);
    assert.doesNotMatch(s.log.join('\n'), /WA_CEK_GAGAL/);
  }
});

test('browser yang macet ketika ditutup tetap diakhiri setelah batas waktu', async () => {
  const s = siapkan();
  let selesaiTutup;
  s.client.destroy = () => new Promise(resolve => { selesaiTutup = resolve; });
  const tugas = s.pemulihan.hentikan(1, 'WA_TERPUTUS');
  await flush();
  assert.deepEqual(s.keluar, []);
  s.timeout(10000);
  await tugas;
  assert.deepEqual(s.keluar, [1]);
  selesaiTutup();
  await flush();
  assert.deepEqual(s.keluar, [1]);
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const util = require('whatsapp-web.js/src/util/Puppeteer');
const { buatPendaftaranAman, pasangKompatibilitas } = require('../src/kompatibilitas-whatsapp');
const { pasang } = require('../src/login');
const flush = () => new Promise(resolve => setImmediate(resolve));

function halaman() {
  const window = {};
  const binding = new Map();
  let daftar = 0;
  return {
    window, binding,
    get daftar() { return daftar; },
    evaluate: async (fn, nama) => vm.runInNewContext(`(${fn.toString()})(nama)`, { window, nama }),
    exposeFunction: async (nama, fn) => {
      daftar++;
      if (binding.has(nama)) throw new Error(`Failed to add page binding with name ${nama}: window['${nama}'] already exists!`);
      binding.set(nama, fn);
      window[nama] = fn;
    },
  };
}

test('reproduksi helper asli: dua injeksi serentak dapat mendaftarkan binding yang sama', async () => {
  const page = halaman();
  const hasil = await Promise.allSettled([
    util.exposeFunctionIfAbsent(page, 'onQRChangedEvent', () => {}),
    util.exposeFunctionIfAbsent(page, 'onQRChangedEvent', () => {}),
  ]);
  assert.equal(hasil.filter(h => h.status === 'rejected').length, 1);
  assert.match(hasil.find(h => h.status === 'rejected').reason.message, /already exists/);
});

test('workaround menserialkan binding per halaman/nama dan tetap memanggil fungsi terdaftar', async () => {
  const aman = buatPendaftaranAman(util.exposeFunctionIfAbsent);
  const page = halaman();
  let kode;
  await Promise.all(Array.from({ length: 10 }, () => aman(page, 'onQRChangedEvent', nilai => { kode = nilai; })));
  assert.equal(page.daftar, 1);
  page.window.onQRChangedEvent('kode-uji');
  assert.equal(kode, 'kode-uji');
});

test('binding Puppeteer yang masih ada sesudah navigasi tidak didaftarkan ulang sebagai error fatal', async () => {
  const aman = buatPendaftaranAman(util.exposeFunctionIfAbsent);
  const page = halaman();
  await aman(page, 'onQRChangedEvent', () => {});
  delete page.window.onQRChangedEvent;
  await assert.doesNotReject(aman(page, 'onQRChangedEvent', () => {}));
  assert.equal(page.binding.size, 1);
});

test('halaman berbeda tetap berjalan mandiri, bukan menunggu binding yang macet di halaman lain', async () => {
  const page = halaman();
  let selesai;
  const aman = buatPendaftaranAman(async (p, ...args) => {
    if (p === page) await new Promise(resolve => { selesai = resolve; });
    return util.exposeFunctionIfAbsent(p, ...args);
  });
  const lama = aman(page, 'onQRChangedEvent', () => {});
  await flush();
  const lain = halaman();
  await aman(lain, 'onQRChangedEvent', () => {});
  assert.equal(lain.daftar, 1);
  selesai();
  await lama;
});

test('error navigasi dan error selain binding duplikat tetap diteruskan; antrean dapat dipakai lagi', async () => {
  const aman = buatPendaftaranAman(util.exposeFunctionIfAbsent);
  const page = halaman();
  page.exposeFunction = async () => { throw new Error('Execution context was destroyed'); };
  await assert.rejects(aman(page, 'onQRChangedEvent', () => {}), /Execution context/);
  const baru = halaman();
  page.exposeFunction = baru.exposeFunction;
  await assert.doesNotReject(aman(page, 'onQRChangedEvent', () => {}));
  const gagal = halaman();
  gagal.exposeFunction = async () => { throw new Error('Data lain already exists'); };
  await assert.rejects(aman(gagal, 'onQRChangedEvent', () => {}), /Data lain/);
});

test('pemasangan diterapkan ke helper sebelum Client dimuat dan aman dipanggil dua kali', () => {
  const asli = util.exposeFunctionIfAbsent;
  assert.equal(pasangKompatibilitas(), true);
  assert.notEqual(util.exposeFunctionIfAbsent, asli);
  const aman = util.exposeFunctionIfAbsent;
  assert.equal(pasangKompatibilitas(), true);
  assert.equal(util.exposeFunctionIfAbsent, aman);
  // Modul utama baru dimuat setelah helper dibungkus, seperti urutan index.js.
  assert.equal(typeof require('whatsapp-web.js').Client, 'function');
});

test('panel login tetap terhubung ketika progres pemuatan datang setelah ready', () => {
  const client = new EventEmitter();
  const { status, server } = pasang(client, { port: 0, log: { log() {} } });
  assert.equal(server, null);
  client.emit('authenticated');
  client.emit('ready');
  for (const persen of [60, 80, 99]) client.emit('loading_screen', persen);
  assert.equal(status.keadaan, 'terhubung');
  assert.equal(status.info, 'WhatsApp bot terhubung.');
});

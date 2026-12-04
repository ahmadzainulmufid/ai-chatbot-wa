const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const { MessageMedia } = require('whatsapp-web.js');
const { LoadUtils } = require('whatsapp-web.js/src/util/Injected/Utils');
const { buatPenerima, rencanaKiriman } = require('../src/whatsapp');
const P = require('../src/pesan');

test('banner bawaan dapat dibaca sebagai JPEG oleh MessageMedia asli', () => {
  const media = MessageMedia.fromFilePath(path.join(__dirname, '../assets/banner-selaras.jpg'));
  assert.equal(media.mimetype, 'image/jpeg');
  const data = Buffer.from(media.data, 'base64');
  assert.equal(data.subarray(0, 3).toString('hex'), 'ffd8ff');
  assert.ok(data.length > 0);
});

test('library yang terpasang menjaga ID pesan saat model media membawa __x_id', async () => {
  let pesanTerkirim;
  class MsgKey {
    constructor(data) { Object.assign(this, data); this._serialized = 'pesan-media-uji'; }
    static async newId() { return 'id-pesan-baru'; }
  }
  const modul = {
    WAWebChatGetters: { getIsNewsletter: () => false, getIsBroadcast: () => false },
    WALinkify: { findLink: () => null },
    WAWebUserPrefsMeUser: { getMaybeMeLidUser: () => 'bot@lid', getMaybeMePnUser: () => 'bot@c.us' },
    WAWebMsgKey: MsgKey,
    WAWebGetEphemeralFieldsMsgActionsUtils: { getEphemeralFields: () => ({}) },
    WAWebSendMsgChatAction: {
      addAndSendMsgToChat: (_, message) => {
        assert.equal(Object.hasOwn(message, '__x_id'), false, 'ID internal model media tidak boleh menimpa ID pesan');
        assert.equal(message.id.id, 'id-pesan-baru');
        assert.equal(message.caption, 'Banner Rara');
        pesanTerkirim = message;
        return [Promise.resolve(), Promise.resolve()];
      },
    },
    WAWebCollections: { Msg: { get: () => pesanTerkirim } },
  };
  const window = { require: nama => modul[nama] };
  vm.runInNewContext(`(${LoadUtils.toString()})()`, { window });
  window.WWebJS.processMediaData = async () => ({
    __x_id: 'id-model-media', type: 'image', preview: 'preview',
    toJSON: () => ({ mimetype: 'image/jpeg' }),
  });
  const hasil = await window.WWebJS.sendMessage({ id: { isLid: () => true } }, '', {
    media: { mimetype: 'image/jpeg', data: 'dummy' }, caption: 'Banner Rara',
  });
  assert.equal(hasil, pesanTerkirim);
});

test('banner gagal: log memisahkan sebab, tidak membocorkan isi, dan polling tetap dikirim', async () => {
  const kasus = [
    [Object.assign(new Error('file privat'), { code: 'ENOENT' }), 'BANNER_TIDAK_ADA', true],
    [new Error('Data passed to getter must include an id property'), 'WA_MEDIA_ID', false],
    [new Error('upload failed: media entry was not created'), 'WA_MEDIA_UPLOAD', false],
    [new Error('TimeoutError nomor-rahasia caption-rahasia'), 'WA_TIMEOUT', false],
    [new Error('nomor-rahasia caption-rahasia'), 'WA_KIRIM', false],
    [null, 'WA_TANPA_HASIL', false],
  ];
  for (const [error, kode, gagalBaca] of kasus) {
    const terkirim = [], logs = [];
    let percobaanMedia = 0;
    class Poll { constructor() { this.poll = true; } }
    const terima = buatPenerima({
      client: { sendMessage: async (_, isi) => {
        if (isi?.media) { percobaanMedia++; if (error) throw error; return undefined; }
        terkirim.push(isi);
        return { id: { _serialized: 'pesan-uji' } };
      } },
      handle: async () => [P.SAPAAN],
      interaktif: true, polling: true, Poll, banner: '/banner.jpg',
      MessageMedia: { fromFilePath: () => { if (gagalBaca) throw error; return { media: true }; } },
      log: { log() {}, error: teks => logs.push(teks) },
    });
    const hasil = await terima({ from: 'uji@lid', type: 'chat', body: 'halo' });
    assert.equal(hasil.status, 'sent');
    assert.equal(percobaanMedia, gagalBaca ? 0 : 1, 'pengiriman gambar tidak diulang');
    assert.equal(terkirim.length, 2, 'sapaan cadangan lalu polling');
    assert.equal(terkirim[0], rencanaKiriman(P.SAPAAN, { interaktif: true, adaBanner: false, polling: true })[0].teks);
    assert.ok(terkirim[1] instanceof Poll);
    assert.match(logs.join(''), new RegExp(kode));
    assert.doesNotMatch(logs.join(''), /nomor-rahasia|caption-rahasia|file privat/);
  }
});

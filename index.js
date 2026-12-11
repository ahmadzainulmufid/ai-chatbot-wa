const path = require('path');
const { pasangKompatibilitas } = require('./src/kompatibilitas-whatsapp');
if (pasangKompatibilitas()) console.log('[WA_KOMPAT] Perlindungan benturan binding WhatsApp 1.34.8 aktif.');
const { Client, LocalAuth, Poll, MessageMedia } = require('whatsapp-web.js');
const versiWhatsApp = require('whatsapp-web.js/package.json').version;
const cfg = require('./src/config');
const login = require('./src/login');
const { handle } = require('./src/handler');
const { aiAktif } = require('./src/ai');
const { buatPenerima } = require('./src/whatsapp');
const { pasangPemulihan } = require('./src/pemulihan');

const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'sehatku', dataPath: path.join(__dirname, '.wwebjs_auth') }),
  ...login.opsiClient(cfg.PAIRING_NUMBER), // tanpa QR bila PAIRING_NUMBER diisi
  puppeteer: {
    headless: true,
    executablePath: cfg.CHROME_PATH || undefined, // VPS: /usr/bin/google-chrome
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  },
});

login.pasang(client, { nomorMentah: cfg.PAIRING_NUMBER, port: cfg.PANEL_PORT, token: cfg.PANEL_TOKEN });

client.on('ready', () => {
  console.log(`\n✅ ${cfg.BOT_NAME} siap! AI: ${aiAktif() ? cfg.AI_PROVIDER : 'MATI (mode cadangan kata kunci)'}` +
    ` | Menu: ${cfg.MENU_INTERAKTIF ? 'banner + ' : ''}${cfg.MENU_POLLING ? 'polling' : 'angka'}` +
    ` | whatsapp-web.js: ${versiWhatsApp}`);
});

client.on('auth_failure', (m) => console.error('❌ Login gagal:', m));
client.on('disconnected', (r) => console.log('⚠️ Terputus:', r));

const terima = buatPenerima({
  client,
  handle,
  interaktif: cfg.MENU_INTERAKTIF, // banner pada sapaan pertama
  polling: cfg.MENU_POLLING, // menu polling yang bisa diketuk
  Poll,
  MessageMedia,
  banner: path.resolve(__dirname, cfg.BANNER_FILE),
});
client.on('message', terima);
client.on('vote_update', terima.pilihan); // pilihan polling diproses seperti pesan

const pemulihan = pasangPemulihan(client);
void pemulihan.mulai();

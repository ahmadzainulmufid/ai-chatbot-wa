// Workaround untuk benturan exposeFunction pada whatsapp-web.js 1.34.8.
// Dipasang SEBELUM Client dimuat; file node_modules tidak diubah.
const TANDA = Symbol.for('rara.pendaftaranWhatsAppAman');

function buatPendaftaranAman(asli) {
  const halaman = new WeakMap();
  return function daftarkan(page, nama, fn) {
    let antrean = halaman.get(page);
    if (!antrean) { antrean = new Map(); halaman.set(page, antrean); }
    const sebelumnya = antrean.get(nama) || Promise.resolve();
    const tugas = sebelumnya.catch(() => {}).then(async () => {
      try {
        await asli(page, nama, fn);
      } catch (error) {
        // Puppeteer menyimpan binding melewati navigasi. window[nama] dapat
        // belum muncul di dokumen baru walaupun binding sudah terdaftar.
        const pesan = String(error?.message || '');
        if (!pesan.startsWith('Failed to add page binding with name ') || !pesan.includes('already exists')) throw error;
      }
    });
    antrean.set(nama, tugas);
    const bersihkan = () => { if (antrean.get(nama) === tugas) antrean.delete(nama); };
    tugas.then(bersihkan, bersihkan);
    return tugas;
  };
}

function pasangKompatibilitas() {
  const versi = require('whatsapp-web.js/package.json').version;
  if (versi !== '1.34.8') return false; // Tinjau kembali workaround saat mengganti versi.
  const util = require('whatsapp-web.js/src/util/Puppeteer');
  if (util.exposeFunctionIfAbsent[TANDA]) return true;
  if (require.cache[require.resolve('whatsapp-web.js/src/Client')]) {
    throw new Error('Pasang kompatibilitas WhatsApp sebelum memuat Client.');
  }
  const aman = buatPendaftaranAman(util.exposeFunctionIfAbsent);
  aman[TANDA] = true;
  util.exposeFunctionIfAbsent = aman;
  return true;
}

module.exports = { buatPendaftaranAman, pasangKompatibilitas };

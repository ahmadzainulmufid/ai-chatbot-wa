// Akhiri proses yang koneksinya rusak agar PM2/systemd memulai Client baru.
// Jangan initialize() berulang pada Client lama atau logout() saat pemulihan.
function pasangPemulihan(client, {
  log = console, proses = process, waktu = Date.now, timer = globalThis,
  intervalMs = 60000, batasPeriksaMs = 15000, batasMulaiMs = 300000,
  batasTutupMs = 10000, toleransiGagal = 3,
} = {}) {
  let fase = 'memulai';
  let sejak = waktu();
  let gagal = 0;
  let memeriksa = false;
  let berhenti = false;
  let penutupan;
  let browserDiawasi;
  let halamanDiawasi;

  async function denganBatas(kerja, ms) {
    let id;
    try {
      return await Promise.race([
        Promise.resolve().then(kerja),
        new Promise((_, reject) => {
          id = timer.setTimeout(() => reject(new Error('Batas waktu pemulihan')), ms);
        }),
      ]);
    } finally {
      timer.clearTimeout(id);
    }
  }

  function hentikan(kode = 0, alasan = 'WA_STOP') {
    if (berhenti) return penutupan;
    berhenti = true;
    timer.clearInterval(pemeriksaan);
    log.warn(`[${alasan}] Menutup browser WhatsApp. ` + (kode
      ? 'Proses keluar dengan kode 1; PM2/systemd perlu menjalankannya kembali.'
      : 'Bot dihentikan.'));
    penutupan = (async () => {
      try {
        await denganBatas(() => client.destroy(), batasTutupMs);
      } catch {
        log.warn('[WA_TUTUP] Browser belum dapat ditutup dengan normal; proses tetap diakhiri.');
      }
      // destroy() mempertahankan LocalAuth; logout() akan menghapus sesi login.
      proses.exit(kode);
    })();
    return penutupan;
  }

  function awasiBrowser() {
    if (berhenti) return;
    if (client.pupBrowser && browserDiawasi !== client.pupBrowser) {
      browserDiawasi = client.pupBrowser;
      browserDiawasi.once('disconnected', () => { void hentikan(1, 'WA_BROWSER_PUTUS'); });
    }
    if (client.pupPage && halamanDiawasi !== client.pupPage) {
      halamanDiawasi = client.pupPage;
      halamanDiawasi.once('error', () => { void hentikan(1, 'WA_HALAMAN_CRASH'); });
      halamanDiawasi.once('close', () => { void hentikan(1, 'WA_HALAMAN_TUTUP'); });
    }
  }

  function ubahFase(baru) {
    if (berhenti) return;
    if (fase !== baru) sejak = waktu();
    fase = baru;
    gagal = 0;
    awasiBrowser();
  }

  client.on('qr', () => ubahFase('menunggu_login'));
  client.on('code', () => ubahFase('menunggu_login'));
  client.on('authenticated', () => ubahFase('memuat'));
  client.on('loading_screen', () => {
    // Sinkronisasi pesan dapat melaporkan 60–99% sesudah ready.
    // Jangan mengubah koneksi siap menjadi startup macet karena progres itu.
    if (fase !== 'siap') ubahFase('memuat');
  });
  client.on('ready', () => ubahFase('siap'));
  client.on('auth_failure', () => { void hentikan(1, 'WA_LOGIN_GAGAL'); });
  client.on('disconnected', alasan => {
    if (alasan === 'LOGOUT') {
      // Library menyiapkan login baru setelah perangkat dikeluarkan dari akun.
      // Beri kesempatan QR muncul; restart tidak dapat memulihkan izin login.
      ubahFase('memulai');
      log.warn('[WA_LOGOUT] Akun keluar. Tautkan ulang melalui QR/kode pada panel atau terminal.');
      return;
    }
    void hentikan(1, 'WA_TERPUTUS');
  });

  async function periksa() {
    if (berhenti || memeriksa) return;
    if (fase !== 'siap') {
      // Waktu pengguna untuk scan QR tidak dibatasi oleh watchdog.
      if (fase !== 'menunggu_login' && waktu() - sejak >= batasMulaiMs) {
        await hentikan(1, 'WA_MULAI_MACET');
      }
      return;
    }
    memeriksa = true;
    try {
      const sehat = await denganBatas(async () => {
        if (await client.getState() !== 'CONNECTED') return false;
        // Socket bisa terhubung sementara injeksi pengiriman/penerimaan gagal.
        return client.pupPage.evaluate(() =>
          typeof window.WWebJS?.sendMessage === 'function' &&
          typeof window.WWebJS?.getMessageModel === 'function' &&
          typeof window.onAddMessageEvent === 'function');
      }, batasPeriksaMs);
      if (berhenti || fase !== 'siap') return;
      if (sehat) { gagal = 0; return; }
    } catch {
      if (berhenti || fase !== 'siap') return;
    } finally {
      memeriksa = false;
    }
    gagal++;
    log.warn(`[WA_CEK_GAGAL] Pemeriksaan koneksi gagal ${gagal}/${toleransiGagal}.`);
    if (gagal >= toleransiGagal) await hentikan(1, 'WA_KONEKSI_MACET');
  }

  const pemeriksaan = timer.setInterval(() => { void periksa(); }, intervalMs);
  pemeriksaan.unref?.();
  proses.once('SIGINT', () => { void hentikan(0); });
  proses.once('SIGTERM', () => { void hentikan(0); });

  async function mulai() {
    try {
      await client.initialize();
      awasiBrowser();
    } catch {
      log.error('[WA_MULAI_GAGAL] Periksa Chrome, CHROME_PATH, dependensi sistem, jaringan, dan apakah sesi dipakai proses lain.');
      await hentikan(1, 'WA_MULAI_GAGAL');
    }
  }

  return { mulai, periksa, hentikan };
}

module.exports = { pasangPemulihan };

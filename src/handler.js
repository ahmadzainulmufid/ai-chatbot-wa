const sesiStore = require('./session');
const { tanyaAI } = require('./ai');
const { BASIS } = require('./fallback');
const faskes = require('./faskes');
const P = require('./pesan');
const K = require('./konsultasi');
const asesmen = require('./asesmen');
const mutu = require('./mutu');
const udara = require('./udara');
const cuaca = require('./cuaca');
const pengaduan = require('./pengaduan');
const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const antrean = new Map();

function tawarkanLokasi(s, titik, tujuan) {
  s.pilihanLokasi = { tujuan, daftar: titik.pilihan };
  s.lokasi = null;
  return ['Ada beberapa titik yang cocok. Pilih yang dimaksud:\n\n' + titik.pilihan.map((p, i) =>
    `*${i + 1}.* ${p.nama}\nhttps://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`).join('\n\n') +
    '\n\nKetik *lokasi 1* (sesuaikan nomor), tulis alamat beserta patokan/nomor bangunan, atau kirim GPS.'];
}

// Isi "Tentang #SELARAS" dibaca dari konten/selaras.txt agar mudah diedit tanpa mengubah kode.
function tentangSelaras() {
  try {
    const isi = fs.readFileSync(path.join(__dirname, '..', 'konten', 'selaras.txt'), 'utf8').trim();
    if (isi) return isi;
  } catch { /* pakai teks bawaan */ }
  return '🌿 *Tentang Rara — #SELARAS*\n\nRara membantu konsultasi awal kesehatan, lokasi fasilitas kesehatan, cuaca dan kualitas udara, serta draf pengaduan masyarakat.';
}

const KATA_LOKASI = /\b(tolong|saya|mau|cek|cari|carikan|info|informasi|bagaimana|gimana|cuaca|dan|kualitas|udara|polusi|aqi|ispu|indeks|suhu|hujan|hari ini|saat ini|terkini|sekarang|terdekat|di|dekat|daerah|sekitar|wilayah|kota)\b/gi;

async function jalankanCekUdara(s, lat, lon, namaLokasi, dariGps = false) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return ['Koordinat tidak valid. Kirim ulang lokasi melalui WhatsApp.'];
  }
  s.lokasi = { lat, lon, namaLokasi, dariGps };
  const hasil = await Promise.allSettled([cuaca.cekCuaca(lat, lon), udara.cekUdara(lat, lon)]);
  return hasil.map((h, i) => {
    if (h.status === 'fulfilled') return i === 0 ? cuaca.formatCuaca(h.value, namaLokasi) : udara.formatUdara(h.value, namaLokasi);
    console.error(`[${i === 0 ? 'Cuaca' : 'Udara'}] Data tidak dapat diambil.`);
    return i === 0
      ? 'Data cuaca sedang tidak tersedia. Coba lagi nanti atau cek kanal resmi BMKG.'
      : 'Data kualitas udara sedang tidak tersedia. Coba lagi nanti atau cek kanal resmi pemantau kualitas udara setempat.';
  });
}

async function cekUdaraDariTeks(s, teks) {
  s.mode = 'udara';
  s.pilihanLokasi = null;
  s.pertanyaan = null;
  s.lanjutan = null;
  const alamat = teks.replace(KATA_LOKASI, ' ').replace(/[?!.,&]/g, ' ').replace(/\s+/g, ' ').trim();
  if (alamat.length >= 3) {
    try {
      const titik = await faskes.geocode(alamat);
      if (!titik) return [`Maaf, lokasi "${alamat}" tidak ditemukan. Coba tulis lebih lengkap (kecamatan + kota) atau kirim lokasi lewat 📎 → Lokasi.`];
      if (titik.pilihan?.length > 1) return tawarkanLokasi(s, titik, 'udara');
      return jalankanCekUdara(s, titik.lat, titik.lon, titik.nama);
    } catch (err) {
      console.error('[Geocode] Gagal:', err.message);
      return ['Maaf, pencarian alamat sedang bermasalah. Silakan kirim lokasi lewat 📎 → *Lokasi* saja ya.'];
    }
  }
  if (s.lokasi) return jalankanCekUdara(s, s.lokasi.lat, s.lokasi.lon, s.lokasi.namaLokasi, s.lokasi.dariGps);
  return [P.MINTA_LOKASI_UDARA];
}

const JENIS_SAJA = /^(apotek|apotik|puskesmas|klinik|rs|rumah sakit|semua)$/i;

async function jalankanCariFaskes(s, lat, lon, namaLokasi, dariGps = false, acuan = {}) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return ['Koordinat tidak valid. Kirim ulang lokasi melalui WhatsApp.'];
  }
  s.mode = 'faskes';
  s.lokasi = { lat, lon, namaLokasi, dariGps, acuan };
  s.pilihanLokasi = null;
  if (s.kirimSementara) {
    try { await s.kirimSementara('🔎 Sedang mencari faskes terdekat, mohon tunggu sebentar...'); } catch {}
  }
  try {
    const hasil = await faskes.cariFaskes(lat, lon, s.jenisFaskes, s.radiusFaskes || cfg.RADIUS_METER);
    return [faskes.formatHasil(hasil, s.jenisFaskes, namaLokasi, lat, lon, dariGps, acuan)];
  } catch (err) {
    console.error('[Faskes] Gagal:', err.message);
    // Tetap beri link Google Maps di sekitar lokasi pengguna
    return [faskes.formatHasil({ hasil: [], radius: s.radiusFaskes || cfg.RADIUS_METER }, s.jenisFaskes, namaLokasi, lat, lon, dariGps, acuan)];
  }
}

async function cariDariAlamat(s, alamat) {
  s.radiusFaskes = cfg.RADIUS_METER;
  s.pilihanLokasi = null;
  try {
    const titik = await faskes.geocode(alamat);
    if (!titik) {
      return [`Maaf, lokasi "${alamat}" tidak ditemukan. Coba tulis lebih lengkap (kelurahan/kecamatan + kota) atau kirim lokasi lewat 📎 → Lokasi.`];
    }
    if (titik.pilihan?.length > 1) return tawarkanLokasi(s, titik, 'faskes');
    return jalankanCariFaskes(s, titik.lat, titik.lon, titik.nama, false, titik.acuan || { kueri: alamat });
  } catch (err) {
    console.error('[Geocode] Gagal:', err.message);
    return ['Maaf, pencarian alamat sedang bermasalah. Silakan kirim lokasi lewat 📎 → *Lokasi* saja ya.'];
  }
}

/**
 * @param {string} id     nomor pengirim
 * @param {object} input  { teks?: string, lokasi?: {lat, lon, nama?} }
 * @param {function} [kirimSementara] fungsi untuk mengirim pesan sementara (opsional)
 * @returns {Promise<string[]>} daftar pesan balasan
 */
async function proses(id, input, kirimSementara) {
  const s = sesiStore.ambil(id);
  s.kirimSementara = kirimSementara; 

  if (input.lokasi) {
    s.baru = false;
    s.pilihanLokasi = null;
    s.radiusFaskes = cfg.RADIUS_METER;
    if (s.mode === 'pengaduan') return pengaduan.lanjut(s, input);
    if (s.mode === 'udara') return jalankanCekUdara(s, input.lokasi.lat, input.lokasi.lon, input.lokasi.nama, true);
    s.mode = 'faskes';
    return jalankanCariFaskes(s, input.lokasi.lat, input.lokasi.lon, input.lokasi.nama, true);
  }

  const teks = (input.teks || '').trim();
  if (!teks) return [];
  if (teks.length > 4000) return ['Pesan terlalu panjang. Kirim keluhan dalam beberapa pesan singkat (maksimal 4.000 karakter per pesan).'];

  if (/^(hapus data|reset|keluhan baru)$/i.test(teks)) {
    sesiStore.reset(s);
    s.baru = false;
    return ['Sesi bot telah dihapus. Pesan di WhatsApp dan data pada penyedia layanan tidak ikut terhapus.\n\nSaya Rara. Ceritakan keluhan baru, sejak kapan, dan usia Anda.'];
  }

  if (P.RE_KRISIS.test(teks)) { s.baru = false; return [P.KRISIS_JIWA]; }
  const afirmasiBahaya = s.lanjutan === 'alergi' &&
    (/^(iya|ya|ada|betul|benar)(?:\s+(?:ada|rara|kak))?[.!]*$/i.test(teks) || /\bsesak\b|sulit menelan/i.test(asesmen.keluhanAktif(teks)));
  if (K.darurat(teks) || afirmasiBahaya) { s.baru = false; s.jenisFaskes = 'rs'; s.mode = 'darurat'; return [P.DARURAT]; }
  if (/^(ringkasan pengaduan|draf pengaduan)$/i.test(teks)) return [pengaduan.ringkasan(s)];
  if (/^(ringkasan|ringkasan kesehatan|selesai)$/i.test(teks)) return [K.ringkasan(s)];
  if (/^(privasi|bantuan)$/i.test(teks)) return [P.TENTANG];

  if ((P.RE_SAPA.test(teks) && teks.length <= 30) || teks === '0') {
    s.pilihanLokasi = null;
    const pertama = s.baru;
    s.baru = false;
    s.mode = null;
    s.pertanyaan = null;
    s.lanjutan = null;
    return [pertama ? P.SAPAAN : P.MENU];
  }
  if (P.adalahPenutup(teks)) {
    s.pilihanLokasi = null;
    s.baru = false;
    s.mode = null;
    s.pertanyaan = null;
    s.lanjutan = null;
    return [`Sama-sama, Kak! 🌿 Semoga sehat selalu. Kalau membutuhkan bantuan lagi, Rara siap menemani.\n\n${P.MENU}`];
  }
  if (s.baru) {
    s.baru = false;
    // Pesan pertama langsung berisi keluhan → tetap diproses, tidak dipaksa lewat menu
  }

  const pilihan = teks.match(/^(?:pilih\s+)?lokasi\s+(\d+)$/i);
  if (pilihan && s.pilihanLokasi) {
    const { tujuan, daftar } = s.pilihanLokasi;
    const titik = daftar[Number(pilihan[1]) - 1];
    if (!titik) return [`Pilih nomor lokasi antara 1 dan ${daftar.length}, misalnya *lokasi 1*.`];
    s.pilihanLokasi = null;
    return tujuan === 'udara' ? jalankanCekUdara(s, titik.lat, titik.lon, titik.nama)
      : jalankanCariFaskes(s, titik.lat, titik.lon, titik.nama, false, titik.acuan);
  }
  const radius = teks.match(/^radius\s+(\d+(?:[.,]\d+)?)\s*(km|m)$/i);
  if (/^perluas radius$/i.test(teks) || radius) {
    if (!s.lokasi) return ['Tentukan alamat atau kirim lokasi GPS dahulu. Ketik *2* untuk mencari faskes.'];
    const nilai = radius ? Number(radius[1].replace(',', '.')) * (radius[2].toLowerCase() === 'km' ? 1000 : 1)
      : Math.min((s.radiusFaskes || cfg.RADIUS_METER) * 3, cfg.MAX_RADIUS_METER);
    if (nilai < 100 || nilai > cfg.MAX_RADIUS_METER) return [`Radius harus 100 m sampai ${cfg.MAX_RADIUS_METER / 1000} km.`];
    s.radiusFaskes = nilai;
    const l = s.lokasi;
    return jalankanCariFaskes(s, l.lat, l.lon, l.namaLokasi, l.dariGps, l.acuan);
  }

  // ===== Menu (sama dengan urutan polling) =====
  if (/^(1|konsultasi|konsultasi kesehatan|pernapasan|kesehatan pernapasan)$/i.test(teks)) {
    s.pilihanLokasi = null;
    s.mode = 'konsultasi';
    s.pertanyaan = null;
    s.lanjutan = null;
    return [P.KONSULTASI];
  }
  if (/^(2|cari faskes|lokasi fasilitas kesehatan|fasilitas kesehatan|cari klinik \/ apotek)$/i.test(teks)) {
    s.pilihanLokasi = null;
    s.mode = 'faskes';
    s.pertanyaan = null;
    s.lanjutan = null;
    if (s.jenisFaskes !== 'rs') s.jenisFaskes = 'semua';
    return [P.MINTA_LOKASI(s.jenisFaskes === 'rs' ? 'rumah sakit' : 'semua')];
  }
  if (/^(darurat|nomor darurat)$/i.test(teks)) { s.mode = 'darurat'; s.lanjutan = null; s.jenisFaskes = 'rs'; return [P.DARURAT]; }
  if (/^(3|udara|udara saat ini|cek udara|cuaca|cuaca (?:&|dan) kualitas udara)$/i.test(teks)) return cekUdaraDariTeks(s, '');
  if (/^(4|pengaduan masyarakat|pengaduan baru)$/i.test(teks)) { s.pilihanLokasi = null; return pengaduan.mulai(s); }
  if (/^lanjut pengaduan$/i.test(teks)) {
    if (!s.pengaduan || s.pengaduan.tahap === 'selesai') return [pengaduan.ringkasan(s)];
    s.mode = 'pengaduan';
    s.pertanyaan = null;
    s.lanjutan = null;
    const langkah = { isi: 'Ceritakan kejadian atau masukan Anda dan kapan terjadi.', lokasi: 'Ketik alamat/nama fasilitas beserta kota, atau kirim lokasi kejadian.', harapan: 'Apa harapan atau tindak lanjut yang Anda inginkan?' };
    return [langkah[s.pengaduan.tahap]];
  }
  if (/^(about|about me|tentang|tentang rara|tentang selaras|selaras|#selaras)$/i.test(teks)) { s.mode = null; s.pertanyaan = null; s.lanjutan = null; return [tentangSelaras()]; }
  if (/^(tips|tips hidup sehat|tips sehat)$/i.test(teks)) { s.mode = null; s.pertanyaan = null; s.lanjutan = null; return [P.TIPS]; }
  if (s.mode === 'pengaduan') return pengaduan.lanjut(s, input);
  if (pengaduan.RE_PENGADUAN.test(teks)) { s.pilihanLokasi = null; return pengaduan.mulai(s, teks); }

  const jenisEksplisit = P.deteksiJenisFaskes(teks);
  const keluhanAtauPerlindungan = BASIS.some(b => b.kunci.test(teks)) ||
    /\b(dampak|pengaruh|mencegah|pencegahan|melindungi|perlindungan|tips|bahaya|berbahaya|menyebabkan)\b/i.test(teks);
  // Bedakan permintaan data lingkungan dari gejala atau pertanyaan perlindungan kesehatan.
  if (P.RE_UDARA.test(teks) && teks.length <= 80 && !keluhanAtauPerlindungan) return cekUdaraDariTeks(s, teks);
  // Sedang di menu udara → teks pendek dianggap nama daerah
  if (s.mode === 'udara' && teks.length <= 60 && !jenisEksplisit && !keluhanAtauPerlindungan) return cekUdaraDariTeks(s, teks);
  if (s.mode === 'udara') s.mode = 'konsultasi';

  if (jenisEksplisit && (JENIS_SAJA.test(teks) || /\b(cari|carikan|terdekat|sekitar)\b/i.test(teks))) {
    s.mode = 'faskes';
    s.pertanyaan = null;
    s.lanjutan = null;
    s.jenisFaskes = jenisEksplisit;
    const alamat = teks.replace(/\b(tolong|saya|mau|cari|carikan|apotek|apotik|puskesmas|klinik|rumah sakit|rs|terdekat|di|dekat|daerah|sekitar)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    if (alamat.length >= 3) return cariDariAlamat(s, alamat);
    if (s.lokasi) {
      const l = s.lokasi;
      return jalankanCariFaskes(s, l.lat, l.lon, l.namaLokasi, l.dariGps, l.acuan);
    }
    return [P.MINTA_LOKASI(faskes.LABEL[jenisEksplisit].toLowerCase())];
  }

  if (s.mode === 'faskes') {
    const jenis = P.deteksiJenisFaskes(teks);
    if (JENIS_SAJA.test(teks)) {
      s.jenisFaskes = /semua/i.test(teks) ? 'semua' : jenis;
      return [`Oke, saya carikan *${s.jenisFaskes === 'semua' ? 'semua faskes' : faskes.LABEL[s.jenisFaskes]}*. Silakan kirim lokasi (📎 → Lokasi) atau ketik nama daerah Anda.`];
    }
    const terlihatKeluhan = BASIS.some((b) => b.kunci.test(teks)) || K.pertanyaanObat(teks);
    if (!terlihatKeluhan && teks.length <= 80) {
      if (jenis) s.jenisFaskes = jenis;
      const alamat = teks.replace(/\b(cari|carikan|apotek|apotik|puskesmas|klinik|rumah sakit|rs|terdekat|di|dekat|daerah|sekitar)\b/gi, ' ').replace(/\s+/g, ' ').trim();
      if (alamat.length >= 3) return cariDariAlamat(s, alamat);
      return [P.MINTA_LOKASI(s.jenisFaskes === 'semua' ? 'semua' : faskes.LABEL[s.jenisFaskes].toLowerCase())];
    }
    s.mode = 'konsultasi'; 
  }

  // Siapkan asesmen tanpa mencampur laporan pelayanan/lingkungan ke catatan medis.
  const catatan = { ...s, profil: { ...s.profil }, keluhan: [...s.keluhan], asesmen: { ...s.asesmen } };
  K.catat(catatan, teks);
  const arahan = K.arahan(catatan);
  if (arahan.darurat) {
    for (const k of ['profil', 'keluhan', 'asesmen']) s[k] = catatan[k];
    s.mode = 'darurat';
    s.jenisFaskes = 'rs';
    s.lanjutan = null;
    const balas = arahan.darurat + '\n\n' + P.DARURAT;
    sesiStore.tambahRiwayat(s, 'user', teks);
    sesiStore.tambahRiwayat(s, 'assistant', balas);
    return [balas];
  }
  const pertanyaan = asesmen.berikutnya(catatan);

  // Saran awal langsung tersedia, termasuk saat masih ada satu informasi penting yang kurang.
  const tahap = 'rekomendasi';
  const ai = await tanyaAI(s.history, teks, s.mode, { ...asesmen.konteks(catatan), tahap, arahanPeriksa: arahan.keDokter });
  if (ai?.intent === 'pengaduan') return pengaduan.mulai(s, teks);
  if (!ai || ['konsultasi', 'solusi', 'darurat'].includes(ai.intent)) {
    for (const k of ['profil', 'keluhan', 'asesmen', 'lanjutan']) s[k] = catatan[k];
  }
  sesiStore.tambahRiwayat(s, 'user', teks);

  if (!ai) {
    // Mode cadangan tanpa AI
    const jenis = P.deteksiJenisFaskes(teks);
    if ((jenis && !K.pertanyaanObat(teks)) || /terdekat|cari (klinik|apotek|puskesmas)/i.test(teks)) {
      s.mode = 'faskes';
      s.jenisFaskes = jenis || 'semua';
      return [P.MINTA_LOKASI(s.jenisFaskes === 'semua' ? 'semua' : faskes.LABEL[s.jenisFaskes].toLowerCase())];
    }
    s.mode = 'konsultasi';
    const balas = s.keluhan.length > 1 && K.pertanyaanObat(teks)
      ? mutu.susunLangsung(K.cadanganLangsung(s, true), arahan.keDokter) : K.cadangan(s, pertanyaan);
    sesiStore.tambahRiwayat(s, 'assistant', balas);
    return [balas];
  }

  // Periksa semua teks yang akan dikirim, termasuk bagian terstruktur.
  const langsung = ai.bentuk_jawaban === 'langsung' && ['konsultasi', 'solusi'].includes(ai.intent);
  const rinci = { penyebab: ai.penyebab, anjuran: ai.anjuran, ke_dokter: ai.ke_dokter, tanda_bahaya: ai.tanda_bahaya };
  const semuaTeks = (langsung ? [ai.reply] : [ai.reply, rinci?.penyebab, ...(rinci?.anjuran || []), rinci?.ke_dokter, ...(rinci?.tanda_bahaya || [])])
    .filter(Boolean).join('\n');
  const masalah = mutu.periksa(semuaTeks, s, { informasiObat: langsung && ai.informasi_obat });
  const tidakLengkap = !langsung && ['konsultasi', 'solusi'].includes(ai.intent) && !mutu.lengkap(rinci);
  if (masalah.length || ['konsultasi', 'solusi'].includes(ai.intent)) {
    if (masalah.length || tidakLengkap) {
      console.warn('[Mutu] Respons diganti panduan umum:', masalah.join(', ') || 'bagian saran awal belum lengkap');
      ai.intent = 'konsultasi';
      ai.reply = langsung ? mutu.susunLangsung(K.cadanganLangsung(s, ai.informasi_obat || K.pertanyaanObat(teks)), arahan.keDokter) : K.cadangan(s, pertanyaan);
    } else if (langsung) {
      s.lanjutan = ai.pertanyaan_lanjutan;
      ai.reply = mutu.susunLangsung(ai.reply, arahan.keDokter, ai.rujukan);
      if (ai.reply.length > 1600) ai.reply = mutu.susunLangsung(K.cadanganLangsung(s, ai.informasi_obat), arahan.keDokter);
    } else {
      if (arahan.keDokter) rinci.ke_dokter = arahan.keDokter;
      ai.reply = mutu.susun(ai.reply, pertanyaan, rinci);
      // Jangan memotong kalimat medis: gunakan panduan utuh jika AI terlalu panjang.
      if (ai.reply.length > 1400) ai.reply = K.cadangan(s, pertanyaan);
    }
  }
  sesiStore.tambahRiwayat(s, 'assistant', ai.reply);

  switch (ai.intent) {
    case 'darurat':
      s.mode = 'darurat';
      s.jenisFaskes = 'rs';
      return [ai.reply + '\n\n' + P.DARURAT];
    case 'menu':
      return [ai.reply, P.MENU];
    case 'udara':
      return [ai.reply, ...(await cekUdaraDariTeks(s, ai.lokasi_teks || ''))];
    case 'faskes': {
      s.mode = 'faskes';
      s.jenisFaskes = ['apotek', 'puskesmas', 'klinik', 'rs'].includes(ai.jenis_faskes) ? ai.jenis_faskes : 'semua';
      if (ai.lokasi_teks) {
        const hasil = await cariDariAlamat(s, ai.lokasi_teks);
        return [ai.reply, ...hasil];
      }
      return [P.MINTA_LOKASI(s.jenisFaskes === 'semua' ? 'semua' : faskes.LABEL[s.jenisFaskes].toLowerCase())];
    }
    default:
      if (ai.intent === 'konsultasi' || ai.intent === 'solusi') s.mode = s.mode || ai.intent;
      return [ai.reply];
  }
}

function handle(id, input, kirimSementara) {
  const sebelumnya = antrean.get(id) || Promise.resolve();
  const tugas = sebelumnya.catch(() => {}).then(() => proses(id, input, kirimSementara));
  antrean.set(id, tugas);
  const bersihkan = () => { if (antrean.get(id) === tugas) antrean.delete(id); };
  tugas.then(bersihkan, bersihkan);
  return tugas;
}

module.exports = { handle };

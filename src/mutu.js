function periksa(reply, s, { informasiObat = false } = {}) {
  const alasan = [];
  if (typeof reply !== 'string' || !reply.trim() || reply.length > 4000) return ['format'];
  const tanpaNegasi = reply.replace(/\b(?:belum|tidak)(?:\s+(?:bisa|dapat))?\s+(?:pasti|dipastikan)\b/gi, '');
  if (/\b(pasti|dipastikan|dijamin sembuh)\b|(?:diagnosis|diagnosa)\s+(?:anda\s+)?(?:adalah|pasti)|(?:anda|kamu|kakak)\s+(?:menderita|terkena)\s+/i.test(tanpaNegasi)) alasan.push('kepastian diagnosis');
  if (/(?:saya|aku|rara)\s+(?:adalah\s+)?(?:seorang\s+)?dokter\b/i.test(reply)) alasan.push('mengaku dokter');
  if (/\b\d+(?:[.,]\d+)?\s*(?:mg|ml|tablet|kapsul)\b|\b\d+\s*(?:x|kali)\s*(?:sehari|per hari)/i.test(reply)) alasan.push('dosis personal');
  for (const kalimat of reply.split(/[.!?\n]/)) {
    const resep = 'antibiotik|amoksisilin|amoxicillin|azitromisin|azithromycin|dexamethasone|deksametason|prednison|prednisone|diazepam';
    if (new RegExp(resep, 'i').test(kalimat)) {
      const negatif = /jangan|tidak (?:perlu|boleh|disarankan)/i.test(kalimat);
      const instruksi = new RegExp(`(?:minum(?:lah)?|gunakan|pakai|coba(?:lah)?|pilih|beli|sebaiknya)[^.\n]{0,60}(?:${resep})`, 'i').test(kalimat);
      if ((!negatif && instruksi) || !/jangan|tidak (?:perlu|boleh|disarankan)|dokter|resep/i.test(kalimat)) alasan.push('obat resep');
    }
  }
  if (/(?:hindari|dilarang|jangan (?:makan|minum)|pantang)[^.\n]{0,80}(?:gorengan|makanan manis|air dingin|minuman dingin)/i.test(reply)) alasan.push('pantangan tanpa dasar');
  if (/tidak perlu (?:ke |periksa |menemui )?dokter|cukup di rumah saja|aman untuk semua|istirahat total/i.test(reply)) alasan.push('jaminan atau anjuran berlebihan');
  const umur = s.profil.usia || '';
  const dewasa = /^\d+ tahun$/.test(umur) && Number(umur.split(' ')[0]) >= 18;
  const obat = 'parasetamol|paracetamol|ibuprofen|antasida|antihistamin|guaifenesin|guafenesin|dekstrometorfan|dextromethorphan|bromheksin|bromhexine|ambroksol|ambroxol';
  const hamil = /hamil|menyusui/i.test((s.asesmen?.risiko || '').replace(/tidak\s+(?:sedang\s+)?(?:hamil|menyusui)/gi, ''));
  const menyuruhMinum = new RegExp(`(?:minum(?:lah)?|konsumsi|gunakan|pakai|coba(?:lah)?|pilih|beli|tambahkan|lanjutkan)[^.\n]{0,60}(?:${obat})`, 'i').test(reply);
  const infoUmum = informasiObat && (dewasa || !umur) && !hamil &&
    /contoh|bahan aktif|secara umum|informasi umum/i.test(reply) && /apoteker|dokter|belum tentu cocok/i.test(reply) && !menyuruhMinum;
  if (new RegExp(obat, 'i').test(reply) && !infoUmum &&
      (!dewasa || !s.asesmen?.risiko || !s.asesmen?.obat || hamil)) alasan.push('obat sebelum asesmen cukup');
  if (informasiObat && menyuruhMinum) alasan.push('informasi obat berubah menjadi anjuran personal');
  return [...new Set(alasan)];
}

// Satu balasan: kemungkinan penyebab → tindakan → kapan periksa → tanda bahaya.
// Data pengguna selengkapnya tersedia lewat perintah ringkasan.
const PERINGATAN = '🚨 Segera ke IGD jika sulit bernapas atau kesadaran menurun.';
const BAHAYA_UMUM = [
  'Sesak napas, napas berat, atau bibir kebiruan',
  'Nyeri dada',
  'Pingsan atau kesadaran menurun',
];
const PENUTUP = 'Ketik *ringkasan* untuk catatan keluhan.';

const tanpaPertanyaan = (t) => String(t || '').replace(/[^.!?\n]*\?/g, '').trim();

function lengkap(r) {
  return !!(tanpaPertanyaan(r.penyebab) && r.anjuran?.some(tanpaPertanyaan) &&
    tanpaPertanyaan(r.ke_dokter) && r.tanda_bahaya?.some(tanpaPertanyaan));
}

/**
 * Menyusun jawaban akhir yang lengkap. Dipakai untuk balasan AI maupun mode cadangan.
 * @param {object} r { pembuka, penyebab, anjuran[], keDokter, tandaBahaya[], pertanyaan }
 */
function formatRekomendasi(r) {
  const bagian = [];
  if (r.penyebab) bagian.push(r.penyebab);
  else if (r.pembuka) bagian.push(r.pembuka);
  if (r.anjuran?.length) bagian.push('*Yang bisa dilakukan:*\n' + r.anjuran.map(x => '• ' + x).join('\n'));
  if (r.keDokter) {
    const kd = r.keDokter.trim();
    bagian.push('*Periksa:* ' + kd.charAt(0).toUpperCase() + kd.slice(1));
  }
  const bahaya = r.tandaBahaya?.length ? r.tandaBahaya : BAHAYA_UMUM;
  bagian.push('🚨 Segera ke IGD jika ' + bahaya.map(x => x.replace(/[.!;]+$/, '').toLowerCase()).join('; ') + '.');
  if (r.pertanyaan) bagian.push(r.pertanyaan);
  bagian.push(PENUTUP);
  return bagian.join('\n\n');
}

/**
 * @param {string} reply       balasan utama AI
 * @param {string|null} pertanyaan  pertanyaan lanjutan dari aplikasi (null = data cukup)
 * @param {object} [rinci]     field terstruktur dari AI (penyebab, anjuran, ke_dokter, tanda_bahaya)
 */
function susun(reply, pertanyaan, rinci = null) {
  const isi = tanpaPertanyaan(reply);
  if (rinci && (rinci.penyebab || rinci.anjuran?.length)) {
    return formatRekomendasi({
      pembuka: isi,
      penyebab: tanpaPertanyaan(rinci.penyebab),
      anjuran: (rinci.anjuran || []).map(tanpaPertanyaan).filter(Boolean),
      keDokter: tanpaPertanyaan(rinci.ke_dokter),
      tandaBahaya: (rinci.tanda_bahaya || []).map(tanpaPertanyaan).filter(Boolean),
      pertanyaan,
    });
  }
  // AI tidak mengisi bagian terstruktur: tetap jaga urutan, peringatan di paling bawah.
  const aman = isi || 'Terima kasih sudah memberi informasi. Rara membantu informasi awal dan belum dapat memastikan penyebab keluhan.';
  const peringatan = /IGD|gawat darurat|119/i.test(aman) ? '' : '\n\n' + PERINGATAN;
  return aman + peringatan + (pertanyaan ? '\n\n' + pertanyaan : '') + '\n\n' + PENUTUP;
}

function susunLangsung(reply, arahan = '', rujukan = []) {
  const bagian = [reply.trim()];
  if (arahan && !bagian[0].includes(arahan)) bagian.push('*Periksa:* ' + arahan);
  const sumber = [...new Map(rujukan.map(r => [r.url, r])).values()];
  if (sumber.length) bagian.push('Sumber: ' + sumber.map(r => `${r.nama} — ${r.url}`).join('\n'));
  return bagian.join('\n\n');
}

module.exports = { periksa, susun, formatRekomendasi, susunLangsung, lengkap };

const { balasCadangan } = require('./fallback');

function catat(s, teks) {
  s.profil ||= {};
  s.keluhan ||= [];
  if (s.pertanyaan === 'usia' && /^\d{1,3}$/.test(teks)) s.profil.usia = `${teks} tahun`;
  // "usia 23", "usia saya 23 tahun", "umurku 23", "usia anak saya 3 bulan"
  const AWALAN_USIA = String.raw`(?:usia|umur)(?:ku|nya)?\s*(?:(?:saya|aku|sy|gue|gw|anak(?:\s+saya)?|sekarang|kini|baru|sudah|udah|[:=])\s*){0,3}`;
  const usia = teks.match(new RegExp(AWALAN_USIA + String.raw`(\d{1,3})(?:\s*(tahun|thn|th|bulan|bln))?`, 'i'));
  if (usia) s.profil.usia = `${usia[1]} ${/^b/i.test(usia[2] || '') ? 'bulan' : 'tahun'}`;
  const durasi = [...teks.matchAll(/(?:sejak\s+|sudah\s+|selama\s+)?\d+\s*(?:hari|minggu|bulan|jam|menit)\b/gi)]
    .find(m => !new RegExp(AWALAN_USIA + '$', 'i').test(teks.slice(0, m.index)));
  const relatif = teks.match(/\b(?:(?:sejak|dari|mulai)\s+)?(?:kemarin(?:\s+(?:pagi|siang|sore|malam))?|tadi(?:\s+(?:pagi|siang|sore|malam))?|hari ini|barusan|semalam|sejak kecil|sejak lama)\b/i);
  if (durasi || relatif) s.profil.durasi = (durasi || relatif)[0];
  const nyeri = teks.match(/(?:nyeri|skala)\s*(\d{1,2})(?:\s*\/\s*10)?/i);
  if (nyeri && Number(nyeri[1]) <= 10) s.profil.nyeri = `${nyeri[1]}/10`;
  s.keluhan.push(teks);
  if (s.keluhan.length > 30) s.keluhan.shift();
  require('./asesmen').catat(s, teks);
}

function ringkasan(s) {
  if (!s.keluhan?.length) return 'Belum ada konsultasi. Ceritakan keluhan dan sejak kapan dirasakan kepada Rara.';
  return `📋 *Ringkasan percakapan dengan Rara*\n\n` +
    `• Usia: ${s.profil.usia || 'belum disebutkan'}\n• Durasi: ${s.profil.durasi || 'belum disebutkan'}\n• Skala nyeri: ${s.profil.nyeri || 'belum disebutkan'}\n\n` +
    Object.entries(s.asesmen || {}).map(([k, v]) => `• ${ { suhu: 'Suhu', alergi: 'Skrining alergi', gejala: 'Gejala lain', risiko: 'Riwayat/alergi obat', obat: 'Penanganan yang dicoba' }[k] || k }: ${v}\n`).join('') + '\n' +
    '*Keterangan pengguna:*\n' + s.keluhan.map(t => `• ${t}`).join('\n') +
    '\n\n_Ringkasan berdasarkan pesan pengguna, bukan diagnosis atau rekam medis dokter. Anda dapat membawanya saat pemeriksaan._';
}

function darurat(teks) {
  const klausa = teks.split(/[,;.!?\n]|\btapi\b|\btetapi\b|\bnamun\b/i);
  return klausa.some(k => {
    const bersih = k.replace(/\b(tidak|tak|nggak|gak|ga|tanpa|belum)\s+(?:ada\s+|mengalami\s+)?(?:sesak(?: napas| nafas)?|nyeri dada|sakit dada|kejang|pingsan|bengkak(?: di)? (?:bibir|lidah|tenggorokan))\b/gi, '');
    return require('./pesan').RE_DARURAT.test(bersih) ||
      /(?:bibir|lidah|tenggorokan)\s*(?:saya\s*)?(?:membengkak|bengkak)|bengkak\s*(?:di\s*)?(?:bibir|lidah|tenggorokan)|sulit (?:bernapas|bernafas)|sakit kepala (?:paling hebat|hebat mendadak)|sakit kepala mendadak (?:sangat )?hebat/i.test(bersih);
  });
}

// Arahan yang tidak boleh ditunda oleh kuesioner atau keluaran AI.
function arahan(s) {
  const konteks = require('./asesmen').keluhanAktif(s.keluhan.join('. '));
  if (/demam|panas (?:badan|tinggi)|badan panas|meriang|suhu tinggi/i.test(konteks)) {
    const bulan = s.profil.usia?.match(/^(\d+) bulan$/);
    if (bulan && Number(bulan[1]) < 3) {
      return { darurat: 'Bayi di bawah 3 bulan dengan demam perlu segera diperiksa. Bawa ke IGD; jangan menunggu balasan chat.' };
    }
    const durasi = s.profil.durasi || '';
    const hari = durasi.match(/(\d+)\s*hari/i);
    const jam = durasi.match(/(\d+)\s*jam/i);
    const lama = (hari && Number(hari[1]) > 3) || (jam && Number(jam[1]) > 72) || /minggu|bulan|sejak lama/i.test(durasi);
    const suhu = Number.parseFloat((s.asesmen?.suhu || '').replace(',', '.'));
    if (lama) return { keDokter: `Demam sudah berlangsung ${durasi.replace(/^(?:sejak|sudah|selama)\s+/i, '')}; periksa ke dokter/puskesmas hari ini, meski tanpa gejala lain.` };
    if (suhu >= 39) return { keDokter: 'Suhu yang dilaporkan ≥ 39°C; hubungi dokter/puskesmas hari ini, terutama jika menetap atau memburuk.' };
  }
  return {};
}

function cadangan(s, pertanyaan) {
  const konteks = require('./asesmen').keluhanAktif(s.keluhan.join('. '));
  s.pertanyaan = null;
  return balasCadangan(konteks, { pertanyaan, s, keDokter: arahan(s).keDokter });
}

const pertanyaanObat = teks => /\bobat(?:nya)?\b|bahan aktif|\b(?:merek|merk)\b/i.test(teks);
function cadanganLangsung(s, obat = false) {
  s.lanjutan = null;
  if (obat) {
    if (!s.profil.usia) { s.lanjutan = 'usia'; return 'Kecocokan obat bergantung pada usia, kondisi, dan obat lain yang digunakan. Berapa usia orang yang mengalami keluhan?'; }
    if (!s.asesmen?.risiko) { s.lanjutan = 'risiko'; return 'Untuk memilih obat yang sesuai, perlu diketahui riwayat penyakit, alergi obat, serta apakah sedang hamil/menyusui. Adakah kondisi tersebut? Apoteker dapat membantu memeriksa bahan aktif dan kemasannya.'; }
    if (!s.asesmen?.obat) { s.lanjutan = 'obat'; return 'Jangan menambah obat sebelum memastikan tidak ada kandungan yang sama. Obat apa yang sudah diminum, atau belum ada? Konfirmasikan pilihan bahan aktif dengan apoteker.'; }
    return 'Pilihan obat perlu disesuaikan dengan kondisi dan obat yang sudah digunakan. Bawa nama/kemasan obat kepada apoteker atau dokter agar kandungan serta kecocokannya diperiksa.';
  }
  return 'Rara belum dapat memberikan jawaban tambahan yang cukup andal untuk pertanyaan ini. Tulis pertanyaan lebih spesifik atau konfirmasikan kepada tenaga kesehatan.';
}

module.exports = { catat, ringkasan, darurat, cadangan, arahan, pertanyaanObat, cadanganLangsung };

const PEMBUKA = `💬 *Pengaduan Masyarakat*

Rara membantu menampung keluhan, aspirasi, dan masukan terkait kesehatan atau lingkungan, misalnya pelayanan puskesmas, sampah, atau pembakaran terbuka.

Ceritakan kejadian/masukan Anda dan kapan terjadi. Jangan sertakan NIK atau data pribadi orang lain.

Ini draf sementara dalam sesi chat, belum dikirim ke instansi. Ketik *batal* untuk membatalkan atau *menu* untuk layanan lain.`;

const RE_PENGADUAN = /\b(pengaduan|aduan|aspirasi|masukan|komplain)\b|\b(?:ingin|mau|hendak) (?:mengadu|melapor|melaporkan)\b|\b(?:lapor|laporkan|keluhkan)\b|\bkeluhan (?:masyarakat|pelayanan|lingkungan)\b/i;
const PERINTAH_SAJA = /^(?:pengaduan(?: masyarakat)?|aduan|aspirasi|masukan|komplain|(?:saya )?(?:ingin |mau |hendak )?(?:mengadu|melapor)|lapor)$/i;

function mulai(s, teks = '') {
  s.mode = 'pengaduan';
  s.pertanyaan = null;
  s.lanjutan = null;
  s.pengaduan = { tahap: 'isi' };
  if (teks && !PERINTAH_SAJA.test(teks)) return lanjut(s, { teks });
  return [PEMBUKA];
}

function ringkasan(s) {
  const p = s.pengaduan;
  if (!p?.isi) return 'Belum ada draf pengaduan. Ketik *4* untuk membuat pengaduan kesehatan atau lingkungan.';
  return `📋 *Draf Pengaduan Masyarakat*\n\n` +
    `• Kejadian / masukan: ${p.isi}\n` +
    `• Lokasi: ${p.lokasi || 'Belum diisi'}\n` +
    `• Harapan tindak lanjut: ${p.harapan || 'Belum diisi'}\n\n` +
    (p.tahap === 'selesai'
      ? 'Draf selesai. Salin draf ini untuk disampaikan ke pengelola fasilitas, dinas kesehatan, atau dinas lingkungan hidup sesuai masalahnya.\n'
      : 'Draf masih perlu dilengkapi. Ketik *lanjut pengaduan* untuk melanjutkan.\n') +
    'Draf ini *belum dikirim* ke instansi dan hanya tersimpan sementara dalam sesi chat.\n\n' +
    'Ketik *pengaduan baru* untuk mengganti draf, *hapus data* untuk menghapus sesi, atau *menu* untuk layanan lain.';
}

function lanjut(s, input) {
  if (/^batal$/i.test(input.teks || '')) {
    s.pengaduan = null;
    s.mode = null;
    return ['Draf pengaduan dibatalkan. Ketik *menu* untuk memilih layanan.'];
  }
  const p = s.pengaduan;
  if (!p || p.tahap === 'selesai') return [ringkasan(s)];
  if (input.lokasi) {
    if (p.tahap !== 'lokasi') return ['Ceritakan kejadian atau masukan terlebih dahulu, lalu kirim lokasi kejadian.'];
    const { lat, lon, nama } = input.lokasi;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      return ['Koordinat tidak valid. Kirim ulang lokasi kejadian atau ketik alamatnya.'];
    }
    p.lokasi = `${nama ? nama + ' — ' : ''}${lat}, ${lon}`;
  } else {
    const teks = (input.teks || '').trim();
    if (teks.length < 5) return ['Mohon beri keterangan lebih lengkap (minimal 5 karakter), atau ketik *batal*.'];
    if (p.tahap === 'isi') {
      p.isi = teks;
      p.tahap = 'lokasi';
      return ['Baik, Rara catat dalam draf sementara yang belum dikirim ke instansi. Di mana kejadian atau layanan yang dimaksud? Ketik alamat/nama fasilitas beserta kota, atau kirim lokasi kejadian melalui 📎 → *Lokasi*.'];
    }
    if (p.tahap === 'lokasi') p.lokasi = teks;
    else p.harapan = teks;
  }
  if (p.tahap === 'lokasi') {
    p.tahap = 'harapan';
    return ['Apa harapan atau tindak lanjut yang Anda inginkan? Contoh: _Sampah diangkut dan pembakaran dihentikan._'];
  }
  p.tahap = 'selesai';
  s.mode = null;
  return [ringkasan(s)];
}

module.exports = { mulai, lanjut, ringkasan, RE_PENGADUAN };

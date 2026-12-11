const fs = require('node:fs');
const path = require('node:path');

// Materi terkurasi dapat diperbarui tanpa mengubah JavaScript atau melatih model.
// Tidak menyimpan percakapan dan tidak mengambil isi URL secara otomatis.
function ambilReferensi(pesan, catatan = {}, file = path.join(__dirname, '../konten/pengetahuan.json')) {
  try {
    if (fs.statSync(file).size > 65536) return [];
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(data)) return [];
    const terbaru = String(pesan).toLowerCase();
    const konteks = JSON.stringify(catatan.keluhanUtama || []).toLowerCase();
    return data.slice(0, 50).filter(item => /^[a-z0-9-]{1,64}$/.test(item.id) &&
      typeof item.isi === 'string' && typeof item.judul === 'string' && Array.isArray(item.kataKunci) &&
      Array.isArray(item.sumber) && item.sumber.some(s => typeof s.nama === 'string' && /^https:\/\//.test(s.url)))
      .map(item => ({ item, nilai: item.kataKunci.reduce((n, kata) => typeof kata === 'string'
        ? n + (terbaru.includes(kata.toLowerCase()) ? 3 : konteks.includes(kata.toLowerCase()) ? 1 : 0) : n, 0) }))
      .filter(x => x.nilai > 0).sort((a, b) => b.nilai - a.nilai).slice(0, 2)
      .map(({ item }) => ({ id: item.id, judul: item.judul.slice(0, 120), isi: item.isi.slice(0, 1600),
        sumber: item.sumber.filter(s => typeof s.nama === 'string' && /^https:\/\//.test(s.url)).slice(0, 2) }));
  } catch { return []; }
}

module.exports = { ambilReferensi };

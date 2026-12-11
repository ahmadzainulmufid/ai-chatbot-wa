const test = require('node:test');
const assert = require('node:assert');
const { susun, formatRekomendasi } = require('../src/mutu');

test('informasi yang kurang tidak menunda saran dan tanda bahaya', () => {
  const hasil = susun('Berikut saran awal.', 'Keluhan mulai sejak kapan?', {
    penyebab: 'Batuk bisa berkaitan dengan infeksi virus.',
    anjuran: ['Istirahat cukup'], ke_dokter: 'Hubungi dokter jika memburuk.', tanda_bahaya: ['Sesak napas'],
  });
  assert.match(hasil, /^Batuk bisa/);
  assert.match(hasil, /Istirahat cukup[\s\S]*Periksa:[\s\S]*IGD[\s\S]*Keluhan mulai sejak kapan\?/);
  assert.equal((hasil.match(/\?/g) || []).length, 1);
});

test('saat informasi cukup tanpa bagian terstruktur: peringatan IGD tetap di bawah', () => {
  const hasil = susun('Kemungkinan infeksi saluran napas ringan.\n\n• Perbanyak istirahat', null);
  const posAnjuran = hasil.indexOf('Perbanyak istirahat');
  const posIGD = hasil.indexOf('Segera ke IGD');
  assert.ok(posAnjuran >= 0 && posIGD > posAnjuran, 'peringatan IGD harus setelah anjuran');
  assert.match(hasil, /ringkasan/);
});

test('peringatan tidak diulang bila AI sudah menyebut IGD', () => {
  const hasil = susun('Bila sesak, segera ke IGD.', null);
  assert.strictEqual(hasil.match(/IGD/g).length, 1);
});

test('pertanyaan buatan AI dibuang agar pertanyaan dipilih aplikasi', () => {
  const hasil = susun('Baik. Sudah berapa lama?', 'Berapa suhu terakhir?');
  assert.match(hasil, /^Baik\./);
  assert.doesNotMatch(hasil, /Sudah berapa lama/);
  assert.match(hasil, /Berapa suhu terakhir\?/);
  assert.equal((hasil.match(/\?/g) || []).length, 1);
});

test('jawaban terstruktur ringkas tanpa mengulang data keluhan atau pembuka', () => {
  const s = { profil: { usia: '22 tahun', durasi: 'sejak 4 hari' }, asesmen: { obat: 'baru minum paracetamol' } };
  const hasil = susun('Terima kasih sudah bercerita. Sudah minum apa?', null, {
    penyebab: 'Kemungkinan infeksi virus saluran napas atas.',
    anjuran: ['Minum air hangat', 'Istirahat cukup'],
    ke_dokter: 'bila tidak membaik dalam 3 hari',
    tanda_bahaya: ['Sesak napas', 'Batuk berdarah'],
  }, s);
  const urutan = ['Kemungkinan infeksi', 'Yang bisa dilakukan:', 'Periksa:', 'Segera ke IGD', 'ringkasan'];
  const posisi = urutan.map(k => hasil.indexOf(k));
  assert.ok(posisi.every(p => p >= 0), 'semua bagian ada: ' + JSON.stringify(posisi));
  assert.deepStrictEqual([...posisi].sort((a, b) => a - b), posisi, 'urutan bagian benar');
  assert.doesNotMatch(hasil, /\?/, 'tidak ada pertanyaan tersisa');
  assert.match(hasil, /Periksa:\* Bila tidak membaik/);
  assert.doesNotMatch(hasil, /Data keluhan|22 tahun|Terima kasih|Sudah minum/);
  assert.ok(hasil.length < 650);
});

test('tanda bahaya umum dipakai bila AI tidak memberi daftar spesifik', () => {
  const hasil = formatRekomendasi({ penyebab: 'Kemungkinan kelelahan.', anjuran: ['Istirahat'] });
  assert.match(hasil, /Segera ke IGD[\s\S]*sesak napas/i);
});

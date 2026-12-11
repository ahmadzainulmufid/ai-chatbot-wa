const { test } = require('node:test');
const assert = require('node:assert/strict');
const cfg = require('../src/config');
cfg.GEMINI_API_KEY = ''; cfg.ANTHROPIC_API_KEY = '';
const { handle } = require('../src/handler');
const store = require('../src/session');
const { periksa } = require('../src/mutu');

function satuBalasan(hasil) {
  assert.equal(hasil.length, 1);
  const teks = hasil[0];
  assert.match(teks, /Yang bisa dilakukan:[\s\S]*Periksa:[\s\S]*IGD/);
  assert.doesNotMatch(teks, /Data keluhan|layanan AI|API|HTTP|booking|resep, booking/);
  assert.ok(teks.length <= 1400, `Balasan terlalu panjang: ${teks.length}`);
  return teks;
}

async function denganAI(jawaban, kerja) {
  const lama = global.fetch;
  cfg.GEMINI_API_KEY = 'dummy-test-key';
  const permintaan = [];
  global.fetch = async (_, opsi) => {
    permintaan.push(JSON.parse(opsi.body));
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(jawaban) }] } }] }) };
  };
  try { await kerja(permintaan); }
  finally { global.fetch = lama; cfg.GEMINI_API_KEY = ''; }
}

const jawabanAI = {
  intent: 'konsultasi', reply: 'Berikut saran awal.',
  penyebab: 'Batuk dan pilek kemungkinan berkaitan dengan infeksi virus. Penyebabnya belum dapat dipastikan tanpa pemeriksaan.',
  anjuran: ['Istirahat cukup', 'Cukupi cairan', 'Hindari asap rokok'],
  ke_dokter: 'Periksa jika gejala memburuk atau tidak membaik setelah 10 hari.',
  tanda_bahaya: ['Sesak napas', 'Bibir kebiruan', 'Nyeri dada'],
};

test('contoh gambar: panas tinggi empat hari langsung mendapat saran dan periksa hari ini', async () => {
  const id = 'ringkas-demam-gambar';
  const teks = satuBalasan(await handle(id, { teks: 'panas tinggi sejak 4 hari. usia 25 tahun' }));
  assert.match(teks, /Demam[\s\S]*infeksi/);
  assert.match(teks, /Periksa:\*.*4 hari.*hari ini/);
  assert.doesNotMatch(teks, /\?|ada gejala lain|Ada riwayat|penanganan apa/);
  assert.equal(store.ambil(id).lanjutan, null);
  const lanjut = satuBalasan(await handle(id, { teks: 'gak ada gejala lain, solusi untuk saya apa' }));
  assert.match(lanjut, /hari ini/);
  assert.doesNotMatch(lanjut, /\?/);
});

test('contoh gambar: batuk pilek mendapat kemungkinan penyebab dan langkah praktis dalam satu pesan', async () => {
  const teks = satuBalasan(await handle('ringkas-batuk-gambar', {
    teks: 'batuk pilek, hidung mampet sejak 4 hari, usia 23 tahun',
  }));
  assert.match(teks, /Batuk dan pilek.*virus/);
  assert.match(teks, /cairan|minum/);
  assert.match(teks, /saline/);
  assert.doesNotMatch(teks, /\?|riwayat penyakit atau alergi obat|Data keluhan|pasti terkena/);
  assert.ok(teks.split(/\s+/).length < 150);
});

test('usia yang belum ada hanya ditanyakan sekali dan tidak menahan saran awal', async () => {
  const id = 'ringkas-usia-kurang';
  const teks = satuBalasan(await handle(id, { teks: 'batuk dan pilek sejak 2 hari' }));
  assert.match(teks, /Yang bisa dilakukan:[\s\S]*Berapa usia/);
  assert.equal((teks.match(/\?/g) || []).length, 1);
  const lanjut = satuBalasan(await handle(id, { teks: 'usia 25 tahun' }));
  assert.doesNotMatch(lanjut, /\?/);
  assert.equal(store.ambil(id).profil.usia, '25 tahun');
});

test('durasi yang belum ada tidak menunda saran; jawaban berikutnya memperbarui urgensi', async () => {
  const id = 'ringkas-durasi-kurang';
  const teks = satuBalasan(await handle(id, { teks: 'demam, usia 25 tahun' }));
  assert.match(teks, /Yang bisa dilakukan:[\s\S]*mulai sejak kapan\?/);
  const lanjut = satuBalasan(await handle(id, { teks: 'sejak 4 hari' }));
  assert.match(lanjut, /hari ini/);
  assert.doesNotMatch(lanjut, /\?/);
});

test('keluhan di luar basis lokal tidak diberi nama penyakit karangan', async () => {
  const teks = satuBalasan(await handle('ringkas-belum-dikenal', { teks: 'telinga berdengung sejak 2 hari, usia 25 tahun' }));
  assert.match(teks, /belum dapat dinilai/);
  assert.doesNotMatch(teks, /infeksi virus|maag|migrain/);
});

test('saran anak dan kehamilan tidak memakai obat atau anjuran dewasa', async () => {
  const anak = satuBalasan(await handle('ringkas-anak', { teks: 'batuk dan pilek sejak 2 hari, usia 6 bulan' }));
  assert.match(anak, /ASI\/susu/);
  assert.match(anak, /Jangan berikan obat dewasa/);
  assert.doesNotMatch(anak, /madu|parasetamol|paracetamol|ibuprofen/i);
  const hamil = satuBalasan(await handle('ringkas-hamil', { teks: 'batuk sejak 2 hari, usia 25, sedang hamil' }));
  assert.match(hamil, /kesesuaiannya untuk kehamilan/);
  assert.match(hamil, /Konsultasikan lebih awal/);
});

test('demam bayi di bawah tiga bulan diarahkan segera tanpa menunggu AI atau kuesioner', async () => {
  await denganAI(jawabanAI, async permintaan => {
    const hasil = await handle('ringkas-bayi-darurat', { teks: 'bayi demam suhu 38,5 usia 2 bulan' });
    assert.equal(hasil.length, 1);
    assert.match(hasil[0], /Bayi di bawah 3 bulan[\s\S]*IGD/);
    assert.doesNotMatch(hasil[0], /mulai sejak kapan|\?/);
    assert.equal(permintaan.length, 0);
  });
});

test('AI terstruktur dipakai sejak balasan pertama tanpa mengulang perkenalan atau data', async () => {
  await denganAI(jawabanAI, async permintaan => {
    const teks = satuBalasan(await handle('ringkas-ai-valid', { teks: 'batuk pilek sejak 4 hari, usia 23' }));
    assert.match(teks, /^Batuk dan pilek kemungkinan/);
    assert.match(teks, /belum dapat dipastikan/);
    assert.doesNotMatch(teks, /Berikut saran|\?/);
    assert.equal(permintaan.length, 1);
    const pesan = permintaan[0].contents.at(-1).parts[0].text;
    assert.match(pesan, /Tahap: rekomendasi/);
    assert.doesNotMatch(pesan, /Tahap: menggali/);
  });
});

test('AI tidak boleh menunda pemeriksaan demam yang sudah empat hari', async () => {
  await denganAI({ ...jawabanAI, penyebab: 'Demam mungkin berkaitan dengan infeksi.', ke_dokter: 'Tunggu 3 hari lagi sebelum periksa.' }, async () => {
    const teks = satuBalasan(await handle('ringkas-ai-demam-lama', { teks: 'demam sejak 4 hari usia 25 tahun' }));
    assert.match(teks, /Periksa:\*.*hari ini/);
    assert.doesNotMatch(teks, /Tunggu 3 hari/);
  });
});

test('saran AI yang tidak lengkap diganti panduan utuh, bukan hanya pertanyaan', async () => {
  await denganAI({ intent: 'konsultasi', reply: 'Baik, sudah empat hari. Ada riwayat penyakit?' }, async () => {
    const teks = satuBalasan(await handle('ringkas-ai-tidak-lengkap', { teks: 'batuk pilek sejak 4 hari, usia 23' }));
    assert.doesNotMatch(teks, /\?|Ada riwayat/);
    assert.match(teks, /infeksi virus/);
  });
});

test('bagian AI yang hanya berisi pertanyaan tidak dihitung sebagai saran lengkap', async () => {
  await denganAI({ ...jawabanAI, anjuran: ['Sudah minum apa?', 'Ada riwayat penyakit?'] }, async () => {
    const teks = satuBalasan(await handle('ringkas-ai-pertanyaan-tersamar', { teks: 'batuk pilek sejak 2 hari, usia 25' }));
    assert.match(teks, /Istirahat cukup/);
    assert.doesNotMatch(teks, /\?|Sudah minum|Ada riwayat/);
  });
});

test('kepastian diagnosis, pengakuan dokter, dan dosis pada bagian terstruktur tetap ditolak', async () => {
  for (const tambahan of [
    { penyebab: 'Anda pasti terkena flu.' },
    { reply: 'Saya adalah dokter Rara.' },
    { anjuran: ['Minum parasetamol 500 mg.'] },
  ]) {
    await denganAI({ ...jawabanAI, ...tambahan }, async () => {
      const teks = satuBalasan(await handle('ringkas-ai-tidak-aman-' + JSON.stringify(tambahan), { teks: 'batuk pilek sejak 2 hari, usia 25' }));
      assert.doesNotMatch(teks, /pasti terkena|dokter Rara|500 mg/);
    });
  }
  assert.deepEqual(periksa('Penyebab belum bisa dipastikan dari chat.', { profil: {}, asesmen: {} }), []);
});

test('jawaban AI yang panjang diganti utuh tanpa memotong instruksi medis di tengah kalimat', async () => {
  await denganAI({
    ...jawabanAI, penyebab: 'Kemungkinan infeksi. ' + 'Penjelasan panjang berulang. '.repeat(30),
    anjuran: Array(5).fill('Istirahat dan pantau perubahan gejala. '.repeat(6)),
  }, async () => {
    const teks = satuBalasan(await handle('ringkas-ai-terlalu-panjang', { teks: 'batuk pilek sejak 2 hari, usia 25' }));
    assert.doesNotMatch(teks, /Penjelasan panjang|…/);
    assert.match(teks, /IGD/);
  });
});

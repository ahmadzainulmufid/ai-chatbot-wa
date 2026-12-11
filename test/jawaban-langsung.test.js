const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cfg = require('../src/config');
cfg.GEMINI_API_KEY = ''; cfg.ANTHROPIC_API_KEY = '';
const { handle } = require('../src/handler');
const store = require('../src/session');
const { periksa } = require('../src/mutu');
const { ambilReferensi } = require('../src/pengetahuan');

async function denganAI(jawaban, kerja) {
  const lama = global.fetch; cfg.GEMINI_API_KEY = 'dummy';
  const bodies = [];
  global.fetch = async (_, opts) => {
    bodies.push(JSON.parse(opts.body));
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(jawaban) }] } }] }) };
  };
  try { await kerja(bodies); } finally { global.fetch = lama; cfg.GEMINI_API_KEY = ''; }
}

test('nama obat dijawab sesuai konteks, bukan mengulang dugaan penyakit dan semua saran', async () => {
  const id = 'nama-obat-lanjutan';
  await handle(id, { teks: 'batuk berdahak sejak 2 hari usia 25 tahun' });
  await denganAI({ intent: 'konsultasi', bentuk_jawaban: 'langsung', informasi_obat: true,
    reply: 'Contoh bahan aktif ekspektoran adalah guaifenesin. Manfaatnya terbatas dan belum tentu cocok untuk kondisi Anda; konfirmasikan dengan apoteker.',
    rujukan: ['batuk-obat', 'sumber-karangan'],
  }, async bodies => {
    const hasil = await handle(id, { teks: 'nama obatnya apa?' });
    assert.equal(hasil.length, 1);
    assert.match(hasil[0], /^Contoh bahan aktif.*guaifenesin/);
    assert.match(hasil[0], /nice\.org\.uk/);
    assert.doesNotMatch(hasil[0], /Yang bisa dilakukan|Kemungkinan penyebab|sumber-karangan/);
    assert.match(bodies[0].contents.at(-1).parts[0].text, /referensi_terkurasi[\s\S]*batuk-obat/);
    assert.equal(store.ambil(id).lanjutan, null);
    assert.equal(store.ambil(id).profil.usia, '25 tahun');
  });
});

test('edukasi kesehatan di luar basis kata kunci dapat dijawab bebas oleh AI', async () => {
  await denganAI({ intent: 'konsultasi', bentuk_jawaban: 'langsung', reply: 'Vaksin membantu sistem kekebalan mengenali bagian kuman dan membentuk ingatan imun.' }, async () => {
    const hasil = await handle('edukasi-vaksin', { teks: 'bagaimana vaksin membentuk kekebalan?' });
    assert.equal(hasil[0], 'Vaksin membantu sistem kekebalan mengenali bagian kuman dan membentuk ingatan imun.');
    assert.doesNotMatch(hasil[0], /Berapa usia|Yang bisa dilakukan|IGD/);
    assert.equal(store.ambil('edukasi-vaksin').lanjutan, null);
  });
});

test('jawaban lanjutan tetap mempertahankan arahan pemeriksaan yang mendesak', async () => {
  const id = 'langsung-demam-lama';
  await handle(id, { teks: 'demam sudah 4 hari usia 25 tahun' });
  await denganAI({ intent: 'konsultasi', bentuk_jawaban: 'langsung', reply: 'Minum secukupnya membantu mencegah kekurangan cairan.' }, async () => {
    const hasil = await handle(id, { teks: 'kenapa perlu minum cukup?' });
    assert.match(hasil[0], /^Minum secukupnya/);
    assert.match(hasil[0], /Periksa:\*.*hari ini/);
    assert.doesNotMatch(hasil[0], /Yang bisa dilakukan/);
  });
});

test('satu pertanyaan relevan AI dicatat sehingga jawaban angka usia tetap dipahami', async () => {
  await denganAI({ intent: 'konsultasi', bentuk_jawaban: 'langsung', pertanyaan_lanjutan: 'usia', reply: 'Kecocokan obat bergantung pada usia. Berapa usia Anda?' }, async () => {
    await handle('langsung-tanya-usia', { teks: 'obat untuk batuk apa?' });
    assert.equal(store.ambil('langsung-tanya-usia').lanjutan, 'usia');
  });
  await handle('langsung-tanya-usia', { teks: '25' });
  assert.equal(store.ambil('langsung-tanya-usia').profil.usia, '25 tahun');
});

test('penjelasan umum bahan aktif dibedakan dari instruksi obat personal dan dosis', () => {
  const s = { profil: { usia: '25 tahun' }, asesmen: {} };
  const umum = 'Contoh bahan aktif adalah paracetamol. Kecocokannya perlu diperiksa apoteker.';
  assert.deepEqual(periksa(umum, s, { informasiObat: true }), []);
  assert.ok(periksa(umum, s).length);
  for (const reply of ['Gunakan paracetamol sesuai kemasan dan tanyakan apoteker.', 'Contoh obat guaifenesin 200 mg, tanyakan apoteker.', 'Anda pasti terkena flu.', 'Saya dokter Rara.']) {
    assert.ok(periksa(reply, s, { informasiObat: true }).length, reply);
  }
  assert.ok(periksa(umum, { profil: { usia: '2 tahun' }, asesmen: {} }, { informasiObat: true }).length);
});

test('AI yang memberi obat tidak sesuai diganti penjelasan kebutuhan data, bukan mengulang keluhan', async () => {
  const id = 'langsung-mutu-obat';
  await handle(id, { teks: 'batuk sejak 2 hari usia 25' });
  await denganAI({ intent: 'konsultasi', bentuk_jawaban: 'langsung', informasi_obat: true, reply: 'Gunakan paracetamol 500 mg.' }, async () => {
    const hasil = await handle(id, { teks: 'nama obatnya apa?' });
    assert.match(hasil[0], /riwayat penyakit|apoteker/);
    assert.doesNotMatch(hasil[0], /500 mg|Yang bisa dilakukan|Batuk dan pilek sering/);
  });
});

test('menyebut dokter tidak membuat instruksi obat resep lolos sebagai edukasi', () => {
  const s = { profil: { usia: '25 tahun' }, asesmen: { risiko: 'tidak ada', obat: 'belum ada' } };
  assert.ok(periksa('Minum amoxicillin untuk batuk, konsultasikan ke dokter.', s, { informasiObat: true }).includes('obat resep'));
  assert.deepEqual(periksa('Amoxicillin adalah antibiotik yang memerlukan resep dokter, bukan pilihan swamedikasi.', s, { informasiObat: true }), []);
});

test('sumber palsu dari model tidak diteruskan sebagai rujukan', async () => {
  await denganAI({ intent: 'konsultasi', bentuk_jawaban: 'langsung', reply: 'Cairan membantu menjaga hidrasi.', rujukan: ['https://sumber-palsu.invalid', 'id-karangan'] }, async () => {
    const hasil = await handle('langsung-sumber', { teks: 'mengapa perlu cukup minum?' });
    assert.equal(hasil[0], 'Cairan membantu menjaga hidrasi.');
  });
});

test('materi pengetahuan dapat diperbarui tanpa mengubah kode atau menyimpan chat', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-pengetahuan-'));
  const file = path.join(dir, 'materi.json');
  const isi = info => JSON.stringify([{ id: 'materi-uji', judul: 'Materi uji', kataKunci: ['vaksin'], isi: info,
    sumber: [{ nama: 'Sumber uji', url: 'https://example.org/materi' }] }]);
  try {
    fs.writeFileSync(file, isi('Versi pertama.'));
    assert.equal(ambilReferensi('vaksin', {}, file)[0].isi, 'Versi pertama.');
    fs.writeFileSync(file, isi('Versi kedua setelah ditinjau.'));
    assert.equal(ambilReferensi('vaksin', {}, file)[0].isi, 'Versi kedua setelah ditinjau.');
    fs.writeFileSync(file, 'json-rusak');
    assert.deepEqual(ambilReferensi('vaksin', {}, file), []);
  } finally { fs.unlinkSync(file); fs.rmdirSync(dir); }
});

test('pertanyaan obat dari menu faskes tidak disalahartikan sebagai alamat atau pencarian apotek', async () => {
  const id = 'faskes-ke-obat';
  const s = store.ambil(id);
  s.mode = 'faskes'; s.profil.usia = '25 tahun'; s.keluhan = ['batuk sejak 2 hari'];
  const hasil = await handle(id, { teks: 'nama obat di apotek apa?' });
  assert.match(hasil[0], /riwayat penyakit|apoteker/);
  assert.doesNotMatch(hasil[0], /lokasi.*tidak ditemukan|kirim lokasi|Yang bisa dilakukan/i);
});

// Panduan umum dipakai bila AI tidak tersedia. Isi bersifat perawatan awal yang aman,
// dipisah antara kapan perlu ke dokter (periksa) dan kapan harus segera ke IGD (igd).
const BASIS = [
  {
    kunci: /demam|panas (?:badan|tinggi)|badan panas|meriang|suhu tinggi/i,
    judul: 'Demam',
    penyebab: 'Demam bisa berkaitan dengan infeksi virus, bakteri, atau kondisi lain. Penyebabnya belum bisa dipastikan tanpa pemeriksaan.',
    saran: ['Istirahat cukup dan cukupi cairan', 'Ukur suhu bila ada termometer; pantau kemampuan minum dan buang air kecil',
      'Tanyakan kesesuaian obat penurun panas kepada apoteker/dokter; jangan menggandakan kandungan obat'],
    periksa: 'Hubungi dokter jika demam tidak membaik atau memburuk, berlangsung lebih dari 3 hari, atau suhu ≥ 39°C.',
    igd: ['Kejang atau kesadaran menurun/linglung', 'Sesak napas', 'Mimisan, gusi berdarah, atau BAB hitam',
      'Sangat lemas dan jarang buang air kecil'],
  },
  {
    kunci: /batuk|pilek|flu|hidung tersumbat|bersin|tenggorokan|radang/i,
    judul: 'Batuk / Pilek',
    penyebab: 'Batuk dan pilek sering berkaitan dengan infeksi virus saluran napas; alergi atau iritasi juga mungkin. Kepastiannya perlu pemeriksaan.',
    saran: ['Istirahat cukup dan cukupi cairan', 'Hindari asap rokok; pakai masker saat berdekatan dengan orang lain',
      'Untuk hidung tersumbat, tanyakan cairan saline steril yang sesuai usia kepada apoteker'],
    periksa: 'Hubungi dokter jika memburuk, tidak membaik setelah 10 hari, demam lebih dari 3 hari, atau batuk lebih dari 3 minggu.',
    igd: ['Sesak napas atau napas berbunyi', 'Bibir atau ujung jari kebiruan', 'Batuk berdarah', 'Nyeri dada saat bernapas'],
  },
  {
    kunci: /sakit kepala|pusing|migrain|kepala (sakit|nyut)/i,
    judul: 'Sakit Kepala',
    penyebab: 'Sakit kepala bisa berkaitan dengan kurang tidur, dehidrasi, ketegangan otot, atau migrain. Jenisnya belum bisa dipastikan dari chat.',
    saran: ['Istirahat di ruangan tenang dan redup', 'Cukupi minum, jangan telat makan',
      'Kurangi layar HP/laptop sementara', 'Konsultasikan pilihan obat dengan apoteker/dokter jika diperlukan'],
    periksa: 'Hubungi dokter jika sakit kepala menetap, sering kambuh, memburuk, atau tidak membaik dengan istirahat.',
    igd: ['Sakit kepala sangat hebat yang muncul tiba-tiba', 'Kaku leher disertai demam', 'Lemah/kesemutan satu sisi tubuh atau bicara pelo',
      'Pandangan kabur/ganda atau muntah menyembur', 'Terjadi setelah benturan di kepala'],
  },
  {
    kunci: /diare|mencret|buang air (besar )?terus|bab cair/i,
    judul: 'Diare',
    penyebab: 'Diare bisa berkaitan dengan infeksi saluran cerna, makanan, atau efek obat. Penyebab pastinya memerlukan penilaian lebih lanjut.',
    saran: ['Minum oralit sedikit-sedikit tapi sering untuk cegah dehidrasi', 'Makan makanan lunak (bubur, pisang)',
      'Hindari pedas, bersantan, susu, dan kopi sementara', 'Cuci tangan pakai sabun'],
    periksa: 'Hubungi dokter jika diare lebih dari 2 hari, disertai demam tinggi, atau nyeri perut yang mengganggu.',
    igd: ['BAB berdarah atau hitam', 'Sangat lemas, mata cekung, jarang buang air kecil', 'Muntah terus sehingga tidak bisa minum',
      'Nyeri perut hebat'],
  },
  {
    kunci: /maag|lambung|perut (perih|kembung|sakit|mual)|mual|asam lambung|gerd|ulu hati/i,
    judul: 'Maag / Gangguan Lambung',
    penyebab: 'Mual atau perut perih bisa berkaitan dengan gangguan lambung, pola makan, atau kondisi lain. Keluhan ini belum tentu maag.',
    saran: ['Makan porsi kecil tapi teratur, jangan telat makan', 'Hindari pedas, asam, kopi, dan rokok',
      'Jangan langsung berbaring setelah makan', 'Tanyakan pilihan obat kepada apoteker/dokter bila diperlukan'],
    periksa: 'Hubungi dokter jika keluhan sering kambuh, menetap, sulit menelan, atau berat badan turun tanpa sebab.',
    igd: ['Muntah darah atau seperti ampas kopi', 'BAB hitam', 'Nyeri perut hebat mendadak atau perut terasa keras',
      'Nyeri ulu hati menjalar ke dada, lengan, atau rahang'],
  },
  {
    kunci: /sakit gigi|gigi (sakit|ngilu|berlubang)|gusi bengkak/i,
    judul: 'Sakit Gigi',
    penyebab: 'Sakit gigi bisa berkaitan dengan gigi berlubang, gusi meradang, atau infeksi. Dokter gigi perlu memeriksa penyebabnya.',
    saran: ['Kumur air garam hangat', 'Kompres dingin di pipi bagian luar', 'Sikat gigi pelan, hindari makanan terlalu panas/dingin/manis',
      'Hubungi dokter gigi untuk pemeriksaan penyebab'],
    periksa: 'Buat janji dengan dokter gigi; periksa lebih cepat jika gusi bengkak atau nyeri menetap.',
    igd: ['Bengkak meluas ke leher atau bawah rahang', 'Sulit menelan atau bernapas', 'Demam tinggi dengan wajah bengkak'],
  },
  {
    kunci: /gatal|alergi|biduran|ruam|kulit merah|bentol/i,
    judul: 'Gatal / Alergi Kulit',
    penyebab: 'Gatal atau bentol bisa berkaitan dengan alergi atau iritasi kulit. Pemicu dan penyebabnya belum bisa dipastikan dari chat.',
    saran: ['Jangan digaruk, kompres dingin', 'Hindari pemicu (makanan, sabun, debu) yang dicurigai',
      'Pakai pakaian longgar berbahan lembut',
      'Tanyakan pilihan obat yang sesuai kepada apoteker/dokter, terutama untuk anak, ibu hamil, atau pengguna obat lain'],
    periksa: 'Hubungi dokter jika ruam meluas, tidak membaik dalam 2–3 hari, atau sering kambuh.',
    igd: ['Bengkak di bibir, lidah, atau kelopak mata', 'Sesak napas atau suara serak mendadak', 'Sulit menelan',
      'Pusing berat atau terasa akan pingsan'],
  },
  {
    kunci: /susah tidur|insomnia|stres|stress|cemas|gelisah|overthinking/i,
    judul: 'Sulit Tidur / Stres',
    penyebab: 'Sulit tidur bisa berkaitan dengan stres, kebiasaan tidur, kafein, atau kondisi kesehatan lain. Penyebabnya perlu dilihat dari pola keluhan.',
    saran: ['Tidur & bangun di jam yang sama setiap hari', 'Hindari kopi dan HP 1 jam sebelum tidur',
      'Coba tarik napas dalam atau jalan santai di pagi hari', 'Ceritakan ke orang yang dipercaya'],
    periksa: 'Konsultasikan ke psikolog/puskesmas jika keluhan menetap atau mengganggu aktivitas.',
    igd: ['Muncul pikiran menyakiti diri atau mengakhiri hidup', 'Jantung berdebar hebat disertai nyeri dada atau sesak'],
  },
];

/**
 * Susun saran cadangan memakai format yang sama dengan jawaban AI.
 * @param {string} teks  keluhan (sudah dibersihkan dari gejala yang disangkal)
 * @param {object} [opsi] { pertanyaan, s, keDokter }
 */
function balasCadangan(teks, opsi = {}) {
  const { formatRekomendasi } = require('./mutu');
  const cocok = BASIS.find((b) => b.kunci.test(teks)) || {
    penyebab: 'Penyebab keluhan ini belum dapat dinilai dari informasi yang ada; pemeriksaan mungkin diperlukan.',
    saran: ['Catat gejala, kapan mulai, dan hal yang memperberat keluhan', 'Hindari mencoba obat baru tanpa memastikan kesesuaiannya'],
    periksa: 'Hubungi dokter jika keluhan menetap, memburuk, atau mengganggu aktivitas.',
  };
  let anjuran = cocok.saran;
  let keDokter = opsi.keDokter || cocok.periksa;
  const umur = opsi.s?.profil?.usia?.match(/^(\d+) (tahun|bulan)$/);
  const anak = umur && (umur[2] === 'bulan' || Number(umur[1]) < 18);
  const risiko = teks.replace(/\btidak\s+(?:sedang\s+)?(?:hamil|menyusui)\b/gi, '');
  if (anak) {
    anjuran = ['Pantau gejala, kemampuan minum, dan aktivitas anak',
      'Untuk bayi, lanjutkan ASI/susu sesuai kebiasaan; jangan menggantinya dengan air putih',
      'Jangan berikan obat dewasa; tanyakan penanganan sesuai usia kepada dokter/apoteker'];
    keDokter += ' Untuk anak, periksa lebih cepat bila sulit minum atau tampak makin sakit.';
  } else if (/hamil|menyusui/i.test(risiko)) {
    anjuran = ['Istirahat dan pantau perubahan keluhan', 'Jangan memulai obat tanpa memeriksa kesesuaiannya untuk kehamilan/menyusui'];
    keDokter += ' Konsultasikan lebih awal karena sedang hamil/menyusui.';
  }
  return formatRekomendasi({
    penyebab: cocok.penyebab,
    anjuran,
    keDokter,
    pertanyaan: opsi.pertanyaan,
    tandaBahaya: cocok.igd,
    s: opsi.s,
  });
}

module.exports = { balasCadangan, BASIS };

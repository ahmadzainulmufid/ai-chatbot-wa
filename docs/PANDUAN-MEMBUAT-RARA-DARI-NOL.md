# Panduan Membuat Chatbot Rara dari Nol untuk Pemula

Panduan ini digunakan pengajar untuk mendampingi peserta yang belum pernah membuat chatbot. Peserta mulai dari folder kosong, memasang alat dan library melalui npm, menulis kode sendiri, mencoba percakapan di terminal, lalu menghubungkannya ke WhatsApp. Tidak ada langkah mengunduh atau melakukan clone proyek dari GitHub.

Praktik menghasilkan **Rara versi pembelajaran** dengan empat menu: konsultasi awal melalui AI jika dikonfigurasi, tautan pencarian fasilitas kesehatan, cuaca dan kualitas udara berdasarkan koordinat, serta draf pengaduan. Setelah itu, peserta mempelajari bagaimana fondasi tersebut dikembangkan menjadi Rara pada proyek Sehatku ini.

Versi pembelajaran sengaja lebih kecil. Pencarian fasilitasnya berupa tautan Maps, belum daftar fasilitas beserta jarak. Percakapan AI belum memiliki rangkaian asesmen dan pemeriksaan mutu selengkap proyek utama. Gunakan data fiktif selama belajar; versi latihan belum layak dipakai sebagai layanan konsultasi masyarakat.

## 1 Tujuan belajar dan urutan mengajar

Sesudah mengikuti praktik, peserta diharapkan mampu menjelaskan alur pesan, memasang library, membuat file konfigurasi, menjalankan bot, dan menemukan penyebab kesalahan sederhana.

| Pertemuan | Materi | Hasil yang diperiksa pengajar |
| --- | --- | --- |
| 1 | Konsep chatbot, instalasi alat, proyek pertama | Peserta menjalankan satu file JavaScript |
| 2 | Menu, sesi pengguna, pengaduan, simulasi | Bot membalas di terminal tanpa AI dan WhatsApp |
| 3 | API, Gemini, data cuaca dan udara | Peserta membedakan jawaban AI dan data layanan luar |
| 4 | Koneksi WhatsApp dan pengujian | Pesan dari nomor penguji dibalas bot |
| 5 | Struktur Rara lengkap dan pemeliharaan | Peserta menjelaskan fungsi modul dan mengubah satu bagian |

Alokasi yang dapat disesuaikan: 90–120 menit per pertemuan, dengan tambahan waktu jika peserta baru mengenal komputer. Selesaikan satu tahap dan periksa hasilnya sebelum melanjutkan.

## 2 Memahami apa yang sedang dibuat

Chatbot adalah program yang menerima pesan, menentukan tindakan, lalu mengirim balasan. Nama dan gaya bicara Rara berasal dari teks dan aturan yang kita tulis.

Analogi untuk peserta: WhatsApp adalah loket, kode pengatur pesan adalah petugas yang memilah kebutuhan, sesi adalah catatan sementara masing-masing pengunjung, dan API adalah jalur untuk meminta bantuan layanan lain.

```text
Pesan pengguna
      |
      v
Terminal atau WhatsApp
      |
      v
Pengatur pesan membaca menu dan sesi pengguna
      |
      +--> Aturan lokal: menu, reset, draf pengaduan
      +--> Layanan AI: percakapan konsultasi awal
      +--> Layanan peta: pencarian fasilitas
      +--> Layanan lingkungan: cuaca dan kualitas udara
      |
      v
Balasan dikirim kembali kepada pengguna
```

Tidak semua pesan perlu AI. Perintah `menu` cukup dibalas dengan teks yang sudah disiapkan. Data suhu berasal dari layanan cuaca. Draf pengaduan dapat disusun oleh kode biasa. AI dipakai ketika diperlukan percakapan yang lebih lentur.

### Istilah yang perlu dijelaskan dahulu

| Istilah | Penjelasan sederhana |
| --- | --- |
| JavaScript | Bahasa untuk menulis instruksi program |
| Node.js | Program yang menjalankan JavaScript di komputer |
| VS Code | Aplikasi untuk menulis dan mengedit kode |
| Terminal | Tempat mengetik perintah untuk komputer |
| npm | Pengelola paket yang memasang library proyek |
| Library | Kumpulan kode siap pakai untuk tugas tertentu |
| API | Cara program meminta layanan atau data dari program lain |
| API key | Kunci akses pribadi ke layanan API |
| Model AI | Mesin AI yang dipilih untuk menghasilkan jawaban |
| Prompt | Instruksi mengenai tugas dan gaya jawaban AI |
| Sesi | Data percakapan sementara milik satu pengguna |
| JSON | Bentuk data yang berisi nama properti dan nilainya |
| Asinkron | Program menunggu pekerjaan seperti permintaan internet tanpa menghentikan seluruh layanan |

GitHub adalah tempat menyimpan dan berbagi kode. npm adalah alat untuk memasang library. Kita bisa menulis proyek sendiri dan memasang paket dari registry npm tanpa menggunakan Git atau GitHub. Perintah pemasangan paket dijelaskan dalam [dokumentasi npm](https://docs.npmjs.com/cli/v11/commands/npm-install/).

## 3 Menyiapkan alat pada Windows

Siapkan laptop/komputer, koneksi internet, browser, akun Google untuk tahap AI, dan nomor WhatsApp khusus latihan untuk tahap WhatsApp. Gunakan nomor lain sebagai pengirim pesan pengujian.

### Memasang Node.js

1. Buka [halaman unduhan resmi Node.js](https://nodejs.org/en/download).
2. Pilih versi berlabel **LTS** yang masih didukung dan installer Windows sesuai perangkat. Untuk komputer Intel/AMD 64 bit biasanya pilih x64; perangkat ARM memerlukan pilihan yang sesuai.
3. Jalankan installer dan ikuti langkah pemasangan. Sertakan npm dan opsi penambahan ke PATH jika ditampilkan.
4. Tutup lalu buka kembali terminal atau VS Code setelah instalasi.
5. Buka PowerShell, lalu jalankan dua perintah berikut satu per satu.

```powershell
node -v
npm.cmd -v
```

Keduanya harus menampilkan nomor versi. Angka di komputer peserta boleh berbeda. Proyek Rara mencantumkan minimum Node.js 18, tetapi untuk instalasi baru gunakan LTS yang masih didukung.

`PATH` adalah daftar lokasi tempat Windows mencari program. Jika `node` tidak dikenali, buka ulang terminal dan periksa pemasangan Node.js beserta PATH.

Panduan ini menggunakan `npm.cmd` supaya perintah tidak terkena pembatasan `npm.ps1` pada sebagian konfigurasi PowerShell. Di Linux/macOS, gunakan `npm`.

### Memasang VS Code

Unduh dari [situs resmi VS Code](https://code.visualstudio.com/), lalu ikuti [panduan instalasi Windows](https://code.visualstudio.com/docs/setup/windows). Tidak perlu memasang extension atau masuk ke akun GitHub untuk praktik ini.

Bagian yang perlu diperkenalkan: Explorer untuk melihat file, editor untuk menulis kode, serta menu **Terminal → New Terminal** untuk menjalankan perintah. Simpan perubahan dengan `Ctrl+S`.

## 4 Membuat proyek dari folder kosong

Buat folder baru melalui File Explorer, misalnya `C:\belajar-rara`. Gunakan folder terpisah dari proyek Rara yang sudah berjalan agar latihan tidak menimpa kode atau konfigurasi aslinya.

Di VS Code, pilih **File → Open Folder**, lalu buka folder tersebut. Buka terminal VS Code dan jalankan:

```powershell
Get-Location
```

Pastikan lokasi yang tampil adalah folder latihan. Seluruh perintah selanjutnya dijalankan dari folder ini, kecuali ada keterangan lain.

### Menjalankan kode pertama

Di Explorer VS Code, pilih **New File**, beri nama `halo.js`, lalu tulis:

```javascript
console.log('Halo, saya sedang membuat Rara!');
```

Simpan dan jalankan:

```powershell
node halo.js
```

Terminal seharusnya menampilkan kalimat tersebut. Jelaskan bahwa `console.log` menulis ke terminal; kode ini belum mengirim pesan WhatsApp.

### Membuat identitas proyek

```powershell
npm.cmd init -y
```

Perintah ini membuat `package.json`, yaitu catatan nama proyek, perintah menjalankan program, dan library yang digunakan. Opsi `-y` menerima nilai awal secara otomatis.

### Memasang library pertama

```powershell
npm.cmd install --save-exact dotenv@16.4.5
```

`dotenv` membaca pengaturan dari file `.env`. Versi pada contoh mengikuti versi dasar yang dicantumkan proyek Rara. Paket WhatsApp dipasang setelah simulasi berhasil, supaya peserta memahami satu bagian terlebih dahulu.

Setelah pemasangan, kenalkan tiga hal berikut:

| Yang muncul | Fungsinya |
| --- | --- |
| `dependencies` dalam `package.json` | Daftar library langsung yang diperlukan proyek |
| `package-lock.json` | Catatan versi paket dan dependensinya agar instalasi dapat diulang |
| `node_modules` | Folder berisi library yang dipasang npm |

Jangan mengedit isi `node_modules`. Kode buatan peserta disimpan dalam file proyek sendiri.

## 5 Menyiapkan susunan file latihan

Buat folder `src` melalui Explorer VS Code. Buat file lain saat sampai pada subbabnya. Susunan akhir latihan adalah:

```text
belajar-rara/
  src/
    config.js
    pesan.js
    session.js
    ai.js
    lingkungan.js
    pengaduan.js
    handler.js
  .env
  .gitignore
  halo.js
  index.js
  simulasi.js
  package.json
  package-lock.json
  node_modules/       dibuat otomatis oleh npm
```

Jangan membuat `node_modules` atau `package-lock.json` secara manual. Pastikan nama file tidak berubah menjadi `config.js.txt` atau `.env.txt`; buat langsung melalui VS Code.

Kode pada bab 6–10 adalah **satu paket versi pembelajaran**. Ketik seluruh file tersebut sebelum menjalankan simulasi. Jangan mencampurkannya dengan file bernama sama dari proyek Rara lengkap karena bentuk datanya berbeda.

## 6 Memisahkan pengaturan dan isi pesan

### File konfigurasi pribadi

Buat `.env` pada folder utama:

```dotenv
BOT_NAME=Rara
GEMINI_API_KEY=
GEMINI_MODEL=
SESSION_TIMEOUT_MENIT=30
```

Biarkan key dan model kosong dahulu. Bot tetap bisa menjalankan menu dan pengaduan. Tanda `=` memisahkan nama pengaturan dan nilainya. `.env` adalah file teks; nilainya dibaca saat program dimulai.

Buat `.gitignore`:

```gitignore
node_modules/
.env
.wwebjs_auth/
.wwebjs_cache/
```

File ini memberi tahu Git agar tidak memasukkan file tersebut bila suatu saat Git digunakan. File ini **tidak** mengenkripsi data dan tidak mencegah file ikut tersalin ke ZIP. Jangan membagikan API key atau folder sesi login saat membagikan bahan ajar.

### File pembaca pengaturan

Buat `src/config.js`:

```javascript
require('dotenv').config();

const menit = Number(process.env.SESSION_TIMEOUT_MENIT || 30);

module.exports = {
  nama: process.env.BOT_NAME || 'Rara',
  apiKey: process.env.GEMINI_API_KEY || '',
  model: process.env.GEMINI_MODEL || '',
  sesiMs: (Number.isFinite(menit) && menit > 0 ? menit : 30) * 60000,
};
```

`require` mengambil library atau file lain. `process.env` berisi pengaturan lingkungan. `module.exports` membagikan nilai agar bisa digunakan file lain. Perkalian `60000` mengubah menit menjadi milidetik.

### File menu

Buat `src/pesan.js`:

```javascript
const cfg = require('./config');

const MENU = `Halo, saya ${cfg.nama}, asisten informasi awal.

1. Konsultasi awal kesehatan
2. Cari fasilitas kesehatan
3. Cuaca dan kualitas udara
4. Buat draf pengaduan

Ketik angka pilihan, menu, atau hapus data.
Latihan ini memakai data fiktif dan bukan layanan medis.`;

module.exports = { MENU };
```

Teks di antara tanda backtick dapat berisi beberapa baris. `${cfg.nama}` menyisipkan nama bot dari konfigurasi. Untuk mengganti nama, peserta cukup mengedit `BOT_NAME` lalu menjalankan ulang bot.

## 7 Membuat ingatan sementara per pengguna

Buat `src/session.js`:

```javascript
const cfg = require('./config');
const semuaSesi = new Map();

function ambil(id) {
  let sesi = semuaSesi.get(id);
  if (!sesi || Date.now() - sesi.terakhir > cfg.sesiMs) {
    sesi = { mode: null, history: [], pengaduan: null, terakhir: Date.now() };
    semuaSesi.set(id, sesi);
  }
  sesi.terakhir = Date.now();
  return sesi;
}

function hapus(id) {
  semuaSesi.delete(id);
}

setInterval(() => {
  for (const [id, sesi] of semuaSesi) {
    if (Date.now() - sesi.terakhir > cfg.sesiMs) semuaSesi.delete(id);
  }
}, 60000).unref();

module.exports = { ambil, hapus };
```

`Map` menghubungkan ID pengguna dengan catatannya. `mode` menyimpan layanan yang sedang digunakan. `history` menyimpan percakapan singkat untuk AI. Dengan ID berbeda, catatan pengguna tidak dicampur.

Data ini disimpan dalam memori komputer, bukan database. Saat program dihentikan, data hilang. Sesi yang tidak aktif juga dibersihkan. Menghapus sesi bot tidak menghapus pesan WhatsApp atau data yang sudah dikirim ke penyedia API.

## 8 Membuat modul layanan

### Percakapan melalui Gemini

Buat `src/ai.js`:

```javascript
const cfg = require('./config');

async function tanyaAI(history, pesan) {
  if (!cfg.apiKey || !cfg.model) return null;

  try {
    const model = encodeURIComponent(cfg.model.replace(/^models\//, ''));
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cfg.apiKey,
      },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: 'Kamu Rara, asisten informasi awal kesehatan untuk latihan. '
            + 'Jawab singkat dalam bahasa Indonesia. Jangan mengaku dokter, '
            + 'menetapkan diagnosis, atau memberi resep maupun dosis obat. '
            + 'Tanyakan satu informasi tambahan yang relevan. '
            + 'Arahkan keluhan berat kepada tenaga kesehatan.' }],
        },
        contents: [...history, { role: 'user', text: pesan }].map(item => ({
          role: item.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: item.text }],
        })),
      }),
    });
    if (!res.ok) {
      console.warn(`Layanan AI mengembalikan HTTP ${res.status}.`);
      return null;
    }
    const data = await res.json();
    const jawaban = (data.candidates?.[0]?.content?.parts || [])
      .filter(part => !part.thought)
      .map(part => part.text || '').join('').trim();
    return jawaban && jawaban.length <= 4000 ? jawaban : null;
  } catch {
    console.warn('Layanan AI belum dapat dijangkau atau melewati batas waktu.');
    return null;
  }
}

module.exports = { tanyaAI };
```

`fetch` mengirim permintaan internet, `await` menunggu hasilnya, dan `try/catch` menangani kegagalan. `POST` berarti kita mengirim data permintaan. `JSON.stringify` mengubah objek JavaScript menjadi teks JSON. HTTP adalah protokol komunikasi; status seperti 403 atau 429 membantu mengenali masalah.

Node.js menyediakan `fetch` pada versi yang dipakai latihan. Proyek Rara juga memanggil AI melalui HTTP sehingga tidak memerlukan SDK Gemini, Axios, Express, atau library AI tambahan. Bentuk permintaan mengikuti [referensi Gemini generateContent](https://ai.google.dev/api/generate-content).

Prompt mengarahkan jawaban, tetapi tidak menjamin semua respons tepat. Pemeriksaan mutu dan asesmen pada Rara lengkap dibahas setelah latihan dasar.

### Data cuaca dan kualitas udara

Buat `src/lingkungan.js`:

```javascript
async function ambilJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function cekLingkungan(teks) {
  const cocok = teks.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!cocok) return 'Tulis koordinat, misalnya -6.4846,106.8773';
  const lat = Number(cocok[1]);
  const lon = Number(cocok[2]);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return 'Koordinat tidak valid.';

  const posisi = new URLSearchParams({ latitude: lat, longitude: lon });
  const hasil = await Promise.allSettled([
    ambilJSON(`https://api.open-meteo.com/v1/forecast?${posisi}`
      + '&current=temperature_2m,relative_humidity_2m&timezone=Asia%2FJakarta'),
    ambilJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?${posisi}`
      + '&current=us_aqi,pm2_5,pm10&timezone=Asia%2FJakarta'),
  ]);

  const angka = nilai => Number.isFinite(nilai) ? nilai : 'tidak tersedia';
  const cuaca = hasil[0].status === 'fulfilled' ? hasil[0].value.current : null;
  const udara = hasil[1].status === 'fulfilled' ? hasil[1].value.current : null;
  const baris = [`Data untuk ${lat}, ${lon}`];
  baris.push(cuaca
    ? `Suhu: ${angka(cuaca.temperature_2m)} °C; kelembapan: ${angka(cuaca.relative_humidity_2m)} %.\nWaktu cuaca: ${cuaca.time} WIB.`
    : 'Data cuaca belum tersedia.');
  baris.push(udara
    ? `US AQI: ${angka(udara.us_aqi)}; PM2.5: ${angka(udara.pm2_5)} µg/m³; PM10: ${angka(udara.pm10)} µg/m³.\nWaktu udara: ${udara.time} WIB.`
    : 'Data kualitas udara belum tersedia.');
  baris.push('Sumber: Open-Meteo. Data merupakan perkiraan model. Ketik menu untuk kembali.');
  return baris.join('\n\n');
}

module.exports = { cekLingkungan };
```

Koordinat terdiri atas lintang dan bujur. Contoh di atas menunjuk sebuah lokasi di Depok, bukan otomatis lokasi peserta. Minta peserta menggantinya dengan koordinat tempat yang ingin diperiksa.

`Promise.allSettled` menjalankan dua permintaan dan menyimpan hasil masing-masing. Jika sumber kualitas udara gagal, hasil cuaca yang berhasil tetap dapat ditampilkan. Kode ini menggunakan WIB untuk seluruh hasil latihan. Pada proyek utama, waktu cuaca mengikuti zona lokasi.

Rujukan parameter dan data: [Open-Meteo Weather API](https://open-meteo.com/en/docs) dan [Air Quality API](https://open-meteo.com/en/docs/air-quality-api). Periksa ketentuan penggunaan penyedia sebelum mengembangkan penggunaan di luar kelas.

### Draf pengaduan tanpa AI

Buat `src/pengaduan.js`:

```javascript
function mulai(sesi) {
  sesi.mode = 'pengaduan';
  sesi.pengaduan = { tahap: 'kejadian' };
  return 'Ceritakan kejadian dan waktunya. Gunakan contoh fiktif tanpa data pribadi. Ketik batal untuk berhenti.';
}

function lanjut(sesi, teks) {
  if (/^batal$/i.test(teks)) {
    sesi.mode = null;
    sesi.pengaduan = null;
    return 'Draf dibatalkan. Ketik menu.';
  }
  if (teks.length < 5) return 'Berikan keterangan lebih lengkap, minimal 5 karakter.';
  const p = sesi.pengaduan;
  if (p.tahap === 'kejadian') {
    p.kejadian = teks;
    p.tahap = 'lokasi';
    return 'Di mana kejadian tersebut? Ketik alamat atau nama tempat beserta kota.';
  }
  if (p.tahap === 'lokasi') {
    p.lokasi = teks;
    p.tahap = 'harapan';
    return 'Apa tindak lanjut yang diharapkan?';
  }
  p.harapan = teks;
  p.tahap = 'selesai';
  sesi.mode = null;
  return `Draf pengaduan\nKejadian: ${p.kejadian}\nLokasi: ${p.lokasi}\nHarapan: ${p.harapan}`
    + '\n\nDraf sementara ini belum dikirim ke instansi. Salin bila diperlukan. Ketik menu.';
}

module.exports = { mulai, lanjut };
```

Modul ini menunjukkan percakapan bertahap: kejadian → lokasi → harapan → draf. Program mengingat tahap agar jawaban berikutnya ditempatkan pada bagian yang sesuai. Tidak ada pengiriman laporan, nomor tiket, atau database pengaduan.

## 9 Menggabungkan layanan dengan pengatur pesan

Buat `src/handler.js`:

```javascript
const { MENU } = require('./pesan');
const sesiStore = require('./session');
const { tanyaAI } = require('./ai');
const { cekLingkungan } = require('./lingkungan');
const pengaduan = require('./pengaduan');
const antrean = new Map();

async function proses(id, input) {
  const teks = String(input.teks || '').trim();
  if (!teks) return [];
  if (teks.length > 4000) return ['Pesan terlalu panjang. Maksimal 4.000 karakter.'];
  if (/^(hapus data|reset)$/i.test(teks)) {
    sesiStore.hapus(id);
    return ['Sesi latihan dihapus. Pesan di WhatsApp tidak ikut terhapus.'];
  }

  const sesi = sesiStore.ambil(id);
  if (/^(halo|hai|menu|0)$/i.test(teks)) {
    sesi.mode = null;
    return [MENU];
  }
  if (teks === '1') {
    sesi.mode = 'konsultasi';
    return ['Ceritakan keluhan fiktif, usia, dan sejak kapan dirasakan.'];
  }
  if (teks === '2') {
    sesi.mode = 'faskes';
    return ['Ketik jenis fasilitas dan daerah, misalnya apotek di Cilodong Depok.'];
  }
  if (teks === '3') {
    sesi.mode = 'lingkungan';
    return ['Ketik lintang,bujur, misalnya -6.4846,106.8773'];
  }
  if (teks === '4') return [pengaduan.mulai(sesi)];
  if (sesi.mode === 'pengaduan') return [pengaduan.lanjut(sesi, teks)];
  if (sesi.mode === 'faskes') {
    return ['Buka hasil pencarian fasilitas pada tautan berikut:\n'
      + `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(teks)}`
      + '\nKonfirmasikan informasi ke fasilitas terkait. Ketik menu untuk kembali.'];
  }
  if (sesi.mode === 'lingkungan') return [await cekLingkungan(teks)];
  if (sesi.mode !== 'konsultasi') return [MENU];

  const jawaban = await tanyaAI(sesi.history, teks);
  if (!jawaban) {
    return ['AI belum tersedia. Latihan menu dan pengaduan tetap dapat digunakan. '
      + 'Untuk pertanyaan kesehatan, hubungi tenaga kesehatan. Ketik menu.'];
  }
  sesi.history.push({ role: 'user', text: teks }, { role: 'assistant', text: jawaban });
  sesi.history = sesi.history.slice(-12);
  return [jawaban];
}

function handle(id, input) {
  const sebelumnya = antrean.get(id) || Promise.resolve();
  const tugas = sebelumnya.catch(() => {}).then(() => proses(id, input));
  antrean.set(id, tugas);
  const bersihkan = () => {
    if (antrean.get(id) === tugas) antrean.delete(id);
  };
  tugas.then(bersihkan, bersihkan);
  return tugas;
}

module.exports = { handle };
```

`if` memilih tindakan berdasarkan kondisi. `return` mengembalikan hasil lalu menghentikan fungsi. `async` menandai fungsi yang dapat menunggu hasil layanan luar. Balasan berupa array agar satu pesan masuk bisa menghasilkan beberapa pesan keluar.

Antrean memproses pesan milik pengguna yang sama secara berurutan. Tanpa antrean, jawaban cepat berikutnya bisa diproses sebelum permintaan sebelumnya selesai.

Dalam latihan ini, konsultasi harus dimulai dengan `1`. Rara lengkap juga mengenali kebutuhan dari pesan bebas. Angka `0` sampai `4` selalu dianggap perintah menu; untuk menyampaikan usia, tulis `usia 3 tahun`, bukan hanya `3`.

## 10 Menjalankan simulasi sebelum WhatsApp

Buat `simulasi.js` pada folder utama:

```javascript
const readline = require('node:readline');
const { handle } = require('./src/handler');
const cfg = require('./src/config');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

console.log('Simulasi Rara. Ketik menu. Keluar dengan /keluar.');

function tanya() {
  rl.question('Anda > ', async baris => {
    if (baris.trim() === '/keluar') return rl.close();
    try {
      const balasan = await handle('peserta-latihan', { teks: baris });
      for (const pesan of balasan) console.log(`\n${cfg.nama} > ${pesan}\n`);
    } catch {
      console.log('Proses gagal. Periksa file dan koneksi, lalu coba lagi.');
    }
    tanya();
  });
}

tanya();
```

`readline` sudah tersedia di Node.js; tidak perlu dipasang melalui npm. Program ini memberi ID tetap pada satu peserta terminal dan memanggil pengatur pesan yang sama dengan WhatsApp.

Tambahkan perintah proyek berikut melalui terminal:

```powershell
npm.cmd pkg set "scripts.simulasi=node simulasi.js" "scripts.start=node index.js"
```

Jangan mengganti seluruh `package.json` dengan potongan yang hanya berisi `scripts`, karena daftar library harus tetap ada.

Jalankan:

```powershell
npm.cmd run simulasi
```

Coba percakapan ini, satu baris setiap kali bot selesai membalas:

```text
menu
4
Sampah menumpuk sejak kemarin sore
Jalan Contoh di Depok
Mohon sampah diangkut oleh petugas
menu
2
apotek di Cilodong Depok
menu
3
-6.4846,106.8773
menu
1
Contoh fiktif: usia 25 tahun, batuk sejak dua hari
/keluar
```

Pengaduan dan tautan Maps harus berfungsi walaupun API key kosong. Data lingkungan memerlukan internet. Konsultasi menampilkan pemberitahuan AI belum tersedia sampai konfigurasi AI diisi.

**Pemeriksaan pemahaman:** minta peserta menjelaskan mengapa menu bisa tampil tanpa AI dan mengapa draf pengaduan hilang setelah program dimulai ulang.

## 11 Mengaktifkan AI dan memahami penggunaan API

1. Buka [halaman API key Google AI Studio](https://aistudio.google.com/apikey) dan masuk dengan akun Google.
2. Buat atau pilih project serta API key sesuai petunjuk akun.
3. Simpan key hanya pada `GEMINI_API_KEY` di `.env`.
4. Isi `GEMINI_MODEL` dengan ID model teks yang tersedia untuk akun dan mendukung `generateContent`. Lihat [referensi model Gemini](https://ai.google.dev/gemini-api/docs/models).
5. Hentikan simulasi, lalu jalankan ulang agar `.env` dibaca kembali.
6. Pilih `1` dan kirim contoh fiktif untuk memeriksa jawaban.

Contoh bentuk pengisian, dengan nilai pengganti yang harus diubah:

```dotenv
GEMINI_API_KEY=GANTI_DENGAN_KEY_PRIBADI
GEMINI_MODEL=GANTI_DENGAN_ID_MODEL_YANG_TERSEDIA
```

Jangan menjalankan contoh dengan dua teks pengganti tersebut. Pada konfigurasi proyek Rara saat panduan disusun, nama model utamanya `gemini-3.5-flash-lite` dan cadangannya `gemini-3.1-flash-lite`. Itu adalah nilai konfigurasi proyek, bukan jaminan akses model pada semua akun. Versi latihan hanya mencoba satu model.

API key adalah akses ke layanan, sedangkan ID model menentukan mesin yang dipanggil. Akun chat AI di browser tidak otomatis berarti proyek sudah memiliki API key atau kuota API. Periksa kuota, penagihan, dan ketentuan akun pada penyedia; jangan menjanjikan penggunaan gratis tanpa batas kepada peserta.

Riwayat singkat dikirim bersama pesan agar AI memahami konteks. Pada contoh latihan, riwayat dibatasi hingga 12 entri pesan. Batas ini membantu mengendalikan ukuran permintaan; tidak menjamin biaya tetap atau nol.

Latihan tambahan: ubah gaya prompt menjadi lebih singkat, lalu bandingkan jawaban dari contoh yang sama. Pertahankan batas tugas asisten dan gunakan contoh fiktif.

## 12 Memasang library dan menghubungkan WhatsApp

Lanjutkan setelah simulasi berhasil. Hentikan simulasi dengan `/keluar` atau `Ctrl+C`, lalu jalankan:

```powershell
npm.cmd install --save-exact whatsapp-web.js@1.34.8 qrcode-terminal@0.12.0 qrcode@1.5.4
```

Versi langsung dikunci agar peserta dalam kelas memakai versi yang sama. Simpan `package-lock.json` untuk merekam dependensi turunan juga. Perintah tersebut memasang paket melalui npm, tanpa mengunduh kode proyek dari GitHub.

| Library | Peran |
| --- | --- |
| `dotenv` | Membaca `.env`, sudah dipasang pada tahap awal |
| `whatsapp-web.js` | Mengoperasikan WhatsApp Web melalui program |
| `qrcode-terminal` | Menampilkan QR untuk login pada terminal |
| `qrcode` | Digunakan panel QR web pada Rara lengkap; belum digunakan contoh latihan |

`whatsapp-web.js` memakai Puppeteer untuk menjalankan browser. Pemasangan dapat mengunduh browser dan membutuhkan waktu serta ruang disk. Pengenalan cara kerja dan batas library tersedia pada [panduan whatsapp-web.js](https://wwebjs.dev/guide/).

Library ini menggunakan otomasi WhatsApp Web dan bukan API resmi WhatsApp; dokumentasinya menyebut risiko pemblokiran. Untuk pengembangan layanan resmi, pelajari jalur WhatsApp Business Platform. Gunakan nomor khusus latihan saat mengikuti contoh ini.

### Menulis penghubung WhatsApp

Buat `index.js` pada folder utama:

```javascript
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { handle } = require('./src/handler');
const cfg = require('./src/config');

const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'rara-latihan' }),
  puppeteer: { headless: true },
});

client.on('qr', qr => qrcode.generate(qr, { small: true }));
client.on('ready', () => console.log(`${cfg.nama} siap menerima pesan WhatsApp.`));
client.on('auth_failure', () => console.error('Login WhatsApp gagal.'));
client.on('disconnected', () => console.log('WhatsApp terputus.'));

client.on('message', async msg => {
  if (msg.fromMe || msg.from === 'status@broadcast' || msg.from.endsWith('@g.us')) return;
  try {
    if (msg.type !== 'chat' && msg.type !== 'location') {
      await client.sendMessage(msg.from, 'Latihan ini menerima teks dan lokasi. Ketik menu.');
      return;
    }
    const teks = msg.type === 'location'
      ? `${msg.location.latitude},${msg.location.longitude}`
      : msg.body;
    const balasan = await handle(msg.from, { teks });
    for (const pesan of balasan) await client.sendMessage(msg.from, pesan);
  } catch {
    console.error('Pesan belum selesai diproses atau dikirim.');
  }
});

client.initialize().catch(() => console.error('WhatsApp belum dapat dimulai.'));
```

`client.on` mendaftarkan tindakan saat suatu peristiwa terjadi. Peristiwa `qr` berarti login memerlukan QR, `ready` berarti koneksi siap, dan `message` berarti pesan diterima. `headless` menjalankan browser tanpa jendela yang terlihat.

`LocalAuth` menyimpan sesi login dalam `.wwebjs_auth`, sehingga login dapat digunakan kembali. Sesi login ini berbeda dari sesi percakapan dalam `src/session.js`: yang satu menjaga akun terhubung, yang lain mengingat isi percakapan. Rujukan: [panduan autentikasi](https://wwebjs.dev/guide/creating-your-bot/authentication.html).

### Menautkan akun dan menguji

1. Jalankan `npm.cmd start`.
2. Tunggu QR muncul di terminal.
3. Pada ponsel dengan akun WhatsApp bot, buka **Perangkat tertaut → Tautkan perangkat**, lalu pindai QR. Letak menu dapat berbeda antarperangkat.
4. Tunggu terminal menampilkan bahwa Rara siap menerima pesan.
5. Dari nomor penguji yang berbeda, kirim `menu` ke nomor bot.
6. Ulangi alur pengaduan, pencarian fasilitas, dan konsultasi fiktif.
7. Untuk lingkungan, pilih `3` sebelum mengirim koordinat atau lokasi WhatsApp.

Untuk membandingkan contoh integrasi dasar, lihat [panduan membuat bot whatsapp-web.js](https://wwebjs.dev/guide/creating-your-bot/).

Jangan menjalankan dua proses WhatsApp dengan folder sesi login yang sama. Setelah mengubah kode atau `.env`, hentikan proses lama dengan `Ctrl+C`, kemudian jalankan lagi. Bot di laptop hanya aktif ketika prosesnya berjalan dan komputer serta jaringan mendukung koneksi.

## 13 Mengembangkan latihan menjadi Rara lengkap

Peserta sekarang sudah membuat fondasi empat layanan. Rara pada proyek Sehatku menambahkan pemahaman pesan bebas, asesmen terarah, pemeriksaan respons AI, pencarian fasilitas nyata, pengelolaan koneksi, serta pengiriman banner dan polling.

Referensi berikut adalah **file lokal pada proyek ini**. Pengajar dapat membuka file tersebut untuk dibahas dan diketik bertahap; tidak diperlukan GitHub. Tautan relatif bekerja jika panduan disimpan bersama folder proyek.

### Susunan proyek Rara lengkap

```text
sehatku-bot/
  assets/banner-selaras.jpg
  konten/selaras.txt
  src/
    config.js
    pesan.js
    session.js
    ai.js
    asesmen.js
    konsultasi.js
    mutu.js
    fallback.js
    faskes.js
    cuaca.js
    udara.js
    pengaduan.js
    handler.js
    whatsapp.js
    login.js
  scripts/cek-ai.js
  test/
  docs/
  .env.example
  .env
  .gitignore
  index.js
  simulasi.js
  package.json
  package-lock.json
```

### Tahap pengembangan dan urutan membaca kode

| Tahap | Yang dibangun | Referensi lokal dan hal yang perlu dijelaskan |
| --- | --- | --- |
| 1 | Konfigurasi dan menu lengkap | [config.js](../src/config.js), [pesan.js](../src/pesan.js), [.env.example](../.env.example): nama pengaturan dan teks layanan |
| 2 | Sesi dan catatan konsultasi | [session.js](../src/session.js), [konsultasi.js](../src/konsultasi.js): profil, keluhan, reset, ringkasan |
| 3 | Pertanyaan lanjutan | [asesmen.js](../src/asesmen.js): tentukan data yang belum diketahui dan pertanyaan berikutnya |
| 4 | AI dan respons cadangan | [ai.js](../src/ai.js), [fallback.js](../src/fallback.js): intent, JSON, riwayat, timeout, model cadangan |
| 5 | Pemeriksaan dan penyajian jawaban | [mutu.js](../src/mutu.js): pola yang diperiksa dan cara jawaban disusun |
| 6 | Fasilitas kesehatan nyata | [faskes.js](../src/faskes.js): alamat ke koordinat, pencarian beberapa sumber, jarak, hasil cadangan |
| 7 | Lingkungan yang lebih lengkap | [cuaca.js](../src/cuaca.js), [udara.js](../src/udara.js): cache, waktu data, kategori AQI, kegagalan parsial |
| 8 | Pengaduan dan perpindahan menu | [pengaduan.js](../src/pengaduan.js): draf terpisah, lanjutkan draf, pembatalan |
| 9 | Penggabungan seluruh alur | [handler.js](../src/handler.js), [simulasi.js](../simulasi.js): urutan perintah dan pengujian tanpa WhatsApp |
| 10 | Koneksi dan pengiriman WhatsApp | [login.js](../src/login.js), [whatsapp.js](../src/whatsapp.js), [index.js](../index.js): QR, pairing, antrean, deduplikasi, media, polling |

Jangan mengganti satu file latihan dengan file versi lengkap secara acak. Contohnya, latihan menyimpan properti `history[].text`, sedangkan modul utama menggunakan bentuk data lain. Kembangkan dan sesuaikan antarmuka fungsi bersama-sama, atau siapkan folder baru untuk membangun ulang versi lengkap dengan seluruh modul yang sesuai.

### Mengajarkan asesmen konsultasi

Mulai dari konsep bahwa program perlu mengetahui apa yang sudah dijawab. Catat usia, durasi keluhan, dan keterangan tambahan pada sesi. Pilih pertanyaan dari data yang belum tersedia, bukan terus mengulang pertanyaan yang sama.

Pada Rara lengkap, `konsultasi.js` mencatat informasi, `asesmen.js` menentukan pertanyaan berikutnya, lalu `handler.js` menggabungkannya dengan respons AI. Aturan lokal untuk kondisi yang dianggap darurat dapat berjalan sebelum permintaan AI. Ini merupakan aturan aplikasi yang terbatas, belum alat triase klinis tervalidasi.

### Mengajarkan fungsi mutu.js

Gunakan file yang sedang dibuka di editor, [src/mutu.js](../src/mutu.js), sebagai contoh pemisahan tanggung jawab:

| Fungsi | Pertanyaan yang dijawab |
| --- | --- |
| `periksa` | Apakah teks mengandung pola seperti kepastian diagnosis, dosis personal, atau anjuran yang berlebihan? |
| `susun` | Apakah percakapan masih menggali informasi atau sudah menyajikan rekomendasi? |
| `formatRekomendasi` | Bagaimana data keluhan, kemungkinan penyebab, langkah awal, dan tanda bahaya ditata? |

Contoh diskusi: teks fiktif yang menyatakan diagnosis pasti seharusnya ditandai oleh pemeriksaan pola. Jika ada masalah, pengatur pesan mengganti respons dengan panduan umum. Pemeriksaan pola ini membantu menyaring respons, tetapi tidak membuktikan jawaban sudah benar secara medis.

Saat mengajar, jelaskan hubungan tiga komponen: prompt memberi instruksi kepada AI, pemeriksaan mutu menilai pola pada keluaran, dan kode pengatur pesan memutuskan balasan yang dikirim.

### Mengajarkan pencarian fasilitas

Versi latihan membuat tautan Maps. Untuk menghasilkan daftar fasilitas di dalam chat, bangun langkah berikut dengan mempelajari `faskes.js`:

1. Terima lokasi GPS atau alamat yang diketik.
2. Ubah alamat menjadi koordinat melalui proses bernama geocoding.
3. Cari jenis fasilitas pada sekitar koordinat tersebut.
4. Gabungkan hasil dan hilangkan fasilitas yang sama.
5. Hitung perkiraan jarak garis lurus untuk hasil berkoordinat.
6. Susun nama, alamat, jarak, dan tautan navigasi.
7. Jika data kosong atau layanan gagal, sediakan tautan pencarian Maps.

Proyek menggunakan sumber Google Places secara opsional serta Nominatim dan Overpass. `GOOGLE_MAPS_API_KEY` dibaca oleh konfigurasi proyek dan dapat ditambahkan ke `.env` jika integrasi Google dipilih. Jangan menyamakan jarak garis lurus dengan jarak atau waktu perjalanan.

### Mengajarkan data cuaca dan kualitas udara

Pisahkan modul cuaca dan udara seperti pada proyek utama. Tambahkan cache, yaitu penyimpanan hasil sementara agar permintaan yang sama tidak selalu menghubungi API. Validasi nilai data sebelum menampilkan hasil, pertahankan waktu data, dan tangani setiap sumber secara terpisah.

Tunjukkan bahwa angka cuaca dan polusi harus berasal dari layanan data, sedangkan AI dapat membantu percakapan. Jangan meminta AI mengarang suhu atau AQI terkini.

### Mengajarkan banner dan polling

Pada proyek utama, sapaan dapat memakai gambar `assets/banner-selaras.jpg`, dan pilihan layanan memakai polling. Modul `whatsapp.js` mengubah pesan menu menjadi bentuk kiriman tersebut. Jika media gagal, bot mencoba mengirim versi teks.

Untuk memulai pengembangan lengkap dengan menu teks, gunakan pengaturan berikut pada `.env` versi lengkap:

```dotenv
MENU_INTERAKTIF=false
MENU_POLLING=false
PAIRING_NUMBER=
PANEL_PORT=0
```

Pengaturan ini hanya berlaku jika memakai konfigurasi dan modul dari **proyek lengkap**, bukan kode versi latihan. Setelah alur teks berhasil, pasang gambar pada folder `assets`, lalu aktifkan tampilan tambahan satu per satu.

### Isi tentang layanan dan cara login

`konten/selaras.txt` memisahkan penjelasan layanan dari kode. Pengajar dapat mengubah isinya tanpa membongkar pengatur pesan. Modul `login.js` menyediakan QR, kode tautan jika `PAIRING_NUMBER` diisi, serta panel login opsional.

Jika panel digunakan, isi token akses sesuai pengaturan panel. Untuk kelas awal, cukup gunakan QR terminal dan panel dimatikan agar peserta fokus pada alur chatbot.

## 14 Menyiapkan ulang Rara lengkap tanpa GitHub

Untuk kelas lanjutan, pengajar menyiapkan bahan sumber lokal yang berisi file kode, aset, konten, dan tes pada proyek ini. Keluarkan `.env`, `node_modules`, `.wwebjs_auth`, serta `.wwebjs_cache` dari bahan yang dibagikan. Bahan ini berfungsi sebagai referensi untuk membaca dan menulis ulang modul; bukan pengganti penjelasan tahap pembuatannya.

Pada folder kosong khusus Rara lengkap:

1. Jalankan `npm.cmd init -y`.
2. Pasang empat library langsung melalui npm.
3. Buat folder dan ketik file sesuai susunan proyek lengkap.
4. Gunakan antarmuka dan isi modul yang saling sesuai dari bahan lokal, lalu bahas per tahap pada bab 13.
5. Siapkan `.env` sendiri berdasarkan contoh konfigurasi.
6. Jalankan simulasi, tes, baru koneksi WhatsApp.

Perintah pemasangan langsungnya:

```powershell
npm.cmd install --save-exact dotenv@16.4.5 whatsapp-web.js@1.34.8 qrcode-terminal@0.12.0 qrcode@1.5.4
npm.cmd pkg set "scripts.start=node index.js" "scripts.simulasi=node simulasi.js" "scripts.test=node --test" "scripts.cek-ai=node scripts/cek-ai.js"
```

Jika `.env` belum ada, buat file baru dari contoh. Pada folder baru tersebut dapat digunakan:

```powershell
Copy-Item .env.example .env
```

Jangan jalankan perintah penyalinan ini pada instalasi yang sudah memiliki `.env` berisi key. Edit konfigurasi yang sudah ada tanpa menimpanya.

Sesudah seluruh file versi lengkap tersedia, perintah berikut mempunyai fungsi berbeda:

| Perintah | Yang diperiksa |
| --- | --- |
| `npm.cmd run simulasi` | Alur percakapan melalui terminal |
| `npm.cmd test` | Tes otomatis dalam folder `test` dengan layanan tiruan |
| `npm.cmd run cek-ai` | Satu permintaan AI asli; memakai kuota API |
| `npm.cmd run cek-ai -- --models` | Daftar model teks Flash yang dilaporkan API Gemini; bukan jaminan semua dapat dipanggil |
| `npm.cmd start` | Koneksi WhatsApp asli dan penerimaan pesan |

`cek-ai` dan tes proyek lengkap tidak tersedia pada latihan dasar sampai file dan perintahnya dibuat. Tes otomatis yang berhasil tidak membuktikan API key, kuota, dan WhatsApp sedang aktif.

Jika kelak peserta menerima `package.json` dan `package-lock.json` yang sudah sesuai, gunakan `npm.cmd ci` untuk memasang ulang dependensi berdasarkan lockfile. Pada proyek yang baru dibuat dan belum mempunyai lockfile, gunakan `npm.cmd install` atau perintah paket di atas.

## 15 Menguji hasil bersama peserta

Gunakan data fiktif dan periksa perilaku, bukan hanya apakah program tidak berhenti.

| Pengujian | Hasil versi latihan yang diharapkan |
| --- | --- |
| Ketik `menu` | Empat pilihan tampil |
| Pilih `1` saat key kosong | Ada pemberitahuan AI belum tersedia setelah mengirim contoh keluhan |
| Pilih `2`, masukkan jenis fasilitas dan daerah | Tautan pencarian Maps memuat permintaan tersebut |
| Pilih `3`, masukkan koordinat valid | Data lingkungan tampil jika API dapat dijangkau |
| Masukkan `999,999` pada menu lingkungan | Koordinat ditolak |
| Salah satu sumber lingkungan gagal | Hasil sumber lain yang berhasil tetap tampil |
| Selesaikan menu `4` | Draf berisi kejadian, lokasi, dan harapan; belum dikirim ke instansi |
| Ketik `batal` ketika mengisi pengaduan | Draf dibatalkan |
| Ketik `hapus data` | Sesi percakapan pengguna dihapus |
| Dua nomor penguji memakai menu berbeda | Tahap percakapan tidak bercampur |
| Kirim foto pada WhatsApp latihan | Bot meminta teks atau lokasi |
| Hentikan program | Bot berhenti melayani sampai dijalankan kembali |

Untuk Rara lengkap, tambahkan pengujian pemahaman pesan bebas, ringkasan konsultasi, perpindahan layanan, melanjutkan draf, filter mutu, polling, dan kegagalan pengiriman media. Cakupan pengujian proyek dibahas pada [Mutu dan Pengujian](MUTU-DAN-PENGUJIAN.md).

Jangan meminta peserta mengirim pesan massal untuk menguji bot. Beberapa percakapan terarah dari nomor penguji cukup untuk memeriksa alur kelas.

## 16 Mengatasi masalah yang sering muncul

| Gejala | Kemungkinan penyebab | Langkah pemeriksaan |
| --- | --- | --- |
| `node` tidak dikenali | Instalasi atau PATH belum terbaca | Buka ulang terminal; periksa instalasi Node.js |
| `npm.ps1 cannot be loaded` | PowerShell membatasi skrip | Jalankan bentuk `npm.cmd` seperti dalam panduan |
| `ENOENT` terkait package.json | Terminal berada di folder salah | Jalankan `Get-Location`; buka folder latihan yang benar |
| `Cannot find module 'dotenv'` | Library belum dipasang di folder ini | Periksa lokasi, kemudian pasang paket melalui npm |
| `Cannot find module './src/handler'` | Nama atau letak file salah | Cocokkan susunan folder dan ejaan file |
| `SyntaxError` | Tanda kutip, kurung, atau koma tidak lengkap | Buka file dan nomor baris yang disebut error |
| Nama bot tidak berubah | File belum disimpan atau proses belum dimulai ulang | Simpan, hentikan proses lama, jalankan lagi |
| AI selalu belum tersedia | Key/model kosong, akses bermasalah, atau jaringan gagal | Periksa `.env`, status HTTP pada terminal, dan akses model |
| AI mendapat 400 | Bentuk permintaan atau parameter tidak diterima | Cocokkan kode dengan dokumentasi endpoint dan model |
| AI mendapat 401/403 | Autentikasi atau izin akses bermasalah | Periksa key, pembatasan key, project, dan izin layanan |
| AI mendapat 404 | Model atau endpoint tidak tersedia | Periksa ID model; pada proyek lengkap gunakan pemeriksaan model |
| AI mendapat 429 | Kuota atau batas laju terlampaui | Periksa kuota dan penagihan, lalu kurangi permintaan |
| Pemasangan WhatsApp gagal mengunduh browser | Jaringan atau unduhan Puppeteer terganggu | Baca pesan pemasangan dan periksa koneksi/akses unduhan |
| QR belum muncul | Inisialisasi browser belum selesai atau gagal | Tunggu log; periksa kesalahan browser pada terminal |
| WhatsApp tidak membalas | Belum ready, proses berhenti, atau pengujian dari pengirim yang diabaikan | Tunggu ready dan uji dari nomor lain lewat chat pribadi |
| Login dipakai dua proses | Dua terminal menjalankan sesi yang sama | Hentikan duplikat dan sisakan satu proses |
| Lingkungan tidak berisi data | API gagal atau nilainya tidak tersedia | Uji koordinat valid dan periksa koneksi; jangan membuat angka pengganti |

Ajarkan peserta membaca kesalahan dengan urutan: **pesan error → nama file → nomor baris → langkah yang baru dilakukan**. Jangan langsung menghapus seluruh proyek atau mengganti semua library sekaligus.

## 17 Menjalankan dan memelihara bot setelah praktik

Pada laptop, `npm.cmd start` menjaga bot hidup selama proses berjalan. Menutup terminal, mematikan komputer, atau mode tidur dapat menghentikan layanan. Nama prompt yang menyebut aktif sepanjang hari tidak membuat komputer otomatis berjalan 24 jam.

Untuk tahap server, jelaskan konsep VPS sebagai komputer di pusat data yang menjalankan program terus-menerus. Persiapkan lingkungan Node.js, browser beserta kebutuhan sistemnya, konfigurasi, pengelola proses, log, dan cara memulai ulang. Itu merupakan tahap operasional terpisah setelah fungsi lokal dipahami.

Sebelum layanan Rara digunakan masyarakat, dibutuhkan peninjauan klinis atas materi kesehatan, pengamanan data, penanganan kegagalan, dan integrasi WhatsApp yang sesuai kebutuhan layanan. Filter kata dan prompt pada aplikasi belum menggantikan proses tersebut.

Simpan salinan kode, aset, konten, dan lockfile. Simpan rahasia serta sesi login secara terpisah dengan akses terbatas. Saat memperbarui, catat perubahan, uji simulasi terlebih dahulu, lalu mulai ulang satu proses bot.

## 18 Latihan mandiri dan evaluasi pemahaman

Minta peserta melakukan perubahan kecil berikut dan menerangkan bagian kode yang bertanggung jawab:

1. Ubah nama bot melalui `.env`, lalu buktikan perubahannya setelah program dimulai ulang.
2. Ubah sapaan tanpa mengubah koneksi WhatsApp.
3. Tambahkan pertanyaan pengaduan, misalnya jenis masalah, lalu tampilkan dalam draf.
4. Coba koordinat yang salah dan jelaskan mengapa program menolaknya.
5. Kosongkan key di **folder latihan**, lalu tunjukkan menu mana yang tetap berfungsi.
6. Pada bahan Rara lengkap, telusuri perjalanan satu pesan dari `index.js` ke `whatsapp.js`, `handler.js`, modul layanan, lalu kembali menjadi balasan.

Gunakan pertanyaan evaluasi berikut:

- Apa perbedaan Node.js, npm, dan library?
- Mengapa membuat chatbot tidak harus dimulai dari GitHub?
- Apa bedanya sesi WhatsApp dan sesi percakapan?
- Mengapa API key dan ID model merupakan dua pengaturan berbeda?
- Bagian mana yang membutuhkan internet dan bagian mana yang dapat diproses lokal?
- Mengapa pengaduan selesai belum berarti laporan terkirim ke instansi?
- Mengapa respons AI masih perlu diperiksa?
- Apa yang terjadi jika laptop dimatikan?

Peserta memahami fondasinya ketika dapat menjelaskan alur pesan dengan kata-kata sendiri, membuat satu perubahan kecil, dan menunjukkan hasil pengujiannya.

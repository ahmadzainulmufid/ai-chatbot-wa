# Rara — Rawat Raga
Asisten AI WhatsApp pada layanan Sehatku dengan empat layanan: konsultasi awal kesehatan, lokasi fasilitas kesehatan, cuaca & kualitas udara, serta pengaduan masyarakat terkait kesehatan dan lingkungan. Rara mengidentifikasi kebutuhan dari pilihan menu atau pesan bebas, lalu memberi informasi, rekomendasi, atau arahan sesuai konteks pengguna. Rara bukan dokter dan tidak menyediakan diagnosis, resep, booking dokter, pembayaran, atau pengantaran obat.

## Panduan belajar dari nol

Untuk bahan mengajar pemula, baca [Panduan Membuat Chatbot Rara dari Nol](docs/PANDUAN-MEMBUAT-RARA-DARI-NOL.md). Panduan dimulai dari folder kosong, instalasi alat dan library melalui npm, penulisan bot latihan, simulasi, koneksi WhatsApp, hingga pengembangan menuju struktur Rara lengkap.

## Menjalankan
Kebutuhan: Node.js 18+ dan nomor WhatsApp untuk bot.
1. Jalankan `npm.cmd install` di Windows.
2. Untuk instalasi baru, salin `.env.example` menjadi `.env`. Jangan menimpa API key instalasi yang sudah ada.
3. Isi `GEMINI_API_KEY`, gunakan `AI_PROVIDER=gemini`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_FALLBACK_MODEL=gemini-3.1-flash-lite`, dan `BOT_NAME=Rara`.
4. Jalankan `npm.cmd run simulasi` untuk percakapan di terminal atau `npm.cmd start` untuk WhatsApp, lalu scan QR perangkat tertaut.
5. Setelah mengubah kode atau .env, hentikan proses bot lama dengan Ctrl+C dan jalankan ulang. Jangan jalankan dua proses WhatsApp dengan sesi login yang sama.

Jika log menampilkan `Kirim gambar gagal`, bot tetap mengirim sapaan teks dan menu polling. File banner bawaan adalah JPEG di `assets/banner-selaras.jpg`. Proyek memakai `whatsapp-web.js` minimal 1.34.8 yang menyertakan perbaikan benturan ID internal model media (`__x_id`); versi 1.34.7 memiliki [laporan kegagalan pengiriman media](https://github.com/wwebjs/whatsapp-web.js/issues/201921). Setelah memperbarui kode beserta `package-lock.json` di server, jalankan `npm ci` lalu `pm2 restart rara --update-env` jika nama proses PM2 adalah `rara`. Versi library ditampilkan saat bot siap. `git pull` saja tidak mengganti dependensi yang sudah terpasang.

Log kegagalan banner menyertakan kategori: `BANNER_TIDAK_ADA` (periksa `BANNER_FILE` dan file di server), `BANNER_AKSES` (izin baca), `WA_MEDIA_ID` (dependensi lama), `WA_MEDIA_UPLOAD` (unggah), `WA_MEDIA_PREP` (penyiapan media), `WA_TIMEOUT`, `WA_SESI`, atau `WA_TANPA_HASIL`. Log tidak mencetak caption, nomor pengirim, atau isi error mentah. Pengiriman gambar tidak diulang otomatis karena error/timeout dapat terjadi setelah pesan diterima.

Di Linux/macOS gunakan `npm`. Tidak perlu mengganti API key hanya karena model mendapat 404. Model utama Gemini adalah Flash-Lite 3.5 dan cadangannya Flash-Lite 3.1. Setelah timeout, gangguan jaringan, HTTP 404, atau HTTP 500/502/503/504, kode mencoba model cadangan satu kali dengan konteks yang sama. Error auth/kuota tidak diulang. Tiap model mendapat maksimal 12 detik, termasuk membaca body respons: dua percobaan biasanya dibatasi sekitar 24 detik, ditambah penjadwalan proses. AI_TIMEOUT_MS membatasi total waktu (default 45 detik, nilai valid 5.000–120.000 ms); menaikkannya tidak memperpanjang batas 12 detik per model. Saat menunggu AI, bot memakai indikator mengetik WhatsApp tanpa notifikasi timer terpisah agar tidak ada pesan menunggu yang muncul setelah jawaban. Jika kedua model gagal, Rara memakai panduan umum dengan pemberitahuan.
Dokumentasi: [Gemini generateContent](https://ai.google.dev/api/generate-content).


## Menjalankan terus-menerus di server

Untuk VPS AlmaLinux, ikuti [panduan server dan pemulihan koneksi](docs/SERVER-ALMALINUX.md). Gunakan `ecosystem.config.js` untuk satu proses PM2, simpan daftar proses, lalu pasang startup systemd. Kode memeriksa koneksi WhatsApp dan mengakhiri proses yang rusak agar pengelola proses dapat memulai ulang. Menjalankan `npm start` saja belum menyediakan restart otomatis. Akun yang logout tetap perlu ditautkan ulang.

Pada `whatsapp-web.js` 1.34.8, `index.js` memasang workaround benturan binding seperti `onQRChangedEvent ... already exists` sebelum memuat `Client`. Workaround ada di `src/kompatibilitas-whatsapp.js`, sehingga tidak perlu mengedit `node_modules`. Pasang seluruh file kode yang sesuai bersama-sama. Pemeriksaan koneksi juga memeriksa keberadaan fungsi kirim/penerima pesan; progres sinkronisasi setelah `ready` tidak memicu restart pemuatan yang keliru.

## Tampilan menu & susunan jawaban
- **Sapaan pertama** dikirim sebagai banner `assets/banner-selaras.jpg` (Rara · Virtual Assistant #SELARAS) + **menu polling** yang bisa diketuk. WhatsApp tidak mengizinkan tombol untuk akun non-API resmi, jadi polling dipakai sebagai gantinya. Angka tetap bisa diketik.
- Pengaturan `.env`: `MENU_INTERAKTIF` (banner), `MENU_POLLING` (polling / menu angka), `BANNER_FILE` (gambar banner).
- Isi **Tentang #SELARAS** ada di `konten/selaras.txt` dan bisa diedit tanpa mengubah kode (langsung berlaku, tanpa restart).
- **Cuaca & Kualitas Udara** memakai [Open-Meteo Weather API](https://open-meteo.com/en/docs) dan [Air Quality API](https://open-meteo.com/en/docs/air-quality-api) (model CAMS): kondisi cuaca, suhu/terasa, kelembapan, curah hujan, angin, indeks US AQI, PM2.5, PM10, serta anjuran aktivitas dan perlindungan kesehatan. Keduanya diambil paralel; gangguan satu sumber tidak menghilangkan hasil sumber lain. Cuaca memakai zona waktu lokasi, sedangkan waktu kualitas udara ditampilkan dalam WIB. Angka merupakan perkiraan model dan bukan peringatan resmi. API publik tidak memerlukan key untuk penggunaan non-komersial sesuai ketentuan penyedia.
- **Pengaduan Masyarakat** mengumpulkan kejadian/masukan dan waktu, lokasi teks/GPS, serta harapan tindak lanjut. Hasilnya draf yang dapat disalin pengguna; belum ada pengiriman ke instansi, nomor tiket, penyimpanan permanen, atau jaminan tindak lanjut. Draf terpisah dari catatan konsultasi.
- **Susunan jawaban konsultasi:**
  1. Sejak balasan pertama: kemungkinan penyebab → langkah praktis → kapan periksa → tanda bahaya, dalam satu pesan ringkas.
  2. Bila perlu, tambahkan satu pertanyaan tentang usia/durasi yang belum diketahui atau skrining alergi. Saran awal tidak menunggu kuesioner riwayat dan obat selesai. Data lengkap tersedia melalui `ringkasan`.
  3. Demam lebih dari 3 hari mendapat arahan pemeriksaan hari ini; demam pada bayi di bawah 3 bulan diarahkan segera. Respons AI yang tidak lengkap, terlalu panjang, atau gagal pemeriksaan pola diganti panduan umum yang utuh.
  4. Pertanyaan lanjutan dan edukasi dijawab langsung oleh AI sesuai konteks, tanpa mengulang seluruh saran awal. Materi rujukan dapat diperluas melalui `konten/pengetahuan.json` tanpa mengedit kode. Chat tidak otomatis melatih ulang model.
- Rara menjawab **semua keluhan kesehatan** (bukan hanya pernapasan). Kondisi darurat (nyeri dada, sesak berat, pingsan, dll.) langsung dibalas nomor 119/112.

## Menu dan perintah
| Input | Layanan |
|---|---|
| 1 / konsultasi | Konsultasi kesehatan: informasi awal keluhan, gejala ISPA, dan pencegahan |
| 2 / cari faskes | Lokasi fasilitas kesehatan: puskesmas, rumah sakit, klinik, apotek |
| 3 / cuaca / udara | Cuaca & kualitas udara — kirim lokasi atau ketik nama daerah |
| 4 / pengaduan | Pengaduan masyarakat: keluhan, aspirasi, dan masukan kesehatan/lingkungan |
| ringkasan / selesai | Ringkasan keterangan konsultasi pengguna |
| ringkasan pengaduan | Lihat draf pengaduan sementara |
| lanjut pengaduan | Lanjutkan draf setelah berpindah ke menu lain |
| pengaduan baru / batal | Ganti draf / batalkan draf saat berada di alur pengaduan |
| darurat | Informasi pertolongan darurat |
| tips | Tips hidup sehat |
| tentang | Tentang Rara / #SELARAS (isi dari `konten/selaras.txt`) |
| privasi / bantuan | Privasi & batasan Rara |
| menu / 0 | Kembali ke menu dengan catatan konsultasi tetap tersedia |
| keluhan baru / reset / hapus data | Menghapus sesi bot dan memulai ulang |

Polling dan menu teks memuat empat layanan dalam urutan yang sama. Kalimat bebas juga dipahami, misalnya `cuaca di Depok`, `kualitas udara di Depok`, `cari apotek di Cilodong`, atau `Saya mau lapor pembakaran sampah setiap sore`.

Angka 1–4 dan 0 selalu perintah menu. Jawab usia dengan *usia 3 tahun*, durasi dengan *3 hari*, dan skala dengan *nyeri 3/10*. Keluhan baru milik orang lain sebaiknya diawali *keluhan baru* agar konteks tidak tercampur.

Contoh pengaduan: `4` → `Sampah menumpuk dan dibakar sejak kemarin sore` → `Jl. Contoh, Depok` (atau lokasi WhatsApp) → `Mohon sampah diangkut dan pembakaran dihentikan`. Rara menampilkan draf berisi seluruh keterangan dan arahan untuk menyampaikannya ke pengelola fasilitas/dinas terkait. Ketik `menu` untuk berpindah layanan; draf tetap tersedia selama sesi aktif, lalu gunakan `lanjut pengaduan`.

Contoh:
- `Sudah 3 hari sakit kepala sebelah, kadang mual, usia 25`
- `Gatal dan bentol setelah makan udang, mulai 1 jam lalu, usia 25`
- `cari klinik di Cilodong Depok`, lalu `apotek` untuk memakai lokasi sebelumnya
- Kirim lokasi WhatsApp lewat Lampiran → Lokasi. Simulasi: `/lokasi -6.4846,106.8773`

## Perilaku layanan
- Percakapan AI langsung memberi kemungkinan penyebab, langkah awal, dan arahan pemeriksaan sesuai informasi yang tersedia. Pertanyaan tambahan tidak menunda saran non-obat.
- Mode cadangan memakai susunan ringkas yang sama dan mempertahankan catatan keluhan. Panduan ini terbatas dan tidak menggantikan triase tenaga medis.
- Tanda bahaya tertentu ditangani sebelum AI, termasuk bengkak lidah/bibir dan sulit bernapas. Deteksi kata kunci dapat melewatkan atau salah menafsirkan pesan; jangan mengandalkan bot untuk keadaan darurat.
- Pencarian fasilitas berjalan tanpa AI: Google Places opsional, Nominatim/Overpass sebagai sumber lain, lalu tautan Maps jika data kosong/gagal. Google mendapat 0 hasil bukan berarti semua sumber gagal.
- Jenis fasilitas dapat diganti tanpa mengirim lokasi ulang. GPS maupun alamat ketikan menampilkan jarak garis lurus dari titik acuan yang terlihat pada peta. Alamat ambigu perlu dipilih dengan `lokasi 1`; hasil dibatasi radius dan tidak diperluas otomatis. Ketik `radius 1 km` atau `perluas radius` bila diperlukan. Jam buka dan kelengkapan data perlu dikonfirmasi kepada fasilitas.
- Pesan per pengirim diproses berurutan untuk menjaga konteks. Riwayat AI dibatasi; catatan pengguna pada ringkasan menyimpan paling banyak 30 pesan.

## Privasi dan batas operasional
Riwayat bot dan draf pengaduan hanya di memori dan dibersihkan setelah 30 menit tidak aktif (dapat diatur melalui SESSION_TIMEOUT_MENIT). Reset/restart menghapus catatan bot, bukan pesan pada WhatsApp atau data yang telah diterima penyedia.
Isi konsultasi dan pesan yang memerlukan pengenalan intent dikirim ke penyedia AI sesuai konfigurasi. Alur pengaduan yang sudah aktif diproses lokal tanpa AI. Alamat/koordinat pencarian dipakai oleh penyedia Google/OSM dan Open-Meteo sesuai layanan. Lokasi kejadian pada alur pengaduan hanya dimasukkan ke draf. Jangan mengirim NIK, informasi pembayaran, atau dokumen pribadi.
Log pesan masuk tidak menampilkan nomor atau isi keluhan. Jangan mempublikasikan .env, .wwebjs_auth, atau .wwebjs_cache.
whatsapp-web.js memakai otomasi WhatsApp Web. Untuk layanan produksi perlu evaluasi kebijakan Meta, integrasi WhatsApp Business Cloud API, tinjauan klinis, pengamanan data, dan sistem rujukan tenaga kesehatan.

## Berkas utama dan pengujian
- index.js: koneksi WhatsApp dan pengiriman pesan
- src/handler.js: menu, antrean per pengguna, konsultasi dan pencarian
- src/konsultasi.js: pencatatan, ringkasan, skrining lokal, percakapan cadangan
- src/ai.js: prompt Rara, Gemini/Claude, timeout dan migrasi model
- src/session.js: sesi sementara dan kedaluwarsa
- src/faskes.js: pencarian fasilitas nyata
- src/asesmen.js: pertanyaan lanjutan berdasarkan data yang belum terisi
- src/mutu.js: filter pola respons AI dan penyusunan saran ringkas
- src/cuaca.js dan src/udara.js: data cuaca, kualitas udara, cache, dan penyajian anjuran
- src/pengaduan.js: pengumpulan keterangan dan draf pengaduan sementara
- src/whatsapp.js: antrean sampai pengiriman selesai serta deduplikasi event
- src/pesan.js dan src/fallback.js: template serta panduan umum
- test/bot.test.js: regresi alur tanpa koneksi WhatsApp/API asli
- test/rara.test.js: pengaduan utuh melalui transport WhatsApp, perpindahan layanan, cuaca, dan kegagalan parsial sumber data
- test/konsultasi.test.js, test/konsultasi-ringkas.test.js, test/whatsapp.test.js, test/percakapan-whatsapp.test.js: saran sejak balasan pertama, asesmen, filter mutu, transport, dan percakapan utuh

Rincian sumber panduan, cakupan pengujian, dan keterbatasan tersedia di [Mutu dan Pengujian](docs/MUTU-DAN-PENGUJIAN.md). Aturan medis belum mendapat peninjauan klinis. Pengiriman WhatsApp diuji dengan simulasi yang memakai transport dan handler asli; perubahan ini tidak mengirim pesan ke kontak nyata.

Cara menambah referensi dan penjelasan pemilihan alamat/jarak tersedia di [Pengembangan AI dan Faskes](docs/PENGEMBANGAN-AI-DAN-FASKES.md).

Jalankan `npm.cmd test`. API AI dan pencarian diganti tiruan dalam pengujian, sehingga hasil tes bukan bukti bahwa key, kuota, pencarian eksternal, atau koneksi WhatsApp aktif.

Referensi skrining: [NHS — anaphylaxis](https://www.nhs.uk/conditions/anaphylaxis/) dan [NHS — headaches](https://www.nhs.uk/symptoms/headaches/).

## Pemeriksaan koneksi AI
Jalankan `npm.cmd run cek-ai` untuk menguji satu sapaan singkat ke penyedia AI aktif. Pemeriksaan ini memanggil API asli dan memakai kuota; tidak mengirim keluhan atau nomor WhatsApp dan tidak menampilkan API key. Hasil menampilkan durasi serta status respons valid. Mode cadangan mengenali durasi seperti sejak kemarin, tadi pagi, semalam, hari ini, dan barusan.
Referensi: [Gemini thinking](https://ai.google.dev/gemini-api/docs/generate-content/thinking).

Opsi diagnostik: `npm.cmd run cek-ai -- --models` menampilkan daftar model teks dari API (daftar bukan jaminan model dapat dipanggil); `npm.cmd run cek-ai -- --konsultasi` menguji contoh konsultasi fiktif; `npm.cmd run cek-ai -- --model=gemini-3.5-flash-lite --konsultasi` memilih model untuk tes tanpa mengubah .env. Log menyebut model yang benar-benar menjawab. Ketersediaan dan latensi tetap bergantung pada penyedia serta jaringan.

Ucapan penutup seperti 'tidak ada Rara, terimakasih', 'terima kasih Rara', atau 'cukup dulu' dibalas langsung dengan penutup dan menu dalam satu pesan tanpa memanggil AI. Mode konsultasi ditutup, catatan ringkasan tetap tersedia. Ucapan terima kasih yang masih mengandung pertanyaan atau keluhan tetap diproses sebagai percakapan.

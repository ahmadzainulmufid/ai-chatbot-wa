# Mengembangkan jawaban AI dan ketepatan faskes

## Jawaban mengikuti kebutuhan pengguna

AI menghasilkan isi jawaban dari pertanyaan terakhir dan konteks percakapan, bukan hanya delapan kelompok panduan cadangan. Prompt membedakan dua bentuk:

- `terstruktur`: keluhan baru mendapat kemungkinan penyebab, langkah praktis, kapan diperiksa, dan tanda bahaya.
- `langsung`: pertanyaan lanjutan atau edukasi dijawab langsung tanpa mengulang seluruh penjelasan keluhan. Contoh: nama bahan aktif, mengapa suatu langkah disarankan, pencegahan, atau pertanyaan tentang vaksin.

Model memilih bentuk melalui `bentuk_jawaban`. Satu pertanyaan penting dapat ditandai melalui `pertanyaan_lanjutan`, sehingga jawaban pendek seperti usia tetap dapat dicatat. Arahan lokal yang mendesak tetap ditambahkan meski bentuk jawabannya langsung.

Informasi umum tentang bahan aktif dibedakan dari instruksi memilih/minum obat untuk individu. Informasi umum harus menyebut konteks/contoh dan perlunya memeriksa kecocokan dengan apoteker/dokter. Filter tetap menolak dosis, klaim diagnosis pasti, pengakuan sebagai dokter, serta instruksi personal yang menyamar sebagai informasi umum. Pembahasan untuk anak dan kehamilan tetap lebih terbatas. Pemeriksaan pola tidak membuktikan ketepatan klinis.

Jika AI tidak tersedia atau jawabannya ditolak, pertanyaan obat lanjutan mendapat penjelasan kebutuhan data/kecocokan, alih-alih kembali mengulang seluruh dugaan penyakit.

## Apakah AI belajar sendiri?

Permintaan chat biasa tidak melatih ulang model atau mengubah kode bot. Riwayat membantu jawaban selama sesi, sedangkan materi rujukan membantu memberi konteks fakta. Pembaruan model oleh penyedia, pengambilan referensi, dan pelatihan khusus adalah proses berbeda.

Rara kini membaca `konten/pengetahuan.json` saat ada permintaan AI. Pengelola dapat menambah materi tanpa mengedit JavaScript atau memulai ulang bot. Isi setiap entri: `id`, `judul`, `kataKunci`, `isi`, dan `sumber` yang memuat `nama` serta URL HTTPS. Gunakan ID unik dengan huruf kecil/angka/tanda hubung. Contoh:

```json
{
  "id": "topik-baru",
  "judul": "Judul materi yang sudah ditinjau",
  "kataKunci": ["istilah terkait", "pertanyaan terkait"],
  "isi": "Ringkasan fakta, batas penerapan, dan kapan perlu pemeriksaan.",
  "sumber": [{ "nama": "Nama sumber resmi", "url": "https://contoh.org/halaman" }]
}
```

Tambahkan entri sebagai elemen array JSON yang sudah ada. Materi harus ditinjau sebelum dipasang, terutama informasi obat. Aturan usia atau izin obat dari negara lain tidak otomatis menjadi izin produk di Indonesia; kesesuaian lokal perlu diperiksa.

Pemilih referensi memakai kata kunci pertanyaan dan konteks keluhan, maksimal dua entri. Ini pengambilan referensi sederhana, bukan pencarian semantik atau penjelajahan internet langsung. Model mengembalikan ID rujukan yang dipakai; aplikasi menampilkan sumber yang benar-benar tersedia pada materi, bukan URL karangan dari kolom rujukan AI. Jawaban masih dapat keliru atau kurang lengkap.

Bot tidak menyimpan chat sebagai bahan pelatihan dan tidak otomatis memasukkan pendapat pengguna ke materi. Cara memperbaikinya: kumpulkan contoh uji fiktif, telaah keluaran, perbarui materi/prompt setelah ditinjau, lalu jalankan tes regresi.

Rujukan awal: [NICE NG120](https://www.nice.org.uk/guidance/ng120/chapter/Summary-of-the-evidence) dan [NHS common cold](https://www.nhs.uk/conditions/common-cold/).

## Titik acuan dan jarak fasilitas

Alamat jalan dapat merujuk ruas panjang, beberapa segmen, atau bangunan di jalan tersebut. Nama jalan tidak selalu sama dengan posisi pengguna. Pencarian kini:

1. Mencoba pencarian jalan/kota terstruktur untuk alamat jalan.
2. Memeriksa kecocokan kata alamat serta koordinat. Alamat jalan tanpa nomor/patokan tidak otomatis diganti gedung atau pusat kota.
3. Meminta pengguna memilih bila ada beberapa titik yang terpisah. Balas `lokasi 1`, bukan angka menu `1`.
4. Menampilkan titik acuan beserta tautan peta agar dapat diperiksa.
5. Menghitung jarak garis lurus dari titik tersebut ke setiap fasilitas, termasuk jika alamat diketik.
6. Menyertakan titik awal pada tautan navigasi Google Maps. Jarak/jam perjalanan tidak dihitung oleh bot.

`Jl. Margonda Depok` dapat menghasilkan beberapa segmen di Beji dan Pancoran Mas. Pilih segmen yang dimaksud, tulis nomor bangunan atau nama patokan yang lebih spesifik, atau kirim GPS. Angka yang ditampilkan adalah jarak dari titik acuan yang dipilih, bukan jarak minimum dari seluruh garis jalan.

## Radius, sumber, dan batas hasil

Hasil di luar `RADIUS_METER` ditolak secara tegas, termasuk hasil Google yang tidak sesuai radius. Koordinat rusak dibuang. Fasilitas senama pada lokasi berbeda tidak dihapus sebagai duplikasi. Cache membedakan titik acuan, jenis, dan radius.

Radius tidak diperbesar diam-diam. Pengguna dapat mengetik `radius 1 km` atau `perluas radius`, dibatasi `MAX_RADIUS_METER` (bawaan 10 km). Radius bawaan 3 km. Hasil kosong belum membuktikan tidak ada fasilitas; data penyedia bisa tidak lengkap atau gagal diambil. Daftar yang tampil adalah hasil tersedia yang diurutkan menurut jarak, bukan jaminan seluruh fasilitas sudah ditemukan.

Google Text Search memakai batas area persegi, kemudian aplikasi menerapkan penyaringan lingkaran. OpenStreetMap melalui Overpass dan Nominatim menjadi sumber tambahan. Data/jam buka perlu dikonfirmasi ke fasilitas. Penjelasan Google tentang batas area tersedia pada [dokumentasi Text Search](https://developers.google.com/maps/documentation/places/web-service/text-search).

Geocoding Nominatim menggunakan satu antrean untuk semua pengguna proses bot, jarak antarpermintaan minimal 1,1 detik, dan cache memori 30 menit yang dibatasi jumlah entri. Tampilkan atribusi OpenStreetMap. Batasi pemakaian publik pada permintaan pengguna yang moderat, tanpa autocomplete, pencarian grid, atau unduhan massal. Banyak proses/aplikasi dengan IP yang sama tetap harus memperhatikan batas gabungan penyedia. `NOMINATIM_URL` dapat diganti melalui `.env` ke layanan sendiri/penyedia lain yang kompatibel.

Penggunaan publik wajib mengikuti [Nominatim Usage Policy](https://operations.osmfoundation.org/policies/nominatim/), termasuk maksimum satu permintaan per detik untuk aplikasi dan identitas User-Agent. Referensi parameter: [Nominatim Search](https://nominatim.org/release-docs/latest/api/Search/).

## Pengujian

Jalankan `npm test`. Tes khusus ada di `test/jawaban-langsung.test.js` dan `test/faskes.test.js`: konteks pertanyaan obat, edukasi di luar basis lokal, materi yang diperbarui, rujukan, batas informasi obat, pemilihan alamat, jarak, batas radius, cabang senama, cache, dan pilihan lokasi per sesi. Tes otomatis memakai layanan tiruan; keberhasilan tidak membuktikan seluruh penyedia atau akun WhatsApp sedang aktif.

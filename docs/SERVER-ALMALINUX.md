# Menjaga Rara berjalan pada VPS AlmaLinux

Bot membutuhkan dua lapis pemulihan: kode memeriksa koneksi WhatsApp, sedangkan pengelola proses menjalankan ulang program ketika keluar dan setelah VPS reboot. Status PM2 `online` hanya menunjukkan proses berjalan; koneksi WhatsApp tetap perlu diperiksa.

## Periksa sebelum restart

Jalankan perintah berikut di terminal VPS, menggunakan akun Linux yang biasa menjalankan bot. Ganti `rara` jika nama proses berbeda.

```bash
pm2 list
pm2 logs rara --lines 100 --nostream
uptime
free -h
df -h
```

Jika `pm2` tidak ditemukan, bot mungkin dijalankan langsung melalui terminal, systemd, Docker, atau panel hosting. Periksa cara menjalankannya sebelum menambah pengelola proses lain.

Untuk memeriksa apakah kernel menghentikan Node/Chrome karena kehabisan RAM:

```bash
sudo journalctl -k --since "24 hours ago" --no-pager | grep -Ei 'out of memory|oom|killed process'
```

| Temuan | Arti dan tindakan |
| --- | --- |
| PM2 `online`, tetapi tidak membalas `menu` | Periksa log koneksi dan pengiriman; proses hidup belum berarti WhatsApp siap |
| `stopped` / `errored` | Periksa log startup; benahi error lalu mulai ulang |
| `WA_TERPUTUS` / `WA_BROWSER_PUTUS` / `WA_HALAMAN_CRASH` | Koneksi/browser gagal; kode mengakhiri proses agar PM2 memulai ulang |
| `WA_KONEKSI_MACET` | Tiga pemeriksaan koneksi berturut-turut gagal; proses diakhiri |
| `WA_MULAI_MACET` | Startup/pemuatan tidak siap dalam lima menit; proses diakhiri |
| `WA_MULAI_GAGAL` | Periksa Chrome, `CHROME_PATH`, dependensi OS, jaringan, dan proses ganda |
| `WA_LOGOUT` atau QR baru | Akun perlu ditautkan ulang; restart tidak menggantikan login |
| `onQRChangedEvent ... already exists` | Pendaftaran binding QR berbenturan di library; pastikan `src/kompatibilitas-whatsapp.js` dan `index.js` terbaru dipasang bersama |
| `Execution context was destroyed` | Operasi browser bertepatan dengan navigasi halaman; cocokkan waktunya dengan kegagalan startup/pengiriman |
| `udara.cekUdara is not a function` | Modul yang dimuat tidak menyediakan fungsi yang dipanggil; periksa file/ekspor, lokasi proyek, dan apakah kode yang dipasang sudah satu versi |
| `Killed process` / OOM pada log kernel | Cocokkan waktu dengan gangguan; periksa penggunaan RAM oleh Node, Chrome, dan layanan lain |
| Disk penuh | Periksa log serta penyimpanan VPS; kosongkan ruang secara terarah |
| Uptime pendek | VPS baru reboot; pastikan pengaktifan saat boot sudah dipasang |

Jangan membagikan QR, kode tautan, API key, token panel, atau folder sesi ketika mengirim log untuk diagnosis. Beberapa log login memang berisi rahasia tersebut.

Log PM2 dapat berisi error dari proses lama. Angka restart adalah akumulasi, termasuk restart manual, dan bukan bukti jumlah crash. Untuk mengecek modul kualitas udara tanpa memanggil API, jalankan dari folder proyek:

```bash
node -e "console.log('cekUdara:', typeof require('./src/udara').cekUdara)"
```

Hasil yang sesuai adalah `cekUdara: function`. Jika hasilnya `undefined`, cocokkan `src/udara.js` dan `src/handler.js` dari versi proyek yang sama. Menambah API key atau restart tanpa membenahi file tidak memperbaiki ekspor yang hilang.

## Menjalankan dengan PM2

Langkah berikut untuk instalasi yang akan dikelola PM2. Jika sudah memakai systemd, Docker, atau panel yang menjaga proses, gunakan satu pengelola tersebut atau hentikan layanan lama sebelum berpindah. Jangan menjalankan dua proses dengan sesi WhatsApp yang sama.

1. Masuk ke folder proyek yang sudah berisi kode terbaru, `package-lock.json`, dan `.env` milik server. Pertahankan `.env` dan `.wwebjs_auth` yang sudah ada. Pasang dependensi dengan `npm ci`.
2. Jika PM2 belum tersedia, pasang sekali dengan `npm install -g pm2`, memakai instalasi Node dan akun layanan yang sama.
3. Jalankan `pm2 list`. Untuk mengganti entri PM2 lama yang memang bernama `rara`, jalankan `pm2 delete rara`. Jika namanya berbeda, gunakan nama yang benar. Perintah ini menghapus entri pengelola proses, bukan file sesi login. Hentikan juga proses bot yang masih dijalankan langsung di terminal.
4. Mulai satu proses dari konfigurasi proyek:

```bash
pm2 start ecosystem.config.js --only rara
pm2 save
pm2 startup
```

5. `pm2 startup` menampilkan perintah administratif yang sesuai akun dan instalasi Node. Jalankan perintah yang ditampilkan tersebut untuk memasang layanan systemd pada AlmaLinux. Jalankan PM2 sehari-hari tetap dengan akun layanan semula.
6. Periksa koneksi:

```bash
pm2 status
pm2 logs rara --lines 50 --nostream
```

Tunggu log `Rara siap`, lalu kirim `menu` dari nomor penguji. Jika muncul QR atau kode tautan, login melalui perangkat tertaut. Setelah pembaruan kode berikutnya, gunakan `pm2 restart ecosystem.config.js --only rara --update-env`, kemudian `pm2 save`.

Langkah boot mengikuti [dokumentasi startup PM2](https://pm2.keymetrics.io/docs/usage/startup/). Daftar proses perlu disimpan dengan `pm2 save`, dan perintah administratif keluaran `pm2 startup` harus dijalankan agar layanan boot benar-benar terpasang.

## Yang dilakukan konfigurasi dan kode

`ecosystem.config.js` memakai satu proses dalam mode `fork`, tanpa pengawasan perubahan file. Folder autentikasi Chrome sering berubah, sehingga `watch` tidak dipakai. PM2 memulai ulang proses yang keluar, dengan jeda 10 detik. Sepuluh startup berturut-turut yang berhenti sebelum satu menit dapat membuat status `errored`; benahi penyebabnya sebelum memulai lagi. Tidak ada restart harian terjadwal.

`src/pemulihan.js` memeriksa `client.getState()` dan keberadaan fungsi kirim/penerima pesan di halaman setiap menit sesudah WhatsApp siap. Setiap pemeriksaan dibatasi 15 detik. Tiga kegagalan berturut-turut mengakhiri proses dengan kode 1, sehingga PM2 bisa memulai Client baru. Gangguan singkat yang pulih akan menghapus hitungan kegagalan. Bot sepi pesan tetap dianggap sehat bila statusnya `CONNECTED` dan fungsi integrasi tersedia.

`src/kompatibilitas-whatsapp.js` memasang workaround khusus `whatsapp-web.js` 1.34.8 sebelum `Client` dimuat. Pendaftaran binding diserialkan per halaman/nama; hanya penolakan binding duplikat yang dikenali diabaikan. Error lain tetap diteruskan. File `node_modules` tidak diedit. Saat workaround aktif, startup mencetak `[WA_KOMPAT]`. Tinjau ulang workaround bila memperbarui library ke versi lain. Benturan pendaftaran ini dibahas pada [laporan upstream](https://github.com/wwebjs/whatsapp-web.js/issues/201852); [Puppeteer mendokumentasikan bahwa exposed function bertahan melewati navigasi](https://pptr.dev/api/puppeteer.page.exposefunction).

Progres sinkronisasi 60–99% kadang datang setelah event `ready`. Progres tersebut tidak mengubah status siap menjadi pemuatan ulang pada watchdog maupun panel login, sehingga tidak menyebabkan restart startup yang keliru.

Startup dan pemuatan setelah autentikasi dibatasi lima menit, diperiksa pada interval berikutnya. Waktu menunggu pengguna scan QR/kode tidak dibatasi. Setelah akun logout, library diberi kesempatan menampilkan login baru. Kegagalan autentikasi lain mengakhiri proses. Penutupan browser dibatasi 10 detik dan memakai `destroy()`, bukan `logout()`. Sesi autentikasi disimpan pada `.wwebjs_auth` di folder proyek. Pada Docker/hosting dengan disk sementara, folder itu harus berada pada penyimpanan persisten.

Dengan `npm start` biasa, proses yang rusak tetap akan keluar dan harus dijalankan kembali secara manual. Pemulihan otomatis membutuhkan PM2 atau pengelola proses setara. Restart menghapus sesi percakapan dan draf di memori; sesi login yang masih sah dapat digunakan kembali.

Pemeriksaan koneksi dan keberadaan fungsi belum membuktikan seluruh jalur pesan bekerja. Jika status `CONNECTED` tetapi pesan tetap gagal, periksa log transport dan uji `menu`. Masalah akun logout, gangguan penyedia, kehabisan RAM, disk penuh, atau VPS mati tetap memerlukan penanganan sesuai penyebabnya. PM2 tidak menjamin browser anak selalu sehat hanya dari status proses Node.

Rujukan: [Client whatsapp-web.js](https://docs.wwebjs.dev/Client.html), [strategi restart PM2](https://pm2.keymetrics.io/docs/usage/restart-strategies/), dan [penutupan proses PM2](https://pm2.keymetrics.io/docs/usage/signals-clean-restart/).

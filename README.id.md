[![Dukung saya](https://img.shields.io/badge/%E2%99%A5%20Dukung%20saya-ff5e5b?style=for-the-badge)](https://sociabuzz.com/ewrofficial/tribe)

<p align="center">
  <img src="docs/banner.png" alt="MotionStudioEditor: layer, keyframe, dan kurva gerak di PC, dibangun di atas Remotion" width="100%">
</p>

<p align="center">
  <a href="README.md">English</a> · <b>Bahasa Indonesia</b>
</p>

<p align="center">
  <a href="https://www.remotion.dev"><img alt="Dibangun di atas Remotion" src="https://img.shields.io/badge/dibangun%20di%20atas-Remotion%204-0b84f3?style=for-the-badge"></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-3ee0a1?style=for-the-badge">
  <img alt="Node.js 20+" src="https://img.shields.io/badge/Node.js-20%2B-a9adc6?style=for-the-badge">
  <img alt="Lisensi" src="https://img.shields.io/badge/lisensi-MIT-eef0f7?style=for-the-badge">
</p>

MotionStudioEditor adalah editor video dengan layer, keyframe, dan kurva gerak, mirip Alight Motion, tapi untuk PC. Jalan di browser, menyimpan proyek di komputermu sendiri, dan bisa mengekspor MP4, GIF, ProRes, gambar diam, atau audio.

> [!NOTE]
> **Dibangun di atas [Remotion](https://www.remotion.dev).** Setiap frame di preview adalah komposisi Remotion yang diputar oleh Remotion Player, dan setiap ekspor dirender oleh Remotion renderer. Karena itu, komponen React/Remotion bisa dimasukkan ke proyek sebagai layer sendiri, lalu waktu, kamera, dan efeknya tetap diatur di editor. Terima kasih untuk Jonny Burger dan para kontributor Remotion.

## Fitur unggulan

### Studio lengkap di browser

Preview di atas, layer dan keyframe di timeline bawah, pengaturan di kanan. Proyek tersimpan sendiri selama kamu bekerja.

<p align="center"><img src="docs/screenshots/studio.png" alt="Studio: preview, timeline berisi layer dan keyframe, panel pengaturan" width="88%"></p>

### Putar layer dalam 3D

Setiap layer punya **Rotasi**, **Putar 3D X**, dan **Putar 3D Y**. Beri keyframe, maka kartu bisa membalik, miring, lalu kembali rata. Nilainya bisa diketik, diseret di kotak "Seret di sini", atau diubah dengan penggeser penggaris di bawah setiap angka.

<p align="center"><img src="docs/screenshots/putar-3d.png" alt="Rotasi, Putar 3D X, dan Putar 3D Y dengan keyframe" width="88%"></p>

### Tujuh jenis kurva gerak

Cubic Bezier, Bounce, Elastic, Cyclic, Random, Steps, dan Elastic Steps. Seret titiknya, pilih preset, atau balik arahnya dengan **Balik**. X dan Y punya kurva sendiri-sendiri.

<p align="center"><img src="docs/screenshots/kurva.png" alt="Editor kurva dengan Cubic Bezier" width="88%"></p>

### Gerakan kamera dengan Null

Satu Null untuk satu gerakan kamera, berantai satu setelah yang lain. Geser Null-nya, seluruh adegan ikut bergerak. Null yang dibelah dengan Potong tetap bergerak sama persis. Kalau saklar **Jaga gerakan sesudahnya** menyala (bawaannya menyala), mengubah nilai satu Null tidak lagi menggeser semua gerakan sesudahnya. Null berikutnya yang bergerak di arah yang sama diberi kebalikannya, jadi semua yang sesudahnya tetap di tempat. Satu kali Ctrl+Z membatalkan keduanya.

<p align="center"><img src="docs/screenshots/kamera-null.png" alt="Dua Null kamera yang berantai di timeline" width="88%"></p>

### Alat keyframe di satu tempat

Tombol di bawah preview dibagi tiga kelompok: **Potong**, **Keyframe**, dan layer (duplikat, layar penuh). Tambah keyframe (K), hapus keyframe di playhead (Shift+K), salin semua keyframe sebuah layer lalu tempel ke layer lain. Klik kanan sebuah ◆ di timeline untuk menghapus ◆ itu saja. Klik kanan sebuah layer (namanya atau batangnya) untuk **Salin keyframe** dan **Tempel keyframe**: semua ◆ layer itu disalin lengkap dengan kurvanya, lalu bisa ditempel ke layer lain mulai dari playhead. Arahkan mouse ke tombol untuk melihat nama lengkapnya.

Klik sebuah ◆ di timeline untuk memilihnya, dan playhead loncat ke sana. Panel kanan tetap menampilkan menunya (Pindah & Transformasi, Warna & Isi, dan lainnya; untuk Null: Gerakan Kamera), tetapi menu yang tidak berisi pengaturan itu jadi abu-abu. Di dalam menu hanya pengaturan ◆ itu yang bisa diubah, dan kotak nilainya langsung mengubah ◆ tersebut. Setiap pengaturan yang punya ◆ diberi ikon kurva kecil di samping ◆-nya untuk membuka kurva gerak. Kalau banyak ◆ dipilih, kurvanya dipasang ke semuanya. Shift+klik untuk menambah ◆ lain, klik nama baris seperti "◆ Y" untuk memilih semua ◆ di baris itu, dan **Pilih semua ◆** (Ctrl+A) untuk memilih semua ◆ layer itu. Seret salah satu ◆ terpilih untuk menggeser semuanya, dan tekan Delete untuk menghapusnya. Area klik setiap ◆ sedikit lebih besar dari gambarnya. Klik yang meleset (kena bagian kosong baris ◆ atau timeline) hanya melepas ◆ yang terpilih, sedangkan layernya tetap terpilih dan baris ◆-nya tetap terbuka. Esc melepas pilihan ◆, dan Esc sekali lagi melepas pilihan layer sekaligus menutup baris ◆-nya.

<p align="center"><img src="docs/screenshots/keyframe.png" alt="Kelompok tombol Potong, Keyframe, dan layer di atas timeline" width="88%"></p>

### Ekspor seperti Remotion Studio

Pilih gambar diam, video, atau audio saja. Lalu atur format (MP4 H.264/H.265, WebM VP9, MOV ProRes, GIF, PNG/JPEG, MP3/WAV/AAC), rentang frame, kualitas, skala, dan lainnya di tab-tabnya, seperti Render di Remotion Studio. Seluruh rentang dirender Remotion dalam satu kali jalan. Kamu bisa memulai beberapa render sekaligus: semuanya masuk antrean yang menampilkan jumlah frame dan sisa waktu, dan tiap render bisa dibatalkan atau diulang. Pengaturan terakhir diingat per proyek.

#### Panduan cepat memilih pengaturan ekspor

| Pengaturan | Artinya | Rekomendasi praktis |
|---|---|---|
| **Format video** | Jenis codec dan wadah file. | **MP4 · H.264** untuk hasil yang paling mudah diputar dan dibagikan. H.265 lebih kecil, ProRes untuk editing lanjutan, GIF untuk animasi pendek tanpa suara. |
| **Dari / Sampai frame** | Bagian timeline yang dirender. Frame dimulai dari 0 dan frame akhir ikut dihitung. | Gunakan seluruh video, atau isi sendiri. Rentang boleh melewati durasi proyek; ekspor akan memperpanjang komposisi sementara tanpa mengubah file proyek. Layer yang mencapai akhir proyek akan tetap tampil, sedangkan layer yang memang berakhir lebih awal tetap berakhir pada waktunya. |
| **FPS hasil** | Banyaknya frame keluaran per detik. | Kosongkan agar sama dengan FPS proyek. Biasanya tidak perlu diubah. |
| **Skala resolusi** | Mengalikan lebar dan tinggi hasil. | **1×** untuk kualitas asli; 0,5× untuk file lebih ringan; di atas 1× hanya jika memang membutuhkan resolusi lebih besar. |
| **CRF / Bitrate** | Cara mengatur kualitas dan ukuran video. CRF mengutamakan kualitas; bitrate mengatur laju data. | Gunakan **CRF bawaan** terlebih dahulu. Untuk H.264, nilai sekitar 18–23 biasanya merupakan titik awal yang baik. Angka CRF lebih kecil berarti kualitas lebih tinggi dan file lebih besar. |
| **Render bersamaan** | Jumlah tab yang merender frame bersamaan. | Kosongkan supaya otomatis: jumlahnya mengikuti thread CPU dan RAM bebas, paling banyak 3 kalau Fisheye atau Motion Blur menyala. Angka (4) atau persentase (50%) juga boleh. Terlalu banyak tab malah lebih lambat. |
| **Batas tunggu per frame** | Berapa detik render menunggu satu frame siap sebelum dianggap gagal. | **120** cukup. Naikkan kalau ekspor gagal dengan pesan timeout. |
| **Haluskan gradasi** | Tahap tambahan yang mengurangi garis-garis di fade dan gradasi gelap. | Biarkan mati. Nyalakan kalau garisnya terlihat; render jadi lebih lama dan butuh ffmpeg penuh. |
| **Tanpa suara** | Mematikan audio pada hasil video. | Biarkan nonaktif agar audio timeline ikut masuk. |
| **Format gambar sementara** | Format frame perantara sebelum video disusun. | JPEG lebih cepat untuk video biasa. PNG dipilih saat perlu mempertahankan transparansi. |

Tab **Gambar** berisi skala, kualitas JPEG, profil ProRes, dan format warna. Untuk penggunaan biasa, biarkan pilihan format warna pada **YUV 4:2:0 · 8-bit** karena paling kompatibel. Opsi 10-bit, 4:4:4, dan transparansi lebih cocok untuk alur kerja khusus.

<p align="center"><img src="docs/screenshots/ekspor.png" alt="Jendela Ekspor berisi format, nama file, dan rentang frame" width="88%"></p>

### Setiap editan tersimpan dan tetap ikut setelah edit dari terminal

Pop-up kecil **✓ Tersimpan** di pojok menunjukkan apa yang baru diubah. Semua yang kamu ubah sendiri juga dicatat. Kalau proyek dibangun ulang atau diubah dari terminal, editan itu dipasang lagi, dan notifikasi kecil memberi tahu mana yang tertimpa.

<p align="center"><img src="docs/screenshots/tersimpan.png" alt="Pop-up Tersimpan kecil di pojok preview" width="50%"></p>

### Delapan jenis layer

Null (gerakan kamera), Bentuk, Teks, Gambar & Video, Audio, Grup, Adegan Kode, dan Layer Efek (efek untuk seluruh video).

<p align="center"><img src="docs/screenshots/tambah-layer.png" alt="Menu Tambah Layer dengan delapan jenis layer" width="88%"></p>

---

## Tutorial: gerakan kamera dalam empat langkah

### 1. Tambah Null

Tekan **+** di pojok timeline, lalu pilih **Null · Gerakan Kamera**. Null baru masuk di ujung rantai kamera.

<p align="center"><img src="docs/screenshots/tutorial/kamera-1.png" alt="Langkah 1: menu Tambah Layer, Null ditandai" width="88%"></p>

### 2. Pasang keyframe awal

Pindahkan playhead ke awal gerakan (2), buka **Gerakan Kamera** di panel kanan, lalu tekan ◆ di bawah X (1).

<p align="center"><img src="docs/screenshots/tutorial/kamera-2.png" alt="Langkah 2: tombol keyframe di bawah X dan playhead di frame 0" width="88%"></p>

### 3. Atur nilai akhir

Pindahkan playhead ke akhir gerakan (2), lalu ketik nilai barunya (1). ◆ kedua muncul sendiri dan adegannya bergeser.

<p align="center"><img src="docs/screenshots/tutorial/kamera-3.png" alt="Langkah 3: X diisi -300 di frame 60" width="88%"></p>

### 4. Atur rasa gerakannya

Klik garis di antara dua ◆ di timeline (1). Editor kurva terbuka di kanan (2). Pilih preset atau seret titiknya.

<p align="center"><img src="docs/screenshots/tutorial/kamera-4.png" alt="Langkah 4: garis di antara dua keyframe dan editor kurva" width="88%"></p>

## Tutorial: ekspor video

### 1. Buka jendela Ekspor

Tekan **Ekspor…** di kanan atas.

<p align="center"><img src="docs/screenshots/tutorial/ekspor-1.png" alt="Tombol Ekspor di kanan atas" width="88%"></p>

### 2. Pilih lalu mulai

Pilih jenis hasilnya (1) dan rentang frame (2), lalu tekan **Render video** (3).

<p align="center"><img src="docs/screenshots/tutorial/ekspor-2.png" alt="Jendela Ekspor: jenis hasil, frame akhir, tombol Render video" width="88%"></p>

### 3. Selesai

Antrean di kiri atas menunjukkan kemajuannya. Setelah selesai, **Tampilkan di folder** membuka file-nya di File Explorer, dan **Render ulang** menjalankannya lagi dengan pengaturan yang sama.

<p align="center"><img src="docs/screenshots/tutorial/ekspor-3.png" alt="Antrean render yang sudah selesai dengan tombol Tampilkan di folder" width="88%"></p>

---

## Semua fitur

### Layer dan timeline
Ada delapan jenis layer: **Null** (gerakan kamera), **Bentuk**, **Teks**, **Gambar & Video**, **Audio**, **Grup**, **Adegan Kode**, dan **Layer Efek** (efek untuk seluruh video).
- Tambah layer lewat tombol **+** di pojok timeline.
- Grup dan layer yang punya anak tampil seperti folder. Klik ▸ untuk membuka atau menutupnya, atau klik dua kali nama grup untuk masuk ke dalamnya. Tombol **‹ Kembali** di atas daftar membawa kembali ke luar.
- Timeline hanya menggambar baris yang terlihat, jadi proyek dengan ratusan layer tetap ringan.
- Seret timeline untuk menggeser waktu. Kalau ditarik cepat lalu dilepas, timeline terus meluncur dan pelan-pelan berhenti, seperti menggulir di HP. Klik timeline untuk menghentikannya. Tarik pelan dan diamkan sebelum dilepas kalau ingin berhenti tepat di satu frame.
- Klik batang untuk memilih. Seret batang untuk menggeser waktu, seret ‹ › untuk memanjangkan atau memendekkan, dan seret ≡ untuk mengubah urutan.
- Ada tiga cara potong: **Potong Kiri** `[`, **Potong** `S` (belah dua), dan **Potong Kanan** `]`.

### Pindah & Transformasi
Ada empat alat: Posisi (X, Y, dan Z maju/mundur di satu tempat), Putar (Rotasi, Putar 3D X, dan Putar 3D Y untuk membalik atau memiringkan layer), Skala, dan Miring.
- Nilainya bisa diketik, atau diubah dengan menyeret kotak "Seret di sini".
- Tombol ◆ memasang keyframe di posisi playhead.
- Di bilah timeline, tombol di kanan dikelompokkan jadi tiga: **Potong** (kiri, belah dua, kanan), **Keyframe**, dan **Layer** (duplikat, layar penuh). Nama lengkap setiap tombol muncul saat mouse diarahkan ke tombol itu. Isi kelompok Keyframe:
  - **Tambah ◆** (tombol K) memasang keyframe di playhead untuk semua pengaturan layer terpilih yang sudah punya ◆. Kalau belum ada, ◆ dipasang di Posisi X, Y, Z.
  - **Hapus ◆** (Shift+K) menghapus semua ◆ layer terpilih di posisi playhead. Klik ◆ di timeline untuk loncat ke sana. Klik kanan sebuah ◆ untuk langsung menghapus ◆ itu saja.
  - **Salin ◆** menyalin semua keyframe sebuah layer, termasuk kurva dan efeknya.
  - **Tempel ◆** memasang keyframe salinan ke layer lain mulai dari playhead, jadi gerakannya sama persis.
- Elemen juga bisa diseret langsung di preview.

### Kurva gerak
Ada tujuh jenis kurva: Cubic Bezier, Bounce, Elastic, Cyclic, Random, Steps, dan Elastic Steps.
- Titik kurva bisa diseret, dan ada preset siap pakai.
- Tombol **Balik** membalik arah kurva.
- Kurva X dan Y diatur sendiri-sendiri. Untuk menyamakannya, pakai menu ⋯ → Salin Kurva / Tempel Kurva.
- Pilihan **Overshoot** membolehkan titik kurva keluar kotak untuk efek memantul balik.

### Kamera dengan Null
Setiap gerakan kamera punya Null sendiri yang berantai. Di timeline, Gerak terakhir ada paling atas dan Gerak 1 tepat di atas layer isinya. Null hanya menggerakkan. Putar 3D, efek, warna, dan opasitas diatur di layer isinya. Kamera yang menoleh dibuat dengan Putar 3D X/Y pada grup dunianya, ditambah geser posisi supaya titik putarnya tetap di mata kamera. Kalau Null dibelah dengan Potong, gerakannya tetap sama persis. Saklar **Jaga gerakan sesudahnya** di panel Gerakan Kamera membuat perubahan nilai satu Null diimbangi di Null berikutnya, supaya gerakan sesudahnya tidak ikut bergeser.

Batang Null punya awal dan akhir sendiri, sama seperti layer lain. ◆-nya boleh dibuat atau digeser ke luar batang dan tetap menggerakkan kamera, hanya tampil redup. Menarik ujung batang hanya memanjangkan atau memendekkan batang. Tahan **Alt** sambil menarik ujung batang untuk meregangkan atau memampatkan seluruh gerakannya.

### Mask, efek, dan tampilan
- **Mask** kotak atau bulat, dengan tepi lembut dan pilihan Balik. Posisi dan ukurannya bisa diberi ◆.
- **Ukuran** Lebar dan Tinggi bisa diberi ◆. Ada saklar **Potong isi yang keluar dari kotak** (nyala sendiri kalau sudutnya membulat, tapi bisa dimatikan).
- **Warna** Bentuk bisa berupa gradasi lurus atau melingkar dengan banyak titik warna. Gambar punya pilihan **Isi penuh kotak**.
- **Border & Bayangan** (garis tepi bisa di luar atau **di dalam kotak**) dan **Blending & Opasitas**.
- Grup punya pilihan **Isi rata seperti satu kartu**: isinya digambar rata, lalu grupnya miring sebagai satu bidang.
- **Penggeser penggaris** di bawah setiap angka (Pindah & Transformasi dan Efek): seret ke kiri atau kanan, atau gulir roda mouse. Tidak ada batas ujung, nilai bisa minus, dan satu langkah = 0,1. Seret cepat untuk loncatan besar, tahan Shift untuk 0,01, tahan Ctrl untuk 1. Tanda 0 menunjukkan letak nol, dan satu kali geser = satu langkah Undo.
- **Efek**: Gaussian Blur, Glow, Bayangan (seperti box-shadow, bisa di dalam), Ketik (huruf muncul satu per satu), Kecerahan & Kontras, Saturasi, dan Geser Warna.
- **Layer Efek** berlaku untuk semua layer di bawahnya selama batangnya: Ombang-ambing (kamera goyang), Fisheye, Motion Blur, dan Vignette, ditambah efek warna dan blur biasa. Setiap efek punya beberapa pengaturan dengan kontrol yang cocok: penggeser penggaris, lingkaran putar untuk sudut, kotak titik yang bisa diseret, pemilih warna, tombol pilihan, dan saklar. Setiap pengaturan angka bisa diberi ◆ dan kurva, lalu muncul di timeline seperti properti lain. Efek bisa dinaikkan, diturunkan, digandakan, dan dimatikan sementara.

### Huruf
Pilih huruf dari semua font yang terpasang di komputer, ditambah Inter dari Google Fonts. Ada pengaturan tebal, miring, rata kiri/tengah/kanan, jarak huruf, dan jarak baris. Teks bisa lebih dari satu baris, dan kotak teks otomatis pas dengan isinya.

### Adegan dari kode
Untuk hal yang tidak bisa dibuat dengan layer biasa, seperti tampilan aplikasi HP, chat yang mengetik, peta, atau satu film Remotion utuh, tulis komponen React di folder `proyek/<nama>/kode/`. Komponen itu lalu masuk sebagai satu layer **Adegan Kode**. Waktunya, potongannya, kamera Null, efek, dan mask tetap diatur di editor. Kalau dipotong, gambarnya tetap bersambung.

- Kodenya diubah lewat terminal, dan preview di editor langsung ikut berubah.
- `staticFile('foto.jpg')` mengambil file dari folder proyek itu sendiri.
- Paket Remotion yang sudah terpasang: effects, google-fonts, layout-utils, media, motion-blur, noise, paths, shapes, dan zod.
- Proyek Remotion yang sudah ada juga bisa dimasukkan, bahkan dipecah supaya setiap elemennya (panel, foto, teks) jadi layer sendiri dengan keyframe yang bisa diedit, dan kameranya jadi Null. Isi setiap elemen juga bisa dibongkar jadi folder berisi layer Bentuk, Teks, dan Gambar biasa, dengan ◆ kamera di titik-titik yang sama dengan kodenya. Caranya ada di skill `motionstudio`.
- **Satu layer kode per adegan, dengan panel Isi Adegan.** Film kode bisa dimasukkan sebagai satu layer per adegan, sementara kameranya tetap rantai Null yang bisa diedit. Timeline jadi rapi dan preview lancar. Kalau proyek punya `kode/isi.json`, memilih layer adegan menampilkan panel **Isi Adegan** di kanan: teks cerita, baris lirik, dan foto film bisa diganti langsung. Isinya dikelompokkan dalam folder per Dunia, sesuai urutan film. Folder Dunia tempat playhead berada terbuka sendiri, dan teks atau foto yang sedang tampil di layar diberi bingkai hijau, ikut berpindah saat timeline diseret. Folder yang kamu buka sendiri tetap terbuka. Setiap isi ada keterangan letaknya (elemen dan detik), dan kalau diklik, playhead lompat ke saat isi itu tampil. Hal lain diubah lewat terminal. Contohnya ada di `proyek/film-ios-adegan`.
- Grup bisa diberi **Ruang 3D sendiri** (untuk dunia dengan kamera Null sendiri), dan adegan kode bisa **membungkus layer di bawahnya** untuk efek seluruh layar seperti lensa.
- Adegan yang memakai `HtmlInCanvas` atau motion blur butuh Chrome/Edge versi 149 ke atas dengan `edge://flags/#canvas-draw-element` dinyalakan supaya tampil di preview. Ekspor MP4 tetap jalan tanpa pengaturan itu.

### Proyek dan ekspor
- **Proyek Baru** dengan ukuran siap pakai: TikTok/Reels 1080×1920, YouTube 1920×1080, Kotak, atau Instagram 4:5. Ukuran lain bisa diketik sendiri.
- Proyek **tersimpan otomatis**. Setiap editan yang tersimpan memunculkan pop-up kecil "✓ Tersimpan" di pojok kanan bawah preview, berisi apa yang diubah (misalnya "Latar Home → X"). Foto, video, dan lagu disalin ke folder proyek.
- **Editan manual tetap ikut.** Semua yang kamu ubah di editor dicatat di `editan-manual.json` di folder proyek. Kalau proyek diubah atau dibangun ulang dari terminal, editan itu dipasang lagi (`npm run pasang-manual -- <nama-folder-proyek>`). Setiap kali proyek berubah dari terminal, muncul notifikasi kecil: berapa layer yang berubah, berapa editan manualmu yang tetap, dan mana yang tertimpa.
- Untuk audio dan video ada **Volume** dan **Fade** masuk/keluar. Audio yang ditandai **Ini suara latar** punya pengatur sendiri (**Suara Latar**): satu penggeser untuk semuanya dan satu untuk tiap suara.
- **Ekspor** lewat tombol Ekspor atau dari terminal. Tombol Ekspor membuka jendela pengaturan dulu, seperti Render di Remotion Studio. Pilihannya: jenis (video, gambar diam, atau audio saja), format (MP4 H.264/H.265, WebM VP9, MOV ProRes, GIF, PNG/JPEG, MP3/WAV/AAC), nama file, rentang frame (bisa dari posisi playhead), kualitas (CRF atau bitrate), skala, tanpa suara, profil ProRes, pixel format, pengaturan GIF (ambil tiap n frame, jumlah putaran), jumlah render bersamaan, dan batas tunggu per frame. Beberapa render bisa diantrekan. Pengaturan terakhir diingat per proyek.

## Cara memasang

Yang dibutuhkan: [Node.js](https://nodejs.org) versi 20 ke atas, dan [Git](https://git-scm.com).

```bash
git clone https://github.com/EEDTAN/MotionStudioEditor.git
cd MotionStudioEditor/app
npm install
npm run dev
```

Lalu buka **http://localhost:3010**. Di Windows cukup klik dua kali `Buka MotionStudioEditor.bat`, yang menjalankan `npm install` setiap kali dibuka agar dependensi baru ikut terpasang, lalu membuka editor.

Saat ekspor pertama, Remotion mengunduh browser untuk merender (sekitar 100 MB) ke dalam folder `app`. Ekspor berikutnya langsung jalan.

**Sudah punya Remotion?** Tidak masalah. Remotion dipasang per proyek di `node_modules`, jadi editor ini memakai salinannya sendiri (versi 4.0.548) dan tidak mengganggu proyek Remotion lain. Portnya juga berbeda: Remotion Studio biasanya di 3000, editor ini di 3010.

## Cara memakai

1. **Proyek → Proyek Baru…**: beri nama, pilih ukuran, FPS, dan durasi.
2. Tambah layer dengan tombol **+**. Pilih layer, lalu atur di panel kanan. Lebar panel kanan dan tinggi timeline bisa diubah dengan menyeret garis pembatasnya.
3. Pindahkan playhead, ubah nilai, lalu tekan ◆ untuk keyframe. Klik garis di antara dua ◆ untuk membuka kurva.
4. Untuk gerakan kamera, tambah **Null**. Setiap Null untuk satu gerakan.
5. Tekan **Ekspor**, atur pilihannya, lalu tekan **Render video**. Hasilnya ada di folder `ekspor`.

### Tombol pintas

| Tombol | Fungsi |
|---|---|
| Spasi | Putar / jeda |
| ← → | Mundur / maju 1 frame |
| Home / End | Ke awal / ke akhir |
| S | Potong (belah dua) di playhead |
| [ / ] | Potong Kiri / Potong Kanan |
| K | Tambah keyframe di playhead |
| Shift+K | Hapus keyframe layer di playhead |
| Klik kanan ◆ | Hapus ◆ itu saja |
| Klik ◆ / Shift+klik ◆ | Pilih ◆ / tambahkan ke pilihan |
| Ctrl+A | Pilih semua ◆ layer |
| Delete (ada ◆ terpilih) | Hapus ◆ terpilih |
| Esc | Lepas pilihan ◆; tekan lagi untuk melepas pilihan layer |
| Ctrl+D | Duplikat layer |
| Delete | Hapus layer |
| Ctrl+Z / Ctrl+Y | Undo / Redo |
| - / = | Rapatkan / renggangkan timeline |
| Roda mouse | Gulir daftar layer |
| Shift + roda | Maju / mundur frame |
| Ctrl + roda | Zoom timeline |

## Mengedit dari terminal

Setiap proyek adalah satu file, `proyek/<nama>/proyek.json`, berisi layer, keyframe, kurva, dan efek. File ini boleh diubah dari luar editor. Kalau editornya sedang terbuka, perubahan langsung muncul di preview dalam sekitar satu detik, dan bisa dibatalkan dengan Ctrl+Z.

Repo ini membawa skill untuk [Claude Code](https://claude.com/claude-code) di `.claude/skills/motionstudio/SKILL.md`. Isinya format file proyek, aturan kamera Null, dan contoh resep, ditambah tiga panduan dari film yang sudah jadi (`gerak-hidup.md` untuk gerak yang tidak kaku, `kolase.md` untuk film kolase kertas dan lirik, `bug.md` untuk bug yang pernah terjadi dan cara mencegahnya), jadi Claude bisa diminta langsung, misalnya: "di proyek video-baru, tambah judul yang masuk dengan kurva Bounce di detik 2".

Ekspor dari terminal:

```bash
cd app
npm run ekspor -- <nama-folder-proyek>
# dengan pengaturan, sama seperti jendela Ekspor:
npm run ekspor -- <nama-folder-proyek> '{"codec":"gif","dari":0,"sampai":120,"tiapN":2,"skala":0.5}'
```

## Isi folder

| Folder | Isi |
|---|---|
| `app/` | Aplikasi editor (Vite + React + TypeScript) dan server proyek (`app/server/proyek.mjs`) |
| `proyek/` | Proyek-proyekmu (tidak ikut ke Git) |
| `ekspor/` | Hasil MP4 (tidak ikut ke Git) |
| `docs/mockup/` | Rancangan awal tampilan dalam satu file HTML |
| `docs/` | Banner dan screenshot untuk README ini |

## Catatan

- Daftar font dan tombol "Tampilkan di folder" saat ini hanya untuk Windows. Bagian lain jalan di semua sistem yang bisa menjalankan Node.js.
- Semua file proyek tersimpan di komputer sendiri. Editor tidak mengirim apa pun ke internet.

## Kredit dan lisensi

- **[Remotion](https://www.remotion.dev)** oleh Jonny Burger dan kontributornya adalah dasar editor ini: komposisi adegan, Player untuk preview, dan renderer untuk ekspor MP4. Remotion dipakai sebagai paket npm biasa dan kodenya tidak diubah.
- Remotion punya lisensinya sendiri. Remotion gratis untuk perorangan dan perusahaan kecil, sedangkan perusahaan yang lebih besar perlu membeli lisensi perusahaan. Baca ketentuannya di [remotion.dev/license](https://www.remotion.dev/license) sebelum memakai editor ini untuk pekerjaan perusahaan.
- Kode MotionStudioEditor sendiri: [MIT](LICENSE) © EEDTAN

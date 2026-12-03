# MotionStudioEditor

Editor video dengan layer, keyframe, dan kurva gerak, mirip Alight Motion, tapi untuk PC. Jalan di browser, menyimpan proyek di komputermu sendiri, dan mengekspor MP4.

Dibangun di atas **[Remotion](https://www.remotion.dev)**: preview memakai Remotion Player, ekspor memakai Remotion renderer.

![Tampilan studio](docs/screens/01-studio.png)

## Fitur

### Layer dan timeline
Ada delapan jenis layer: **Null** (gerakan kamera), **Bentuk**, **Teks**, **Gambar & Video**, **Audio**, **Grup**, **Adegan Kode**, dan **Layer Efek** (efek untuk seluruh video).
- Tambah layer lewat tombol **+** di pojok timeline.
- Grup dan layer yang punya anak tampil seperti folder. Klik ▸ untuk membuka atau menutupnya, atau klik dua kali nama grup untuk masuk ke dalamnya. Tombol **‹ Kembali** di atas daftar membawa kembali ke luar.
- Timeline hanya menggambar baris yang terlihat, jadi proyek dengan ratusan layer tetap ringan.
- Klik batang untuk memilih. Seret batang untuk menggeser waktu, seret ‹ › untuk memanjangkan atau memendekkan, dan seret ≡ untuk mengubah urutan.
- Ada tiga cara potong: **Potong Kiri** `[`, **Potong** `S` (belah dua), dan **Potong Kanan** `]`.

![Tambah layer](docs/screens/02-tambah-layer.png)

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

![Pindah & Transformasi](docs/screens/03-pindah-transformasi.png)

### Kurva gerak
Ada tujuh jenis kurva: Cubic Bezier, Bounce, Elastic, Cyclic, Random, Steps, dan Elastic Steps.
- Titik kurva bisa diseret, dan ada preset siap pakai.
- Tombol **Balik** membalik arah kurva.
- Kurva X dan Y diatur sendiri-sendiri. Untuk menyamakannya, pakai menu ⋯ → Salin Kurva / Tempel Kurva.
- Pilihan **Overshoot** membolehkan titik kurva keluar kotak untuk efek memantul balik.

![Kurva gerak](docs/screens/04-kurva.png)

### Kamera dengan Null
Setiap gerakan kamera punya Null sendiri yang berantai. Di timeline, Gerak terakhir ada paling atas dan Gerak 1 tepat di atas layer isinya. Null hanya menggerakkan. Putar 3D, efek, warna, dan opasitas diatur di layer isinya. Kamera yang menoleh dibuat dengan Putar 3D X/Y pada grup dunianya, ditambah geser posisi supaya titik putarnya tetap di mata kamera. Kalau Null dibelah dengan Potong, gerakannya tetap sama persis.

### Mask, efek, dan tampilan
- **Mask** kotak atau bulat, dengan tepi lembut dan pilihan Balik. Posisi dan ukurannya bisa diberi ◆.
- **Ukuran** Lebar dan Tinggi bisa diberi ◆. Ada saklar **Potong isi yang keluar dari kotak** (nyala sendiri kalau sudutnya membulat, tapi bisa dimatikan).
- **Warna** Bentuk bisa berupa gradasi lurus atau melingkar dengan banyak titik warna. Gambar punya pilihan **Isi penuh kotak**.
- **Border & Bayangan** (garis tepi bisa di luar atau **di dalam kotak**) dan **Blending & Opasitas**.
- Grup punya pilihan **Isi rata seperti satu kartu**: isinya digambar rata, lalu grupnya miring sebagai satu bidang.
- **Penggeser penggaris** di bawah setiap angka (Pindah & Transformasi dan Efek): seret ke kiri atau kanan, atau gulir roda mouse. Tidak ada batas ujung, nilai bisa minus, dan satu langkah = 0,1. Seret cepat untuk loncatan besar, tahan Shift untuk 0,01, tahan Ctrl untuk 1. Tanda 0 menunjukkan letak nol, dan satu kali geser = satu langkah Undo.
- **Efek**: Gaussian Blur, Glow, Bayangan (seperti box-shadow, bisa di dalam), Ketik (huruf muncul satu per satu), Kecerahan & Kontras, Saturasi, dan Geser Warna.
- **Layer Efek** berlaku untuk semua layer di bawahnya selama batangnya: Ombang-ambing (kamera goyang), Fisheye, Motion Blur, dan Vignette, ditambah efek warna dan blur biasa. Setiap efek punya beberapa pengaturan dengan kontrol yang cocok: penggeser penggaris, lingkaran putar untuk sudut, kotak titik yang bisa diseret, pemilih warna, tombol pilihan, dan saklar. Setiap pengaturan angka bisa diberi ◆ dan kurva, lalu muncul di timeline seperti properti lain. Efek bisa dinaikkan, diturunkan, digandakan, dan dimatikan sementara.

![Mask](docs/screens/05-mask.png)

### Huruf
Pilih huruf dari semua font yang terpasang di komputer, ditambah Inter dari Google Fonts. Ada pengaturan tebal, miring, rata kiri/tengah/kanan, jarak huruf, dan jarak baris. Teks bisa lebih dari satu baris, dan kotak teks otomatis pas dengan isinya.

![Huruf](docs/screens/06-huruf.png)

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
- Untuk audio dan video ada **Volume** dan **Fade** masuk/keluar.
- **Ekspor** lewat tombol Ekspor atau dari terminal. Tombol Ekspor membuka jendela pengaturan dulu, seperti Render di Remotion Studio. Pilihannya: jenis (video, gambar diam, atau audio saja), format (MP4 H.264/H.265, WebM VP9, MOV ProRes, GIF, PNG/JPEG, MP3/WAV/AAC), nama file, rentang frame (bisa dari posisi playhead), kualitas (CRF atau bitrate), skala, tanpa suara, profil ProRes, pixel format, pengaturan GIF (ambil tiap n frame, jumlah putaran), dan jumlah render bersamaan. Pengaturan terakhir diingat per proyek.

![Proyek baru](docs/screens/07-proyek-baru.png)
![Ekspor](docs/screens/08-ekspor.png)

## Cara memasang

Yang dibutuhkan: [Node.js](https://nodejs.org) versi 20 ke atas, dan [Git](https://git-scm.com).

```bash
git clone https://github.com/EEDTAN/MotionStudioEditor.git
cd MotionStudioEditor/app
npm install
npm run dev
```

Lalu buka **http://localhost:3010**. Di Windows cukup klik dua kali `Buka MotionStudioEditor.bat`, yang menjalankan `npm install` (kalau belum) lalu membuka editor.

Saat ekspor pertama, Remotion mengunduh browser untuk merender (sekitar 100 MB) ke dalam folder `app`. Ekspor berikutnya langsung jalan.

**Sudah punya Remotion?** Tidak masalah. Remotion dipasang per proyek di `node_modules`, jadi editor ini memakai salinannya sendiri (versi 4.0.548) dan tidak mengganggu proyek Remotion lain. Portnya juga berbeda: Remotion Studio biasanya di 3000, editor ini di 3010.

## Cara memakai

1. **Proyek → Proyek Baru…**: beri nama, pilih ukuran, FPS, dan durasi.
2. Tambah layer dengan tombol **+**. Pilih layer, lalu atur di panel kanan. Lebar panel kanan dan tinggi timeline bisa diubah dengan menyeret garis pembatasnya.
3. Pindahkan playhead, ubah nilai, lalu tekan ◆ untuk keyframe. Klik garis di antara dua ◆ untuk membuka kurva.
4. Untuk gerakan kamera, tambah **Null**. Setiap Null untuk satu gerakan.
5. Tekan **Ekspor**, atur pilihannya, lalu tekan **Mulai ekspor**. Hasilnya ada di folder `ekspor`.

### Tombol pintas

| Tombol | Fungsi |
|---|---|
| Spasi | Putar / jeda |
| ← → | Mundur / maju 1 frame |
| Home / End | Ke awal / ke akhir |
| S | Potong (belah dua) di playhead |
| [ / ] | Potong Kiri / Potong Kanan |
| Ctrl+D | Duplikat layer |
| Delete | Hapus layer |
| Ctrl+Z / Ctrl+Y | Undo / Redo |
| - / = | Rapatkan / renggangkan timeline |
| Roda mouse | Gulir daftar layer |
| Shift + roda | Maju / mundur frame |
| Ctrl + roda | Zoom timeline |

## Mengedit dari terminal

Setiap proyek adalah satu file, `proyek/<nama>/proyek.json`, berisi layer, keyframe, kurva, dan efek. File ini boleh diubah dari luar editor. Kalau editornya sedang terbuka, perubahan langsung muncul di preview dalam sekitar satu detik, dan bisa dibatalkan dengan Ctrl+Z.

Repo ini membawa skill untuk [Claude Code](https://claude.com/claude-code) di `.claude/skills/motionstudio/SKILL.md`. Isinya format file proyek, aturan kamera Null, dan contoh resep, jadi Claude bisa diminta langsung, misalnya: "di proyek video-baru, tambah judul yang masuk dengan kurva Bounce di detik 2".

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
| `mockup/` | Rancangan awal tampilan dalam satu file HTML |
| `docs/screens/` | Gambar untuk README ini |

## Catatan

- Daftar font dan tombol "Tampilkan di folder" saat ini hanya untuk Windows. Bagian lain jalan di semua sistem yang bisa menjalankan Node.js.
- Semua file proyek tersimpan di komputer sendiri. Editor tidak mengirim apa pun ke internet.

## Kredit dan lisensi

- **[Remotion](https://www.remotion.dev)** oleh Jonny Burger dan kontributornya adalah dasar editor ini: komposisi adegan, Player untuk preview, dan renderer untuk ekspor MP4. Remotion dipakai sebagai paket npm biasa dan kodenya tidak diubah.
- Remotion punya lisensinya sendiri. Remotion gratis untuk perorangan dan perusahaan kecil, sedangkan perusahaan yang lebih besar perlu membeli lisensi perusahaan. Baca ketentuannya di [remotion.dev/license](https://www.remotion.dev/license) sebelum memakai editor ini untuk pekerjaan perusahaan.

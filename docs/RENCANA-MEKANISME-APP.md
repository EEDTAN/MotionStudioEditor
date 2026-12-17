# Rencana: semua mekanisme jadi milik app

Tujuan: teks, lirik, foto, dan elemen di video apa pun otomatis muncul di panel kanan, bisa diedit dan digeser sendiri-sendiri, tanpa skrip pindai atau kode khusus per proyek. Film iOS dipindahkan ke mekanisme yang sama.

## Keputusan rancangan

1. **Daftar item lewat pustaka, bukan menebak DOM.** Pustaka adegan bawaan app (`@motionstudio/adegan`) berisi `Elemen`, `Teks`, `Gambar`, `Lirik`. Tiap komponen mendaftarkan dirinya (`id`, jenis, label, pemilik) lewat context dari app. Panel membaca apa yang sedang tampil di playhead.
2. **Tiap komponen menerapkan sendiri** geseran, putaran, skala, teks pengganti, dan foto pengganti dari props. Preview dan ekspor sama persis. App tidak menyentuh DOM.
3. **Satu jalur impor** `@motionstudio/adegan`, harus jalan di editor (Vite) dan di render (webpack). Dibuktikan dengan ekspor sungguhan.
4. **Edit disimpan sekali di tingkat proyek**, dikunci dengan id item. Tidak lagi disalin ke belasan layer kode (`isi.pakai`).
5. **Versi awal hanya mendaftar item yang tampil di playhead.** Indeks "tampil di frame berapa saja" (peran pindai lama) menyusul sebagai pindaian latar belakang.

## Langkah (tiap langkah ditinjau sebelum lanjut)

| # | Langkah | Hasil yang bisa dicek |
|---|---|---|
| 0 | Pengaman: cadangan film, gambar acuan, branch `mekanisme-app` | Selesai sebelum menyentuh film |
| 1 | Pustaka adegan + daftar item + penyimpanan tingkat proyek + jalur impor di editor dan render | Proyek uji kecil jalan di preview dan di ekspor |
| 2 | Panel kanan otomatis (teks, foto, elemen): ubah teks, ganti foto, geser satu item | **Pemeriksaan utama**: proyek baru dari Proyek Baru, satu adegan, panel terisi sendiri, ekspor MP4 sesuai |
| 3 | Pindahkan film iOS per Dunia: Home, Spotify, Pinterest, Maps, Instagram, Control Center | Gambar tiap Dunia dibandingkan dengan acuan |
| 4 | Teks Berwaktu (lirik, karaoke) sebagai jenis layer | Contoh di proyek uji |
| 5 | Rekam gerak jadi keyframe, panel Props berskema, pratinjau frame | Tombol / perintah di app |
| 6 | Rombak folder film iOS (aset, kode per adegan, buang alat lama) | Gambar sama dengan acuan |

## Aturan selama memindahkan film

- Data yang sudah kamu simpan (`teksDi`, `aturDi` termasuk kunci `~`, `ganti`, `cerita`, `lirik`) dipindahkan ke id baru lewat pemetaan tertulis. Sesudahnya dicek tidak ada kunci lama yang tertinggal.
- `proyek.json` film tidak pernah dibuat ulang dari skrip `alat/`. Diedit di tempat, lalu `cekManual`.
- Id layer baru di atas id terbesar di `editan-manual.json`.
- Setelah satu Dunia pindah, mekanisme lama untuk Dunia itu dihapus. Tidak boleh ada dua sistem berjalan bersamaan.
- Vite buatan saya dihentikan sebelum memindahkan folder (pernah mengunci folder).
- Tidak ada push ke GitHub tanpa diminta.

## Perkiraan

Beberapa sesi kerja. Langkah 0 sampai 2 adalah inti dan bisa dicek lebih dulu. Langkah 3 paling panjang karena film besar dan dicek per Dunia.

## Status (2026-12-17)

Selesai: langkah 0 sampai 4. Film iOS: semua elemen, teks cerita, foto, dan lirik memakai pustaka dan `project.isi` / `project.lirik`; 48 frame acuan cocok. Folder film dirapikan (aset di `media/`, skrip pindai lama di `arsip/alat-isi-lama`).
Langkah 5 selesai: `npm run frame` (pratinjau frame), `npm run rekam` (rekam gerak jadi keyframe), dan panel props berskema (`export const skema` di file adegan; skema ditulis polos, tanpa zod). Mesin salinan per tempat di film (Tampak / TempatSalinan) masih dipakai untuk lirik per tempat karena tata letak ikut berubah menurut teks.

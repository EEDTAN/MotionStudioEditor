# Struktur folder proyek MotionStudioEditor

Setiap proyek baru dibuat di `proyek/<nama-proyek>/`:

```text
Nama-Proyek/
├── proyek.json
├── editan-manual.json
├── media/
├── kode/
│   ├── adegan/       # Satu file kode aktif untuk setiap adegan
│   ├── cadangan/     # Versi kode sebelumnya, otomatis dibuat
│   │   ├── scene-01/
│   │   └── scene-02/
│   └── README.md
├── pratinjau/        # Pratinjau HTML (uji gerak, transisi)
├── alat/             # Skrip bantu: bangun proyek, pindai isi, dan sebagainya
├── arsip/            # Versi lama dan percobaan; tidak dimuat dan tidak dirender
│   └── proyek-json/  # Cadangan proyek.json otomatis (maks. 20, tiap 10 menit)
└── dokumentasi/
    └── catatan-perubahan.md
```

## Cara kerja kode adegan

- Setiap adegan aktif memiliki satu file utama di `kode/adegan/`, misalnya `scene-01.tsx`.
- Saat file adegan disimpan ulang dan isinya berubah, server mencadangkan isi sebelumnya ke `kode/cadangan/<nama-adegan>/`.
- Nama versi berurutan dengan waktu lokal: `scene-01-v001-20261217-0934.tsx`, `scene-01-v002-...`, dan seterusnya.
- Menyimpan beruntun dalam 10 detik dihitung satu versi (yang disimpan keadaan sebelum rentetan itu). Tiap adegan menyimpan paling banyak 30 versi terakhir; yang lebih lama dihapus otomatis.
- `proyek.json` juga dicadangkan otomatis ke `arsip/proyek-json/` (paling sering tiap 10 menit, 20 terakhir).
- File utama tetap menjadi sumber yang dipakai editor dan render; cadangan tidak pernah dimuat sebagai layer aktif atau ikut render.
- Endpoint `GET /api/kode/cadangan?slug=<nama-proyek>` mengembalikan daftar file cadangan.
- Endpoint `POST /api/kode/pulihkan?slug=<nama-proyek>` dengan JSON `{"backup":"kode/cadangan/scene-01/scene-01-v001.tsx"}` memulihkan versi tersebut. Isi aktif yang tertimpa juga dicadangkan terlebih dahulu.
- File kode lama langsung di root `kode/` tetap didukung agar proyek lama tidak rusak.

## File proyek

- `proyek.json`: timeline, layer, keyframe, dan pengaturan proyek.
- `editan-manual.json`: catatan perubahan manual dari editor.
- `media/`: aset gambar, video, dan audio.
- `kode/adegan/`: kode aktif per adegan.
- `kode/cadangan/`: versi lama yang dapat dipulihkan.
- `pratinjau/`, `alat/`, `arsip/`: file pendukung yang sengaja dipisah dari akar proyek supaya tetap rapi.
- `dokumentasi/`: catatan alur adegan, aset, dan keputusan produksi.
- Hasil ekspor semua proyek ada di satu folder `ekspor/` di akar editor.

Proyek lama tidak dipindahkan otomatis. Perubahan struktur ini berlaku untuk proyek baru; file lama tetap didukung.

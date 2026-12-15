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
└── dokumentasi/
    └── catatan-perubahan.md
```

## Cara kerja kode adegan

- Setiap adegan aktif memiliki satu file utama di `kode/adegan/`, misalnya `scene-01.tsx`.
- Saat file adegan disimpan ulang dan isinya berubah, server mencadangkan isi sebelumnya ke `kode/cadangan/<nama-adegan>/`.
- Nama versi berurutan: `scene-01-v001.tsx`, `scene-01-v002.tsx`, dan seterusnya.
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
- `dokumentasi/`: catatan alur adegan, aset, dan keputusan produksi.

Proyek lama tidak dipindahkan otomatis. Perubahan struktur ini berlaku untuk proyek baru; file lama tetap didukung.

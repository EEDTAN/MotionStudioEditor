# Struktur folder proyek MotionStudioEditor

Setiap proyek baru dibuat di `proyek/<nama-proyek>/`:

```text
Nama-Proyek/
├── proyek.json
├── editan-manual.json
├── media/
├── kode/
│   ├── adegan/       # Komponen React per scene
│   ├── final/        # Komponen final siap pakai
│   ├── bersama/      # Komponen/helper lintas adegan
│   ├── draft/        # Eksperimen, tidak dimuat ke render
│   └── arsip/        # Versi lama, tidak dimuat ke render
└── dokumentasi/
    └── catatan-perubahan.md
```

## Aturan kode
- Satu file di `kode/adegan/` mewakili satu adegan, misalnya `scene-01-intro.tsx`.
- File yang dipakai sebagai layer harus memiliki `export default` berupa komponen React.
- Kode final disimpan di `kode/final/`; utilitas lintas adegan di `kode/bersama/`.
- Draft dan arsip aman disimpan, tetapi tidak tersedia sebagai layer aktif dan tidak ikut bundel render.
- File kode lama langsung di `kode/` tetap didukung.
- Impor relatif antarfile tetap diperbolehkan; paket React/Remotion menggunakan dependensi editor.

## File proyek
- `proyek.json`: timeline, layer, keyframe, dan pengaturan.
- `editan-manual.json`: editan manual dari editor agar dapat dipertahankan saat kode dibangun ulang.
- `media/`: aset gambar, video, dan audio.
- `dokumentasi/`: catatan alur adegan, aset, dan keputusan produksi.

# Agen: render-grid

Tujuan: merender grid isometrik real `1x` tanpa garis ganda dan mendukung klip kontur.

- Hitung `i0..i1` dan `j0..j1` dari empat sudut layar `(0, 0)`, `(vw, 0)`, `(vw, vh)`, `(0, vh)` lewat `toTile`, tambah 1 tile cadangan.
- Selalu gunakan real grid (`step = 1`) tanpa pemotong LOD karena satu path + satu `stroke()` tetap ringan.
- Saat mode klip atau sandbox aktif, persempit rentang ke *bounding box* polygon dan bungkus grid serta sorot hover dengan `ctx.save()`, path polygon, `ctx.clip()`, lalu `ctx.restore()`.
- Gambar garis `i` dan `j` dalam satu `beginPath()` dan satu `stroke()`.
- Isi tile sorot memakai empat sudut lattice `(i, j)`, `(i+1, j)`, `(i+1, j+1)`, `(i, j+1)`.
- Awali setiap `draw()` dengan `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` dan `fillRect` latar penuh.

# Agen: sprite

Tujuan: dukungan opsional untuk menampilkan karakter pixel art pada grid isometrik.

- Data: `palette` dan `rows` (gunakan aset asli dari pustaka seperti `procedural-asset-character` bila tersedia, tanpa mengarang piksel).
- Bake setiap frame/arah ke offscreen `<canvas>` kecil pada resolusi `1` piksel per sel.
- Penggambaran: aktifkan `ctx.imageSmoothingEnabled = false`, urutkan dari belakang ke depan (`i + j`), jangkarkan kaki di `tileCenter(i, j)`.
- Skala mengikuti kamera (`zoom`) sehingga tepat `1x` ukuran asli pada `zoom = 1` dan proporsional saat zoom in/out.
- Hitbox klik karakter juga mengikuti skala kamera.

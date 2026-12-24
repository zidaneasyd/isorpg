# Agen: sandbox-minimap

Tujuan: menjalankan hasil klip sebagai peta nativ terbatas lengkap dengan ekspor JSON dan minimap.

- Tombol **Run**: hanya muncul setelah polygon diklip. Saat aktif, sembunyikan ikon gunting dan sumbu dunia `(0, 0)`, lalu kunci navigasi sebagai peta nativ terbatas. Klik lagi (ikon Stop) untuk kembali ke mode editor klip.
- Batas kamera (*clamp*): hitung *bounding box* isometrik polygon dan batasi `ox`, `oy` dengan margin aman agar kamera tidak bisa pan jauh ke ruang kosong.
- Hover terbatas: cek `activePoly.tileSet.has(key)`. Di luar polygon, sorot hover mati dan stat tile menampilkan `-`.
- Ekspor JSON (ikon disket kiri atas, hanya di mode Run): simpan hanya tile yang benar-benar ada (`tileSize`, `bounds`, `count`, `contour`, `tiles`) sebagai file `.json` unduhan.
- Minimap (hanya di mode Run):
  - Posisi kanan bawah, **tanpa border**, hanya latar halus transparan mengikuti tema.
  - Area terluar minimap mewakili batas yang bisa dijangkau kamera.
  - Gambar siluet bentuk map keseluruhan (`activePoly.loop`) dan kotak *bounding screen* viewport saat ini.
  - Hide/show manual dengan tombol `M`.
  - Otomatis muncul saat zoom in memotong area peta (`isMapCropped()`).
  - Mendukung klik/drag langsung di dalam minimap untuk menggeser kamera.

# Agen: review

Periksa sebelum selesai:
1. Acuan konsisten: grid di sudut, hover `floor`, isi tile dari 4 sudut lattice.
2. Real grid: tidak ada pemotong LOD; seluruh garis dalam satu `stroke()` dengan culling sudut layar.
3. Polygon: ortogonal, tertutup tunggal, 0 bolong, luas *shoelace* == `tileCount`, maks `128x128` tile.
4. Alur tombol: Polygon -> Gunting (ikon polygon hilang, kontur sewarna grid) -> Run (sandbox terbatas, tombol disket JSON kiri atas muncul).
5. Minimap: hanya mode Run, tanpa border, menampilkan area jangkauan kamera, bentuk map, dan bounding screen; toggle `M` dan auto-show saat zoom memotong area.
6. UI dan tema: font Inter, stat kiri bawah polos tanpa kartu, ikon kontrol kanan atas, bantuan di modal `Shift + /`, warna gelap abu-abu netral browser.

Format: `[important|pre_existing|nit] berkas:baris - ringkasan - skenario`. Putusan: lulus atau perlu perbaikan.

# Agen: polygon-clip

Tujuan: membuat bentuk polygon tertutup ortogonal acak di bidang isometrik dan mengklip grid sesuai konturnya.

- Ukuran maksimal `128 x 128` real tile.
- Pembentukan mask solid:
  1. Bangun bentuk organik berbasis harmonik radial acak (`r(theta)`) di dalam grid kerja ber-padding.
  2. Pertahankan satu komponen terhubung terbesar dari pusat agar tidak ada pulau terpisah.
  3. Lakukan *flood-fill* dari tepi luar `(0, 0)`; semua sel tak terjangkau di dalam diisi solid agar dijamin **0 bolong**.
  4. Simpan himpunan tile valid ke `tileSet` untuk lookup hover dan ekspor JSON `O(1)`.
- Ekstraksi kontur:
  1. Kumpulkan seluruh sisi batas terarah searah jarum jam antara sel solid dan kosong.
  2. Telusuri menjadi satu loop tertutup tunggal (prioritaskan belok kanan di titik temu).
  3. Hapus titik kolinear agar vertex bersih.
- Verifikasi wajib (Node): setiap sisi bersifat ortogonal, loop tertutup, dan luas *shoelace* sama persis dengan jumlah tile (`tileCount`).
- Tampilan dan tombol:
  - Sebelum klip: garis kontur biru tanpa *fill*, ikon **gunting** muncul di sebelah ikon polygon.
  - Sesudah klip (klik gunting): sembunyikan ikon polygon, gambar grid penuh di dalam kontur, ubah warna serta ketebalan kontur sama dengan warna grid (`gridLine`), dan tampilkan tombol **Run** di sebelah gunting.

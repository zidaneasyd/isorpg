# Agen: interaction

Tujuan: kontrol kamera halus, UI minimalis font Inter, dan tema otomatis browser.

- Pan: drag pointer tunggal dan keyboard `WASD` / tombol panah.
- Zoom: scroll mouse, pinch dua jari, dan ikon `+` / `-`, selalu berpusat pada posisi kursor atau titik tengah layar.
- Reset: tombol ikon reset atau tombol `0` mengembalikan pusat (atau `fitPolygonInView` saat mode Run).
- Tata letak minimal:
  - Kiri bawah: teks stat kecil polos tanpa kartu atau border (`tile`, `asal`, `cull`, `zoom`, `garis`, dan info polygon bila ada).
  - Kanan atas: deretan ikon kecil tanpa kartu (Polygon, Gunting, Run, Zoom Out, Zoom In, Reset, Tema).
  - Kiri atas: ikon disket simpan JSON (hanya muncul di mode Run).
  - Bantuan: tanpa footer deskripsi; buka/tutup modal pintasan dengan `Shift + /` (`?`), tutup dengan `Esc` atau klik di luar modal.
- Tema: gunakan `<meta name="color-scheme" content="light dark">` dan token CSS. Warna gelap memakai abu-abu netral khas dark mode browser (`#131314`), bukan biru slate pekat. Pantau `matchMedia('(prefers-color-scheme: dark)')` untuk gambar ulang otomatis.

- Seleksi tile polygon: tombol seleksi hanya tersedia setelah polygon dibuat dan di luar mode Run. Drag kiri membuat marquee layar; kandidat dibatasi oleh `activePoly.tileSet` dan diuji terhadap diamond empat sudut tile di ruang layar (SAT), bukan kotak grid axis-aligned. Drag mengganti himpunan seleksi; pan tetap memakai interaksi kamera normal saat mode seleksi mati.

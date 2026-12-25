---
name: isometric-continuous-grid
description: Build an unbounded continuous 2:1 isometric grid on HTML Canvas with real 1x grid lines, pan and cursor-centered zoom, neutral browser light/dark theme, optional pixel-art sprites, random closed polygon clipping (up to 128x128 tiles with no holes), bounded native sandbox Run mode, JSON tile export, and a borderless minimap. Use when creating or iterating on continuous isometric grids, tile culling, polygon clipping, or sandboxed isometric RPG maps.
---

# Isometric Continuous Grid

Orkestrator utama untuk bidang grid isometrik 2:1 kontinu tanpa batas. Fitur opsional seperti generator polygon tertutup, klip grid, mode sandbox *Run*, ekspor JSON, dan minimap bekerja sebagai alur bertahap di atas bidang kontinu yang sama.

## Konvensi (wajib dibagikan ke semua agen)

- Ukuran tile eksperimen saat ini `128x64` piksel (`TW = 128`, `TH = 64`). `HW = TW / 2`, `HH = TH / 2`. Ukuran ini tetap satu tile lattice; bukan dua tile atau perubahan jumlah koordinat.
- Skala kamera `zoom` diterapkan langsung pada proyeksi sudut lattice `(i, j)`:
  `x = ox + (i - j) * HW * zoom`, `y = oy + (i + j) * HH * zoom`.
- Tile `(i, j)` dibatasi empat sudut `(i, j)`, `(i+1, j)`, `(i+1, j+1)`, `(i, j+1)`. Pusat = `toScreen(i + 0.5, j + 0.5)`.
- Tile di bawah kursor = `Math.floor` dari `toTile(px, py)`.
- Default garis selalu real grid (`step = 1`) dalam satu `beginPath()` dan satu `stroke()`, tanpa pemotong LOD.

## Agen

| Agen | Kemampuan khusus | Berkas |
|---|---|---|
| projection | Konversi dua arah dengan skala kamera dan uji balik `1e-9` | `agents/projection.md` |
| render-grid | Real grid kontinu `1x`, culling sudut layar, klip kontur `ctx.clip()`, dpr | `agents/render-grid.md` |
| interaction | Pan drag/WASD, zoom kursor/pinch, ikon kanan atas, stat kiri bawah polos, modal bantuan `Shift + /`, modal catatan pembaruan `Shift + V` yang membaca `changelog.json`, tema netral browser | `agents/interaction.md` |
| polygon-clip | Generator polygon tertutup ortogonal acak (maks `128x128`, tanpa bolong) dan tombol gunting klip | `agents/polygon-clip.md` |
| sandbox-minimap | Tombol Run mode sandbox terbatas, ekspor JSON hanya tile yang ada, minimap tanpa border (`M` / auto-show) | `agents/sandbox-minimap.md` |
| sprite | Opsional: bake frame idle pixel art 1 piksel/sel atau aset eksternal mengikuti skala kamera | `agents/sprite.md` |
| review | Pemeriksaan silang acuan, culling, penutupan polygon, mode sandbox, UI minimalis, dan tema | `agents/review.md` |

## Alur

1. `projection` dulu sebagai kontrak koordinat tunggal.
2. `render-grid`, `interaction`, `polygon-clip`, dan `sandbox-minimap` (serta `sprite` bila diminta).
3. Komposisi gambar: latar `fillRect`, grid real `1x` (di-`clip` bila mode klip/sandbox aktif), sumbu tipis (hanya mode unli/klip), sorot hover, garis kontur polygon, lalu minimap di mode Run.
4. `review` terakhir untuk memverifikasi akurasi proyeksi, zero-hole polygon, dan kesesuaian tema/UI.

## Definisi Selesai

- Bidang default tidak terbatas dengan real grid `1x` penuh tanpa garis ganda.
- Tema mengikuti `prefers-color-scheme` dengan warna gelap abu-abu netral khas browser.
- UI bersih: stat kecil polos di kiri bawah tanpa kartu, ikon kontrol di kanan atas, bantuan di modal `Shift + /`, dan catatan pembaruan di modal `Shift + V`.
- Riwayat pembaruan bersumber tunggal dari `changelog.json`; modal `Shift + V` wajib mengambil dan merender file tersebut, bukan menyimpan daftar versi statis di HTML.
- Setiap perubahan fitur/perilaku yang di-commit wajib dicatat sebagai entri baru di `changelog.json`. Gunakan urutan versi SemVer, mulai dari `0.0.1`; naikkan nomor patch untuk perubahan kecil berikutnya, dan pertahankan riwayat fitur yang masih berlaku.
- Struktur JSON: objek root berisi `project`, `formatVersion`, dan array `releases`; setiap rilis memiliki `version`, `date`, `title`, dan array string `changes`. Entri terbaru diletakkan paling atas.
- Sebelum commit perubahan, perbarui kode, skill bila konvensi berubah, dan `changelog.json` secara konsisten. Modal harus menangani status loading, format JSON tidak valid, serta kegagalan fetch tanpa merusak halaman.
- Polygon acak tertutup tanpa bolong (maks `128x128` tile); sesudah diklip ikon polygon tersembunyi, kontur sewarna grid, dan tombol Run muncul.
- Mode seleksi tile hanya aktif setelah polygon dibuat dan di luar mode Run; marquee drag memilih tile valid polygon berdasarkan irisan bounding diamond isometrik, bukan bounding box grid biasa.
- Mode Run mengunci pan di batas map, membatasi hover ke tile yang ada, menampilkan tombol disket JSON kiri atas, dan menyediakan minimap tanpa border.

## Struktur modular dan build (mulai versi 0.0.3)

Struktur sumber saat ini:
- `index.html`: shell DOM; tidak menampung CSS atau logika aplikasi.
- `src/styles.css`: seluruh CSS tampilan.
- `src/main.js`: entry point dan koordinator aplikasi. State kamera, canvas, render, event, tema, sandbox, dan minimap masih dikelola di sini agar perilaku lama tidak berubah saat ekstraksi awal.
- `src/core/projection.js`: modul murni proyeksi 2:1. Gunakan `createProjection({ tileWidth, tileHeight, getCamera })`; jangan membuat state kamera kedua.
- `src/features/polygon/generator.js`: generator polygon tertutup mandiri. Ukuran maksimum diberikan sebagai argumen; jangan membaca variabel global aplikasi.
- `changelog.json`: data versi diimpor dari entry point agar ikut masuk ke build standalone.
- `vite.config.js`: konfigurasi Vite untuk server lokal dan build HTML tunggal.

### Tahapan ekstraksi berikutnya

1. Pertahankan `main.js` sebagai koordinator sementara; jangan memindahkan banyak fungsi sekaligus.
2. Tahap berikutnya yang aman: pisahkan renderer grid dan geometri polygon sebagai modul dengan dependensi eksplisit (context canvas, transformasi, ukuran viewport, tema).
3. Setelah itu pisahkan kontrol kamera/pointer dan tema/UI.
4. Terakhir pisahkan sandbox, ekspor JSON, dan minimap; semuanya memakai kontrak state yang sama.
5. Setiap tahap harus lulus browser test sebelum ekstraksi berikutnya. Jangan mengubah algoritma atau tampilan bersamaan dengan pemindahan modul.

### Build dan pengujian

- Toolchain: Vite + `vite-plugin-singlefile` + Playwright.
- `npm run dev`: menjalankan development server lokal dengan hot reload.
- `npm run build`: harus menghasilkan `dist/index.html`, dengan CSS dan JavaScript inline.
- `npm run preview`: menyajikan hasil build melalui local server.
- `npm test`: build, verifikasi artefak tunggal, tes browser Playwright termasuk membuka hasil build melalui `file://`.
- Jalankan build dan pengujian dari lingkungan lokal; repository tidak menggunakan workflow otomatis atau pipeline layanan eksternal. Tes browser menggunakan Vite development server dan memeriksa fallback URL bertingkat.
- `base: '/'` di konfigurasi Vite menetapkan aplikasi pada root local server. Entry stylesheet dan JavaScript di `index.html` memakai path root (`/src/...`) agar URL bertingkat tidak membuat browser mencari modul di subfolder route.
- Jangan mengklaim tes lulus sebelum workflow atau tes lokal benar-benar selesai.
- Font Inter dari Google Fonts masih bersifat opsional; fallback sistem menjaga aplikasi tetap dapat dibuka offline.

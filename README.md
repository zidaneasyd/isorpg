# isorpg

Editor grid isometrik 2:1 dengan sumber modular dan keluaran HTML tunggal.

## Pengembangan lokal

- `npm install` — memasang dependency build dan test.
- `npm run dev` — menjalankan Vite development server dengan hot reload di `http://127.0.0.1:5173`.
- `npm run build` — menghasilkan `dist/index.html` tunggal.
- `npm run preview` — menjalankan local server untuk melihat hasil build di `http://127.0.0.1:4173`.
- `npm test` — build, pemeriksaan artefak, dan browser test Playwright.

Untuk mengedit, jalankan `npm run dev`. Untuk memeriksa hasil produksi, jalankan `npm run build` lalu `npm run preview`. Tidak diperlukan akun layanan hosting atau konfigurasi deployment.

## Keluaran standalone

Hasil produksi berada di `dist/index.html`. CSS dan JavaScript dibundel ke HTML. File juga dapat dibuka langsung melalui browser. Font Inter masih dimuat dari Google Fonts jika koneksi internet tersedia; fallback sistem tetap digunakan saat offline.

## Struktur sumber

- `index.html` — struktur DOM dan shell aplikasi.
- `src/styles.css` — seluruh aturan tampilan.
- `src/main.js` — komposisi aplikasi, state, event, dan koordinasi render.
- `src/core/projection.js` — konversi koordinat isometrik murni.
- `src/features/polygon/generator.js` — generator polygon tertutup.
- `changelog.json` — sumber tunggal riwayat versi.
- `vite.config.js` — konfigurasi development dan build HTML tunggal.

Pemisahan modul berikutnya dilakukan setelah tes tahap ini stabil. Fungsi render, sandbox/minimap, interaksi kamera, dan tema masih berada di `main.js` karena berbagi state aplikasi.

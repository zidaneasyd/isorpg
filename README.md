# isorpg

Editor grid isometrik 2:1 dengan sumber modular dan keluaran HTML tunggal.

## Perintah

- `npm install` — memasang tool build dan test.
- `npm run dev` — menjalankan server pengembangan.
- `npm run build` — menghasilkan `dist/index.html` tunggal.
- `npm run preview` — melihat hasil build.
- `npm test` — build, pemeriksaan artefak, dan browser test.

## Keluaran standalone

Hasil produksi berada di `dist/index.html`. CSS, JavaScript, dan data changelog dibundel ke HTML. File dapat dibuka langsung melalui browser tanpa server. Font Inter masih dimuat dari Google Fonts jika koneksi internet tersedia; fallback sistem tetap digunakan saat offline.

## Struktur sumber

- `index.html` — struktur DOM dan shell aplikasi.
- `src/styles.css` — seluruh aturan tampilan.
- `src/main.js` — komposisi aplikasi, state, event, dan koordinasi render.
- `src/core/projection.js` — konversi koordinat isometrik murni.
- `src/features/polygon/generator.js` — generator polygon tertutup.
- `changelog.json` — sumber tunggal riwayat versi.

Pemisahan modul berikutnya dilakukan setelah tes tahap ini stabil. Fungsi render, sandbox/minimap, interaksi kamera, dan tema masih berada di `main.js` karena berbagi state aplikasi.

# isorpg

Editor grid isometrik 2:1 dengan sumber modular dan keluaran HTML tunggal.

## Perintah

- `npm install` — memasang tool build, test, dan Wrangler.
- `npm run dev` — menjalankan Vite development server dengan hot reload.
- `npm run dev:workers` — membangun aplikasi, lalu menjalankannya melalui Cloudflare Workers runtime lokal.
- `npm run build` — menghasilkan `dist/index.html` tunggal.
- `npm run preview` — melihat hasil build melalui Vite.
- `npm run deploy:workers` — membangun aplikasi lalu menjalankan `wrangler deploy`.
- `npm test` — build, pemeriksaan artefak/config, dan browser test.

## Cloudflare Workers Builds

Proyek ini menggunakan Workers Static Assets tanpa Worker script khusus. `wrangler.jsonc` menunjuk ke `./dist`, yaitu direktori keluaran Vite. Wrangler menyajikan `dist/index.html` sebagai halaman utama.

Untuk menghubungkan repo di Cloudflare Workers Builds, gunakan:
- Repository/branch: `zidaneasyd/isorpg` / `feature/modular-build-pipeline`.
- Root directory: `/` (root repository).
- Build command: kosongkan.
- Deploy command: `npm run deploy:workers`.

Perintah deploy tersebut menjalankan `npm run build` sebelum `wrangler deploy`, sehingga `dist` dibuat di dalam build job yang sama dan tidak bergantung pada build command terpisah di dashboard. Jika Build command tetap diisi `npm run build`, gunakan Deploy command `npx wrangler deploy` agar build tidak dijalankan dua kali.

Nama Worker di Cloudflare harus sama persis dengan nilai `name` pada `wrangler.jsonc`, yaitu `isorpg`. Jika nama Worker Cloudflare berbeda, samakan salah satunya sebelum menjalankan build.

Untuk pengembangan lokal melalui runtime Cloudflare, jalankan `npm run dev:workers`. Perubahan sumber perlu dibuild ulang sebelum disajikan oleh Wrangler. Untuk hot reload selama mengedit sumber, gunakan `npm run dev` (Vite).

Untuk deploy manual dari terminal, autentikasi sekali dengan `npx wrangler login`, lalu jalankan `npm run deploy:workers`.

## Keluaran standalone

Hasil produksi berada di `dist/index.html`. CSS, JavaScript, dan data changelog dibundel ke HTML. File dapat dibuka langsung melalui browser tanpa server. Font Inter masih dimuat dari Google Fonts jika koneksi internet tersedia; fallback sistem tetap digunakan saat offline.

## Struktur sumber

- `index.html` — struktur DOM dan shell aplikasi.
- `src/styles.css` — seluruh aturan tampilan.
- `src/main.js` — komposisi aplikasi, state, event, dan koordinasi render.
- `src/core/projection.js` — konversi koordinat isometrik murni.
- `src/features/polygon/generator.js` — generator polygon tertutup.
- `changelog.json` — sumber tunggal riwayat versi.
- `wrangler.jsonc` — konfigurasi Cloudflare Workers Static Assets.

Pemisahan modul berikutnya dilakukan setelah tes tahap ini stabil. Fungsi render, sandbox/minimap, interaksi kamera, dan tema masih berada di `main.js` karena berbagi state aplikasi.

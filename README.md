# isorpg

Editor grid isometrik 2:1 dengan sumber modular dan keluaran HTML tunggal.

## Perintah

- `npm install` — memasang tool build, test, dan Wrangler.
- `npm run dev` — menjalankan Vite development server dengan hot reload.
- `npm run dev:workers` — membangun aplikasi, lalu menjalankannya melalui Cloudflare Workers runtime lokal.
- `npm run build` — menghasilkan `dist/index.html` tunggal.
- `npm run preview` — melihat hasil build melalui Vite.
- `npm run deploy:workers` — membangun aplikasi dan deploy ke Cloudflare Workers.
- `npm test` — build, pemeriksaan konfigurasi/artefak, dan browser test.

## Cloudflare Workers Static Assets

Proyek ini menggunakan Workers Static Assets tanpa Worker script khusus. Konfigurasi `wrangler.jsonc` menunjuk ke `./dist`, yaitu direktori keluaran Vite. Wrangler menyajikan `dist/index.html` sebagai halaman utama.

Untuk pengembangan lokal melalui runtime Cloudflare, jalankan `npm run dev:workers`. Perintah tersebut membangun ulang HTML sebelum memulai `wrangler dev`. Untuk hot reload selama mengedit sumber, gunakan `npm run dev` (Vite).

Untuk deploy dari terminal, autentikasi sekali dengan `npx wrangler login`, lalu jalankan `npm run deploy:workers`.

Jika repo dihubungkan melalui Cloudflare Workers Builds, gunakan:
- Root directory: `/` (root repository).
- Build command: `npm run build`.
- Deploy command: `npx wrangler deploy`.

Jangan arahkan konfigurasi asset ke root repository atau `src`; hanya artefak produksi di `dist` yang perlu disajikan.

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

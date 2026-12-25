import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

test('production build is a single HTML file with inline CSS and JavaScript', async () => {
  const dist = resolve('dist');
  const files = await readdir(dist);
  assert.deepEqual(files, ['index.html'], 'dist harus hanya berisi index.html');

  const html = await readFile(resolve('dist/index.html'), 'utf8');
  assert.match(html, /<style[\s>]/i, 'CSS harus tertanam di HTML');
  assert.match(html, /<script[^>]*type="module"[^>]*>/i, 'JavaScript hasil bundling harus tertanam');
  assert.doesNotMatch(html, /<script[^>]+src=/i, 'tidak boleh ada file JavaScript pendamping');
  assert.doesNotMatch(html, /href=["'](?:\.\/)?assets\//i, 'tidak boleh ada aset lokal eksternal');
  assert.doesNotMatch(html, /fetch\(['"]\.\/changelog\.json/i, 'changelog tidak boleh diminta dari file terpisah');
  assert.match(html, /0\.0\.6/, 'data changelog terbaru harus ikut terbundel');
});

test('source entry uses relative paths for GitHub Pages project subpaths', async () => {
  const sourceHtml = await readFile(resolve('index.html'), 'utf8');
  assert.match(sourceHtml, /href=["']\.\/src\/styles\.css["']/);
  assert.match(sourceHtml, /src=["']\.\/src\/main\.js["']/);
  assert.doesNotMatch(sourceHtml, /(?:href|src)=["']\/src\//);
});

test('Cloudflare Workers Static Assets serves the Vite production directory', async () => {
  const config = JSON.parse(await readFile(resolve('wrangler.jsonc'), 'utf8'));
  assert.equal(config.name, 'isorpg');
  assert.equal(config.assets?.directory, './dist');
  assert.equal(config.assets?.not_found_handling, 'single-page-application');
  assert.equal(config.main, undefined, 'static-only Worker tidak membutuhkan entry script');
});

test('package scripts expose Cloudflare Workers build-and-deploy command', async () => {
  const packageJson = JSON.parse(await readFile(resolve('package.json'), 'utf8'));
  assert.equal(packageJson.scripts['dev:workers'], 'npm run build && wrangler dev');
  assert.equal(packageJson.scripts['deploy:workers'], 'npm run build && wrangler deploy');
  assert.equal(packageJson.devDependencies.wrangler, '4.177.0');
});

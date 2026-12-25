import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

test('production build is a single HTML file with inline CSS and JavaScript', async () => {
  const dist = resolve('dist');
  const files = await readdir(dist);
  assert.deepEqual(files, ['index.html'], 'dist harus hanya berisi index.html');

  const html = await readFile(resolve('dist/index.html'), 'utf8');
  assert.match(html, /<style[\\s>]/i, 'CSS harus tertanam di HTML');
  assert.match(html, /<script[^>]*type="module"[^>]*>/i, 'JavaScript hasil bundling harus tertanam');
  assert.doesNotMatch(html, /<script[^>]+src=/i, 'tidak boleh ada file JavaScript pendamping');
  assert.doesNotMatch(html, /href=["'](?:\\.\\/)?assets\\//i, 'tidak boleh ada aset lokal eksternal');
  assert.doesNotMatch(html, /fetch\\(["']\\.\\/changelog\\.json/i, 'changelog tidak boleh diminta dari file terpisah');
  assert.match(html, /0\\.0\\.7/, 'data changelog terbaru harus ikut terbundel');
});

test('source entry uses portable relative paths for local serving', async () => {
  const sourceHtml = await readFile(resolve('index.html'), 'utf8');
  assert.match(sourceHtml, /href=["']\\.\\/src\\/styles\\.css["']/);
  assert.match(sourceHtml, /src=["']\\.\\/src\\/main\\.js["']/);
  assert.doesNotMatch(sourceHtml, /(?:href|src)=["']\\/src\\//);
});

test('package scripts provide the local development, preview, build, and test workflow', async () => {
  const packageJson = JSON.parse(await readFile(resolve('package.json'), 'utf8'));
  assert.equal(packageJson.scripts.dev, 'vite --host 127.0.0.1');
  assert.equal(packageJson.scripts.build, 'vite build');
  assert.equal(packageJson.scripts.preview, 'vite preview --host 127.0.0.1');
  assert.equal(packageJson.scripts.test, 'npm run build && npm run test:unit && npm run test:e2e');
  assert.deepEqual(
    Object.keys(packageJson.scripts).sort(),
    ['build', 'dev', 'preview', 'test', 'test:e2e', 'test:unit'].sort()
  );
});

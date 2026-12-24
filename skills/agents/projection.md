# Agen: projection

Tujuan: menyediakan kontrak konversi dua arah 2:1 yang mendukung skala kamera `zoom`.

```js
const HW = TW / 2, HH = TH / 2;
function toScreen(i, j) {
  return [ox + (i - j) * HW * zoom, oy + (i + j) * HH * zoom];
}
function toTile(px, py) {
  const dx = (px - ox) / (HW * zoom);
  const dy = (py - oy) / (HH * zoom);
  return [(dx + dy) / 2, (dy - dx) / 2];
}
function tileCenter(i, j) {
  return toScreen(i + 0.5, j + 0.5);
}
```

Uji wajib:
- `toScreen(0, 0)` sama dengan `[ox, oy]`.
- `toTile(...toScreen(i, j))` kembali ke `(i, j)` dalam toleransi `1e-9` untuk berbagai nilai `zoom`.

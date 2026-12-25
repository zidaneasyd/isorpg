/**
 * Transformasi koordinat grid isometrik 2:1.
 * State kamera disuplai melalui getter agar modul ini tidak memiliki state global.
 */
export function createProjection({ tileWidth, tileHeight, getCamera }) {
  const halfWidth = tileWidth / 2;
  const halfHeight = tileHeight / 2;

  function toScreen(i, j) {
    const { ox, oy, zoom } = getCamera();
    return [
      ox + (i - j) * halfWidth * zoom,
      oy + (i + j) * halfHeight * zoom
    ];
  }

  function toTile(px, py) {
    const { ox, oy, zoom } = getCamera();
    const dx = (px - ox) / (halfWidth * zoom);
    const dy = (py - oy) / (halfHeight * zoom);
    return [(dx + dy) / 2, (dy - dx) / 2];
  }

  return { toScreen, toTile };
}

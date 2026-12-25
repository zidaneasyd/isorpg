import { createProjection } from './core/projection.js';
import { generateClosedIsoPolygon } from './features/polygon/generator.js';
import releaseNotes from '../changelog.json';


    (() => {
      // ===== 1. projection (2:1 isometric) =====
      const TW = 128;
      const TH = 64;
      const HW = TW / 2;
      const HH = TH / 2;

      const MIN_ZOOM = 0.08;
      const MAX_ZOOM = 3.0;
      let zoom = 1;
      let ox = 0;
      let oy = 0;

      const { toScreen, toTile } = createProjection({
        tileWidth: TW,
        tileHeight: TH,
        getCamera: () => ({ ox, oy, zoom })
      });

      // Selalu real grid (1×) tanpa pemotong LOD

      // ===== 2. tema dari token CSS =====
      function readTheme() {
        const s = getComputedStyle(document.documentElement);
        return {
          bg: s.getPropertyValue('--bg').trim(),
          gridLine: s.getPropertyValue('--grid-line').trim(),
          axisX: s.getPropertyValue('--axis-x').trim(),
          axisY: s.getPropertyValue('--axis-y').trim(),
          origin: s.getPropertyValue('--origin').trim(),
          hoverFill: s.getPropertyValue('--hover-fill').trim(),
          hoverStroke: s.getPropertyValue('--hover-stroke').trim(),
          selectionFill: s.getPropertyValue('--selection-fill').trim(),
          selectionStroke: s.getPropertyValue('--selection-stroke').trim(),
          marqueeFill: s.getPropertyValue('--marquee-fill').trim(),
          polyStroke: s.getPropertyValue('--poly-stroke').trim(),
          minimapMap: s.getPropertyValue('--minimap-map').trim(),
          minimapMapStroke: s.getPropertyValue('--minimap-map-stroke').trim(),
          minimapView: s.getPropertyValue('--minimap-view').trim(),
          minimapViewFill: s.getPropertyValue('--minimap-view-fill').trim()
        };
      }
      let theme = readTheme();

      // ===== 3. Generator polygon tertutup acak (tanpa bolong, maks 128×128 real tile) =====
      const MAX_POLY_SIZE = 128;
      let activePoly = null; // { loop: [[i,j],...], w, h, tiles, vertices, bounds }
      let isClipped = false;
      let isSandbox = false;
      let selectionMode = false;
      let selectedTiles = new Set();
      let selectionDrag = null;
      let selectionBounds = null;
      let extrudeDrag = null;
      let minimapUserMode = 'auto'; // 'auto' | 'show' | 'hide'
      let minimapTransform = null;
      let isMinimapDragging = false;

      

      function fitPolygonInView(poly) {
        if (!poly) return;
        const { minI, maxI, minJ, maxJ } = poly.bounds;
        const corners = [
          [minI, minJ],
          [maxI, minJ],
          [maxI, maxJ],
          [minI, maxJ]
        ];
        // Hitung rentang di ruang zoom = 1, ox = 0, oy = 0
        let sxMin = Infinity, sxMax = -Infinity, syMin = Infinity, syMax = -Infinity;
        for (const [ci, cj] of corners) {
          const x = (ci - cj) * HW;
          const y = (ci + cj) * HH;
          if (x < sxMin) sxMin = x;
          if (x > sxMax) sxMax = x;
          if (y < syMin) syMin = y;
          if (y > syMax) syMax = y;
        }
        const pw = Math.max(1, sxMax - sxMin);
        const ph = Math.max(1, syMax - syMin);
        const padFactor = 0.78;
        zoom = Math.max(MIN_ZOOM, Math.min(1.2, Math.min((vw * padFactor) / pw, (vh * padFactor) / ph)));
        const midX = (sxMin + sxMax) * 0.5;
        const midY = (syMin + syMax) * 0.5;
        ox = vw * 0.5 - midX * zoom;
        oy = vh * 0.5 - midY * zoom;
      }

      // ===== 4. Kanvas & State Interaksi =====
      const canvas = document.getElementById('scene');
      const ctx = canvas.getContext('2d');
      const statsEl = document.getElementById('stats');
      const btnSave = document.getElementById('btnSave');
      const toastEl = document.getElementById('toast');
      const minimap = document.getElementById('minimap');
      const mmCtx = minimap.getContext('2d');
      const btnGrid = document.getElementById('btnGrid');
      const btnPoly = document.getElementById('btnPoly');
      const btnClip = document.getElementById('btnClip');
      const btnSelect = document.getElementById('btnSelect');
      const btnRun = document.getElementById('btnRun');
      const runIcon = document.getElementById('runIcon');
      const btnZoomOut = document.getElementById('btnZoomOut');
      const btnZoomIn = document.getElementById('btnZoomIn');
      const btnReset = document.getElementById('btnReset');
      const btnTheme = document.getElementById('btnTheme');
      const themeIcon = document.getElementById('themeIcon');
      const helpModal = document.getElementById('helpModal');
      const btnCloseHelp = document.getElementById('btnCloseHelp');

      let vw = 0;
      let vh = 0;
      let dpr = 1;
      let hover = null;
      let gridVisible = true;
      let lastMiddleClickAt = 0;
      let middlePanPointerId = null;
      let middlePanStartX = 0;
      let middlePanStartY = 0;
      let middlePanOriginX = 0;
      let middlePanOriginY = 0;
      let middlePanMoved = false;
      let pointerPos = { x: -1, y: -1, inside: false };

      let isDragging = false;
      let dragStartX = 0;
      let dragStartY = 0;
      let dragOx0 = 0;
      let dragOy0 = 0;
      const activePointers = new Map();
      let lastPinchDist = null;
      const keysDown = new Set();
      let lastTs = 0;

      function centerOrigin() {
        ox = Math.round(vw / 2);
        oy = Math.round(vh / 2);
      }

      function resize() {
        const rect = canvas.getBoundingClientRect();
        vw = Math.max(1, Math.round(rect.width));
        vh = Math.max(1, Math.round(rect.height));
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(vw * dpr);
        canvas.height = Math.round(vh * dpr);
        if (ox === 0 && oy === 0) centerOrigin();
        draw();
      }

      function getSandboxIsoBounds() {
        const { minI, maxI, minJ, maxJ } = activePoly.bounds;
        const corners = [
          [minI, minJ],
          [maxI, minJ],
          [maxI, maxJ],
          [minI, maxJ]
        ];
        let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
        for (const [ci, cj] of corners) {
          const x = (ci - cj) * HW;
          const y = (ci + cj) * HH;
          if (x < xMin) xMin = x;
          if (x > xMax) xMax = x;
          if (y < yMin) yMin = y;
          if (y > yMax) yMax = y;
        }
        return { xMin, xMax, yMin, yMax };
      }

      function isMapCropped() {
        if (!activePoly) return false;
        const b = getSandboxIsoBounds();
        const left = ox + b.xMin * zoom;
        const right = ox + b.xMax * zoom;
        const top = oy + b.yMin * zoom;
        const bottom = oy + b.yMax * zoom;
        return left < 0 || right > vw || top < 0 || bottom > vh;
      }

      function shouldShowMinimap() {
        if (!isSandbox || !activePoly) return false;
        if (minimapUserMode === 'show') return true;
        if (minimapUserMode === 'hide') return false;
        return isMapCropped();
      }

      function drawMinimap() {
        const show = shouldShowMinimap();
        minimap.classList.toggle('visible', show);
        if (!show || !activePoly) {
          minimapTransform = null;
          return;
        }

        const mw = 148;
        const mh = 100;
        const mdpr = Math.min(window.devicePixelRatio || 1, 2);
        if (minimap.width !== Math.round(mw * mdpr) || minimap.height !== Math.round(mh * mdpr)) {
          minimap.width = Math.round(mw * mdpr);
          minimap.height = Math.round(mh * mdpr);
        }
        mmCtx.setTransform(mdpr, 0, 0, mdpr, 0, 0);
        mmCtx.clearRect(0, 0, mw, mh);

        const b = getSandboxIsoBounds();
        const marginPx = 48;
        // Area dunia iso yang dapat dijangkau oleh kamera (sesuai batas clampPanToSandbox)
        const reachW = Math.max(1, (vw - marginPx) / zoom);
        const reachH = Math.max(1, (vh - marginPx) / zoom);
        const rxMin = b.xMin - reachW * 0.5;
        const rxMax = b.xMax + reachW * 0.5;
        const ryMin = b.yMin - reachH * 0.5;
        const ryMax = b.yMax + reachH * 0.5;

        const worldW = Math.max(1, rxMax - rxMin);
        const worldH = Math.max(1, ryMax - ryMin);
        const scale = Math.min((mw - 10) / worldW, (mh - 10) / worldH);
        const offX = (mw - worldW * scale) * 0.5 - rxMin * scale;
        const offY = (mh - worldH * scale) * 0.5 - ryMin * scale;

        minimapTransform = { scale, offX, offY };

        const toMM = (wx, wy) => [offX + wx * scale, offY + wy * scale];

        // 1) Bentuk map keseluruhan (polygon)
        const pts = activePoly.loop;
        mmCtx.beginPath();
        for (let k = 0; k < pts.length; k++) {
          const wx = (pts[k][0] - pts[k][1]) * HW;
          const wy = (pts[k][0] + pts[k][1]) * HH;
          const [mx, my] = toMM(wx, wy);
          if (k === 0) mmCtx.moveTo(mx, my);
          else mmCtx.lineTo(mx, my);
        }
        mmCtx.closePath();
        mmCtx.fillStyle = theme.minimapMap;
        mmCtx.fill();
        mmCtx.strokeStyle = theme.minimapMapStroke;
        mmCtx.lineWidth = 1;
        mmCtx.stroke();

        // 2) Bounding screen (viewport kamera saat ini di ruang iso)
        const vx0 = (0 - ox) / zoom;
        const vy0 = (0 - oy) / zoom;
        const vx1 = (vw - ox) / zoom;
        const vy1 = (vh - oy) / zoom;
        const [bx0, by0] = toMM(vx0, vy0);
        const [bx1, by1] = toMM(vx1, vy1);
        const rw = Math.max(2, bx1 - bx0);
        const rh = Math.max(2, by1 - by0);

        mmCtx.fillStyle = theme.minimapViewFill;
        mmCtx.fillRect(bx0, by0, rw, rh);
        mmCtx.strokeStyle = theme.minimapView;
        mmCtx.lineWidth = 1.25;
        mmCtx.strokeRect(bx0, by0, rw, rh);
      }

      function panFromMinimap(e) {
        if (!minimapTransform || !isSandbox) return;
        const r = minimap.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;
        const wx = (mx - minimapTransform.offX) / minimapTransform.scale;
        const wy = (my - minimapTransform.offY) / minimapTransform.scale;
        ox = vw * 0.5 - wx * zoom;
        oy = vh * 0.5 - wy * zoom;
        clampPanToSandbox();
        updateHover();
        draw();
      }

      minimap.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        isMinimapDragging = true;
        minimap.setPointerCapture(e.pointerId);
        panFromMinimap(e);
      });
      minimap.addEventListener('pointermove', (e) => {
        if (!isMinimapDragging) return;
        e.stopPropagation();
        panFromMinimap(e);
      });
      minimap.addEventListener('pointerup', () => { isMinimapDragging = false; });
      minimap.addEventListener('pointercancel', () => { isMinimapDragging = false; });

      function clampPanToSandbox() {
        if (!isSandbox || !activePoly) return;
        const { minI, maxI, minJ, maxJ } = activePoly.bounds;
        const corners = [
          [minI, minJ],
          [maxI, minJ],
          [maxI, maxJ],
          [minI, maxJ]
        ];
        let sxMin = Infinity, sxMax = -Infinity, syMin = Infinity, syMax = -Infinity;
        for (const [ci, cj] of corners) {
          const x = (ci - cj) * HW * zoom;
          const y = (ci + cj) * HH * zoom;
          if (x < sxMin) sxMin = x;
          if (x > sxMax) sxMax = x;
          if (y < syMin) syMin = y;
          if (y > syMax) syMax = y;
        }
        const margin = 48;
        const minOx = margin - sxMax;
        const maxOx = vw - margin - sxMin;
        const minOy = margin - syMax;
        const maxOy = vh - margin - syMin;
        if (minOx <= maxOx) ox = Math.max(minOx, Math.min(maxOx, ox));
        else ox = (minOx + maxOx) * 0.5;
        if (minOy <= maxOy) oy = Math.max(minOy, Math.min(maxOy, oy));
        else oy = (minOy + maxOy) * 0.5;
      }

      function updateHover() {
        if (!pointerPos.inside) {
          hover = null;
          return;
        }
        const [ti, tj] = toTile(pointerPos.x, pointerPos.y);
        const hi = Math.floor(ti);
        const hj = Math.floor(tj);
        if (isSandbox && activePoly) {
          hover = activePoly.tileSet.has(`${hi},${hj}`) ? { i: hi, j: hj } : null;
        } else {
          hover = { i: hi, j: hj };
        }
      }

      // ===== 5. render-grid & polygon =====
      function computeVisibleRange() {
        const corners = [
          toTile(0, 0),
          toTile(vw, 0),
          toTile(vw, vh),
          toTile(0, vh)
        ];
        let minI = Infinity, maxI = -Infinity;
        let minJ = Infinity, maxJ = -Infinity;
        for (const [ci, cj] of corners) {
          if (ci < minI) minI = ci;
          if (ci > maxI) maxI = ci;
          if (cj < minJ) minJ = cj;
          if (cj > maxJ) maxJ = cj;
        }
        return {
          i0: Math.floor(minI) - 1,
          i1: Math.ceil(maxI) + 1,
          j0: Math.floor(minJ) - 1,
          j1: Math.ceil(maxJ) + 1
        };
      }

      function getTileScreenPolygon(i, j) {
        return [
          toScreen(i, j),
          toScreen(i + 1, j),
          toScreen(i + 1, j + 1),
          toScreen(i, j + 1)
        ];
      }

      function polygonsIntersect(a, b) {
        const separatedOnAxes = (source, other) => {
          for (let k = 0; k < source.length; k++) {
            const p = source[k], q = source[(k + 1) % source.length];
            const ax = -(q[1] - p[1]), ay = q[0] - p[0];
            let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
            for (const v of source) {
              const d = v[0] * ax + v[1] * ay;
              aMin = Math.min(aMin, d); aMax = Math.max(aMax, d);
            }
            for (const v of other) {
              const d = v[0] * ax + v[1] * ay;
              bMin = Math.min(bMin, d); bMax = Math.max(bMax, d);
            }
            if (aMax < bMin || bMax < aMin) return true;
          }
          return false;
        };
        return !separatedOnAxes(a, b) && !separatedOnAxes(b, a);
      }

      // Selection memakai rentang koordinat grid, lalu diproyeksikan menjadi
      // parallelogram isometrik. Bukan kotak screen-axis-aligned.
      function getIsoSelectionPolygon(selection) {
        if (!selection) return [];
        const a = toTile(selection.startX, selection.startY);
        const b = toTile(selection.x, selection.y);
        const minI = Math.floor(Math.min(a[0], b[0]));
        const maxI = Math.ceil(Math.max(a[0], b[0]));
        const minJ = Math.floor(Math.min(a[1], b[1]));
        const maxJ = Math.ceil(Math.max(a[1], b[1]));
        return {
          minI, maxI, minJ, maxJ,
          points: [
            toScreen(minI, minJ), toScreen(maxI, minJ),
            toScreen(maxI, maxJ), toScreen(minI, maxJ)
          ]
        };
      }

      function getTilesInSelection(selection) {
        if (!activePoly || !selection) return [];
        const area = getIsoSelectionPolygon(selection);
        const minI = Math.max(activePoly.bounds.minI, area.minI);
        const maxI = Math.min(activePoly.bounds.maxI - 1, area.maxI - 1);
        const minJ = Math.max(activePoly.bounds.minJ, area.minJ);
        const maxJ = Math.min(activePoly.bounds.maxJ - 1, area.maxJ - 1);
        const hits = [];
        for (let j = minJ; j <= maxJ; j++) {
          for (let i = minI; i <= maxI; i++) {
            const key = `${i},${j}`;
            if (!activePoly.tileSet.has(key)) continue;
            if (polygonsIntersect(getTileScreenPolygon(i, j), area.points)) hits.push(key);
          }
        }
        return hits;
      }

      // Bangun ulang data polygon dari kontur grid setelah operasi extrude.
      function buildPolygonFromLoop(loop) {
        if (!loop || loop.length < 4) return null;
        const xs = loop.map(p => p[0]), ys = loop.map(p => p[1]);
        const minI = Math.floor(Math.min(...xs)), maxI = Math.ceil(Math.max(...xs));
        const minJ = Math.floor(Math.min(...ys)), maxJ = Math.ceil(Math.max(...ys));
        const pointInside = (x, y) => {
          let inside = false;
          for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
            const a = loop[i], b = loop[j];
            if ((a[1] > y) !== (b[1] > y) &&
                x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
          }
          return inside;
        };
        const tileSet = new Set();
        for (let j = minJ; j < maxJ; j++) {
          for (let i = minI; i < maxI; i++) {
            if (pointInside(i + 0.5, j + 0.5)) tileSet.add(`${i},${j}`);
          }
        }
        if (!tileSet.size) return null;
        return {
          loop: loop.map(p => [p[0], p[1]]),
          tileSet,
          w: maxI - minI,
          h: maxJ - minJ,
          tiles: tileSet.size,
          vertices: loop.length,
          bounds: { minI, maxI, minJ, maxJ }
        };
      }

      // Satu sisi kontur terluar yang beririsan dengan area seleksi dipilih,
      // lalu diberi panah ke arah normal luar polygon.
      function getContourExtrudeHandle() {
        if (!activePoly || !selectionBounds || !selectedTiles.size) return null;
        const b = selectionBounds;
        const centerI = (b.minI + b.maxI) * 0.5;
        const centerJ = (b.minJ + b.maxJ) * 0.5;
        let best = null;
        for (let k = 0; k < activePoly.loop.length; k++) {
          const a = activePoly.loop[k];
          const z = activePoly.loop[(k + 1) % activePoly.loop.length];
          const dx = z[0] - a[0], dy = z[1] - a[1];
          if (Math.abs(dx) + Math.abs(dy) < 1) continue;
          let overlap = null;
          if (Math.abs(dy) < 1e-6) {
            const lo = Math.max(Math.min(a[0], z[0]), b.minI);
            const hi = Math.min(Math.max(a[0], z[0]), b.maxI);
            if (hi < lo || a[1] < b.minJ || a[1] > b.maxJ) continue;
            overlap = [(lo + hi) * 0.5, a[1]];
          } else if (Math.abs(dx) < 1e-6) {
            const lo = Math.max(Math.min(a[1], z[1]), b.minJ);
            const hi = Math.min(Math.max(a[1], z[1]), b.maxJ);
            if (hi < lo || a[0] < b.minI || a[0] > b.maxI) continue;
            overlap = [a[0], (lo + hi) * 0.5];
          } else continue;
          const length = Math.hypot(dx, dy) || 1;
          const nx = Math.round(dy / length);
          const ny = Math.round(-dx / length);
          const distance = Math.hypot(overlap[0] - centerI, overlap[1] - centerJ);
          if (!best || distance < best.distance) {
            best = { index: k, point: toScreen(overlap[0], overlap[1]), nx, ny, distance };
          }
        }
        return best;
      }

      function hitContourExtrudeHandle(x, y) {
        const handle = getContourExtrudeHandle();
        if (!handle) return null;
        const vx = (handle.nx - handle.ny) * HW * zoom;
        const vy = (handle.nx + handle.ny) * HH * zoom;
        const mag = Math.hypot(vx, vy) || 1;
        const ex = handle.point[0] + (vx / mag) * Math.max(24, 32 * zoom);
        const ey = handle.point[1] + (vy / mag) * Math.max(24, 32 * zoom);
        const dx = ex - handle.point[0], dy = ey - handle.point[1];
        const t = Math.max(0, Math.min(1, ((x - handle.point[0]) * dx + (y - handle.point[1]) * dy) / (dx * dx + dy * dy)));
        const distance = Math.hypot(x - (handle.point[0] + t * dx), y - (handle.point[1] + t * dy));
        return distance <= Math.max(12, 10 * zoom) ? handle : null;
      }

      function drawSelectionGizmo() {
        const handle = getContourExtrudeHandle();
        if (!handle || selectionDrag || isSandbox) return;
        const [x, y] = handle.point;
        const normalScreenX = (handle.nx - handle.ny) * HW * zoom;
        const normalScreenY = (handle.nx + handle.ny) * HH * zoom;
        const mag = Math.hypot(normalScreenX, normalScreenY) || 1;
        const ux = normalScreenX / mag, uy = normalScreenY / mag;
        const len = Math.max(24, 32 * zoom);
        const ex = x + ux * len, ey = y + uy * len;
        ctx.save();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = theme.hoverStroke;
        ctx.fillStyle = theme.bg;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.lineTo(ex - ux * 7 - uy * 4, ey - uy * 7 + ux * 4);
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - ux * 7 + uy * 4, ey - uy * 7 - ux * 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      function extrudeContourFromStart(drag, distance) {
        const loop = drag.initialLoop;
        if (distance === 0) {
          const originalPoly = buildPolygonFromLoop(loop);
          if (originalPoly) activePoly = originalPoly;
          return;
        }
        const k = drag.index;
        const a = loop[k];
        const b = loop[(k + 1) % loop.length];
        const ox = drag.nx * distance, oy = drag.ny * distance;
        const nextLoop = [];
        for (let i = 0; i < loop.length; i++) {
          nextLoop.push([loop[i][0], loop[i][1]]);
          if (i === k) {
            nextLoop.push([a[0] + ox, a[1] + oy]);
            nextLoop.push([b[0] + ox, b[1] + oy]);
          }
        }
        const nextPoly = buildPolygonFromLoop(nextLoop);
        if (nextPoly) activePoly = nextPoly;
      }

      function traceTilePath(i, j) {
        const points = getTileScreenPolygon(i, j);
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (let k = 1; k < points.length; k++) ctx.lineTo(points[k][0], points[k][1]);
        ctx.closePath();
      }

      // Isi semua tile sebagai satu bidang, lalu gambar hanya sisi terluar.
      function drawTileSetHighlight(keys) {
        if (!keys.length) return;
        const tileSet = new Set(keys);
        ctx.beginPath();
        for (const key of keys) {
          const [i, j] = key.split(',').map(Number);
          const points = getTileScreenPolygon(i, j);
          ctx.moveTo(points[0][0], points[0][1]);
          for (let k = 1; k < points.length; k++) ctx.lineTo(points[k][0], points[k][1]);
          ctx.closePath();
        }
        ctx.fillStyle = theme.hoverFill;
        ctx.fill();

        ctx.beginPath();
        for (const key of keys) {
          const [i, j] = key.split(',').map(Number);
          const points = getTileScreenPolygon(i, j);
          const edges = [
            [0, 1, `${i},${j - 1}`],
            [1, 2, `${i + 1},${j}`],
            [2, 3, `${i},${j + 1}`],
            [3, 0, `${i - 1},${j}`]
          ];
          for (const [a, b, neighbor] of edges) {
            if (tileSet.has(neighbor)) continue;
            ctx.moveTo(points[a][0], points[a][1]);
            ctx.lineTo(points[b][0], points[b][1]);
          }
        }
        ctx.strokeStyle = theme.hoverStroke;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      function tracePolyPath(poly) {
        const pts = poly.loop;
        ctx.beginPath();
        const [sx, sy] = toScreen(pts[0][0], pts[0][1]);
        ctx.moveTo(sx, sy);
        for (let k = 1; k < pts.length; k++) {
          const [px, py] = toScreen(pts[k][0], pts[k][1]);
          ctx.lineTo(px, py);
        }
        ctx.closePath();
      }

      function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = theme.bg;
        ctx.fillRect(0, 0, vw, vh);

        const { i0, i1, j0, j1 } = computeVisibleRange();
        const useClip = Boolean((isClipped || isSandbox) && activePoly && activePoly.loop.length > 2);
        const step = 1;
        const gi0 = useClip ? Math.max(i0, activePoly.bounds.minI - 1) : i0;
        const gi1 = useClip ? Math.min(i1, activePoly.bounds.maxI + 1) : i1;
        const gj0 = useClip ? Math.max(j0, activePoly.bounds.minJ - 1) : j0;
        const gj1 = useClip ? Math.min(j1, activePoly.bounds.maxJ + 1) : j1;
        const gStartI = Math.floor(gi0 / step) * step;
        const gStartJ = Math.floor(gj0 / step) * step;
        let lineCount = 0;

        ctx.save();
        if (useClip) {
          tracePolyPath(activePoly);
          ctx.clip();
        }

        // 1) Grid contínuo: quando oculto, não gera segmentos nem executa stroke.
        if (gridVisible) {
          ctx.beginPath();
          for (let i = gStartI; i <= gi1; i += step) {
            const [x0, y0] = toScreen(i, gj0);
            const [x1, y1] = toScreen(i, gj1);
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            lineCount++;
          }
          for (let j = gStartJ; j <= gj1; j += step) {
            const [x0, y0] = toScreen(gi0, j);
            const [x1, y1] = toScreen(gi1, j);
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            lineCount++;
          }
          ctx.strokeStyle = theme.gridLine;
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Sumbu tipis (0,0) — disembunyikan di mode sandbox agar murni peta nativ
        if (!isSandbox) {
          const [ox0, oy0] = toScreen(0, 0);
          const [axX, ayX] = toScreen(2 * step, 0);
          const [axY, ayY] = toScreen(0, 2 * step);
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(ox0, oy0);
          ctx.lineTo(axX, ayX);
          ctx.strokeStyle = theme.axisX;
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(ox0, oy0);
          ctx.lineTo(axY, ayY);
          ctx.strokeStyle = theme.axisY;
          ctx.stroke();

          ctx.fillStyle = theme.origin;
          ctx.beginPath();
          ctx.arc(ox0, oy0, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2) Tile terpilih dan pratinjau drag selection.
        const previewTiles = selectionDrag ? getTilesInSelection(selectionDrag) : [];
        const visibleSelection = selectionDrag ? previewTiles : [...selectedTiles];
        if (visibleSelection.length) drawTileSetHighlight(visibleSelection);

        // 3) Tile sorot memakai empat sudut lattice
        if (hover) {
          const p0 = toScreen(hover.i, hover.j);
          const p1 = toScreen(hover.i + 1, hover.j);
          const p2 = toScreen(hover.i + 1, hover.j + 1);
          const p3 = toScreen(hover.i, hover.j + 1);
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
          ctx.lineTo(p3[0], p3[1]);
          ctx.closePath();
          ctx.fillStyle = theme.hoverFill;
          ctx.fill();
          ctx.strokeStyle = theme.hoverStroke;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
        ctx.restore();
        if (!selectionDrag) drawSelectionGizmo();

        if (selectionDrag) {
          const area = getIsoSelectionPolygon(selectionDrag);
          if (area.points.length) {
            ctx.beginPath();
            ctx.moveTo(area.points[0][0], area.points[0][1]);
            for (let k = 1; k < area.points.length; k++) ctx.lineTo(area.points[k][0], area.points[k][1]);
            ctx.closePath();
            ctx.fillStyle = theme.hoverFill;
            ctx.strokeStyle = theme.hoverStroke;
            ctx.lineWidth = 1.25;
            ctx.fill();
            ctx.stroke();
          }
        }

        // 4) Polygon tertutup — saat klip berwarna sama dengan grid, sebelum klip biru
        if (activePoly && activePoly.loop.length > 2) {
          tracePolyPath(activePoly);
          ctx.strokeStyle = useClip ? theme.gridLine : theme.polyStroke;
          ctx.lineWidth = useClip ? 1 : 2;
          ctx.lineJoin = 'round';
          ctx.stroke();
        }

        // 4) Stat kecil polos di kiri bawah
        const tileTxt = hover ? `${hover.i},${hover.j}` : '—';
        const modeTxt = isSandbox ? ' · sandbox' : (useClip ? ' · klip' : '');
        const polyTxt = activePoly
          ? ` · poly ${activePoly.w}×${activePoly.h} (${activePoly.tiles} tile, ${activePoly.vertices} titik)${modeTxt}`
          : '';
        const selectionTxt = activePoly ? ` · terpilih ${selectionDrag ? previewTiles.length : selectedTiles.size}` : '';
        statsEl.textContent =
          `tile ${tileTxt} · asal ${Math.round(ox)},${Math.round(oy)} · cull ${gi0}..${gi1},${gj0}..${gj1} · zoom ${Math.round(zoom * 100)}% · garis ${lineCount}${polyTxt}${selectionTxt}`;

        // 5) Minimap (hanya di mode Run)
        drawMinimap();
      }

      // ===== 6. Loop animasi (untuk smooth keyboard pan) =====
      function applyKeyboardPan(dt) {
        const speed = 0.48 * dt;
        let moved = false;
        if (keysDown.has('w') || keysDown.has('arrowup')) { oy += speed; moved = true; }
        if (keysDown.has('s') || keysDown.has('arrowdown')) { oy -= speed; moved = true; }
        if (keysDown.has('a') || keysDown.has('arrowleft')) { ox += speed; moved = true; }
        if (keysDown.has('d') || keysDown.has('arrowright')) { ox -= speed; moved = true; }
        if (moved) {
          clampPanToSandbox();
          updateHover();
          draw();
        }
      }

      function loop(ts) {
        if (!lastTs) lastTs = ts;
        const dt = Math.min(ts - lastTs, 100);
        lastTs = ts;
        applyKeyboardPan(dt);
        requestAnimationFrame(loop);
      }

      // ===== 7. Event interaksi =====
      function getPos(e) {
        const r = canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      }

      function zoomAt(factor, cx, cy) {
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
        if (Math.abs(nextZoom - zoom) < 1e-6) return;
        const [ti, tj] = toTile(cx, cy);
        zoom = nextZoom;
        const [nx, ny] = toScreen(ti, tj);
        ox += cx - nx;
        oy += cy - ny;
        clampPanToSandbox();
        updateHover();
        draw();
      }

      canvas.addEventListener('pointerdown', (e) => {
        if (e.button === 1) {
          e.preventDefault();
          middlePanPointerId = e.pointerId;
          middlePanMoved = false;
          middlePanStartX = e.clientX;
          middlePanStartY = e.clientY;
          middlePanOriginX = ox;
          middlePanOriginY = oy;
          canvas.setPointerCapture(e.pointerId);
          canvas.classList.add('is-dragging');
          return;
        }
        const p = getPos(e);
        pointerPos = { x: p.x, y: p.y, inside: true };
        if (e.button === 0 && selectionMode && activePoly && !isSandbox && !selectionDrag) {
          const handle = hitContourExtrudeHandle(p.x, p.y);
          if (handle) {
            extrudeDrag = {
              pointerId: e.pointerId,
              index: handle.index,
              nx: handle.nx,
              ny: handle.ny,
              startTile: toTile(p.x, p.y),
              initialLoop: activePoly.loop.map(point => [...point])
            };
            canvas.setPointerCapture(e.pointerId);
            canvas.classList.add('is-extruding-contour');
            return;
          }
        }
        activePointers.set(e.pointerId, p);
        if (e.button === 0 && selectionMode && activePoly && !isSandbox && activePointers.size === 1) {
          selectionBounds = null;
          selectionDrag = { startX: p.x, startY: p.y, x: p.x, y: p.y };
          isDragging = false;
          canvas.classList.add('is-selecting');
          canvas.setPointerCapture(e.pointerId);
          updateHover();
          draw();
          return;
        }
        if (activePointers.size === 1) {
          isDragging = true;
          dragStartX = e.clientX;
          dragStartY = e.clientY;
          dragOx0 = ox;
          dragOy0 = oy;
          canvas.classList.add('is-dragging');
        } else if (activePointers.size === 2) {
          isDragging = false;
          const pts = [...activePointers.values()];
          lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        }
        canvas.setPointerCapture(e.pointerId);
      });

      canvas.addEventListener('auxclick', (e) => {
        if (e.button === 1) e.preventDefault();
      });

      canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      canvas.addEventListener('pointermove', (e) => {
        const p = getPos(e);
        if (extrudeDrag && extrudeDrag.pointerId === e.pointerId) {
          const current = toTile(p.x, p.y);
          const delta = Math.round(
            (current[0] - extrudeDrag.startTile[0]) * extrudeDrag.nx +
            (current[1] - extrudeDrag.startTile[1]) * extrudeDrag.ny
          );
          extrudeContourFromStart(extrudeDrag, delta);
          selectedTiles = new Set(getTilesInSelection({
            startX: toScreen(selectionBounds.minI, selectionBounds.minJ)[0],
            startY: toScreen(selectionBounds.minI, selectionBounds.minJ)[1],
            x: toScreen(selectionBounds.maxI, selectionBounds.maxJ)[0],
            y: toScreen(selectionBounds.maxI, selectionBounds.maxJ)[1]
          }));
          updateHover();
          draw();
          return;
        }
        if (middlePanPointerId === e.pointerId) {
          pointerPos = { x: p.x, y: p.y, inside: true };
          if (Math.hypot(e.clientX - middlePanStartX, e.clientY - middlePanStartY) > 3) middlePanMoved = true;
          ox = middlePanOriginX + (e.clientX - middlePanStartX);
          oy = middlePanOriginY + (e.clientY - middlePanStartY);
          clampPanToSandbox();
          updateHover();
          draw();
          return;
        }
        if (activePointers.has(e.pointerId)) {
          activePointers.set(e.pointerId, p);
        }
        pointerPos = { x: p.x, y: p.y, inside: true };

        if (selectionDrag && activePointers.has(e.pointerId)) {
          selectionDrag.x = p.x;
          selectionDrag.y = p.y;
          updateHover();
          draw();
          return;
        }

        if (activePointers.size === 2) {
          const pts = [...activePointers.values()];
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          const midX = (pts[0].x + pts[1].x) / 2;
          const midY = (pts[0].y + pts[1].y) / 2;
          if (lastPinchDist && dist > 0) {
            zoomAt(dist / lastPinchDist, midX, midY);
          }
          lastPinchDist = dist;
          return;
        }

        if (isDragging) {
          ox = dragOx0 + (e.clientX - dragStartX);
          oy = dragOy0 + (e.clientY - dragStartY);
          clampPanToSandbox();
        }
        updateHover();
        draw();
      });

      canvas.addEventListener('pointerup', (e) => {
        if (extrudeDrag && extrudeDrag.pointerId === e.pointerId) {
          extrudeDrag = null;
          canvas.classList.remove('is-extruding-contour');
          updateHover();
          draw();
          return;
        }
        if (middlePanPointerId === e.pointerId) {
          middlePanPointerId = null;
          canvas.classList.remove('is-dragging');
          if (!middlePanMoved) {
            const now = performance.now();
            if (now - lastMiddleClickAt <= 360) {
              lastMiddleClickAt = 0;
              resetView();
              return;
            }
            lastMiddleClickAt = now;
          } else {
            lastMiddleClickAt = 0;
          }
          updateHover();
          draw();
          return;
        }
        if (selectionDrag) {
          const area = getIsoSelectionPolygon(selectionDrag);
          const hits = getTilesInSelection(selectionDrag);
          selectedTiles = new Set(hits);
          selectionBounds = hits.length ? { minI: area.minI, maxI: area.maxI, minJ: area.minJ, maxJ: area.maxJ } : null;
          selectionDrag = null;
          canvas.classList.remove('is-selecting');
        }
        activePointers.delete(e.pointerId);
        if (activePointers.size < 2) lastPinchDist = null;
        isDragging = false;
        canvas.classList.remove('is-dragging');
        updateHover();
        draw();
      });

      canvas.addEventListener('pointercancel', (e) => {
        if (middlePanPointerId === e.pointerId) {
          middlePanPointerId = null;
          canvas.classList.remove('is-dragging');
        }
        activePointers.delete(e.pointerId);
        selectionDrag = null;
        extrudeDrag = null;
        canvas.classList.remove('is-selecting', 'is-extruding-contour');
        if (activePointers.size < 2) lastPinchDist = null;
        isDragging = false;
        canvas.classList.remove('is-dragging');
      });

      canvas.addEventListener('pointerleave', () => {
        if (!isDragging && activePointers.size === 0) {
          pointerPos.inside = false;
          updateHover();
          draw();
        }
      });

      canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const p = getPos(e);
        const factor = e.deltaY < 0 ? 1.14 : (1 / 1.14);
        zoomAt(factor, p.x, p.y);
      }, { passive: false });

      function resetView() {
        zoom = 1;
        centerOrigin();
        updateHover();
        draw();
      }

      // ===== 8. Tema (Auto / Light / Dark ikon) =====
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const THEME_MODES = ['auto', 'light', 'dark'];
      let themeMode = 'auto';

      function updateThemeIcon() {
        if (themeMode === 'auto') {
          themeIcon.innerHTML =
            '<circle cx="12" cy="12" r="9"></circle>' +
            '<path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none"></path>';
          btnTheme.title = 'Tema: Auto (ikuti browser)';
        } else if (themeMode === 'light') {
          themeIcon.innerHTML =
            '<circle cx="12" cy="12" r="4"></circle>' +
            '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>';
          btnTheme.title = 'Tema: Terang';
        } else {
          themeIcon.innerHTML =
            '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
          btnTheme.title = 'Tema: Gelap';
        }
      }

      function applyThemeMode(mode) {
        themeMode = mode;
        const root = document.documentElement;
        if (mode === 'auto') root.removeAttribute('data-theme');
        else root.setAttribute('data-theme', mode);
        theme = readTheme();
        updateThemeIcon();
        if (vw > 0 && vh > 0) draw();
      }

      const onThemeChange = () => {
        if (themeMode === 'auto') applyThemeMode('auto');
      };
      if (mq.addEventListener) mq.addEventListener('change', onThemeChange);
      else if (mq.addListener) mq.addListener(onThemeChange);

      btnTheme.addEventListener('click', () => {
        const next = THEME_MODES[(THEME_MODES.indexOf(themeMode) + 1) % THEME_MODES.length];
        applyThemeMode(next);
      });

      // ===== 9. Tombol & Modal Bantuan (Shift + /) =====
      let toastTimer = null;
      function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
      }

      function exportSandboxJson() {
        if (!activePoly) return;
        const tiles = [];
        for (const key of activePoly.tileSet) {
          const parts = key.split(',');
          tiles.push([Number(parts[0]), Number(parts[1])]);
        }
        const payload = {
          tileSize: { w: TW, h: TH },
          bounds: {
            minI: activePoly.bounds.minI,
            maxI: activePoly.bounds.maxI - 1,
            minJ: activePoly.bounds.minJ,
            maxJ: activePoly.bounds.maxJ - 1,
            w: activePoly.w,
            h: activePoly.h
          },
          count: tiles.length,
          contour: activePoly.loop,
          tiles
        };
        const jsonStr = JSON.stringify(payload);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `iso-map-${activePoly.w}x${activePoly.h}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`Disimpan: iso-map-${activePoly.w}x${activePoly.h}.json (${tiles.length} tile)`);
      }

      function syncToolButtons() {
        btnSelect.classList.toggle('hidden', !activePoly || isSandbox);
        btnSelect.classList.toggle('active', selectionMode);
        btnSelect.setAttribute('aria-pressed', String(selectionMode));
        btnSelect.title = selectionMode ? 'Matikan mode seleksi tile' : 'Mode seleksi tile (drag)';
        btnSave.classList.toggle('hidden', !isSandbox || !activePoly);
        btnPoly.classList.toggle('hidden', isClipped || isSandbox);
        btnClip.classList.toggle('hidden', !activePoly || isSandbox);
        btnClip.classList.toggle('active', isClipped && !isSandbox);
        btnClip.title = isClipped ? 'Lepas klip (kembali ke grid tak terbatas)' : 'Klip grid sesuai kontur polygon';

        btnRun.classList.toggle('hidden', !isClipped && !isSandbox);
        btnRun.classList.toggle('active', isSandbox);
        btnRun.title = isSandbox ? 'Kembali ke mode editor klip' : 'Jalankan sandbox peta nativ terbatas';
        runIcon.innerHTML = isSandbox
          ? '<rect x="6" y="6" width="12" height="12" rx="1"></rect>'
          : '<polygon points="6 4 20 12 6 20 6 4"></polygon>';
      }

      btnPoly.addEventListener('click', () => {
        activePoly = generateClosedIsoPolygon(MAX_POLY_SIZE);
        selectedTiles.clear();
        selectionBounds = null;
        extrudeDrag = null;
        selectionMode = false;
        selectionDrag = null;
        isClipped = false;
        isSandbox = false;
        syncToolButtons();
        fitPolygonInView(activePoly);
        updateHover();
        draw();
      });

      btnSelect.addEventListener('click', () => {
        if (!activePoly || isSandbox) return;
        selectionMode = !selectionMode;
        selectionDrag = null;
        extrudeDrag = null;
        syncToolButtons();
        draw();
      });

      btnClip.addEventListener('click', () => {
        if (!activePoly) return;
        isClipped = !isClipped;
        isSandbox = false;
        syncToolButtons();
        draw();
      });

      btnRun.addEventListener('click', () => {
        if (!activePoly) return;
        isSandbox = !isSandbox;
        if (isSandbox) { selectionMode = false; selectionDrag = null; extrudeDrag = null; }
        minimapUserMode = 'auto';
        if (isSandbox) {
          fitPolygonInView(activePoly);
          clampPanToSandbox();
        }
        syncToolButtons();
        updateHover();
        draw();
      });

      btnGrid.addEventListener('click', () => {
        gridVisible = !gridVisible;
        btnGrid.classList.toggle('active', gridVisible);
        btnGrid.setAttribute('aria-pressed', String(gridVisible));
        btnGrid.setAttribute('aria-label', gridVisible ? 'Matikan grid' : 'Tampilkan grid');
        btnGrid.title = gridVisible ? 'Sembunyikan grid' : 'Tampilkan grid';
        draw();
      });

      btnSave.addEventListener('click', exportSandboxJson);
      btnZoomIn.addEventListener('click', () => zoomAt(1.25, vw / 2, vh / 2));
      btnZoomOut.addEventListener('click', () => zoomAt(1 / 1.25, vw / 2, vh / 2));
      btnReset.addEventListener('click', resetView);

      function toggleHelp(force) {
        const shouldOpen = (typeof force === 'boolean') ? force : !helpModal.classList.contains('open');
        helpModal.classList.toggle('open', shouldOpen);
      }

      btnCloseHelp.addEventListener('click', () => toggleHelp(false));
      helpModal.addEventListener('click', (e) => {
        if (e.target === helpModal) toggleHelp(false);
      });

      function renderReleaseNotes(data) {
        const list = document.getElementById('releaseList');
        list.replaceChildren();

        if (!data || !Array.isArray(data.releases)) {
          throw new Error('Format changelog.json tidak valid.');
        }

        for (const release of data.releases) {
          const section = document.createElement('section');
          section.className = 'release-section';

          const head = document.createElement('div');
          head.className = 'modal-head';

          const title = document.createElement('h3');
          title.textContent = release.title || 'Pembaruan';

          const version = document.createElement('span');
          version.className = 'release-version';
          version.textContent = release.version ? String(release.version) : 'versi tidak diketahui';

          head.append(title, version);
          section.appendChild(head);

          const releaseTime = release.updatedAt
            ? new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(release.updatedAt))
            : (release.time ? String(release.time) : '');
          if (release.date || releaseTime) {
            const date = document.createElement('p');
            date.className = 'release-date';
            date.textContent = [release.date, releaseTime].filter(Boolean).join(' · ');
            section.appendChild(date);
          }

          const changes = document.createElement('ul');
          if (Array.isArray(release.changes)) {
            for (const item of release.changes) {
              const li = document.createElement('li');
              li.textContent = String(item);
              changes.appendChild(li);
            }
          }
          section.appendChild(changes);
          list.appendChild(section);
        }

        if (data.releases.length === 0) {
          const empty = document.createElement('p');
          empty.className = 'release-state';
          empty.textContent = 'Belum ada catatan pembaruan.';
          list.appendChild(empty);
        }
      }

      function loadReleaseNotes() {
        renderReleaseNotes(releaseNotes);
      }

      function toggleRelease(force) {
        const shouldOpen = (typeof force === 'boolean') ? force : !releaseModal.classList.contains('open');
        releaseModal.classList.toggle('open', shouldOpen);
        if (shouldOpen) loadReleaseNotes();
      }

      btnCloseRelease.addEventListener('click', () => toggleRelease(false));
      releaseModal.addEventListener('click', (e) => {
        if (e.target === releaseModal) toggleRelease(false);
      });

      window.addEventListener('keydown', (e) => {
        if (e.key === '?' || (e.shiftKey && e.key === '/')) {
          e.preventDefault();
          toggleHelp();
          return;
        }
        if (e.key === 'Escape') {
          toggleHelp(false);
          toggleRelease(false);
          return;
        }
        if (e.shiftKey && e.key.toLowerCase() === 'v') {
          e.preventDefault();
          toggleRelease();
          return;
        }
        const k = e.key.toLowerCase();
        if (k === 'm' && isSandbox) {
          const currentlyVisible = shouldShowMinimap();
          minimapUserMode = currentlyVisible ? 'hide' : 'show';
          draw();
          return;
        }
        if (k === 'g') {
          gridVisible = !gridVisible;
          btnGrid.classList.toggle('active', gridVisible);
          btnGrid.setAttribute('aria-pressed', String(gridVisible));
          btnGrid.setAttribute('aria-label', gridVisible ? 'Matikan grid' : 'Tampilkan grid');
          btnGrid.title = gridVisible ? 'Sembunyikan grid' : 'Tampilkan grid';
          draw();
          return;
        }
        if (k === '0') {
          resetView();
          return;
        }
        if (k === '+' || k === '=') {
          zoomAt(1.18, vw / 2, vh / 2);
          return;
        }
        if (k === '-') {
          zoomAt(1 / 1.18, vw / 2, vh / 2);
          return;
        }
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
          keysDown.add(k);
        }
      });

      window.addEventListener('keyup', (e) => {
        keysDown.delete(e.key.toLowerCase());
      });

      window.addEventListener('resize', resize);

      window.onload = () => {
        applyThemeMode('auto');
        resize();
        centerOrigin();
        draw();
        requestAnimationFrame(loop);
      };
    })();

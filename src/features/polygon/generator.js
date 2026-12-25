export function generateClosedIsoPolygon(maxPolySize = 128) {
        // Ukuran acak antara 18..128 tile per sumbu
        const targetW = 24 + Math.floor(Math.random() * (maxPolySize - 23));
        const targetH = 24 + Math.floor(Math.random() * (maxPolySize - 23));
        const rxBase = targetW * 0.42;
        const ryBase = targetH * 0.42;

        // Parameter harmonik acak untuk bentuk organik dinamis (star-shaped -> tanpa bolong!)
        const harmonics = [];
        const numHarm = 3 + Math.floor(Math.random() * 4);
        for (let k = 2; k < 2 + numHarm; k++) {
          harmonics.push({
            k,
            amp: (Math.random() * 0.24) / (k * 0.55),
            phase: Math.random() * Math.PI * 2
          });
        }
        const skew = (Math.random() - 0.5) * 0.22;

        const pad = 2;
        const gw = maxPolySize + pad * 2;
        const gh = maxPolySize + pad * 2;
        const cx = Math.floor(gw / 2);
        const cy = Math.floor(gh / 2);
        const solid = new Uint8Array(gw * gh);

        const idx = (x, y) => y * gw + x;
        const minXAllowed = pad;
        const maxXAllowed = pad + maxPolySize - 1;
        const minYAllowed = pad;
        const maxYAllowed = pad + maxPolySize - 1;

        for (let y = minYAllowed; y <= maxYAllowed; y++) {
          for (let x = minXAllowed; x <= maxXAllowed; x++) {
            const dx = (x - cx) + (y - cy) * skew;
            const dy = (y - cy);
            const theta = Math.atan2(dy / ryBase, dx / rxBase);
            let mod = 1.0;
            for (const h of harmonics) {
              mod += h.amp * Math.cos(h.k * theta + h.phase);
            }
            mod = Math.max(0.45, Math.min(1.18, mod));
            const nd = Math.hypot(dx / (rxBase * mod), dy / (ryBase * mod));
            if (nd <= 1.0) {
              solid[idx(x, y)] = 1;
            }
          }
        }

        // Pastikan titik pusat selalu terisi
        solid[idx(cx, cy)] = 1;

        // 1) Pertahankan hanya 1 komponen terhubung terbesar dari pusat (tanpa pulau terpisah)
        const keep = new Uint8Array(gw * gh);
        const q = [cx, cy];
        keep[idx(cx, cy)] = 1;
        let qh = 0;
        while (qh < q.length) {
          const x = q[qh++];
          const y = q[qh++];
          const nbs = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
          for (const [nx, ny] of nbs) {
            if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
            const id = idx(nx, ny);
            if (solid[id] && !keep[id]) {
              keep[id] = 1;
              q.push(nx, ny);
            }
          }
        }

        // 2) Flood-fill area luar dari (0,0); semua sel yang tidak terjangkau di dalam diisi solid (dijamin 0 bolong!)
        const exterior = new Uint8Array(gw * gh);
        const eq = [0, 0];
        exterior[idx(0, 0)] = 1;
        let eh = 0;
        while (eh < eq.length) {
          const x = eq[eh++];
          const y = eq[eh++];
          const nbs = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
          for (const [nx, ny] of nbs) {
            if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
            const id = idx(nx, ny);
            if (!keep[id] && !exterior[id]) {
              exterior[id] = 1;
              eq.push(nx, ny);
            }
          }
        }

        let minI = Infinity, maxI = -Infinity, minJ = Infinity, maxJ = -Infinity;
        let tileCount = 0;
        const tileSet = new Set();
        for (let y = 0; y < gh; y++) {
          for (let x = 0; x < gw; x++) {
            const id = idx(x, y);
            if (!exterior[id]) {
              keep[id] = 1;
              tileCount++;
              tileSet.add(`${x - cx},${y - cy}`);
              if (x < minI) minI = x;
              if (x > maxI) maxI = x;
              if (y < minJ) minJ = y;
              if (y > maxJ) maxJ = y;
            }
          }
        }

        // 3) Ekstrak sisi batas terarah (clockwise mengelilingi region solid)
        const vKey = (x, y) => `${x},${y}`;
        const outEdges = new Map();
        const addEdge = (x0, y0, x1, y1) => {
          const k = vKey(x0, y0);
          if (!outEdges.has(k)) outEdges.set(k, []);
          outEdges.get(k).push({ x0, y0, x1, y1, used: false });
        };

        for (let y = minJ; y <= maxJ; y++) {
          for (let x = minI; x <= maxI; x++) {
            if (!keep[idx(x, y)]) continue;
            if (!keep[idx(x, y - 1)]) addEdge(x, y, x + 1, y);         // atas -> kanan
            if (!keep[idx(x + 1, y)]) addEdge(x + 1, y, x + 1, y + 1); // kanan -> bawah
            if (!keep[idx(x, y + 1)]) addEdge(x + 1, y + 1, x, y + 1); // bawah -> kiri
            if (!keep[idx(x - 1, y)]) addEdge(x, y + 1, x, y);         // kiri -> atas
          }
        }

        // Pilih titik mulai paling kiri-atas
        let startEdge = null;
        for (const list of outEdges.values()) {
          for (const e of list) {
            if (!startEdge || e.y0 < startEdge.y0 || (e.y0 === startEdge.y0 && e.x0 < startEdge.x0)) {
              startEdge = e;
            }
          }
        }

        // Telusuri loop tertutup tunggal
        const rawLoop = [];
        let curr = startEdge;
        const maxSteps = gw * gh * 4;
        let steps = 0;
        while (curr && steps < maxSteps) {
          curr.used = true;
          rawLoop.push([curr.x0 - cx, curr.y0 - cy]);
          if (curr.x1 === startEdge.x0 && curr.y1 === startEdge.y0) break;
          const nextList = outEdges.get(vKey(curr.x1, curr.y1)) || [];
          const dx = curr.x1 - curr.x0;
          const dy = curr.y1 - curr.y0;
          // Prioritaskan belok kanan (tetap di tepi terluar) saat ada titik temu
          let best = null;
          let bestScore = -999;
          for (const cand of nextList) {
            if (cand.used) continue;
            const ndx = cand.x1 - cand.x0;
            const ndy = cand.y1 - cand.y0;
            const cross = dx * ndy - dy * ndx;
            const dot = dx * ndx + dy * ndy;
            let score = 0;
            if (cross > 0) score = 3;      // belok kanan
            else if (dot > 0) score = 2;   // lurus
            else if (cross < 0) score = 1; // belok kiri
            if (score > bestScore) {
              bestScore = score;
              best = cand;
            }
          }
          curr = best;
          steps++;
        }

        // Sederhanakan titik kolinear agar vertex bersih
        const loop = [];
        const n = rawLoop.length;
        for (let i = 0; i < n; i++) {
          const prev = rawLoop[(i - 1 + n) % n];
          const cur = rawLoop[i];
          const next = rawLoop[(i + 1) % n];
          const d1x = cur[0] - prev[0], d1y = cur[1] - prev[1];
          const d2x = next[0] - cur[0], d2y = next[1] - cur[1];
          if (d1x * d2y !== d1y * d2x) {
            loop.push(cur);
          }
        }

        const wTiles = maxI - minI + 1;
        const hTiles = maxJ - minJ + 1;
        return {
          loop,
          tileSet,
          w: wTiles,
          h: hTiles,
          tiles: tileCount,
          vertices: loop.length,
          bounds: { minI: minI - cx, maxI: maxI - cx + 1, minJ: minJ - cy, maxJ: maxJ - cy + 1 }
        };
      }

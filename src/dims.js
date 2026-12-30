// Garis dimensi otomatis dari pola: rantai antar garis lipat, ukuran total, detail flap, dan lubang.
// Satu hitungan dipakai bersama oleh layar, PDF, dan DXF. Semua satuan mm.
import { bbox, holesIn } from './fold.js';

export const mm = v => String(Math.round(v * 10) / 10).replace('.', ',');
const MIN = 1.5; // segmen lebih pendek dari ini tidak diberi angka
const DETAIL = 5; // kelonggaran kecil di tepi flap tidak perlu angka sendiri
const EM = 1.35; // tinggi huruf kapital -> ukuran font

const cluster = list => {
  const out = [];
  for (const v of [...list].sort((a, b) => a - b)) if (!out.length || v - out.at(-1) > 0.6) out.push(v);
  return out;
};

/**
 * dim: { axis: 'x' | 'y', from, to, at, ext: [e1, e2] }
 * axis = arah yang diukur, at = posisi garis dimensi, ext = awal garis bantu tiap ujung.
 */
const chain = (axis, stops, at, ext) => stops.slice(1).map((to, i) => ({ axis, from: stops[i], to, at, ext: Array.isArray(ext) ? [ext[i], ext[i + 1]] : [ext, ext] }))
  .filter(q => q.to - q.from >= MIN);

/** size = tinggi angka dalam mm pola. Mengembalikan dim dan ruang yang dibutuhkan di tiap sisi. */
export function dimensions(d, panels, size) {
  const out = [], step = size * 2.4;
  const rootOf = i => (panels[i].parent === null ? i : rootOf(panels[i].parent));
  const groups = [...new Set(panels.map((_, i) => rootOf(i)))].map(root => panels.filter((_, i) => rootOf(i) === root))
    .sort((a, b) => Math.min(...a.map(p => p.box.x)) - Math.min(...b.map(p => p.box.x)));
  groups.forEach((group, g) => {
    const x0 = Math.min(...group.map(p => p.box.x)), x1 = Math.max(...group.map(p => p.box.x + p.box.w));
    const y0 = Math.min(...group.map(p => p.box.y)), y1 = Math.max(...group.map(p => p.box.y + p.box.h));
    const holes = group.map(p => holesIn(d, p).map(l => { const b = bbox(l); return { x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h }; }));
    // lipatan lidah di dalam lubang tidak ikut rantai ukuran panel
    const inHole = l => holes.flat().some(h => l.every(([x, y]) => x > h.x0 - 0.1 && x < h.x1 + 0.1 && y > h.y0 - 0.1 && y < h.y1 + 0.1));
    const folds = d.crease.filter(l => l.every(([x]) => x >= x0 - 1 && x <= x1 + 1) && !inHole(l));
    const xs = cluster([x0, x1, ...folds.filter(l => Math.abs(l[0][0] - l[1][0]) < 0.01).map(l => l[0][0])]);
    const ys = cluster([y0, y1, ...folds.filter(l => Math.abs(l[0][1] - l[1][1]) < 0.01).map(l => l[0][1])]);
    const left = groups.length > 1 && g === 0; // potongan pertama diukur di kiri supaya tidak menumpuk
    const used = { left: 0, right: 0, bottom: 0 };
    const seen = new Set();
    const has = (list, v) => list.some(q => Math.abs(q - v) < 0.6);
    for (const p of group) {
      if (p.parent === null || group.some(c => panels[c.parent] === p)) continue;
      if (Math.min(Math.abs(p.hinge.a[0] - p.hinge.b[0]), Math.abs(p.hinge.a[1] - p.hinge.b[1])) > 0.01) continue; // lipatan miring
      const { a, b, vertical } = p.hinge, u = vertical ? 1 : 0, v = 1 - u, base = a[v];
      const sign = p.box[vertical ? 'x' : 'y'] + p.box[vertical ? 'w' : 'h'] / 2 > base ? 1 : -1;
      const h0 = Math.min(a[u], b[u]), h1 = Math.max(a[u], b[u]);
      const local = p.pts.map(q => [q[u] - h0, (q[v] - base) * sign]);
      const sig = m => local.map(([s, t]) => `${Math.round(m ? h1 - h0 - s : s)},${Math.round(t)}`).sort().join(' ');
      const name = [sig(false), sig(true)].sort()[0] + vertical;
      if (seen.has(name)) continue;
      seen.add(name);
      const depth = Math.max(...local.map(q => q[1])), far = base + sign * depth;
      const n = local.length;
      // tepi terluar: bisa terputus oleh takik
      const edges = local.map((q, i) => [q, local[(i + 1) % n]]).filter(([q, w]) => Math.abs(q[1] - w[1]) < 0.01 && q[1] > depth - 0.5 && Math.abs(q[0] - w[0]) > MIN)
        .map(([q, w]) => [Math.min(q[0], w[0]), Math.max(q[0], w[0])]).sort((q, w) => q[0] - w[0]);
      if (!edges.length) continue;
      const full = edges.length === 1 && edges[0][0] < 2.5 && edges[0][1] > h1 - h0 - 2.5;
      if (!full) {
        const stops = p.glue ? edges[0] : cluster([0, ...edges.flat(), h1 - h0]);
        const ext = stops.map(s => {
          const near = local.filter(q => Math.abs(q[0] - s) < 0.7).map(q => q[1]);
          return base + sign * (near.length ? Math.max(...near) : depth);
        });
        out.push(...chain(vertical ? 'y' : 'x', stops.map(s => s + h0), far + sign * step * 0.8, ext).filter(q => q.to - q.from >= DETAIL));
        const side = vertical ? (sign > 0 ? 'right' : 'left') : sign > 0 ? 'bottom' : 'top';
        const edge = { right: x1 - far, left: far - x0, bottom: y1 - far, top: Infinity }[side];
        if (edge < step * 1.6) used[side] = step * 1.3;
      }
      // kedalaman flap dan bahu/takiknya
      let levels = cluster([0, depth, ...local.map(q => q[1]).filter(t => t > 0.12 * depth && t < 0.88 * depth && t > 4 && depth - t > 4)]);
      if (levels.some((t, i) => i && t - levels[i - 1] < (textWidth(mm(t - levels[i - 1])) * EM + 0.8) * size)) levels = [0, depth];
      if (levels.length > 2 || !has(vertical ? xs : ys, far)) {
        const widest = edges.reduce((m, e) => (e[1] - e[0] > m[1] - m[0] ? e : m));
        const at = h0 + (widest[0] + widest[1]) / 2;
        const real = levels.map(t => base + sign * t).sort((q, w) => q - w);
        out.push(...chain(vertical ? 'x' : 'y', real, at, at));
      }
    }
    // lubang di dalam panel; bentuk yang sama cukup diukur sekali
    const measured = new Set();
    group.forEach((p, k) => {
      const list = holes[k];
      if (!list.length) return;
      const name = [p.box.w, p.box.h, ...list.flatMap(h => [h.x0 - p.box.x, h.y0 - p.box.y, h.x1 - h.x0, h.y1 - h.y0])].map(Math.round).join();
      if (measured.has(name)) return;
      measured.add(name);
      const columns = [];
      for (const h of [...list].sort((a, b) => a.x0 - b.x0)) { const c = columns.find(q => Math.abs(q[0].x0 - h.x0) < 1); if (c) c.push(h); else columns.push([h]); }
      const b = p.box, done = new Set();
      columns.forEach(column => {
        const rows = column.map(h => `${Math.round(h.y0)}-${Math.round(h.y1)}`).join();
        if (!done.has(rows)) out.push(...chain('y', cluster([b.y, ...column.flatMap(q => [q.y0, q.y1]), b.y + b.h]), Math.min(Math.max(...column.map(h => h.x1)) + step * 1.7, b.x + b.w - step * 0.3), Math.max(...column.map(h => h.x1))));
        done.add(rows);
      });
      // satu baris lubang diukur dalam satu rantai: lebar tiap lubang dan jaraknya
      const lines = [];
      for (const h of [...list].sort((a, b) => a.x0 - b.x0)) { const c = lines.find(q => Math.abs(q[0].y0 - h.y0) < 1); if (c) c.push(h); else lines.push([h]); }
      for (const row of lines.length === 2 && columns.length === 2 && list.length === 4 ? [[list[0]]] : lines)
        out.push(...chain('x', cluster(row.flatMap(h => [h.x0, h.x1])), row[0].y0 - step * 0.6, row[0].y0));
    });
    const bottom = y1 + used.bottom + step, right = left ? x0 - used.left - step : x1 + used.right + step, dir = left ? -1 : 1, edge = left ? x0 : x1;
    out.push(...chain('x', xs, bottom, y1), ...chain('y', ys, right, edge));
    if (xs.length > 2) out.push(...chain('x', [x0, x1], bottom + step, y1));
    if (ys.length > 2) out.push(...chain('y', [y0, y1], right + dir * step, edge));
  });
  return out;
}

/** Dimensi untuk kumpulan persegi (potongan panel kayu): lebar dan tinggi tiap potongan. */
export function rectDimensions(d, size) {
  return d.cut.flatMap(l => {
    const xs = l.map(p => p[0]), ys = l.map(p => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = (len, part) => Math.min(size * 1.8, len * part);
    return [...chain('x', [x0, x1], y0 + k(y1 - y0, 0.65), y0), ...chain('y', [y0, y1], x0 + k(x1 - x0, 0.35), x0)];
  });
}

const textWidth = s => [...s].reduce((a, c) => a + (c === ',' ? 0.28 : 0.56), 0);

/** Bentuk gambar satu dimensi: garis, panah (segitiga), dan teks berputar. */
export function shape(q, size) {
  const P = (along, across) => (q.axis === 'x' ? [along, across] : [across, along]);
  const { from, to, at, ext } = q, len = to - from, text = mm(len), w = textWidth(text) * size * EM;
  const a = Math.min(size * 0.9, len / 3), t = size * 0.16, lines = [], arrows = [];
  for (const [pos, e] of [[from, ext[0]], [to, ext[1]]]) {
    if (Math.abs(at - e) < 0.01) continue;
    const s = Math.sign(at - e);
    lines.push([P(pos, e + s * Math.min(size * 0.3, Math.abs(at - e) / 3)), P(pos, at + s * size * 0.4)]);
  }
  const roomy = len > w + 2.4 * a;
  if (roomy || len > w * 1.02) {
    lines.push([P(from, at), P(to, at)]);
    arrows.push([P(from, at), P(from + a, at - t), P(from + a, at + t)], [P(to, at), P(to - a, at - t), P(to - a, at + t)]);
  } else {
    // sempit: panah dari luar, angka digeser menjauhi garis
    const b = size * 0.8;
    lines.push([P(from - 1.6 * b, at), P(to + 1.6 * b, at)]);
    arrows.push([P(from, at), P(from - b, at - t), P(from - b, at + t)], [P(to, at), P(to + b, at - t), P(to + b, at + t)]);
  }
  const gap = size * 0.7;
  // teks di atas garis (x) atau di kiri garis dan dibaca dari kanan (y)
  return { lines, arrows, text, w, x: q.axis === 'x' ? (from + to) / 2 : at - gap, y: q.axis === 'x' ? at - gap : (from + to) / 2, rot: q.axis === 'x' ? 0 : 90 };
}

/** Kotak batas pola beserta seluruh dimensinya. */
export function extent(d, dims, size) {
  const pts = [[0, 0], [d.width, d.height], ...dims.flatMap(q => { const s = shape(q, size); return [...s.lines.flat(), [s.x - size * 0.6, s.y - size * 0.6], [s.x + size * 0.6, s.y + size * 0.6]]; })];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Tinggi angka yang wajar untuk pola ini saat ditulis ke DXF. */
export const dimSize = d => Math.max(2.5, Math.round(Math.max(d.width, d.height) / 90 * 2) / 2);

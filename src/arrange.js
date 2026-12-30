// Hitungan letak untuk satu atau banyak elemen desain sekaligus. Satuan mm pada pola datar.
import { anchor, center } from './design.js';
import { SAFE } from './extras.js';

/** Empat sudut elemen setelah diputar. */
export function corners(it, panels) {
  const [x, y] = center(it, panels), a = it.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const dx = i * it.w / 2, dy = j * it.h / 2; return [x + dx * c - dy * s, y + dx * s + dy * c]; });
}
/** Kotak batas sekumpulan elemen. */
export function bounds(items, panels) {
  const pts = items.flatMap(it => corners(it, panels)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
export function moveBy(items, dx, dy, panels) {
  for (const it of items) { const [x, y] = center(it, panels); anchor(it, [x + dx, y + dy], panels); }
}
/** Satu grup diperlakukan sebagai satu benda. */
export function units(items) {
  const out = new Map();
  for (const it of items) { const key = it.group ?? it; out.set(key, [...(out.get(key) ?? []), it]); }
  return [...out.values()];
}
/** Ratakan. Satu benda: ke area aman sisinya. Banyak benda: ke tepi pilihan. mode: left center right top middle bottom. */
export function align(items, mode, panels) {
  const list = units(items), p = panels[items[0].panel].box;
  const to = list.length > 1 ? bounds(items, panels) : { x: p.x + SAFE, y: p.y + SAFE, w: p.w - 2 * SAFE, h: p.h - 2 * SAFE };
  for (const u of list) {
    const b = bounds(u, panels);
    const dx = { left: to.x - b.x, center: to.x + to.w / 2 - b.x - b.w / 2, right: to.x + to.w - b.x - b.w }[mode] ?? 0;
    const dy = { top: to.y - b.y, middle: to.y + to.h / 2 - b.y - b.h / 2, bottom: to.y + to.h - b.y - b.h }[mode] ?? 0;
    moveBy(u, dx, dy, panels);
  }
}
/** Samakan celah antar benda; yang paling ujung tidak bergeser. axis: 'x' atau 'y'. */
export function distribute(items, axis, panels) {
  const len = axis === 'x' ? 'w' : 'h';
  const list = units(items).map(u => ({ u, b: bounds(u, panels) })).sort((m, n) => m.b[axis] + m.b[len] / 2 - n.b[axis] - n.b[len] / 2);
  if (list.length < 3) return;
  const first = list[0].b, last = list.at(-1).b;
  const gap = (last[axis] + last[len] - first[axis] - list.reduce((a, q) => a + q.b[len], 0)) / (list.length - 1);
  let at = first[axis];
  for (const { u, b } of list) { const d = at - b[axis]; moveBy(u, axis === 'x' ? d : 0, axis === 'x' ? 0 : d, panels); at += b[len] + gap; }
}
/** Perbesar bersama terhadap titik tetap. from = salinan elemen sebelum diubah beserta pusatnya [x, y]. */
export function scaleItems(items, from, [ax, ay], k, panels) {
  items.forEach((it, i) => {
    const o = from[i];
    for (const key of ['w', 'h', 'size', 'strokeW', 'radius', 'spacing']) if (o[key]) it[key] = Math.round(o[key] * k * 100) / 100;
    anchor(it, [ax + (o.x - ax) * k, ay + (o.y - ay) * k], panels);
  });
}
/** Putar bersama mengelilingi satu titik. */
export function rotateItems(items, from, [cx, cy], deg, panels) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  items.forEach((it, i) => {
    const dx = from[i].x - cx, dy = from[i].y - cy;
    const t = (((from[i].rot + deg + 180) % 360) + 360) % 360 - 180;
    it.rot = Math.round(t * 10) / 10;
    anchor(it, [cx + dx * c - dy * s, cy + dx * s + dy * c], panels);
  });
}
/** Susun banyak gambar dalam kisi yang muat di kotak. ratios = tinggi / lebar tiap gambar. */
export function gridFit(ratios, box, gap = 4) {
  let best = null;
  for (let cols = 1; cols <= ratios.length; cols++) {
    const rows = Math.ceil(ratios.length / cols), cw = (box.w - gap * (cols - 1)) / cols, ch = (box.h - gap * (rows - 1)) / rows;
    if (!(cw > 0 && ch > 0)) continue;
    const size = ratios.map(q => { const w = Math.min(cw, ch / q); return { w, h: w * q }; });
    const score = size.reduce((a, q) => a + q.w * q.h, 0);
    if (!best || score > best.score) best = { score, cells: size.map((q, i) => ({ ...q, x: box.x + (i % cols) * (cw + gap) + cw / 2, y: box.y + Math.floor(i / cols) * (ch + gap) + ch / 2 })) };
  }
  return best?.cells ?? ratios.map(q => ({ x: box.x + box.w / 2, y: box.y + box.h / 2, w: 10, h: 10 * q }));
}
/** Tempelkan kotak yang digeser ke garis terdekat. Mengembalikan pergeseran dan garis bantunya. */
export function snapBox(b, targets, reach) {
  const out = { dx: 0, dy: 0, guides: [] };
  for (const [axis, len, other, olen, key] of [['x', 'w', 'y', 'h', 'dx'], ['y', 'h', 'x', 'w', 'dy']]) {
    let best = null;
    for (const t of targets) for (const to of [t[axis], t[axis] + t[len] / 2, t[axis] + t[len]]) for (const own of [0, 0.5, 1]) {
      const d = to - b[axis] - own * b[len];
      if (Math.abs(d) < reach && (!best || Math.abs(d) < Math.abs(best.d) - 1e-6)) best = { d, to, t };
    }
    if (!best) continue;
    out[key] = best.d;
    const lo = Math.min(best.t[other], b[other]), hi = Math.max(best.t[other] + best.t[olen], b[other] + b[olen]);
    out.guides.push(axis === 'x' ? [[best.to, lo], [best.to, hi]] : [[lo, best.to], [hi, best.to]]);
  }
  return out;
}

// Isi dus: sekat, dudukan karton, busa atau styrofoam, dan box kecil. Semua satuan mm.
import { finish, r, slotHole, trayPart, tuck } from './geometry.js';
import { findPanels, foldTree } from './fold.js';
import { chain, cluster, dimensions, mm } from './dims.js';
import { cleanItems, foamDrawing, outline, problems } from './foam.js';

export const FILLS = { tanpa: 'Tanpa pengisi', sekat: 'Sekat karton', dudukan: 'Dudukan karton', busa: 'Busa', sterofoam: 'Styrofoam' };
export const KITS = { tutup: 'Tertutup, tutup selip', buka: 'Terbuka di atas' };
export const NO_INNER = ['sleeve'];
export const emptyInner = () => ({ fill: 'tanpa', t: 1.5, cols: 2, rows: 2, fillH: 0, pad: 0, items: [], kit: false, kitType: 'tutup', kitL: 0, kitW: 0, kitH: 0 });
export const isFoam = q => q.fill === 'busa' || q.fill === 'sterofoam';
const GAP = 1; // kelonggaran supaya isi mudah dimasukkan

export function cleanInner(raw) {
  const out = emptyInner();
  for (const k of ['t', 'cols', 'rows', 'fillH', 'pad', 'kitL', 'kitW', 'kitH']) if (Number.isFinite(raw?.[k]) && raw[k] >= 0 && raw[k] <= 10000) out[k] = raw[k];
  for (const k of ['cols', 'rows']) out[k] = Math.min(20, Math.max(1, Math.round(out[k])));
  if (Object.hasOwn(FILLS, raw?.fill ?? '')) out.fill = raw.fill;
  if (Object.hasOwn(KITS, raw?.kitType ?? '')) out.kitType = raw.kitType;
  out.kit = raw?.kit === true;
  out.items = cleanItems(raw?.items);
  return out;
}
/** Isi ukuran yang masih kosong atau tidak muat lagi dengan nilai yang wajar untuk dus p. */
export function fitInner(q, p) {
  if (!(q.kitL > 0 && q.kitL < p.L - 20)) q.kitL = Math.round(p.L * 0.3);
  if (!(q.kitW > 0 && q.kitW <= p.W - 2 * GAP)) q.kitW = Math.floor(p.W - 2 * GAP);
  if (!(q.kitH > 0 && q.kitH <= p.H - GAP)) q.kitH = Math.floor(p.H - GAP);
  if (!(q.fillH > 0 && q.fillH <= p.H)) q.fillH = q.fill === 'dudukan' ? Math.round(p.H * 0.4) : Math.floor(p.H - q.pad);
}
/** Ruang untuk pengisi. Box kecil selalu menempati sisi kanan setinggi lebarnya. */
export const fillArea = (q, p) => ({ L: r(p.L - (q.kit ? q.kitL + 2 * GAP : 0)), W: p.W });

export function notes(q, p) {
  const out = [];
  if (q.kit && (q.kitL + 2 * GAP > p.L || q.kitW > p.W || q.kitH > p.H)) out.push('Box kecil lebih besar dari ruang di dalam dus');
  if (q.kit && Math.min(q.kitL, q.kitW, q.kitH) < 6 * q.t + 5) out.push('Box kecil terlalu kecil untuk tebal kartonnya');
  if (q.fill === 'tanpa') return out;
  const area = fillArea(q, p);
  if (area.L < 20) return [...out, 'Tidak ada ruang tersisa untuk pengisi'];
  const extra = isFoam(q) ? q.pad : 0;
  if (!(q.fillH > 0)) out.push('Isi tinggi pengisi dengan angka lebih dari 0');
  if (q.fillH + extra > p.H) out.push(`Tinggi pengisi ${mm(q.fillH + extra)} mm melebihi tinggi dalam dus (${mm(p.H)} mm)`);
  if (q.fill === 'sekat') {
    if (q.cols * q.rows < 2) out.push('Sekat perlu minimal 2 ruang');
    const cell = cellSize(q, p);
    if (Math.min(cell.L, cell.W) < 10) out.push('Ruang sekat terlalu sempit');
  } else out.push(...problems(q.items, area, isFoam(q) ? q.fillH : Infinity).notes);
  return out;
}

export function cellSize(q, p) {
  const { L, W } = fillArea(q, p);
  return { L: r((L - GAP - (q.cols - 1) * q.t) / q.cols), W: r((W - GAP - (q.rows - 1) * q.t) / q.rows) };
}
/** Satu lembar sekat: coakan dari atas atau dari bawah, saling mengunci silang. */
function strip(len, h, slots, sw, up) {
  const deep = h / 2 + 0.5, o = up ? [[0, 0]] : [[0, h]];
  for (const s of slots) o.push(...(up ? [[s - sw / 2, 0], [s - sw / 2, deep], [s + sw / 2, deep], [s + sw / 2, 0]] : [[s - sw / 2, h], [s - sw / 2, h - deep], [s + sw / 2, h - deep], [s + sw / 2, h]]));
  return up ? [...o, [len, 0], [len, h], [0, h], [0, 0]] : [...o, [len, h], [len, 0], [0, 0], [0, h]];
}
export function divider(q, p) {
  const { L, W } = fillArea(q, p), c = cellSize(q, p), t = q.t, h = q.fillH, sw = t + 0.5;
  const at = (n, size) => Array.from({ length: n - 1 }, (_, i) => (i + 1) * (size + t) - t / 2);
  const kinds = [
    { name: 'Sekat memanjang', len: L - GAP, qty: q.rows - 1, slots: at(q.cols, c.L), up: true },
    { name: 'Sekat melintang', len: W - GAP, qty: q.cols - 1, slots: at(q.rows, c.W), up: false }].filter(k => k.qty > 0);
  const gap = Math.max(40, Math.max(L, W) * 0.16);
  const cut = kinds.map((k, i) => strip(k.len, h, k.slots, sw, k.up).map(([x, y]) => [x, y + i * (h + gap)]));
  const labels = kinds.map((k, i) => ({ x: k.len / 2, y: i * (h + gap) + h * (k.up ? 0.82 : 0.22), text: `${k.name}, ${k.qty} lembar`, max: k.len * 0.8 }));
  const d = { cut, crease: [], labels, width: Math.max(...kinds.map(k => k.len)), height: kinds.length * (h + gap) - gap };
  const dims = size => kinds.flatMap((k, i) => {
    const y = i * (h + gap), step = size * 2.4, edge = k.up ? y : y + h, dir = k.up ? -1 : 1;
    const stops = [0, ...k.slots.flatMap(s => [s - sw / 2, s + sw / 2]), k.len];
    return [...(k.slots.length ? chain('x', stops, edge + dir * step * 0.8, edge) : []), ...chain('x', [0, k.len], y + (k.up ? h : 0) - dir * step, y + (k.up ? h : 0)), ...chain('y', [y, y + h], k.len + step, k.len),
      ...(k.slots.length ? chain('y', k.up ? [y, y + h / 2 + 0.5] : [y + h / 2 - 0.5, y + h], k.slots[0] + sw / 2 + step, k.slots[0] + sw / 2) : [])];
  });
  return { d, dims, kinds, cell: c };
}
/** Dudukan karton: meja berkaki empat sisi. Alat duduk di lubangnya, ruang di bawahnya untuk aksesori. */
export function stand(q, p) {
  const { L, W } = fillArea(q, p), t = q.t, inset = GAP / 2 + t / 2, l = L - 2 * inset, w = W - 2 * inset, h = q.fillH - t / 2, k = Math.min(5, l / 10, w / 10);
  const o = [[0, 0], [k, -h], [l - k, -h], [l, 0], [l + h, k], [l + h, w - k], [l, w], [l - k, w + h], [k, w + h], [0, w], [-h, w - k], [-h, k], [0, 0]];
  const holes = q.items.length ? q.items.map(i => outline(i).map(([x, y]) => [x - inset, y - inset])) : [slotHole(l / 2, w / 2, 20, 20, 12)];
  const d = finish([o, ...holes], [[[0, 0], [l, 0]], [[0, w], [l, w]], [[0, 0], [0, w]], [[l, 0], [l, w]]]);
  return { d, dims: autoDims(d) };
}
function autoDims(d) {
  const panels = findPanels(d);
  foldTree(panels, 'tray');
  return size => dimensions(d, panels, size);
}
/** Ukuran dalam box kecil dari ukuran luarnya. */
export const kitInner = q => (q.kitType === 'buka' ? { L: r(q.kitL - 3 * q.t), W: r(q.kitW - 3 * q.t), H: r(q.kitH - q.t), t: q.t } : { L: r(q.kitL - 2 * q.t), W: r(q.kitW - 2 * q.t), H: r(q.kitH - 2 * q.t), t: q.t });
export function kit(q) {
  const s = kitInner(q);
  if (q.kitType === 'buka') { const part = trayPart(s.L + 2 * s.t, s.W + 2 * s.t, s.H + s.t), d = finish([part.cut], part.crease); return { d, dims: autoDims(d) }; }
  const d = tuck(s), panels = findPanels(d);
  foldTree(panels, 'tuck');
  return { d, dims: size => dimensions(d, panels, size) };
}
/** Gambar pengisi yang dipilih, atau null. */
export function filling(q, p) {
  if (q.fill === 'sekat') return divider(q, p);
  if (q.fill === 'dudukan') return stand(q, p);
  if (!isFoam(q)) return null;
  const area = fillArea(q, p), views = threeViews({ ...area, H: q.fillH, items: q.items });
  return { d: foamDrawing(q.items, area), views };
}

/** Gambar busa 3 tampak (proyeksi Eropa): depan, atas di bawahnya, samping kiri di kanannya. */
export function threeViews({ L, W, H, items }) {
  const gap = Math.max(45, Math.max(L, W, H) * 0.24), oy = H + gap, ox = L + gap;
  const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
  const cut = [rect(0, 0, L, H), rect(0, oy, L, W), rect(ox, 0, W, H), ...items.map(i => outline(i).map(([x, y]) => [x, y + oy]))];
  // rongga dilihat dari samping: garis putus-putus; yang tembus tidak punya dasar
  const cave = (x, w, depth) => (depth >= H ? [[[x, 0], [x, H]], [[x + w, 0], [x + w, H]]] : [[[x, 0], [x, depth], [x + w, depth], [x + w, 0]]]);
  const crease = items.flatMap(i => [...cave(i.x, i.w, i.depth), ...cave(ox + i.y, i.h, i.depth)]);
  const d = { cut, crease, width: ox + W, height: oy + W };
  const dims = size => {
    const step = size * 2.4, xs = cluster([0, ...items.flatMap(i => [i.x, i.x + i.w]), L]), ys = cluster([0, ...items.flatMap(i => [i.y, i.y + i.h]), W]).map(y => y + oy);
    const out = [...chain('x', xs, oy + W + step, oy + W), ...chain('y', ys, L + step, L), ...chain('y', [0, H], -step, 0), ...chain('x', [ox, ox + W], -step, 0), ...chain('y', [0, H], ox + W + step, ox + W)];
    if (xs.length > 2) out.push(...chain('x', [0, L], oy + W + 2 * step, oy + W));
    if (ys.length > 2) out.push(...chain('y', [oy, oy + W], L + 2 * step, L));
    // lebar rongga yang terpotong oleh rantai ditulis di dalam rongganya
    const listed = (axis, from, to) => out.some(q => q.axis === axis && Math.abs(q.from - from) < 0.7 && Math.abs(q.to - to) < 0.7);
    for (const i of items) {
      if (!listed('x', i.x, i.x + i.w)) out.push(...chain('x', [i.x, i.x + i.w], oy + i.y + Math.min(size * 1.9, i.h * 0.3), oy + i.y));
      if (!listed('y', oy + i.y, oy + i.y + i.h)) out.push(...chain('y', [oy + i.y, oy + i.y + i.h], i.x + Math.min(size * 1.9, i.w * 0.3), i.x));
    }
    const seen = new Set();
    for (const i of items) if (i.depth < H && !seen.has(i.depth)) { seen.add(i.depth); out.push(...chain('y', [0, i.depth], i.x + i.w / 2, i.x + i.w / 2)); }
    return out;
  };
  const texts = size => [{ x: L / 2, y: H + size * 2.6, text: 'Tampak depan' }, { x: ox + W / 2, y: H + size * 2.6, text: 'Tampak samping kiri' }, { x: L / 2, y: oy + W + size * 8, text: 'Tampak atas' },
    ...items.map((i, n) => ({ x: i.x + i.w / 2, y: oy + i.y + i.h / 2, text: String.fromCharCode(65 + n % 26) }))];
  const rows = items.map((i, n) => [`${String.fromCharCode(65 + n % 26)}. ${i.name}`.slice(0, 26), `${i.shape === 'bulat' ? `diameter ${mm(i.w)}` : `${mm(i.w)} x ${mm(i.h)}`}, ${i.depth >= H ? 'tembus' : `dalam ${mm(i.depth)}`}`]);
  return { d, dims, texts, rows };
}

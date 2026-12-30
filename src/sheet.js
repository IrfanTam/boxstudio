// Susunan pola di lembar karton. Satuan mm.
// Tiap pola diwakili batas luarnya per jalur, jadi jarak antar pola tidak pernah kurang dari `gap`.
export const SHEETS = { auto: 'Otomatis', gelombang: '2400 x 1200', plano: '1090 x 790 (plano)', kecil: '1000 x 650 (plano)', khusus: 'Ukuran sendiri' };
const SIZE = { gelombang: [2400, 1200], plano: [1090, 790], kecil: [1000, 650] };
/** Ukuran lembar yang dipakai: [searah lebar pola, searah tinggi pola]. */
export const sheetSize = (q, fluted) => (q.sheet === 'khusus' ? [q.sheetW, q.sheetH] : SIZE[q.sheet] ?? SIZE[fluted ? 'gelombang' : 'plano']);

const swap = l => l.map(([x, y]) => [y, x]);
/** Batas terkecil dan terbesar x pada n jalur mendatar setinggi h / n. */
function profile(lines, h, n) {
  const lo = new Float64Array(n).fill(Infinity), hi = new Float64Array(n).fill(-Infinity), s = h / n;
  for (const l of lines) for (let i = 1; i < l.length; i++) {
    let [a, b] = [l[i - 1], l[i]];
    if (a[1] > b[1]) [a, b] = [b, a];
    // titik tepat di batas jalur dihitung untuk kedua jalur
    const from = Math.max(0, Math.floor(a[1] / s - 1e-6)), to = Math.min(n - 1, Math.floor(b[1] / s + 1e-6));
    const at = y => (b[1] - a[1] < 1e-9 ? null : a[0] + (b[0] - a[0]) * Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1]))));
    for (let k = from; k <= to; k++) for (const x of at(k * s) === null ? [a[0], b[0]] : [at(k * s), at((k + 1) * s)]) { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); }
  }
  return { lo, hi };
}
const widen = (hi, k) => hi.map((_, i) => { let m = -Infinity; for (let j = Math.max(0, i - k); j <= Math.min(hi.length - 1, i + k); j++) m = Math.max(m, hi[j]); return m; });

/** Baris demi baris: semua searah, atau berselang-seling diputar 180 derajat. */
function rows(lines, w, h, W, H, gap) {
  if (w > W + 1e-6 || h > H + 1e-6) return null;
  const n = Math.min(240, Math.max(20, Math.ceil(h / 2))), s = h / n, m = Math.min(240, Math.max(20, Math.ceil(w / 2)));
  const turned = lines.map(l => l.map(([x, y]) => [w - x, h - y]));
  const side = [lines, turned].map(q => { const p = profile(q, h, n); return { lo: p.lo, hi: widen(p.hi, Math.ceil(gap / s)) }; });
  const face = [lines, turned].map(q => profile(q.map(swap), w, m)), sw = w / m;
  const need = (a, b, o) => { let v = 0; for (let i = Math.max(0, o); i < Math.min(n, n + o); i++) v = Math.max(v, side[a].hi[i] - side[b].lo[i - o]); return v + gap; };
  const cell = Math.max(2, W / 600), cells = Math.ceil(W / cell) + 1, reach = Math.ceil(gap / cell);
  const build = (seq, p, o, start, shift) => {
    const items = [], y = seq[0] === seq[1] ? [0, 0] : [Math.max(0, -o) * s, Math.max(0, o) * s];
    for (let x = shift, i = start; x + w <= W + 1e-6; x += p[i % 2], i++) items.push({ x, y: y[i % 2], flip: seq[i % 2] });
    const top = new Float64Array(cells).fill(Infinity), low = new Float64Array(cells).fill(-Infinity);
    for (const it of items) for (let k = 0; k < m; k++) {
      const f = face[it.flip];
      for (let c = Math.floor((it.x + k * sw) / cell); c <= Math.min(cells - 1, Math.floor((it.x + (k + 1) * sw) / cell)); c++) { top[c] = Math.min(top[c], it.y + f.lo[k]); low[c] = Math.max(low[c], it.y + f.hi[k]); }
    }
    return { items, top, low: widen(low, reach), tall: items.length ? Math.max(...items.map(i => i.y)) + h : 0 };
  };
  const under = (a, b) => { let v = 0; for (let c = 0; c < cells; c++) v = Math.max(v, a.low[c] - b.top[c]); return v + gap; };
  const kinds = [{ seq: [0, 0], o: 0 }];
  for (const o of new Set([0, 1, 2, 3, 4, 5, 6].flatMap(k => [k, -k]).map(k => Math.round(k * n / 12)))) kinds.push({ seq: [0, 1], o });
  let best = null;
  for (const { seq, o } of kinds) {
    const [a, b] = seq, p = [need(a, b, o), need(b, a, -o)], same = Math.max(need(a, a, 0), need(b, b, 0));
    p[1] = Math.max(p[1], same - p[0]);
    const one = build(seq, p, o, 0, 0), pitch = p[0] + p[1], tries = [];
    for (let i = 0; i < 10; i++) for (const start of [0, 1]) tries.push(build(seq, p, o, start, i * pitch / 20));
    if (a === b) for (let i = 0; i < 10; i++) tries.push(build([1, 1], p, o, 0, i * p[0] / 10));
    for (const two of tries) {
      if (!two.items.length) continue;
      const down = under(one, two), up = Math.max(under(two, one), under(one, one) - down, under(two, two) - down), all = [];
      let end = 0;
      for (let y = 0, i = 0; ; i++) {
        const row = i % 2 ? two : one;
        if (y + row.tall > H + 1e-6) break;
        for (const it of row.items) all.push({ ...it, y: it.y + y });
        end = y + row.tall;
        y += i % 2 ? up : down;
      }
      if (!best || all.length > best.items.length || (all.length === best.items.length && end < best.end - 1e-6)) best = { items: all, end };
    }
  }
  return best;
}

const area = l => Math.abs(l.reduce((a, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return a + x * v - u * y; }, 0)) / 2;
/** Luas karton yang benar-benar menjadi dus (tanpa sudut dan celah yang terbuang). */
export function netArea(d) {
  const box = l => [Math.min(...l.map(p => p[0])), Math.min(...l.map(p => p[1])), Math.max(...l.map(p => p[0])), Math.max(...l.map(p => p[1]))], all = d.cut.map(box);
  return d.cut.reduce((s, l, i) => s + (all.some((b, j) => j !== i && b[0] < all[i][0] && b[1] < all[i][1] && b[2] > all[i][2] && b[3] > all[i][3]) ? 0 : area(l)), 0);
}

/** Susunan terbaik pola d di lembar W x H. Item: {x, y, flip (180 derajat), turn (90 derajat)}. */
export function layoutSheet(d, { W, H, margin = 10, gap = 5, turn = false }) {
  const w = W - 2 * margin, h = H - 2 * margin, tries = [];
  for (const t of turn ? [false, true] : [false]) {
    const lines = t ? d.cut.map(l => l.map(([x, y]) => [d.height - y, x])) : d.cut, [a, b] = t ? [d.height, d.width] : [d.width, d.height];
    const across = rows(lines, a, b, w, h, gap), down = rows(lines.map(swap), b, a, h, w, gap);
    if (across) tries.push(across.items.map(i => ({ ...i, turn: t })));
    if (down) tries.push(down.items.map(i => ({ ...i, x: i.y, y: i.x, turn: t })));
  }
  const items = tries.reduce((a, b) => (b.length > a.length ? b : a), []).map(i => ({ ...i, x: i.x + margin, y: i.y + margin }));
  return { items, count: items.length, W, H, used: items.length * netArea(d) / (W * H) };
}
/** Gambar satu lembar berisi seluruh pola. */
export function sheetDrawing(d, { items, W, H }) {
  const move = (l, it) => l.map(([x, y]) => {
    let [u, v] = it.turn ? [d.height - y, x] : [x, y];
    if (it.flip) [u, v] = [(it.turn ? d.height : d.width) - u, (it.turn ? d.width : d.height) - v];
    return [u + it.x, v + it.y];
  });
  return { cut: items.flatMap(i => d.cut.map(l => move(l, i))), crease: items.flatMap(i => d.crease.map(l => move(l, i))), frame: [[[0, 0], [W, 0], [W, H], [0, H], [0, 0]]], width: W, height: H };
}

// Semua satuan dalam milimeter.
export const r = (n) => Math.round(n * 10) / 10;

/** marks: takik yang perlu diukur di gambar dimensi, {x0, x1, y0, y1}. */
export function finish(cut, crease, marks) {
  const pts = [...cut.flat(), ...crease.flat()];
  const minX = Math.min(...pts.map(p => p[0])), minY = Math.min(...pts.map(p => p[1]));
  const mv = l => l.map(p => [p[0] - minX, p[1] - minY]);
  const c = cut.map(mv), k = crease.map(mv);
  const all = [...c.flat(), ...k.flat()];
  return { cut: c, crease: k, width: Math.max(...all.map(p => p[0])), height: Math.max(...all.map(p => p[1])),
    ...(marks && { marks: marks.map(m => ({ x0: m.x0 - minX, x1: m.x1 - minX, y0: m.y0 - minY, y1: m.y1 - minY })) }) };
}

/** Garis tertutup dengan ujung setengah lingkaran, untuk lubang tangan. */
export function slotHole(cx, cy, w, h, n = 8) {
  const rad = h / 2, a = w / 2 - rad, pts = [];
  for (let i = 0; i <= n; i++) { const q = -Math.PI / 2 + Math.PI * i / n; pts.push([cx + a + rad * Math.cos(q), cy + rad * Math.sin(q)]); }
  for (let i = 0; i <= n; i++) { const q = Math.PI / 2 + Math.PI * i / n; pts.push([cx - a + rad * Math.cos(q), cy + rad * Math.sin(q)]); }
  return [...pts, pts[0]];
}
/** Lubang tangan di kedua sisi lebar kardus. top = garis lipat atas, h = tinggi dinding. */
function grips(on, x, top, w, h) {
  const gw = Math.min(95, w * 0.5), gh = Math.min(30, h * 0.2, gw * 0.4);
  return on ? [2, 4].map(i => slotHole((x[i] + x[i + 1]) / 2, top + Math.min(65, h * 0.35), gw, gh)) : [];
}

/** Kardus pengiriman, FEFCO 0201 (RSC). L,W,H = ukuran dalam. */
export function rsc({ L, W, H, t, glue = 35, grip = false }) {
  return slotted({ l: L + t, w: W + t, h: H + 2 * t, f: (W + t) / 2, t, glue, grip });
}
/** Lapisan bahan di balik flap terluar kardus tutup tumpuk (tiap ujung). */
const overlapLayers = ({ L, W, t }) => (2 * (W + t - 1) > L + t ? 3 : 2);
/** FEFCO 0203: semua flap selebar box, jadi alas dan tutupnya berlapis. */
export function fol(p) {
  const { L, W, H, t, glue = 35, grip = false } = p;
  return slotted({ l: L + t, w: W + t, h: H + 2 * overlapLayers(p) * t, f: W + t - 1, t, glue, grip });
}
function slotted({ l, w, h, f, t, glue, grip }) {
  const s = Math.max(t, 3);
  const x = [0, glue, glue + l, glue + l + w, glue + 2 * l + w, glue + 2 * l + 2 * w - t];
  const y0 = f, y1 = f + h, end = 2 * f + h;
  const o = [[x[1], y0], [x[1], 0]];
  for (const i of [2, 3, 4]) o.push([x[i] - s / 2, 0], [x[i] - s / 2, y0], [x[i] + s / 2, y0], [x[i] + s / 2, 0]);
  o.push([x[5], 0], [x[5], end]);
  for (const i of [4, 3, 2]) o.push([x[i] + s / 2, end], [x[i] + s / 2, y1], [x[i] - s / 2, y1], [x[i] - s / 2, end]);
  o.push([x[1], end], [x[1], y1], [0, y1 - 10], [0, y0 + 10], [x[1], y0]);
  const crease = [];
  for (let i = 1; i <= 4; i++) crease.push([[x[i], y0], [x[i], y1]]);
  for (let i = 1; i <= 4; i++) {
    const a = x[i] + (i > 1 ? s / 2 : 0), b = x[i + 1] - (i < 4 ? s / 2 : 0);
    crease.push([[a, y0], [b, y0]], [[a, y1], [b, y1]]);
  }
  return finish([o, ...grips(grip, x, y0, w, h)], crease);
}

/** Box produk dengan gantungan dua lapis berlubang di sisi belakang. */
export const hang = p => tuck({ ...p, tab: Math.min(45, Math.max(26, p.L * 0.5)) });
/** Lubang gantungan rak: lubang bulat di tengah celah mendatar. dir = arah lubang bulatnya. */
function hangHole(cx, cy, w, dir) {
  if (w < 24) return slotHole(cx, cy, 7, 7);
  const s = 2.5, q = 5, a = w / 2, up = [];
  for (let i = 0; i <= 8; i++) { const g = Math.PI * i / 8; up.push([cx - q * Math.cos(g), cy + dir * (s + (q - 1) * Math.sin(g))]); }
  return [[cx - a, cy - dir * s], [cx - a, cy + dir * s], ...up, [cx + a, cy + dir * s], [cx + a, cy - dir * s], [cx - a, cy - dir * s]];
}

/** Box lipat tuck end (kemasan produk, karton tipis). */
export function tuck({ L, W, H, t, glue = 15, tongue = 15, tab = 0 }) {
  const l = L + t, w = W + t, h = H + t;
  const [x1, x2, x3, x4, x5] = [glue, glue + l, glue + l + w, glue + 2 * l + w, glue + 2 * l + 2 * w];
  const T = Math.min(tongue, w * 0.8), c = Math.min(8, T * 0.6, l / 4);
  const d = Math.min(w * 0.7, l / 2), k = Math.min(4, w / 5);
  const o = [[x1, 0], [x1, -w],
    [x1 + 1, -w], [x1 + 1, -w - T + c], [x1 + 1 + c, -w - T], [x2 - 1 - c, -w - T], [x2 - 1, -w - T + c], [x2 - 1, -w],
    [x2, -w], [x2, 0],
    [x2 + 1, -d], [x3 - k, -d], [x3, 0],
    ...(tab ? [[x3, -tab], [x3 + 1, -tab], [x3 + 1, 1 - 2 * tab], [x4 - 1, 1 - 2 * tab], [x4 - 1, -tab], [x4, -tab]] : []),
    [x4, 0],
    [x4 + k, -d], [x5 - 1, -d], [x5, 0],
    [x5, h],
    [x5 - 1, h + d], [x4 + k, h + d], [x4, h],
    [x4, h + w], [x4 - 1, h + w], [x4 - 1, h + w + T - c], [x4 - 1 - c, h + w + T], [x3 + 1 + c, h + w + T], [x3 + 1, h + w + T - c], [x3 + 1, h + w], [x3, h + w], [x3, h],
    [x3 - k, h + d], [x2 + 1, h + d], [x2, h],
    [x1, h], [0, h - 8], [0, 8], [x1, 0]];
  const crease = [
    [[x1, 0], [x1, h]], [[x2, 0], [x2, h]], [[x3, 0], [x3, h]], [[x4, 0], [x4, h]],
    [[x1, 0], [x2, 0]], [[x2, 0], [x3, 0]], [[x4, 0], [x5, 0]],
    [[x2, h], [x3, h]], [[x3, h], [x4, h]], [[x4, h], [x5, h]],
    [[x1 + 1, -w], [x2 - 1, -w]], [[x3 + 1, h + w], [x4 - 1, h + w]]];
  if (!tab) return finish([o], crease);
  crease.push([[x3 + 1, -tab], [x4 - 1, -tab]]);
  const cx = (x3 + x4) / 2, hw = Math.min(32, l * 0.5);
  return finish([o, hangHole(cx, -tab / 2, hw, -1), hangHole(cx, -1.5 * tab, hw, 1)], crease);
}

/** Dasar mengunci: sisi depan bertakik, dua sisi samping, lalu lidah sisi belakang masuk ke takik.
 * cut berjalan dari kanan (x5) ke kiri (x1) di sepanjang garis y. */
export function lockBottom([, x1, x2, x3, x4, x5], l, w, y, k) {
  const front = w * 0.65, side = Math.min(w * 0.625, l * 0.48), back = w * 0.625;
  const notch = Math.min(w * 0.21, 30), nw = l * 0.6, tw = l * 0.5, sh = back - Math.max(notch, w * 0.21) - Math.min(2, w * 0.02);
  return {
    cut: [[x5, y], [x5 - k, y], [x5 - k, y + side], [x5 - w * 0.38, y + side], [x5 - w * 0.38, y + side * 0.65], [x4, y],
      [x4 - k, y], [x4 - k, y + front], [x3 + (l + nw) / 2, y + front], [x3 + (l + nw) / 2, y + front - notch], [x3 + (l - nw) / 2, y + front - notch], [x3 + (l - nw) / 2, y + front], [x3 + k, y + front], [x3 + k, y],
      [x3, y], [x2 + w * 0.38, y + side * 0.65], [x2 + w * 0.38, y + side], [x2 + k, y + side], [x2 + k, y], [x2, y],
      [x1 + (l + tw) / 2, y + sh], [x1 + (l + tw) / 2, y + back], [x1 + (l - tw) / 2, y + back], [x1 + (l - tw) / 2, y + sh], [x1, y]],
    crease: [[[x1, y], [x2, y]], [[x2 + k, y], [x3, y]], [[x3 + k, y], [x4 - k, y]], [[x4, y], [x5 - k, y]]],
  };
}

/** Box dasar mengunci (snap-lock 1-2-3) dengan tutup selip. Urutan sisi: belakang, samping, depan, samping. */
export function snap({ L, W, H, t, glue = 15, tongue = 15 }) {
  // dasar berlapis dua di atas ketebalan tutup
  const l = L + t, w = W + t, h = H + 2 * t;
  const [x1, x2, x3, x4, x5] = [glue, glue + l, glue + l + w, glue + 2 * l + w, glue + 2 * l + 2 * w];
  const T = Math.min(tongue, w * 0.8), c = Math.min(8, T * 0.6, l / 4);
  const top = Math.min(w * 0.62, l / 2), k = Math.min(1 + t, w / 10);
  const y = h, g = Math.min(8, h / 4), base = lockBottom([0, x1, x2, x3, x4, x5], l, w, y, k);
  const o = [[x1, 0], [x1, -w], [x1 + 1, -w], [x1 + 1, -w - T + c], [x1 + 1 + c, -w - T], [x2 - 1 - c, -w - T], [x2 - 1, -w - T + c], [x2 - 1, -w], [x2, -w], [x2, 0],
    [x2 + k, 0], [x2 + k, -top], [x2 + w * 0.52, -top], [x3, 0], [x4, 0], [x5 - w * 0.52, -top], [x5 - k, -top], [x5 - k, 0], [x5, 0],
    ...base.cut,
    [0, y - g], [0, g], [x1, 0]];
  const crease = [x1, x2, x3, x4].map(x => [[x, 0], [x, y]]);
  crease.push([[x1, 0], [x2, 0]], [[x2 + k, 0], [x3, 0]], [[x4, 0], [x5 - k, 0]], [[x1 + 1, -w], [x2 - 1, -w]], ...base.crease);
  return finish([o], crease);
}

/** Box dinding ganda dengan telinga pengunci di lidah depan dan tutup, dibuka seperti buku. */
export const lock = p => mailer({ ...p, ears: true });

/** Ukuran sisi dari garis lipat ke garis lipat, seperti yang tertulis di gambar dimensi. */
export function panelSize(type, { L, W, H, t }) {
  const add = { rsc: [1, 1, 2], hsc: [1, 1, 1], tuck: [1, 1, 1], snap: [1, 1, 2], sleeve: [1, 0, 1], mailer: [3, 1, 1], lock: [3, 1, 1], tray: [2, 2, 1],
    fol: [1, 1, 2 * overlapLayers({ L, W, t })], hang: [1, 1, 1], carry: [1, 1, 3], gable: [1, 1, 1], drawer: [2, 2, 1], rigid: [2, 2, 1] }[type];
  return [L, W, H].map((v, i) => r(v + add[i] * t));
}

/** Ukuran luar perkiraan setelah dirakit; null bila model memakai dinding ganda. */
export function outerSize(type, { L, W, H, t }) {
  const layers = { rsc: [2, 2, 4], hsc: [2, 2, 2], tuck: [2, 2, 2], snap: [2, 2, 3], sleeve: [2, 0, 2],
    fol: [2, 2, 2 * overlapLayers({ L, W, t }) + 2], hang: [2, 2, 2], carry: [2, 2, 4] }[type];
  if (type === 'rigid') return [L + 4 * t + 2, W + 4 * t + 2, H + 2 * t + 1].map(r);
  return layers ? [L, W, H].map((v, i) => r(v + layers[i] * t)) : null;
}

/** Hard case dari lembaran multiplex atau akrilik, sambungan butt joint. density dalam kg/m³. */
export function hardCase({ L, W, H, foam, t, lid, kerf = 3, sheetW = 2440, sheetH = 1220, density = 600 }) {
  const inner = { L: L + 2 * foam, W: W + 2 * foam, H: H + 2 * foam };
  if (lid <= 0 || lid >= inner.H) throw new Error(`Tinggi dalam tutup harus antara 0 dan ${r(inner.H)} mm`);
  const base = inner.H - lid;
  const outer = { L: inner.L + 2 * t, W: inner.W + 2 * t, H: inner.H + 2 * t };
  const panels = [
    { name: 'Alas', w: outer.L, h: outer.W, qty: 1 },
    { name: 'Atap tutup', w: outer.L, h: outer.W, qty: 1 },
    { name: 'Depan/belakang badan', w: outer.L, h: base, qty: 2 },
    { name: 'Samping badan', w: inner.W, h: base, qty: 2 },
    { name: 'Depan/belakang tutup', w: outer.L, h: lid, qty: 2 },
    { name: 'Samping tutup', w: inner.W, h: lid, qty: 2 },
  ];
  const foams = [
    { name: 'Busa alas', size: [inner.L, inner.W, foam] },
    { name: 'Busa atap', size: [inner.L, inner.W, foam] },
    { name: `Busa tengah (lubangi ${r(L)} x ${r(W)})`, size: [inner.L, inner.W, H] },
  ];
  const area = panels.reduce((a, p) => a + p.w * p.h * p.qty, 0);
  const hardware = { Engsel: outer.L > 600 ? 3 : 2, Pengunci: 2, Handle: 1, 'Siku sudut': 8 };
  return { inner, outer, base, lid, panels, foams, hardware,
    weightKg: area * t * 1e-9 * density, layout: nest(panels, sheetW, sheetH, kerf) };
}

/** Susun potongan per baris (shelf packing) pada lembaran. */
export function nest(panels, SW, SH, kerf) {
  const items = panels.flatMap(p => Array.from({ length: p.qty }, () => {
    let w = p.w, h = p.h;
    if (h > w) [w, h] = [h, w];
    if (w > SW) [w, h] = [h, w];
    if (w > SW || h > SH) throw new Error(`Panel "${p.name}" (${r(p.w)} x ${r(p.h)}) lebih besar dari lembaran ${SW} x ${SH}`);
    return { name: p.name, w, h };
  })).sort((a, b) => b.h - a.h || b.w - a.w);
  const sheets = [];
  for (const it of items) {
    let placed = false;
    for (const s of sheets) {
      let row = s.rows.find(q => it.h <= q.h && q.x + it.w <= SW);
      if (!row && s.y + it.h <= SH) { row = { y: s.y, h: it.h, x: 0 }; s.rows.push(row); s.y += it.h + kerf; }
      if (row) { s.items.push({ ...it, x: row.x, y: row.y }); row.x += it.w + kerf; placed = true; break; }
    }
    if (!placed) sheets.push({ rows: [{ y: 0, h: it.h, x: it.w + kerf }], y: it.h + kerf, items: [{ ...it, x: 0, y: 0 }] });
  }
  return { SW, SH, sheets: sheets.map(s => s.items) };
}

const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];

export function layoutDrawing({ SW, SH, sheets }) {
  const cut = [], crease = [], labels = [], gap = 100;
  sheets.forEach((items, i) => {
    const oy = i * (SH + gap);
    crease.push(rect(0, oy, SW, SH));
    for (const p of items) {
      cut.push(rect(p.x, oy + p.y, p.w, p.h));
      labels.push({ x: p.x + p.w / 2, y: oy + p.y + p.h / 2, text: `${p.name} ${r(p.w)}x${r(p.h)}`, max: p.w });
    }
  });
  return { cut, crease, labels, width: SW, height: sheets.length * (SH + gap) - gap };
}

/** FEFCO 0200: kardus tanpa flap atas. */
export function hsc(p) {
  const { L, W, H, t, glue = 35, grip = false } = p;
  const l = L + t, w = W + t, h = H + t, f = w / 2, s = Math.max(t, 3);
  const x = [0, glue, glue + l, glue + l + w, glue + 2 * l + w, glue + 2 * l + 2 * w - t];
  const end = h + f;
  const o = [[x[1], 0], [x[5], 0], [x[5], end]];
  for (const i of [4, 3, 2]) o.push([x[i] + s / 2, end], [x[i] + s / 2, h], [x[i] - s / 2, h], [x[i] - s / 2, end]);
  o.push([x[1], end], [x[1], h], [0, h - 10], [0, 10], [x[1], 0]);
  const crease = [1, 2, 3, 4].map(i => [[x[i], 0], [x[i], h]]);
  for (let i = 1; i <= 4; i++) crease.push([[x[i] + (i > 1 ? s / 2 : 0), h], [x[i + 1] - (i < 4 ? s / 2 : 0), h]]);
  return finish([o, ...grips(grip, x, 0, w, h)], crease);
}

/** Sleeve / selongsong: digeser sepanjang sisi lebar (W). */
export function sleeve({ L, W, H, t, glue = 15 }) {
  const l = L + t, h = H + t;
  const x = [0, glue, glue + l, glue + l + h, glue + 2 * l + h, glue + 2 * l + 2 * h];
  const o = [[x[1], 0], [x[5], 0], [x[5], W], [x[1], W], [0, W - 6], [0, 6], [x[1], 0]];
  return finish([o], [1, 2, 3, 4].map(i => [[x[i], 0], [x[i], W]]));
}

export function trayPart(l, w, h) {
  const a = Math.min(h * 0.8, w / 2 - 2);
  const o = [[0, -h], [l, -h], [l + a, -h + 3], [l + a, 0], [l, 0], [l + h, 2], [l + h, w - 2], [l, w],
    [l + a, w], [l + a, w + h - 3], [l, w + h], [0, w + h], [-a, w + h - 3], [-a, w], [0, w], [-h, w - 2], [-h, 2], [0, 0], [-a, 0], [-a, -h + 3], [0, -h]];
  const crease = [[[0, 0], [l, 0]], [[0, w], [l, w]], [[0, 0], [0, w]], [[l, 0], [l, w]],
    [[0, -h], [0, 0]], [[l, -h], [l, 0]], [[0, w], [0, w + h]], [[l, w], [l, w + h]]];
  return { cut: o, crease };
}
export const lidHeight = H => Math.min(Math.max(H * 0.35, 15), H);

/** Box tutup-alas: dua potongan (alas dan tutup) berdampingan. */
export function tray({ L, W, H, t }) {
  const base = trayPart(L + 2 * t, W + 2 * t, H + t);
  const lh = lidHeight(H), lid = trayPart(L + 5 * t + 1, W + 5 * t + 1, lh);
  const max = a => Math.max(...a.map(p => p[0])), min = a => Math.min(...a.map(p => p[0]));
  const dx = max(base.cut) - min(lid.cut) + 20;
  const mv = l => l.map(([x, y]) => [x + dx, y]);
  return finish([base.cut, mv(lid.cut)], [...base.crease, ...lid.crease.map(mv)]);
}

/** Box pizza / mailer sederhana: satu potongan, tutup menyatu, dinding samping ganda. */
export function mailer({ L, W, H, t, ears = false }) {
  const l = L + 3 * t, w = W + t, h = H + t;
  const y1 = h, y2 = h + w, yb = 2 * h + w, yf = 2 * h + 2 * w, end = 3 * h + 2 * w;
  const a = Math.min(h * 0.9, l / 2 - 2), c = Math.min(8, h / 2), side = 2 * h - t;
  // lidah pengunci di dinding dalam, masuk ke slot pada alas (tanpa lakban)
  const T = Math.min(30, w * 0.2), d = t + 2.5, tabs = [yb + w * 0.25, yb + w * 0.75];
  const slot = (x, m) => { const s = [x, x + Math.max(1.6, 1.5 * t)]; return [[s[0], m - T / 2], [s[1], m - T / 2], [s[1], m + T / 2], [s[0], m + T / 2], [s[0], m - T / 2]]; };
  const slots = tabs.flatMap(m => [slot(0.8, m), slot(l - 0.8 - Math.max(1.6, 1.5 * t), m)]);
  // sisi kanan dari atas ke bawah; sisi kiri adalah cerminannya
  const e = Math.min(h * 0.8, w * 0.45, l / 2 - 2), arc = Array.from({ length: 9 }, (_, i) => { const q = Math.PI * i / 16; return [l + e * Math.sin(q), h * 0.88 - (h * 0.88 - 2) * Math.cos(q)]; });
  const lid = ears ? [[l, 0], ...arc, [l + e - Math.min(3, e / 4), y1 - 1.5], [l, y1 - 1.5], [l, y1], [l + e, y1 + w * 0.27], [l + e, y2 - w * 0.27], [l, y2]]
    : [[l - c, 0], [l, c], [l, y1], [l, y1 + 2], [l + h - 2, y1 + 6], [l + h - 2, y2 - 6], [l, y2 - 2], [l, y2]];
  const right = [...lid,
    [l + a, y2 + 3], [l + a, yb], [l, yb], [l + side, yb + 2], ...tabs.flatMap(m => [[l + side, m - T / 2], [l + side + d, m - T / 2 + 1.5], [l + side + d, m + T / 2 - 1.5], [l + side, m + T / 2]]), [l + side, yf - 2], [l, yf], [l + a, yf], [l + a, end - 3], [l, end]];
  const o = [...right, ...right.map(([x, y]) => [l - x, y]).reverse(), right[0]];
  const crease = [y1, y2, yb, yf].map(y => [[0, y], [l, y]]);
  for (const x of [0, l]) crease.push([[x, y1], [x, end]], ...(ears ? [[[x, 2], [x, y1 - 1.5]]] : []));
  const dy = 2 * h / side;
  for (const x of [-h, l + h]) crease.push([[x, yb + dy], [x, yf - dy]]);
  return finish([o, ...slots], crease);
}

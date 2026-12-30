// Model kardus bertentengan dan box laci. Semua satuan mm; L, W, H = ukuran dalam.
import { finish, lockBottom, slotHole, trayPart } from './geometry.js';

const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];

/** Box dengan tentengan di atas: dasar mengunci, dua tutup penuh yang bertumpuk, lubangnya segaris.
 * handle 'lubang' = lubang tangan; 'plastik' = pegangan plastik dipasang di tutup dalam dan keluar lewat jendela tutup luar.
 * Tutup luar menempel di sisi belakang, lidahnya masuk ke celah di lipatan atas sisi depan. */
export function carry({ L, W, H, t, handle = 'lubang', glue = 25 }) {
  // atas: tutup samping + tutup dalam di balik tutup luar; bawah: satu lapis di balik lapis terluar
  const l = L + t, w = W + t, h = H + 3 * t;
  const x = [0, glue, glue + l, glue + l + w, glue + 2 * l + w, glue + 2 * l + 2 * w], [, x1, x2, x3, x4, x5] = x;
  const k = Math.min(1 + t, w / 10), plastic = handle === 'plastik';
  const hw = Math.min(plastic ? 124 : 120, l * 0.55), hh = Math.min(plastic ? 22 : 26, w * 0.3);
  const T = Math.min(30, w * 0.3), c = Math.min(8, T * 0.4), tw = Math.min(140, l * 0.5), inner = w - t;
  // tutup samping tidak boleh menutupi lubang pegangan
  const side = Math.max(8, Math.min(80, w * 0.6, (l - hw) / 2 - 6)), q = Math.min(6, side / 3);
  const flap = (a, b) => [[a, 0], [a, q - side], [a + q, -side], [b - q, -side], [b, q - side], [b, 0]];
  const m1 = (x1 + x2) / 2, m3 = (x3 + x4) / 2, g = Math.min(8, h / 4);
  const base = lockBottom(x, l, w, h, k);
  const o = [[x1, 0], [x1, -w], [m1 - tw / 2, -w], [m1 - tw / 2, -w - T + c], [m1 - tw / 2 + c, -w - T], [m1 + tw / 2 - c, -w - T], [m1 + tw / 2, -w - T + c], [m1 + tw / 2, -w], [x2, -w], [x2, 0],
    ...flap(x2 + k, x3 - k), [x3, 0],
    [x3 + 1, 0], [x3 + 1, -inner - T + c], [x3 + 1 + c, -inner - T], [x4 - 1 - c, -inner - T], [x4 - 1, -inner - T + c], [x4 - 1, 0], [x4, 0],
    ...flap(x4 + k, x5 - k), [x5, 0], ...base.cut, [0, h - g], [0, g], [x1, 0]];
  const crease = [x1, x2, x3, x4].map(v => [[v, 0], [v, h]]);
  crease.push([[x1, 0], [x2, 0]], [[m1 - tw / 2, -w], [m1 + tw / 2, -w]], [[x2 + k, 0], [x3 - k, 0]], [[x3 + 1, 0], [x4 - 1, 0]], [[x3 + 1, -inner], [x4 - 1, -inner]], [[x4 + k, 0], [x5 - k, 0]], ...base.crease);
  // celah lidah pengunci tepat di atas lipatan sisi depan
  const slit = Math.max(2, 1.5 * t), holes = [box(m3 - tw / 2 - 1.5, -1 - slit, m3 + tw / 2 + 1.5, -1)];
  if (plastic) holes.push(box(m1 - hw / 2, -w / 2 - hh / 2, m1 + hw / 2, -w / 2 + hh / 2),
    box(m3 - hw / 2, -w / 2 - 10, m3 - hw / 2 + 8, -w / 2 + 10), box(m3 + hw / 2 - 8, -w / 2 - 10, m3 + hw / 2, -w / 2 + 10));
  else holes.push(slotHole(m1, -w / 2, hw, hh), slotHole(m3, -w / 2, hw, hh));
  return finish([o, ...holes], crease);
}

/** Box gable: atap miring yang menyatu menjadi tentengan. Sisi samping terlipat ke dalam seperti kotak susu. */
export function gable({ L, W, H, t, glue = 15 }) {
  if (L < W) throw new Error('Box gable: panjang dalam harus sama atau lebih besar dari lebar dalam');
  const l = L + t, w = W + t, h = H + t, R = w * 0.65;
  const x = [0, glue, glue + l, glue + l + w, glue + 2 * l + w, glue + 2 * l + 2 * w], [, x1, x2, x3, x4, x5] = x;
  const k = Math.min(1 + t, w / 10), g = Math.min(8, h / 4);
  const grip = Math.min(70, Math.max(42, l * 0.3)), top = -R - grip, c = Math.min(12, grip / 4);
  const hw = Math.min(100, l * 0.5), hh = Math.min(28, grip * 0.42);
  const wing = (a, b) => [[a, -R], [a + 2, -R], [a + 2, top + c], [a + 2 + c, top], [b - 2 - c, top], [b - 2, top + c], [b - 2, -R], [b, -R]];
  const base = lockBottom(x, l, w, h, k), m1 = (x1 + x2) / 2, m3 = (x3 + x4) / 2, y = -R - grip / 2;
  const o = [...wing(x1, x2), ...wing(x3, x4), [x5, -R], [x5, 0], ...base.cut, [0, h - g], [0, g], [x1, 0], [1, -g], [1, g - R], [x1, -R]];
  const crease = [x1, x2, x3, x4].map(v => [[v, -R], [v, h]]);
  for (const a of [x1, x3]) crease.push([[a, 0], [a + l, 0]], [[a + 2, -R], [a + l - 2, -R]]);
  for (const a of [x2, x4]) crease.push([[a, 0], [a + w, 0]], [[a, 0], [a + w / 2, -R]], [[a + w, 0], [a + w / 2, -R]]);
  crease.push([[m3 - hw / 2, y - hh / 2], [m3 + hw / 2, y - hh / 2]], ...base.crease);
  // lubang sisi depan masih berlidah: didorong melewati lubang belakang untuk mengunci
  const r = hh / 3, tab = [[m3 - hw / 2, y - hh / 2], [m3 - hw / 2, y + hh / 2 - r], [m3 - hw / 2 + r, y + hh / 2], [m3 + hw / 2 - r, y + hh / 2], [m3 + hw / 2, y + hh / 2 - r], [m3 + hw / 2, y - hh / 2]];
  return finish([o, slotHole(m1, y, hw, hh), tab], crease);
}

/** Box laci: laci terbuka (kiri) masuk ke selongsong (kanan) yang punya takik jari. */
export function drawer({ L, W, H, t, glue = 15 }) {
  const tray = trayPart(L + 2 * t, W + 2 * t, H + t);
  const l = L + 5 * t + 1, d = W + 4 * t, h = H + 3 * t + 1;
  const right = Math.max(...tray.cut.map(p => p[0])), x0 = right + 20, y0 = (W + 2 * t - d) / 2, y1 = y0 + d;
  const x = [0, glue, glue + l, glue + l + h, glue + 2 * l + h, glue + 2 * l + 2 * h].map(v => v + x0);
  const q = Math.min(12, l / 6), bite = m => Array.from({ length: 11 }, (_, i) => [m + q * Math.cos(Math.PI * i / 10), y1 - q * Math.sin(Math.PI * i / 10)]);
  const o = [[x[1], y0], [x[5], y0], [x[5], y1], ...bite((x[3] + x[4]) / 2), ...bite((x[1] + x[2]) / 2), [x[1], y1], [x[0], y1 - 6], [x[0], y0 + 6], [x[1], y0]];
  return finish([tray.cut, o], [...tray.crease, ...[1, 2, 3, 4].map(i => [[x[i], y0], [x[i], y1]])], [{ x0: (x[1] + x[2]) / 2 - q, x1: (x[1] + x[2]) / 2 + q, y0: y1 - q, y1 }]);
}

/** Kertas pembungkus rigid box, tebal dalam mm (art paper 150 gsm). */
export const WRAP = 0.2;
const LOOSE = 1.5; // selisih ukuran dalam tutup dengan luar alas
/** Ukuran luar alas dan tutup rigid box. lidH = tinggi dalam tutup, 0 = menutup penuh. */
export function rigidParts({ L, W, H, t, lidH = 0 }) {
  const full = H + t, deep = lidH > 0 ? Math.min(full, Math.max(lidH, 10)) : full, l = L + 2 * t, w = W + 2 * t;
  return [{ l, w, h: H + t }, { l: l + LOOSE + 2 * t, w: w + LOOSE + 2 * t, h: deep + t }];
}
const beside = (a, b, gap = 20) => { const dx = Math.max(...a.cut.map(p => p[0])) - Math.min(...b.cut.map(p => p[0])) + gap, mv = l => l.map(([x, y]) => [x + dx, y]); return finish([a.cut, mv(b.cut)], [...a.crease, ...b.crease.map(mv)]); };
/** Rigid box, lembar pembungkus: dinding, telinga sudut, lalu kertas dilipat melewati bibir dan masuk ke dalam. */
export function rigid(p) {
  const { t } = p;
  return beside(...rigidParts(p).map(({ l, w, h }) => {
    const k = Math.min(15, (h - t) * 0.6), a = Math.min(15, w / 2 - 2), q = t + 2;
    const half = [[0, -h], [1, -h], [1, -h - t], [q, -h - t], [q, -h - t - k], [l - q, -h - t - k], [l - q, -h - t], [l - 1, -h - t], [l - 1, -h], [l, -h], [l + a, 3 - h], [l + a, 0], [l, 0],
      [l + h, 1], [l + h, t], [l + h + t, t], [l + h + t, q], [l + h + t + k, q], [l + h + t + k, w - q], [l + h + t, w - q], [l + h + t, w - t], [l + h, w - t], [l + h, w - 1], [l, w], [l + a, w]];
    const cut = [...half, ...half.map(([x, y]) => [l - x, w - y])];
    const crease = [[[0, 0], [l, 0]], [[0, w], [l, w]], [[0, 0], [0, w]], [[l, 0], [l, w]]];
    for (const x of [0, l]) crease.push([[x, -h], [x, 0]], [[x, w], [x, w + h]]);
    for (const [y, s] of [[-h, -1], [w + h, 1]]) crease.push([[1, y], [l - 1, y]], [[q, y + s * t], [l - q, y + s * t]]);
    for (const [x, s] of [[-h, -1], [l + h, 1]]) crease.push([[x, t], [x, w - t]], [[x + s * t, q], [x + s * t, w - q]]);
    return { cut: [...cut, cut[0]], crease };
  }));
}
/** Rigid box, karton tebal: satu lembar silang per bagian, dilipat pada alur V 90 derajat di sisi dalam. */
export function rigidBoard(p) {
  const { t } = p;
  return beside(...rigidParts(p).map(({ l, w, h }) => ({
    cut: [[0, 0], [0, -h], [l, -h], [l, 0], [l, t], [l + h, t], [l + h, w - t], [l, w - t], [l, w], [l, w + h], [0, w + h], [0, w], [0, w - t], [-h, w - t], [-h, t], [0, t], [0, 0]],
    crease: [[[0, 0], [l, 0]], [[0, w], [l, w]], [[0, t], [0, w - t]], [[l, t], [l, w - t]]] })));
}
/** Bagian panel pembungkus yang berlapis karton tebal: [x, y, lebar, tinggi], atau null. */
export function rigidSlab(panels, i, t) {
  const p = panels[i], b = p.box;
  if (p.parent === null) return [b.x, b.y, b.w, b.h];
  if (!p.wall) return null;
  const c = panels[p.parent].box;
  return p.hinge.vertical ? [b.x < c.x ? b.x : b.x + t, c.y + t, b.w - t, c.h - 2 * t] : [c.x, b.y < c.y ? b.y : b.y + t, c.w, b.h - t];
}

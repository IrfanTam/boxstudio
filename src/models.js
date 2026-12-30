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
  return finish([tray.cut, o], [...tray.crease, ...[1, 2, 3, 4].map(i => [[x[i], y0], [x[i], y1]])]);
}

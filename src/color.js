// Warna layar (sRGB) ke CMYK menurut FOGRA39, standar cetak offset di kertas coated.
import { TO_CMYK, PRINTED, BLACK, PROFILE } from './fogra39.js';

const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const cube = decode(TO_CMYK), seen = decode(PRINTED), black = decode(BLACK);
export const profile = () => decode(PROFILE); // ICC, sudah dikompres (deflate)

/** Ambil nilai dari tabel n x n x n dengan interpolasi, tulis ke out mulai dari at. */
function sample(table, n, size, r, g, b, out, at) {
  const k = (n - 1) / 255, x = r * k, y = g * k, z = b * k;
  const i = Math.min(x | 0, n - 2), j = Math.min(y | 0, n - 2), l = Math.min(z | 0, n - 2), u = x - i, v = y - j, w = z - l;
  const o = ((i * n + j) * n + l) * size, X = n * n * size, Y = n * size, Z = size;
  for (let c = 0; c < size; c++) {
    const p = o + c;
    const a = (table[p] * (1 - w) + table[p + Z] * w) * (1 - v) + (table[p + Y] * (1 - w) + table[p + Y + Z] * w) * v;
    const q = (table[p + X] * (1 - w) + table[p + X + Z] * w) * (1 - v) + (table[p + X + Y] * (1 - w) + table[p + X + Y + Z] * w) * v;
    out[at + c] = Math.round(a * (1 - u) + q * u);
  }
}
/** Satu piksel ke CMYK (0-255). pure: abu-abu dan hitam hanya memakai tinta hitam, supaya teks dan garis tajam. */
export function toInk(r, g, b, out, at, pure) {
  if (pure && Math.max(r, g, b) - Math.min(r, g, b) < 3) { out[at] = out[at + 1] = out[at + 2] = 0; out[at + 3] = black[g]; } else sample(cube, 33, 4, r, g, b, out, at);
}
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/** '#rrggbb' ke [c, m, y, k] antara 0 dan 1. */
export function cmyk(hex) {
  const out = [0, 0, 0, 0];
  toInk(...rgb(hex), out, 0, true);
  return out.map(v => v / 255);
}
/** Warna hasil cetak bila jelas berbeda dari layar (tinta tidak bisa secerah layar), selain itu null. */
export function shifted(hex) {
  const a = rgb(hex), b = [0, 0, 0];
  if (Math.max(...a) - Math.min(...a) < 3) return null;
  sample(seen, 17, 3, ...a, b, 0);
  return Math.hypot(...a.map((v, i) => v - b[i])) > 40 ? `#${b.map(v => v.toString(16).padStart(2, '0')).join('')}` : null;
}

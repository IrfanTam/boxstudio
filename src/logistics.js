// Perkiraan kekuatan tumpuk dan susunan di palet serta kontainer. Satuan mm dan kg.
import { outerSize, r } from './geometry.js';

/** Nilai awal ECT (kN/m) tiap flute. Ganti dengan angka dari vendor bila ada. */
export const ECT = { e: 4, b: 5, c: 5.5, bc: 8.4 };
/** Sisa kekuatan setelah disimpan beberapa hari, dan pada kelembapan gudang. */
export const DAYS = { 10: ['Sampai 10 hari', 0.63], 30: ['Sampai 1 bulan', 0.6], 90: ['Sampai 3 bulan', 0.55], 180: ['6 bulan atau lebih', 0.5] };
export const HUMID = { 50: ['Kering, 50%', 1], 60: ['60%', 0.9], 70: ['70%', 0.8], 80: ['Lembap, 80%', 0.68], 90: ['Sangat lembap, 90%', 0.48] };
export const PATTERN = { lurus: ['Lurus, sudut bertemu sudut', 0.8], silang: ['Selang-seling tiap lapis', 0.5] };
export const PALLETS = { a: ['1200 x 1000', 1200, 1000], b: ['1100 x 1100', 1100, 1100], c: ['1200 x 800', 1200, 800], khusus: ['Ukuran sendiri'] };
export const PALLET = { h: 150, kg: 25 };
/** Ukuran dalam, tinggi pintu, dan muatan maksimal kontainer umum (tiap pemilik sedikit berbeda). */
export const CONTAINERS = {
  20: { name: '20 kaki', L: 5900, W: 2352, H: 2395, door: 2292, kg: 28130 },
  40: { name: '40 kaki', L: 12032, W: 2352, H: 2395, door: 2292, kg: 28750 },
  hc: { name: '40 kaki High Cube', L: 12032, W: 2350, H: 2700, door: 2597, kg: 28600 },
};
export const emptyPlan = () => ({ sheet: 'auto', sheetW: 2400, sheetH: 1200, margin: 10, gap: 5, turn: false, bySheet: false, wrapSheet: true,
  weight: 0, ect: 0, days: '30', humid: '80', pattern: 'lurus', safety: 1.5, slack: 3, pallet: 'a', palL: 1200, palW: 1000, maxH: 1500, maxKg: 1000, box: '20', onPallet: true });
export function cleanPlan(raw, sheets) {
  const out = emptyPlan();
  for (const k of Object.keys(out)) {
    const v = raw?.[k];
    if (typeof out[k] === 'boolean') out[k] = v === true || (v === undefined && out[k]);
    else if (typeof out[k] === 'number' && Number.isFinite(v) && v >= 0 && v <= 100000) out[k] = v;
  }
  for (const [k, list] of [['sheet', sheets], ['days', DAYS], ['humid', HUMID], ['pattern', PATTERN], ['pallet', PALLETS], ['box', CONTAINERS]]) if (Object.hasOwn(list, raw?.[k] ?? '')) out[k] = raw[k];
  out.safety = Math.max(1, out.safety);
  return out;
}

/** Ukuran luar saat dikirim, dibulatkan ke arah aman untuk model berdinding ganda atau beratap. */
export function packSize(type, p) {
  const { L, W, H, t } = p, o = outerSize(type, p);
  if (type === 'hang') return [o[0], o[1], r(o[2] + Math.min(45, Math.max(26, L * 0.5)))];
  if (o) return o;
  if (type === 'gable') { const w = W + t, grip = Math.min(70, Math.max(42, (L + t) * 0.3)); return [L + 2 * t, W + 2 * t, H + 2 * t + w * Math.sqrt(0.65 ** 2 - 0.25) + grip].map(r); }
  const [a, b, c, e] = { mailer: [5, 3, 3, 0], lock: [5, 3, 3, 0], tray: [6, 6, 3, 1], drawer: [6, 4, 4, 1] }[type];
  return [L + a * t + e, W + b * t + (type === 'tray' ? e : 0), H + c * t + (type === 'drawer' ? e : 0)].map(r);
}

/** Alasan model tidak dihitung kekuatannya, atau '' bila bisa. */
export function noStack(type, mat) {
  if (type === 'gable') return 'Box gable tidak bisa ditumpuk langsung, masukkan ke kardus kirim';
  if (type === 'sleeve') return 'Selongsong tidak menahan tumpukan sendiri';
  if (type === 'rigid') return 'Rigid box tidak dihitung, kirim di dalam kardus gelombang';
  return Object.hasOwn(ECT, mat) ? '' : 'Bahan tipis tidak dihitung, kirim di dalam kardus gelombang';
}
/** Rumus McKee sederhana: BCT = 5,87 x ECT x akar(keliling x tebal). Hasil dalam newton. */
export const boxStrength = (ect, L, W, t) => 5.87 * ect * Math.sqrt(2 * (L + W) * t);
/** Kekuatan tumpuk satu dus; layers = lapis maksimal bila beratnya diisi. */
export function stack({ type, mat, t, size, hole }, q) {
  const why = noStack(type, mat);
  if (why) return { why, layers: type === 'gable' || type === 'sleeve' ? 1 : null };
  const ect = q.ect > 0 ? q.ect : ECT[mat], bct = boxStrength(ect, size[0], size[1], t);
  const keep = DAYS[q.days][1] * HUMID[q.humid][1] * PATTERN[q.pattern][1] * (hole ? 0.95 : 1), safe = bct * keep / q.safety;
  return { why: '', ect, bct: bct / 9.81, keep, safe: safe / 9.81, layers: q.weight > 0 ? 1 + Math.floor(safe / 9.81 / q.weight + 1e-9) : null };
}

const grid = (A, B, w, h, x0 = 0, y0 = 0) => {
  const out = [], nx = Math.floor(A / w + 1e-9), ny = Math.floor(B / h + 1e-9);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) out.push({ x: x0 + i * w, y: y0 + j * h, w, h });
  return out;
};
const many = (A, B, w, h) => Math.max(0, Math.floor(A / w + 1e-9)) * Math.max(0, Math.floor(B / h + 1e-9));
/** Satu lapis persegi l x w di bidang A x B; boleh diputar 90 derajat. */
export function layer(A, B, l, w) {
  if (!(l > 0 && w > 0)) return [];
  const memo = new Map(), tiny = A * B / (l * w) > 600;
  // bagi dua terus menerus: tiap potongan diisi satu arah
  const best = (a, b, depth) => {
    const key = `${a.toFixed(2)},${b.toFixed(2)},${depth}`;
    if (memo.has(key)) return memo.get(key);
    const straight = many(a, b, l, w), turned = many(a, b, w, l);
    let out = straight >= turned ? { n: straight, d: [l, w] } : { n: turned, d: [w, l] };
    if (depth > 0) for (const s of [l, w]) {
      for (let k = s; k < a; k += s) { const p = best(k, b, 0), q = best(a - k, b, depth - 1); if (p.n + q.n > out.n) out = { n: p.n + q.n, cut: ['x', k, p, q] }; }
      for (let k = s; k < b; k += s) { const p = best(a, k, 0), q = best(a, b - k, depth - 1); if (p.n + q.n > out.n) out = { n: p.n + q.n, cut: ['y', k, p, q] }; }
    }
    memo.set(key, out);
    return out;
  };
  const lay = (q, a, b, x, y) => (q.cut ? (q.cut[0] === 'x' ? [...lay(q.cut[2], q.cut[1], b, x, y), ...lay(q.cut[3], a - q.cut[1], b, x + q.cut[1], y)]
    : [...lay(q.cut[2], a, q.cut[1], x, y), ...lay(q.cut[3], a, b - q.cut[1], x, y + q.cut[1])]) : grid(a, b, ...q.d, x, y));
  const top = best(A, B, tiny ? 1 : 2);
  let out = lay(top, A, B, 0, 0);
  // kincir: empat kelompok berputar mengelilingi tengah
  const nl = Math.floor(A / l), nw = Math.floor(B / w), ml = Math.floor(B / l);
  if (nl * nw * ml * nl <= 60000) for (let a = 1; a <= nl; a++) for (let b = 1; b <= nw; b++) for (let d = 1; d <= ml; d++) for (let g = 1; g <= nl; g++) {
    const c = Math.floor((A - a * l) / w + 1e-9), e = Math.floor((B - b * w) / l + 1e-9), f = Math.floor((A - g * l) / w + 1e-9), h = Math.floor((B - d * l) / w + 1e-9);
    if (Math.min(c, e, f, h) < 1 || a * b + c * d + e * f + g * h <= out.length) continue;
    if (a * l > A - g * l + 1e-6 && b * w > B - h * w + 1e-6) continue;
    if (f * w > A - c * w + 1e-6 && d * l > B - e * l + 1e-6) continue;
    out = [...grid(a * l, b * w, l, w), ...grid(c * w, d * l, w, l, A - c * w, 0), ...grid(f * w, e * l, w, l, 0, B - e * l), ...grid(g * l, h * w, l, w, A - g * l, B - h * w)];
  }
  // tengahkan muatan
  const x1 = Math.max(0, ...out.map(i => i.x + i.w)), y1 = Math.max(0, ...out.map(i => i.y + i.h));
  return out.map(i => ({ ...i, x: i.x + (A - x1) / 2, y: i.y + (B - y1) / 2 }));
}
/** Lapis berikutnya pada pola selang-seling: cermin 180 derajat, atau diputar 90 derajat di palet persegi. */
export const crossed = (items, A, B) => (A === B ? items.map(i => ({ x: i.y, y: i.x, w: i.h, h: i.w })) : items.map(i => ({ ...i, x: A - i.x - i.w, y: B - i.y - i.h })));

const least = list => list.filter(([n]) => n !== null && Number.isFinite(n)).reduce((a, b) => (b[0] < a[0] ? b : a));
export const palletSize = q => (q.pallet === 'khusus' ? [q.palL, q.palW] : PALLETS[q.pallet].slice(1));
/** Muatan satu palet. size = ukuran luar dus, safe = lapis maksimal dari kekuatan dus atau null. */
export function loadPallet(size, q, safe) {
  const [A, B] = palletSize(q), items = layer(A, B, size[0] + q.slack, size[1] + q.slack), per = items.length;
  if (!per) return { A, B, items, per, layers: 0, count: 0, limit: 'dus lebih besar dari palet' };
  const [layers, limit] = least([[Math.floor((q.maxH - PALLET.h) / size[2] + 1e-9), 'tinggi maksimal'], [q.weight > 0 ? Math.floor(q.maxKg / (per * q.weight) + 1e-9) : null, 'berat maksimal'], [safe, 'kekuatan dus']]), n = Math.max(0, layers);
  return { A, B, items, per, layers: n, count: n * per, limit, tall: PALLET.h + n * size[2], kg: n * per * q.weight + PALLET.kg };
}
/** Muatan satu kontainer, dus lepas atau di atas palet. */
export function loadContainer(size, q, safe, pal) {
  const c = CONTAINERS[q.box];
  if (q.onPallet) {
    if (!pal.count) return { c, items: [], tiers: 0, units: 0, count: 0, limit: pal.limit };
    if (pal.tall > c.door) return { c, items: [], tiers: 0, units: 0, count: 0, limit: 'palet lebih tinggi dari pintu kontainer' };
    const items = layer(c.L, c.W, pal.A + 10, pal.B + 10); // celah 10 mm supaya palet bisa masuk
    // palet bertumpuk hanya bila dus paling bawah dipastikan kuat
    const tiers = Math.max(1, Math.min(Math.floor(c.H / pal.tall), safe ? Math.floor(safe / pal.layers) : 1));
    const fit = q.weight > 0 ? Math.floor(c.kg / pal.kg) : Infinity, units = Math.min(items.length * tiers, fit);
    return { c, items, tiers, units, count: units * pal.count, kg: units * pal.kg, limit: units === fit ? 'berat muatan' : 'ruang kontainer' };
  }
  const items = layer(c.L, c.W, size[0] + q.slack, size[1] + q.slack), per = items.length;
  if (!per) return { c, items, tiers: 0, units: 0, count: 0, limit: 'dus lebih besar dari kontainer' };
  const [tiers, why] = least([[Math.floor(c.H / size[2] + 1e-9), 'ruang kontainer'], [safe, 'kekuatan dus']]), fit = q.weight > 0 ? Math.floor(c.kg / q.weight) : Infinity, all = per * Math.max(0, tiers);
  const count = Math.min(all, fit);
  return { c, items, tiers: Math.max(0, tiers), units: count, count, kg: count * q.weight, limit: count < all ? 'berat muatan' : why };
}
/** Tampak atas satu lapis untuk layar dan gambar. */
export function topView(A, B, items, inset = 0) {
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
  return { cut: items.map(i => box(i.x + inset / 2, i.y + inset / 2, i.w - inset, i.h - inset)), crease: [], frame: [box(0, 0, A, B)], width: A, height: B };
}

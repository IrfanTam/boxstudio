import test from 'node:test';
import assert from 'node:assert/strict';
import { cmyk, shifted, toInk } from '../src/color.js';

const pct = hex => cmyk(hex).map(v => Math.round(v * 100));
test('hitam, abu-abu, dan putih hanya memakai tinta hitam', () => {
  assert.deepEqual(pct('#000000'), [0, 0, 0, 100]);
  assert.deepEqual(pct('#ffffff'), [0, 0, 0, 0]);
  const g = pct('#808080');
  assert.deepEqual(g.slice(0, 3), [0, 0, 0]);
  assert.ok(g[3] > 58 && g[3] < 68);
});
test('hijau tua tetap hijau: kuning seimbang dengan cyan', () => {
  // acuan LittleCMS dengan profil yang sama: 90 36 81 47
  pct('#0b5239').forEach((v, i) => assert.ok(Math.abs(v - [90, 36, 81, 47][i]) <= 2, `${v}`));
});
test('foto putih tanpa tinta, jumlah tinta tidak berlebihan', () => {
  const out = new Uint8Array(4);
  toInk(255, 255, 255, out, 0, false); assert.deepEqual([...out], [0, 0, 0, 0]);
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) { toInk(r, g, b, out, 0, false); assert.ok(out.reduce((a, v) => a + v) / 2.55 < 305); }
});
test('warna yang terlalu cerah untuk tinta ditandai', () => {
  for (const c of ['#00ffff', '#1d4ed8', '#00ff00']) assert.match(shifted(c), /^#[0-9a-f]{6}$/);
  for (const c of ['#0b5239', '#ffffff', '#000000', '#facc15', '#c8a06a']) assert.equal(shifted(c), null, c);
});

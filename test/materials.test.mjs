import test from 'node:test';
import assert from 'node:assert/strict';
import { guess, known, materialName, colorsFor, knownColor, MATERIALS, presets } from '../src/materials.js';
import { hardCase, rsc, mailer } from '../src/geometry.js';
import { findPanels, foldTree } from '../src/fold.js';

test('bahan proyek lama ditebak dari tebal', () => {
  assert.equal(guess('carton', { type: 'rsc', t: 7 }), 'bc');
  assert.equal(guess('carton', { type: 'tuck', t: 0.4 }), 'ivory');
  assert.equal(guess('carton', { type: 'rsc', t: 3.3 }), 'b');
  assert.equal(guess('case', { t: 5 }), 'akrilik');
  assert.equal(guess('case', { t: 18 }), 'multiplex');
});
test('bahan yang tidak dikenal atau tidak cocok diganti', () => {
  assert.equal(known('carton', { type: 'rsc', t: 3 }, 'ivory'), 'b');
  assert.equal(known('carton', { type: 'rsc', t: 3.2 }, 'c'), 'c');
  assert.equal(known('case', { t: 9 }, 'toString'), 'multiplex');
  assert.equal(known('enc', {}, '__proto__'), 'pla');
  assert.equal(known('enc', {}, 'abs'), 'abs');
});
test('semua pilihan bahan punya data', () => {
  for (const type of ['rsc', 'tuck']) for (const [id] of presets('carton', type)) assert.ok(MATERIALS.carton[id]);
  for (const [id] of presets('case')) assert.ok(MATERIALS.case[id].density > 0);
});
test('nama bahan di dokumen', () => {
  assert.equal(materialName('carton', { type: 'tuck', mat: 'ivory', t: 0.4 }), 'Ivory 310 gsm');
  assert.equal(materialName('carton', { type: 'rsc', mat: 'b', t: 3.4 }), 'B-flute');
  assert.equal(materialName('case', { mat: 'akrilik', t: 5 }), 'Akrilik');
});
test('warna bening hanya untuk PETG', () => {
  assert.ok(colorsFor('petg').includes('bening'));
  assert.equal(knownColor('pla', 'bening', 'putih'), 'putih');
});
test('berat koper mengikuti massa jenis bahan', () => {
  const p = { L: 350, W: 250, H: 100, foam: 25, t: 5, lid: 60 };
  const c = hardCase({ ...p, density: 1190 }), volume = c.panels.reduce((a, q) => a + q.w * q.h * q.qty, 0) * 5e-9;
  assert.ok(Math.abs(c.weightKg - volume * 1190) < 1e-9);
});
test('lapisan: tutup besar di luar, tutup kecil di bawahnya', () => {
  const panels = findPanels(rsc({ L: 300, W: 200, H: 150, t: 3 }));
  foldTree(panels, 'rsc');
  assert.deepEqual([...new Set(panels.map(p => p.layer))].sort(), [0, 1]);
  const m = findPanels(mailer({ L: 250, W: 180, H: 50, t: 1.5 }));
  foldTree(m, 'mailer');
  assert.ok(m.every(p => Number.isFinite(p.layer)));
});

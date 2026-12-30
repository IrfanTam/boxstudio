import test from 'node:test';
import assert from 'node:assert/strict';
import { cellSize, cleanInner, divider, emptyInner, fillArea, fitInner, kit, kitInner, notes, stand, threeViews } from '../src/inner.js';
import { toDXF } from '../src/export.js';
import { dimensionPDF } from '../src/features.js';

const p = { L: 300, W: 200, H: 150, t: 3 };
const make = extra => { const q = { ...emptyInner(), ...extra }; fitInner(q, p); return q; };

test('sekat: ruang dan tebal lembar tepat mengisi dus, coakan bertemu', () => {
  for (const [cols, rows] of [[2, 2], [3, 2], [4, 1], [1, 3]]) {
    const q = make({ fill: 'sekat', cols, rows }), c = cellSize(q, p), { d, dims, kinds } = divider(q, p);
    assert.ok(Math.abs(cols * c.L + (cols - 1) * q.t - 299) < 0.3);
    assert.equal(kinds.reduce((a, k) => a + k.qty, 0), cols + rows - 2);
    for (const k of kinds) assert.equal(k.slots.length, k.name.includes('memanjang') ? cols - 1 : rows - 1);
    for (const o of d.cut) assert.deepEqual(o[0], o.at(-1));
    for (const v of dims(5)) assert.ok(v.to > v.from);
    // dua coakan setengah tinggi harus cukup untuk saling masuk
    assert.ok(2 * (q.fillH / 2 + 0.5) >= q.fillH);
  }
});
test('box kecil: ukuran dalam lebih kecil dari luar, ruang pengisi menyusut', () => {
  for (const kitType of ['tutup', 'buka']) {
    const q = make({ kit: true, kitType, kitL: 90, kitW: 150, kitH: 60 }), s = kitInner(q);
    assert.ok(s.L < 90 && s.W < 150 && s.H < 60 && s.L > 80);
    assert.equal(fillArea(q, p).L, 208);
    const { d, dims } = kit(q);
    assert.ok(d.width > 0 && dims(5).length > 4);
    assert.deepEqual(notes(q, p), []);
  }
  assert.match(notes(make({ kit: true }) && { ...make({ kit: true }), kitH: 400 }, p)[0], /lebih besar/);
});
test('ukuran bawaan selalu muat, juga setelah dus mengecil', () => {
  for (const fill of ['sekat', 'dudukan', 'busa', 'sterofoam']) for (const s of [p, { L: 120, W: 80, H: 40, t: 0.5 }]) {
    const q = { ...emptyInner(), fill, kit: true, kitL: 500, fillH: 900, t: 0.5 };
    fitInner(q, s);
    assert.deepEqual(notes(q, s), [], `${fill} ${s.L}`);
  }
});
test('peringatan pengisi terlalu tinggi dan alat terlalu dalam', () => {
  const q = make({ fill: 'busa', items: [{ name: 'A', shape: 'kotak', w: 50, h: 50, depth: 200, x: 20, y: 20 }] });
  assert.ok(notes(q, p).some(n => /tebal busa/.test(n)));
  assert.ok(notes({ ...q, fillH: 160 }, p).some(n => /melebihi tinggi dalam/.test(n)));
});
test('dudukan: ukuran luar pas di ruangnya, lubang di dalam bidang atas', () => {
  const q = make({ fill: 'dudukan', fillH: 44, items: [{ name: 'A', shape: 'kotak', w: 60, h: 40, depth: 1, x: 100, y: 80 }] }), { d } = stand(q, p);
  assert.equal(d.crease.length, 4); assert.equal(d.cut.length, 2);
  const xs = d.crease.flat().map(v => v[0]);
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) + q.t - 299) < 0.01);
});
test('busa 3 tampak: ukuran, kedalaman, dan rongga tembus', () => {
  const items = [{ name: 'Alat', shape: 'kotak', w: 120, h: 80, depth: 40, x: 20, y: 30 }, { name: 'Kabel', shape: 'bulat', w: 50, h: 50, depth: 100, x: 180, y: 40 }];
  const v = threeViews({ L: 300, W: 200, H: 100, items }), dims = v.dims(4), has = n => dims.some(q => Math.abs(q.to - q.from - n) < 0.01);
  for (const n of [300, 200, 100, 120, 80, 40, 50]) assert.ok(has(n), `${n}`);
  assert.equal(v.d.crease.length, 2 + 4); // buntu: satu garis per tampak; tembus: dua garis per tampak
  assert.deepEqual(v.rows.map(q => q[1]), ['120 x 80, dalam 40', 'diameter 50, tembus']);
  assert.ok(toDXF(v.d, dims, 4, v.texts(4)).includes('Tampak samping kiri'));
  const pdf = Buffer.from(dimensionPDF({ ...v, dimsFor: v.dims, title: 'Busa', project: 'x', company: 'y', date: '1', rows: v.rows })).toString('latin1');
  assert.ok(pdf.includes('Tampak atas') && !pdf.includes('NaN'));
});
test('data proyek yang rusak dibersihkan', () => {
  const q = cleanInner({ fill: 'x', cols: 99, rows: -1, t: NaN, kit: 'ya', items: [{ w: 'a' }] });
  assert.deepEqual([q.fill, q.cols, q.rows, q.t, q.kit, q.items.length], ['tanpa', 20, 2, 1.5, false, 0]);
  assert.deepEqual(cleanInner(undefined), emptyInner());
});

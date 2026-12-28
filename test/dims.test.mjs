import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../src/geometry.js';
import { findPanels, foldTree } from '../src/fold.js';
import { dimensions, dimSize, extent } from '../src/dims.js';
import { toDXF } from '../src/export.js';

const draw = (type, L, W, H, t) => {
  const d = g[type]({ L, W, H, t }), panels = findPanels(d);
  foldTree(panels, type);
  return { d, panels, dims: dimensions(d, panels, 5) };
};
const lengths = (dims, axis) => dims.filter(q => q.axis === axis).map(q => g.r(q.to - q.from));

test('RSC: ukuran panel, flap, dan total tertulis', () => {
  const { d, dims } = draw('rsc', 457, 442, 204, 3);
  assert.deepEqual(lengths(dims, 'x'), [35, 460, 445, 460, 442, g.r(d.width)]);
  for (const v of [222.5, 210, g.r(d.height)]) assert.ok(lengths(dims, 'y').includes(v), `${v}`);
});

test('dasar mengunci: panel, takik, dan lidah tertulis', () => {
  const { dims } = draw('snap', 119.5, 78.5, 161, 1.5);
  for (const v of [121, 80, 72.6, 60.5]) assert.ok(lengths(dims, 'x').includes(v), `${v}`);
  for (const v of [164, 52]) assert.ok(lengths(dims, 'y').includes(v), `${v}`);
});

test('dasar mengunci: lidah sisi belakang melewati takik sisi depan', () => {
  for (const [L, W, H] of [[120, 80, 160], [290, 250, 210], [350, 155, 240], [60, 60, 100], [50, 90, 80]]) {
    const { d, panels } = draw('snap', L, W, H, 1.5), w = W + 1.5;
    assert.equal(panels.length, 13);
    const bottom = panels.filter(p => p.parent !== null && !p.hinge.vertical && p.hinge.a[1] > d.height / 2).sort((a, b) => a.box.x - b.box.x);
    assert.deepEqual(bottom.map(p => p.stage), [3, 2, 1, 2]);
    const base = bottom[2].hinge.a[1];
    const notch = Math.min(...bottom[2].pts.map(p => p[1]).filter(y => y > base + 1)) - base;
    assert.ok(bottom[0].box.h + notch > w + 1, `${L}x${W}: tidak mengunci`);
    assert.ok(bottom[1].box.h * 2 < L + 1.5, `${L}x${W}: flap samping bertabrakan`);
  }
});

test('rantai dimensi utama berjumlah sama dengan ukuran total di semua model', () => {
  for (const type of ['rsc', 'hsc', 'tuck', 'snap', 'sleeve', 'mailer']) {
    const { d, dims } = draw(type, 200, 120, 90, 1.5);
    const total = dims.filter(q => q.axis === 'x' && q.from < 0.01 && Math.abs(q.to - d.width) < 0.01);
    assert.equal(total.length, 1, type);
    const row = dims.filter(q => q.axis === 'x' && q !== total[0] && Math.abs(q.at - (total[0].at - 12)) < 0.01);
    assert.ok(Math.abs(row.reduce((a, q) => a + q.to - q.from, 0) - d.width) < 0.1, type);
  }
});

test('DXF: dimensi di layer sendiri, pola potong tetap bersih', () => {
  const { d, dims } = draw('snap', 120, 80, 160, 1.5), size = dimSize(d);
  assert.ok(!toDXF(d).includes('DIMENSI'));
  const text = toDXF(d, dims, size);
  assert.ok(text.includes('\nDIMENSI\n') && text.includes('\nTEXT\n') && text.includes('121,5'));
  assert.ok(!text.includes('NaN'));
  assert.ok(extent(d, dims, size).x1 > d.width);
});

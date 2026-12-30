import test from 'node:test';
import assert from 'node:assert/strict';
import { align, bounds, corners, distribute, gridFit, moveBy, rotateItems, scaleItems, snapBox, units } from '../src/arrange.js';
import { center, cleanDesign, shapePoints } from '../src/design.js';
import { bars, checkDigit, ean13 } from '../src/barcode.js';

const panel = (x, y, w, h) => ({ pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], box: { x, y, w, h } });
const panels = [panel(0, 0, 100, 100), panel(100, 0, 100, 100)];
const at = (x, y, w = 10, h = 10, extra = {}) => { const p = x < 100 ? 0 : 1; return { type: 'rect', rot: 0, w, h, panel: p, u: (x - p * 100) / 100, v: y / 100, ...extra }; };
const pos = items => items.map(it => center(it, panels).map(v => Math.round(v * 100) / 100));
const snap = items => items.map(it => { const [x, y] = center(it, panels); return { ...it, x, y }; });

test('geser bersama: jarak antar elemen tetap, sisi ikut berganti', () => {
  const list = [at(20, 20), at(60, 50)];
  moveBy(list, 70, 5, panels);
  assert.deepEqual(pos(list), [[90, 25], [130, 55]]);
  assert.deepEqual(list.map(i => i.panel), [0, 1]);
});
test('rata: satu elemen ke area aman, banyak elemen ke tepi pilihan, grup tetap utuh', () => {
  const one = [at(50, 50)];
  align(one, 'left', panels); align(one, 'bottom', panels);
  assert.deepEqual(pos(one), [[8, 92]]);
  const many = [at(20, 20), at(60, 50, 20), at(70, 80, 10, 10, { group: 'a' }), at(90, 80, 10, 10, { group: 'a' })];
  assert.equal(units(many).length, 3);
  align(many, 'left', panels);
  assert.deepEqual(pos(many).map(p => p[0]), [20, 25, 20, 40]);
});
test('samakan jarak: celah sama walau ukurannya berbeda', () => {
  const list = [at(10, 10), at(30, 10, 20), at(90, 10)];
  distribute(list, 'x', panels);
  const b = list.map(i => bounds([i], panels));
  assert.ok(Math.abs((b[1].x - b[0].x - b[0].w) - (b[2].x - b[1].x - b[1].w)) < 1e-6);
  assert.deepEqual([pos(list)[0][0], pos(list)[2][0]], [10, 90]);
});
test('perbesar dan putar bersama', () => {
  const list = [at(20, 20), at(40, 20, 10, 10, { type: 'text', size: 5 })];
  scaleItems(list, snap(list), [15, 15], 2, panels);
  assert.deepEqual(pos(list), [[25, 25], [65, 25]]);
  assert.equal(list[1].size, 10);
  rotateItems(list, snap(list), [45, 25], 90, panels);
  assert.deepEqual(pos(list), [[45, 5], [45, 45]]);
  assert.equal(list[0].rot, 90);
  rotateItems(list, snap(list), [45, 25], 180, panels);
  assert.equal(list[0].rot, -90);
  assert.ok(corners(list[0], panels).every(p => p.every(Number.isFinite)));
});
test('kisi gambar: muat di kotak dan tidak bertumpuk', () => {
  for (const n of [1, 2, 5, 9, 14]) {
    const cells = gridFit(Array.from({ length: n }, (_, i) => 0.5 + (i % 4) / 2), { x: 5, y: 5, w: 90, h: 40 });
    assert.equal(cells.length, n);
    for (const a of cells) {
      assert.ok(a.x - a.w / 2 > 4.99 && a.x + a.w / 2 < 95.01 && a.y - a.h / 2 > 4.99 && a.y + a.h / 2 < 45.01);
      for (const b of cells) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2);
    }
  }
});
test('garis bantu menempel ke tepi dan tengah', () => {
  const s = snapBox({ x: 41, y: 70, w: 20, h: 10 }, [{ x: 0, y: 0, w: 100, h: 100 }], 3);
  assert.equal(s.dx, -1); assert.equal(s.dy, 0); assert.equal(s.guides.length, 1);
});
test('bentuk berada di dalam kotaknya', () => {
  for (const type of ['rect', 'triangle', 'star', 'hexagon', 'arrow']) for (const radius of [0, 4, 99])
    for (const [x, y] of shapePoints({ type, w: 30, h: 20, radius })) assert.ok(Math.abs(x) < 15.001 && Math.abs(y) < 10.001, type);
});
test('barcode EAN-13', () => {
  assert.equal(checkDigit('590123412345'), 7);
  assert.equal(ean13('590123412345'), '5901234123457');
  assert.equal(ean13('5901234123450'), null);
  assert.equal(ean13('123'), null);
  assert.equal(bars('5901234123457'), '10100010110100111011001100100110111101001110101010110011011011001000010101110010011101000100101');
});
test('file proyek: sifat baru tersimpan, proyek lama tetap terbaca', () => {
  const [a] = cleanDesign({ items: [{ type: 'star', group: 'g1', opacity: 0.5, flipX: true, clip: true, hidden: true, name: 'x' }] }).items;
  assert.deepEqual([a.group, a.opacity, a.flipX, a.clip, a.hidden, a.name], ['g1', 0.5, true, true, true, 'x']);
  const [b] = cleanDesign({ items: [{ type: 'text', text: 'lama' }] }).items;
  assert.deepEqual([b.group, b.opacity, b.align, b.spacing, b.hidden], [undefined, 1, 'center', 0, false]);
});

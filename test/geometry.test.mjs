import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import { rsc, tuck, hardCase } from '../src/geometry.js';
import { toDXF, toPDF, toSTL } from '../src/export.js';
import { enclosure } from '../src/enclosure.js';

const closed = d => assert.deepEqual(d.cut[0][0], d.cut[0].at(-1));
// outline tidak boleh memotong dirinya sendiri
function simple(o) {
  const x = (a, b, c) => Math.sign((b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]));
  for (let i = 1; i < o.length; i++) for (let j = i + 2; j < o.length; j++) {
    const [a,b,c,d] = [o[i-1], o[i], o[j-1], o[j]];
    assert.ok(!(x(a,b,c)*x(a,b,d) < 0 && x(c,d,a)*x(c,d,b) < 0), `perpotongan ${i},${j}`);
  }
}
test('RSC 300x200x150 t3', () => {
  const d = rsc({ L: 300, W: 200, H: 150, t: 3 });
  assert.equal(d.width, 35 + 2*303 + 2*203 - 3);
  assert.equal(d.height, 156 + 203);
  closed(d); simple(d.cut[0]);
});
test('tuck berbagai ukuran', () => {
  for (const [L,W,H] of [[60,40,120],[200,30,50],[30,30,200],[100,90,20]]) {
    const d = tuck({ L, W, H, t: 0.4 }); closed(d); simple(d.cut[0]);
  }
});
test('hard case', () => {
  const c = hardCase({ L: 300, W: 200, H: 100, foam: 20, t: 9, lid: 50 });
  assert.deepEqual(c.outer, { L: 358, W: 258, H: 158 });
  assert.equal(c.layout.sheets.flat().length, 10);
  for (const s of c.layout.sheets) for (const a of s) {
    assert.ok(a.x + a.w <= 2440 && a.y + a.h <= 1220);
    for (const b of s) if (a !== b) assert.ok(a.x+a.w <= b.x || b.x+b.w <= a.x || a.y+a.h <= b.y || b.y+b.h <= a.y);
  }
  assert.throws(() => hardCase({ L: 3000, W: 200, H: 100, foam: 20, t: 9, lid: 50 }));
});
test('ekspor', () => {
  const d = rsc({ L: 300, W: 200, H: 150, t: 3 });
  assert.match(toDXF(d), /CREASE/); assert.match(toPDF(d), /%%EOF/);
});
test('casing + lubang', async () => {
  const w = await Module(); w.setup();
  const holes = ['depan','belakang','kiri','kanan','tutup'].map(face => ({ face, shape: 'kotak', x: 20, y: 10, w: 10, h: 6 }));
  const a = enclosure(w, { L: 80, W: 50, H: 25, t: 2, boss: true });
  const b = enclosure(w, { L: 80, W: 50, H: 25, t: 2, boss: true, holes });
  assert.equal(b.warnings.length, 0);
  // tiap lubang dinding membuang tepat w*h*t
  assert.ok(Math.abs((a.base.volume() - b.base.volume()) - 4*10*6*2) < 0.01);
  assert.ok(Math.abs((a.lid.volume() - b.lid.volume()) - 10*6*2) < 0.01);
  assert.equal(b.base.status(), 'NoError');
  assert.ok(toSTL(b.base.getMesh()).byteLength > 84);
});

test('RAB, A4, gambar kerja', async () => {
  const { cost, rupiah, tileCount, tiledPDF, sheetPDF } = await import('../src/features.js');
  const c = cost({ unit: 0.375, unitLabel: 'm²', price: 8000, qty: 100, waste: 0, other: 0 });
  assert.equal(c.total, 300000);
  assert.equal(rupiah(c.total), 'Rp300.000');
  assert.equal(cost({ unit: 1, unitLabel: 'lembar', price: 1, qty: 1, waste: 10, other: 0 }).need, 2);
  const d = rsc({ L: 300, W: 200, H: 150, t: 3 });
  const n = tileCount(d);
  assert.ok(n.cols * n.sx + 10 >= d.width && n.rows * n.sy + 10 >= d.height);
  const fs = await import('node:fs');
  fs.writeFileSync('/tmp/a4.pdf', tiledPDF(d, 'uji'));
  fs.writeFileSync('/tmp/sheet.pdf', sheetPDF({ title: 't', project: 'Uji (1)', company: 'x', date: '1/1', rows: [['a', 'b']], drawing: d }));
});

test('model baru', async () => {
  const g = await import('../src/geometry.js');
  for (const [L, W, H, t] of [[250, 180, 50, 1.5], [100, 150, 40, 0.4], [300, 200, 150, 3], [60, 60, 100, 0.5], [400, 300, 20, 1.5]]) {
    for (const k of ['hsc', 'sleeve', 'tray', 'mailer']) {
      const d = g[k]({ L, W, H, t });
      for (const o of d.cut) { assert.deepEqual(o[0], o.at(-1), k); simple(o); }
      assert.ok(d.width > 0 && d.height > 0);
    }
  }
  // dua potongan tutup-alas tidak bertumpuk
  const [a, b] = g.tray({ L: 200, W: 120, H: 60, t: 0.5 }).cut;
  assert.ok(Math.max(...a.map(p => p[0])) < Math.min(...b.map(p => p[0])));
});

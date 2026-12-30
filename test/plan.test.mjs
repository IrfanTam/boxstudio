import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../src/geometry.js';
import * as m from '../src/models.js';
import { cost } from '../src/features.js';
import { toDXF } from '../src/export.js';
import { layoutSheet, netArea, sheetDrawing, sheetSize, SHEETS } from '../src/sheet.js';
import { boxStrength, cleanPlan, crossed, emptyPlan, layer, loadContainer, loadPallet, packSize, stack } from '../src/logistics.js';

const MODELS = { rsc: [300, 200, 150, 3], fol: [300, 200, 150, 3], hsc: [300, 200, 150, 3], carry: [280, 180, 200, 3], gable: [200, 120, 110, 0.5], mailer: [250, 180, 50, 1.5], lock: [170, 110, 75, 1.5],
  snap: [120, 80, 160, 1.5], tuck: [60, 40, 120, 0.4], hang: [70, 30, 110, 0.4], tray: [200, 120, 60, 0.5], drawer: [150, 100, 40, 0.5], sleeve: [100, 150, 40, 0.4], rigid: [165, 85, 45, 2] };
const draw = k => { const [L, W, H, t] = MODELS[k]; return (g[k] ?? m[k])({ L, W, H, t }); };

const far = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy); };
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const inside = ([x, y], l) => { let v = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) v = !v; return v; };

test('susunan lembar: semua pola di dalam lembar, tidak bertumpuk, jaraknya terjaga', () => {
  for (const k of Object.keys(MODELS)) for (const [W, H] of [[2400, 1200], [1090, 790]]) for (const turn of [false, true]) {
    const d = draw(k), s = layoutSheet(d, { W, H, margin: 10, gap: 5, turn }), tag = `${k} ${W} ${turn}`;
    assert.ok(s.total <= Math.ceil(100 / (Math.floor((W - 15) / (d.width + 5)) * Math.floor((H - 15) / (d.height + 5)))), tag);
    assert.ok(s.used <= 1 && s.count > 0);
    // tiap dus mendapat semua potongannya
    const got = s.parts.map((_, n) => s.sheets.map(q => q.filter(i => i.part === n).length));
    if (s.each) assert.deepEqual(got, [[s.each[0], 0], [0, s.each[1]]], tag); else assert.ok(got.every(q => q[0] === s.count), tag);
    for (const sheet of s.sheets) {
      const parts = sheet.map(i => sheetDrawing({ ...s, sheets: [[i]] }).cut), boxes = parts.map(q => { const v = q.flat(); return [Math.min(...v.map(p => p[0])), Math.min(...v.map(p => p[1])), Math.max(...v.map(p => p[0])), Math.max(...v.map(p => p[1]))]; });
      for (const b of boxes) assert.ok(b[0] > 9.99 && b[1] > 9.99 && b[2] < W - 9.99 && b[3] < H - 9.99, tag);
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
        const [a, b] = [boxes[i], boxes[j]];
        if (a[2] + 5 <= b[0] || b[2] + 5 <= a[0] || a[3] + 5 <= b[1] || b[3] + 5 <= a[1]) continue;
        for (const l of parts[i]) for (const o of parts[j]) {
          assert.ok(!inside(l[0], o) && !inside(o[0], l), `${tag} bertumpuk`);
          for (let u = 1; u < l.length; u++) for (let v = 1; v < o.length; v++) {
            const q = [l[u - 1], l[u], o[v - 1], o[v]];
            assert.ok(!cross(...q), `${tag} berpotongan`);
            assert.ok(Math.min(far(q[0], q[2], q[3]), far(q[1], q[2], q[3]), far(q[2], q[0], q[1]), far(q[3], q[0], q[1])) > 4.99, `${tag} terlalu dekat`);
          }
        }
      }
    }
  }
});
test('susunan lembar: laci dan selongsong disusun terpisah bila lebih hemat', () => {
  const s = layoutSheet(m.drawer({ L: 150, W: 182, H: 30, t: 0.5 }), { W: 1090, H: 790 });
  assert.equal(s.parts.length, 2);
  assert.ok(s.used > 0.6 && s.total === Math.ceil(100 / s.each[0]) + Math.ceil(100 / s.each[1]));
});
test('susunan lembar: pola terlalu besar, ukuran otomatis, dan DXF', () => {
  assert.equal(layoutSheet(draw('rsc'), { W: 500, H: 300 }).count, 0);
  assert.deepEqual([sheetSize(emptyPlan(), true), sheetSize(emptyPlan(), false)], [[2400, 1200], [1090, 790]]);
  const d = draw('tuck');
  assert.ok(netArea(d) < d.width * d.height && netArea(d) > 0.3 * d.width * d.height);
  assert.ok(toDXF(sheetDrawing(layoutSheet(d, { W: 1090, H: 790 }))).includes('LEMBAR'));
});
test('satu lapis: di dalam bidang, tidak bertumpuk, jumlah yang dikenal', () => {
  for (const [A, B, l, w, n] of [[1200, 1000, 400, 300, 10], [1200, 1000, 600, 400, 5], [1200, 1000, 300, 200, 20], [1200, 1000, 500, 300, 8], [1100, 1100, 650, 450, 4], [1200, 1000, 309, 209, 16], [100, 100, 200, 50, 0]]) {
    const items = layer(A, B, l, w);
    assert.ok(items.length >= n, `${l} x ${w}: ${items.length}`);
    for (const list of [items, crossed(items, A, B)]) for (const [i, a] of list.entries()) {
      assert.ok(a.x > -1e-6 && a.y > -1e-6 && a.x + a.w < A + 1e-6 && a.y + a.h < B + 1e-6);
      for (const b of list.slice(i + 1)) assert.ok(a.x + a.w < b.x + 1e-6 || b.x + b.w < a.x + 1e-6 || a.y + a.h < b.y + 1e-6 || b.y + b.h < a.y + 1e-6);
    }
  }
});
test('kekuatan tumpuk: rumus McKee dan pengaruh kondisi', () => {
  // 32 lb/in, keliling 40 in, tebal 0,16 in -> 5,87 x 32 x akar(6,4) = 475 lb
  const lb = 4.44822, inch = 25.4;
  assert.ok(Math.abs(boxStrength(32 * lb / inch, 10 * inch, 10 * inch, 0.16 * inch) / lb - 475.2) < 0.5);
  const box = { type: 'rsc', mat: 'b', t: 3, size: [306, 206, 162] }, q = { ...emptyPlan(), weight: 5 }, s = stack(box, q);
  assert.equal(s.layers, 1 + Math.floor(s.safe / 5));
  assert.ok(stack(box, { ...q, humid: '90' }).safe < s.safe && stack(box, { ...q, pattern: 'silang' }).safe < s.safe && stack({ ...box, hole: true }, q).safe < s.safe);
  assert.equal(stack(box, { ...q, weight: 0 }).layers, null);
  assert.ok(stack({ ...box, mat: 'ivory' }, q).why && stack({ ...box, type: 'gable' }, q).layers === 1);
});
test('palet dan kontainer mengikuti batas tinggi, berat, dan kekuatan', () => {
  const size = [306, 206, 162], q = { ...emptyPlan(), weight: 5 };
  const a = loadPallet(size, q, null);
  assert.equal(a.layers, 8); assert.equal(a.count, a.per * 8); assert.equal(a.limit, 'tinggi maksimal');
  assert.equal(loadPallet(size, { ...q, weight: 15 }, null).limit, 'berat maksimal');
  assert.deepEqual([loadPallet(size, q, 3).layers, loadPallet(size, q, 3).limit], [3, 'kekuatan dus']);
  assert.equal(loadPallet([2000, 900, 100], q, null).count, 0);
  const c = loadContainer(size, q, null, a);
  assert.ok(c.items.length >= 9 && c.items.length <= 11 && c.tiers === 1);
  assert.equal(loadContainer(size, { ...q, box: 'hc' }, 99, loadPallet(size, { ...q, maxH: 1200 }, 99)).tiers, 2);
  assert.match(loadContainer(size, q, null, loadPallet(size, { ...q, maxH: 2500, maxKg: 5000 }, null)).limit, /pintu/);
  const loose = loadContainer(size, { ...q, onPallet: false, weight: 30 }, null, a);
  assert.ok(loose.kg <= 28130 && loose.limit === 'berat muatan');
  assert.ok(loose.count > 0 && loadContainer([9000, 3000, 100], { ...q, onPallet: false }, null, a).count === 0);
});
test('ukuran luar tersedia untuk semua model dan tidak lebih kecil dari ukuran dalam', () => {
  for (const [k, [L, W, H, t]] of Object.entries(MODELS)) packSize(k, { L, W, H, t }).forEach((v, i) => assert.ok(v >= [L, W, H][i] && v < [L, W, H][i] + 160, k));
});
test('RAB: bahan isi dus ikut dihitung, rencana yang rusak dibersihkan', () => {
  const c = cost({ unit: 0.5, unitLabel: 'm²', price: 8000, qty: 100, waste: 10, other: 100, parts: [{ name: 'busa', unit: 0.006, unitLabel: 'm³', price: 2000000 }] });
  assert.ok(Math.abs(c.total - (440000 + 1320000 + 10000)) < 0.01);
  assert.equal(cost({ unit: 1 / 6, unitLabel: 'lembar', price: 10, qty: 100, waste: 0, other: 0 }).need, 17);
  assert.deepEqual(cleanPlan({ days: '7', pallet: 'x', weight: -1, safety: 0, turn: 'ya' }, SHEETS), { ...emptyPlan(), safety: 1 });
  assert.deepEqual(cleanPlan(undefined, SHEETS), emptyPlan());
});

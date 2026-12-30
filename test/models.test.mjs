import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { fol, rsc, hsc, hang, panelSize } from '../src/geometry.js';
import { carry, gable, drawer } from '../src/models.js';
import { findPanels, foldTree, foldMatrices, holesIn } from '../src/fold.js';
import { dimensions } from '../src/dims.js';

const make = (draw, type, p) => {
  const d = draw(p), panels = findPanels(d), roots = foldTree(panels, type, p.t), m = foldMatrices(panels, 1);
  const pts = i => panels[i].pts.map(([x, y]) => new Vector3(x, -y, 0).applyMatrix4(m[i]));
  return { d, panels, roots, m, pts };
};
const span = (pts, k) => Math.max(...pts.map(p => p[k])) - Math.min(...pts.map(p => p[k]));
// garis potong luar tidak boleh memotong dirinya sendiri
function simple(o, name) {
  const x = (a, b, c) => { const v = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return Math.abs(v) < 1e-6 ? 0 : Math.sign(v); };
  for (let i = 1; i < o.length; i++) for (let j = i + 2; j < o.length; j++) {
    const [a, b, c, e] = [o[i - 1], o[i], o[j - 1], o[j]];
    assert.ok(!(x(a, b, c) * x(a, b, e) < 0 && x(c, e, a) * x(c, e, b) < 0), `${name}: perpotongan ${i},${j}`);
  }
}
const inBox = (hole, p) => hole.every(([x, y]) => x > p.box.x && x < p.box.x + p.box.w && y > p.box.y && y < p.box.y + p.box.h);
const SIZES = [[290, 250, 210, 3], [309, 155, 241, 3], [160, 100, 90, 1.5], [120, 120, 60, 0.5], [90, 60, 40, 0.5], [500, 200, 300, 7]];

test('garis potong model baru tertutup dan tidak bertabrakan', () => {
  for (const [L, W, H, t] of SIZES) for (const [name, draw, extra] of [['fol', fol], ['hang', hang], ['carry', carry], ['carry', carry, { handle: 'plastik' }], ['gable', gable], ['drawer', drawer], ['rsc', rsc, { grip: true }]]) {
    const p = { L, W, H, t, ...extra }, d = draw(p), panels = findPanels(d);
    const outlines = name === 'drawer' ? d.cut : d.cut.slice(0, 1);
    for (const o of outlines) { assert.deepEqual(o[0], o.at(-1)); simple(o, `${name} ${L}x${W}x${H}`); }
    // setiap lubang utuh di dalam satu panel
    if (name !== 'drawer') for (const hole of d.cut.slice(1)) assert.equal(panels.filter(q => holesIn(d, q).includes(hole) && inBox(hole, q)).length, 1, `${name} ${L}x${W}x${H}`);
    foldTree(panels, name, t);
    for (const q of dimensions(d, panels, 5)) assert.ok(Number.isFinite(q.from + q.to + q.at), name);
  }
});

test('tutup tumpuk: flap lebar menutup seluruh lebar box, empat lapis berurutan', () => {
  const { panels } = make(fol, 'fol', { L: 300, W: 200, H: 150, t: 3 });
  const top = panels.filter(p => p.parent !== null && !p.hinge.vertical).sort((a, b) => a.box.y - b.box.y).slice(0, 4);
  assert.deepEqual(top.map(p => p.stage).sort(), [1, 2, 3, 4]);
  assert.ok(top.every(p => p.box.h > 200));
});

test('tentengan atas: lubang di kedua tutup bertemu saat dilipat', () => {
  for (const handle of ['lubang', 'plastik']) for (const [L, W, H, t] of SIZES) {
    const { d, panels, m, roots } = make(carry, 'carry', { L, W, H, t, handle });
    assert.equal(roots.length, 1);
    const lids = panels.filter(p => p.parent !== null && !p.hinge.vertical && !p.tongue && panels.some(c => c.parent === panels.indexOf(p)));
    assert.equal(lids.length, 2);
    assert.deepEqual(lids.map(p => p.stage).sort(), [2, 3]);
    const mid = lids.map(p => {
      const c = holesIn(d, p).flat().filter(([, y]) => Math.abs(y - (p.hinge.a[1] - (W + t) / 2)) < 15).map(([x, y]) => new Vector3(x, -y, 0).applyMatrix4(m[panels.indexOf(p)]));
      return ['x', 'z'].map(k => (Math.max(...c.map(v => v[k])) + Math.min(...c.map(v => v[k]))) / 2);
    });
    assert.ok(Math.hypot(mid[0][0] - mid[1][0], mid[0][1] - mid[1][1]) < 0.5, `${handle} ${L}x${W}: ${mid}`);
    // tutup samping berhenti sebelum lubang
    const side = panels.filter(p => p.parent !== null && !p.hinge.vertical && p.stage === 1 && p.box.y < lids[0].box.y + lids[0].box.h && p.box.y + p.box.h < d.height / 2 + H);
    assert.ok(side.length >= 2);
  }
});

test('gable: kedua atap bertemu di tengah dan segitiga samping rapat ke atap', () => {
  for (const [L, W, H, t] of SIZES) {
    const { panels, pts, roots } = make(gable, 'gable', { L, W, H, t });
    assert.equal(roots.length, 1);
    const w = W + t, wing = panels.map((p, i) => i).filter(i => panels[i].roof && panels[i].keys.length > 3 && !panels[i].hinge.vertical && panels[panels[i].parent].roof);
    assert.equal(wing.length, 2, 'dua bagian pegangan');
    for (const i of wing) {
      assert.ok(span(pts(i), 'z') < 0.5, 'pegangan tegak');
      const z = pts(i)[0].z;
      assert.ok(Math.abs(z + w / 2) < t + 0.6, `pegangan di tengah box: ${z} vs ${-w / 2}`);
    }
    // ujung segitiga kecil harus jatuh di puncak atap
    const small = panels.map((p, i) => i).filter(i => panels[i].keys.length === 3 && panels[panels[i].parent].keys.length === 3);
    assert.equal(small.length, 4);
    const peak = Math.min(...wing.flatMap(i => pts(i).map(v => v.y)));
    for (const i of small) {
      const v = pts(i), high = v.filter(q => Math.abs(q.y - peak) < 0.05 * w + t);
      assert.equal(high.length, 2, `${L}x${W}`);
      for (const q of high) assert.ok(Math.abs(q.z + w / 2) < 0.1);
    }
  }
});

test('laci: selongsong lebih besar dari laci, laci berbaring', () => {
  const { panels, roots, pts } = make(drawer, 'drawer', { L: 150, W: 100, H: 40, t: 0.5 });
  assert.equal(roots.length, 2);
  const rootOf = i => (panels[i].parent === null ? i : rootOf(panels[i].parent));
  const size = roots.map(r => { const all = panels.flatMap((_, i) => (rootOf(i) === r ? pts(i) : [])); return ['x', 'y', 'z'].map(k => span(all, k)); });
  const tray = roots.findIndex(r => panels[r].base), sleeve = 1 - tray;
  assert.ok(size[sleeve][0] > size[tray][0] + 0.5 && size[sleeve][2] > size[tray][2] + 0.5, `${size}`);
});

test('gantungan: lubang dua lapis segaris, tab tidak menutup mulut box', () => {
  for (const [L, W, H] of [[60, 40, 120], [90, 30, 150], [40, 20, 60]]) {
    const { d, panels, m } = make(hang, 'hang', { L, W, H, t: 0.4 });
    const holes = d.cut.slice(1).map(h => { const i = panels.findIndex(p => holesIn(d, p).includes(h)); return h.map(([x, y]) => new Vector3(x, -y, 0).applyMatrix4(m[i])); });
    const mid = holes.map(h => ['x', 'y'].map(k => (Math.max(...h.map(v => v[k])) + Math.min(...h.map(v => v[k]))) / 2));
    assert.ok(Math.hypot(mid[0][0] - mid[1][0], mid[0][1] - mid[1][1]) < 0.1, `${mid}`);
    assert.equal(panels.filter(p => p.flip).length, 1);
  }
});

test('lubang tangan: dua lubang di sisi lebar', () => {
  for (const draw of [rsc, hsc, fol]) {
    const d = draw({ L: 400, W: 300, H: 250, t: 4, grip: true }), panels = findPanels(d);
    assert.equal(panels.filter(p => holesIn(d, p).length === 1).length, 2);
    assert.equal(draw({ L: 400, W: 300, H: 250, t: 4 }).cut.length, 1);
  }
});
test('ukuran panel tersedia untuk semua model', () => {
  for (const k of ['fol', 'hang', 'carry', 'gable', 'drawer']) assert.ok(panelSize(k, { L: 100, W: 80, H: 50, t: 1 }).every(v => v > 50));
});

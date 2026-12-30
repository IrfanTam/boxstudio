import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { drawer, rigid, rigidBoard, rigidParts, rigidSlab } from '../src/models.js';
import { findPanels, foldMatrices, foldTree } from '../src/fold.js';
import { panelNames } from '../src/extras.js';
import { dimensions } from '../src/dims.js';
import { area, bbox } from '../src/fold.js';
import { cleanItems, notchR, outline, problems, reach } from '../src/foam.js';

const sizes = [{ L: 165, W: 85, H: 45, t: 2 }, { L: 80, W: 80, H: 160, t: 1.5 }, { L: 300, W: 200, H: 60, t: 3, lidH: 25 }, { L: 60, W: 120, H: 30, t: 2.5 }];
test('rigid box: kertas dan karton terlipat menjadi ukuran luar yang sama', () => {
  for (const p of sizes) {
    const d = rigid(p), panels = findPanels(d), roots = foldTree(panels, 'rigid', p.t), m = foldMatrices(panels, 1), want = rigidParts(p);
    assert.equal(roots.length, 2);
    assert.equal(panels.length, 34);
    roots.sort((a, b) => panels[a].box.x - panels[b].box.x).forEach((root, n) => {
      const { l, w, h } = want[n], rootOf = i => (panels[i].parent === null ? i : rootOf(panels[i].parent)), pts = [], solid = [];
      assert.ok(Math.abs(panels[root].box.w - l) < 0.01 && Math.abs(panels[root].box.h - w) < 0.01);
      panels.forEach((q, i) => {
        if (rootOf(i) !== root) return;
        for (const [x, y] of q.pts) pts.push(new Vector3(x, -y, 0).applyMatrix4(m[i]));
        const s = rigidSlab(panels, i, p.t);
        if (s) for (const x of [s[0], s[0] + s[2]]) for (const y of [s[1], s[1] + s[3]]) for (const z of [0, -p.t]) solid.push(new Vector3(x, -y, z).applyMatrix4(m[i]));
      });
      for (const list of [pts, solid]) {
        const span = k => Math.max(...list.map(v => v[k])) - Math.min(...list.map(v => v[k]));
        [['x', l], ['y', w], ['z', h]].forEach(([k, v]) => assert.ok(Math.abs(span(k) - v) < 0.05, `${k} ${span(k)} ${v}`));
      }
      // kertas yang masuk ke dalam berhenti di atas alas
      assert.equal(panels.filter((q, i) => rootOf(i) === root && rigidSlab(panels, i, p.t)).length, 5);
    });
    // tutup muat di luar alas
    assert.ok(want[1].l - 2 * p.t > want[0].l && want[1].h <= want[0].h + p.t);
    const b = rigidBoard(p), bp = findPanels(b);
    assert.equal(bp.length, 10);
    foldTree(bp, 'tray');
    for (const v of dimensions(b, bp, 4)) assert.ok(v.to > v.from);
    assert.ok(panelNames(panels, 'rigid').filter(n => n !== 'Lidah').length === 10);
  }
});
test('selongsong: sisi sempit tetap bernama, takik jari tertulis di dimensi', () => {
  const d = drawer({ L: 150, W: 182, H: 30, t: 0.5 }), panels = findPanels(d);
  foldTree(panels, 'drawer', 0.5);
  const names = panelNames(panels, 'drawer');
  for (const n of ['atas', 'bawah', 'kiri', 'kanan']) assert.equal(names.filter(q => q === `Selongsong ${n}`).length, 1, n);
  const all = dimensions(d, panels, 4);
  assert.ok(all.some(q => q.axis === 'x' && Math.abs(q.to - q.from - 24) < 0.01) && all.some(q => q.axis === 'y' && Math.abs(q.to - q.from - 12) < 0.01));
});
test('takik jari: rongga melebar di dua sisi, batasnya ikut diperiksa', () => {
  for (const shape of ['kotak', 'bulat']) for (const notch of ['x', 'y']) {
    const i = { name: 'A', shape, w: 80, h: shape === 'bulat' ? 80 : 120, depth: 10, x: 30, y: 30, notch, notchD: 24 }, o = outline(i), b = bbox(o), q = reach(i);
    assert.deepEqual(o[0].map(v => +v.toFixed(6)), o.at(-1).map(v => +v.toFixed(6)));
    for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(b[k] - q[k]) < 0.05, `${shape} ${notch} ${k}`);
    assert.ok(Math.abs(area(o)) > Math.abs(area(outline({ ...i, notch: '' }))) + 300);
  }
  const it = { name: 'A', shape: 'kotak', w: 78, h: 162, depth: 9, x: 12, y: 12, notch: 'x', notchD: 24 };
  assert.match(problems([it], { L: 200, W: 200 }, 30).notes[0], /tepi busa/);
  assert.equal(notchR({ ...it, h: 20 }), 9);
  assert.deepEqual(cleanItems([{ ...it, notch: 'z' }])[0].notch, undefined);
});

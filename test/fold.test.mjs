import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import * as g from '../src/geometry.js';
import { findPanels, foldTree, foldMatrices } from '../src/fold.js';

const cases = { snap: [13, [120, 80, 160, 1.5]], rsc: [13, [300, 200, 150, 3]], hsc: [9, [300, 200, 150, 3]], sleeve: [5, [100, 150, 40, 0.4]], tuck: [13, [60, 40, 120, 0.4]], tray: [18, [200, 120, 60, 0.5]], mailer: [15, [250, 180, 50, 1.5]] };
for (const [type, [count, [L, W, H, t]]] of Object.entries(cases)) test(type, () => {
  const panels = findPanels(g[type]({ L, W, H, t }));
  assert.equal(panels.length, count);
  const roots = foldTree(panels, type);
  assert.equal(roots.length, type === 'tray' ? 2 : 1);
  const m = foldMatrices(panels, 1);
  const root = roots[0];
  const members = panels.map((p, i) => i).filter(i => { let j = i; while (panels[j].parent !== null) j = panels[j].parent; return j === root; });
  const pts = members.flatMap(i => panels[i].pts.map(([x, y]) => new Vector3(x, -y, 0).applyMatrix4(m[i])));
  const size = ['x', 'y', 'z'].map(k => Math.max(...pts.map(p => p[k])) - Math.min(...pts.map(p => p[k]))).sort((a, b) => a - b);
  const want = [L, W, type === 'tray' && size[0] < H / 2 ? g.lidHeight(H) : H].sort((a, b) => a - b);
  console.log(type, size.map(v => v.toFixed(1)).join(' x '));
  size.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 4 * t + 3, `${type}: ${v} vs ${want[i]}`));
});

// sisi cetak (+z pada lembaran) harus menghadap ke luar box
test('desain berada di luar box', () => {
  for (const [type, args] of [['rsc', [300, 200, 150, 3]], ['snap', [120, 80, 160, 1.5]], ['tuck', [60, 40, 120, 0.4]], ['sleeve', [100, 150, 40, 0.4]]]) {
    const [L, W, H, t] = args, panels = findPanels(g[type]({ L, W, H, t }));
    const [root] = foldTree(panels, type), m = foldMatrices(panels, 1), c = panels[root].box;
    const depth = type === 'sleeve' ? H : W;
    const middle = new Vector3(c.x + c.w / 2, -(c.y + c.h / 2), -depth / 2);
    panels.forEach((p, i) => {
      if (p.stage !== 0 || p.parent !== root) return;
      const q = new Vector3(p.box.x + p.box.w / 2, -(p.box.y + p.box.h / 2), 0).applyMatrix4(m[i]);
      const normal = new Vector3(0, 0, 1).transformDirection(m[i]);
      assert.ok(normal.dot(q.sub(middle)) > 0, `${type} panel ${i}`);
    });
  }
});

test('kardus kubus: tutup kecil melipat sebelum tutup besar', async () => {
  const { rsc } = await import('../src/geometry.js');
  const { findPanels, foldTree } = await import('../src/fold.js');
  const panels = findPanels(rsc({ L: 300, W: 300, H: 300, t: 3 }));
  foldTree(panels, 'shipping');
  const flaps = panels.filter(p => p.parent !== null && !p.hinge.vertical).sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
  assert.deepEqual(flaps.map(p => p.stage), [2, 1, 2, 1, 2, 1, 2, 1]);
});

test('mailer: empat slot pengunci, tidak terbaca sebagai panel', async () => {
  const { mailer } = await import('../src/geometry.js');
  const { findPanels, foldTree } = await import('../src/fold.js');
  const d = mailer({ L: 250, W: 180, H: 50, t: 1.5 });
  assert.equal(d.cut.length, 5);
  assert.equal(foldTree(findPanels(d), 'mailer').length, 1);
});

test('tuck end: lidah selalu di dalam dinding selama ditutup', async () => {
  const { tuck } = await import('../src/geometry.js');
  const { findPanels, foldTree, foldMatrices } = await import('../src/fold.js');
  const { Vector3 } = await import('three');
  for (const [L, W, H] of [[70, 50, 135], [60, 40, 120], [40, 60, 100]]) {
    const panels = findPanels(tuck({ L, W, H, t: 0.4 }));
    foldTree(panels, 'tuck');
    const tongues = panels.map((p, i) => i).filter(i => panels[i].tongue);
    assert.equal(tongues.length, 2);
    const points = (m, i) => panels[i].pts.map(([x, y]) => new Vector3(x, -y, 0).applyMatrix4(m[i]));
    const walls = panels.map((p, i) => i).filter(i => p_isWall(panels, i));
    for (const progress of [0.7, 0.8, 0.9, 0.95, 1]) {
      const m = foldMatrices(panels, progress), all = walls.flatMap(i => points(m, i));
      const range = k => [Math.min(...all.map(v => v[k])), Math.max(...all.map(v => v[k]))];
      const [x, y, z] = ['x', 'y', 'z'].map(range);
      for (const i of tongues) for (const v of points(m, i)) {
        if (v.y <= y[0] + 0.1 || v.y >= y[1] - 0.1) continue; // masih di atas mulut box
        assert.ok(v.x > x[0] + 0.3 && v.x < x[1] - 0.3 && v.z > z[0] + 0.3 && v.z < z[1] - 0.3, `lidah keluar pada ${L}x${W} lipat ${progress}`);
      }
    }
  }
});
function p_isWall(panels, i) {
  const p = panels[i];
  return !p.glue && (p.parent === null || p.hinge.vertical);
}

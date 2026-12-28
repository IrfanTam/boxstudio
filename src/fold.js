// Mencari panel dari garis potong + lipat, lalu melipatnya di 3D.
import { Matrix4, Vector3 } from 'three';

const EPS = 1e-4;
const key = p => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`;
export const area = pts => pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const bbox = pts => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};
export function inside([x, y], pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = [pts[i], pts[j]];
    if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

export function findPanels(d) {
  const segs = [];
  for (const [lines, crease] of [[d.cut, false], [d.crease, true]])
    for (const l of lines) for (let i = 1; i < l.length; i++)
      if (Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) > EPS) segs.push({ a: l[i - 1], b: l[i], crease });
  // potong setiap segmen di titik yang menyentuhnya
  const points = segs.flatMap(s => [s.a, s.b]);
  const nodes = new Map(), edges = new Map();
  const node = p => { const k = key(p); if (!nodes.has(k)) nodes.set(k, { p, out: new Set() }); return k; };
  for (const { a, b, crease } of segs) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
    const on = points.map(p => ({ p, t: ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 }))
      .filter(q => q.t > -EPS && q.t < 1 + EPS && Math.abs((q.p[0] - a[0]) * dy - (q.p[1] - a[1]) * dx) / Math.sqrt(len2) < 1e-3)
      .sort((m, n) => m.t - n.t);
    for (let i = 1; i < on.length; i++) {
      const u = node(on[i - 1].p), v = node(on[i].p);
      if (u === v) continue;
      nodes.get(u).out.add(v); nodes.get(v).out.add(u);
      const e = u < v ? `${u}|${v}` : `${v}|${u}`;
      edges.set(e, edges.get(e) || crease);
    }
  }
  const sorted = new Map([...nodes].map(([k, n]) => [k, [...n.out].sort((i, j) => {
    const ang = q => Math.atan2(nodes.get(q).p[1] - n.p[1], nodes.get(q).p[0] - n.p[0]);
    return ang(i) - ang(j);
  })]));
  const seen = new Set(), panels = [];
  for (const [u, list] of sorted) for (const v of list) {
    if (seen.has(`${u}>${v}`)) continue;
    const loop = [];
    let a = u, b = v;
    while (!seen.has(`${a}>${b}`)) {
      seen.add(`${a}>${b}`);
      loop.push(a);
      const l = sorted.get(b);
      [a, b] = [b, l[(l.indexOf(a) - 1 + l.length) % l.length]];
    }
    const pts = loop.map(k => nodes.get(k).p);
    if (area(pts) > 1) panels.push({ keys: loop, pts, area: area(pts), box: bbox(pts) });
  }
  panels.sort((m, n) => Math.round(m.box.y - n.box.y) || m.box.x - n.box.x);
  // tetangga lewat garis lipat
  const owner = new Map();
  panels.forEach((p, i) => p.keys.forEach((u, j) => owner.set(`${u}>${p.keys[(j + 1) % p.keys.length]}`, i)));
  panels.forEach((p, i) => {
    p.links = [];
    p.keys.forEach((u, j) => {
      const v = p.keys[(j + 1) % p.keys.length], other = owner.get(`${v}>${u}`);
      if (other !== undefined && other !== i && edges.get(u < v ? `${u}|${v}` : `${v}|${u}`))
        p.links.push({ to: other, a: nodes.get(u).p, b: nodes.get(v).p });
    });
  });
  // lubang slot di tengah panel bukan panel tersendiri
  const hole = p => !p.links.length && panels.some(q => q !== p && q.area > p.area && inside([p.box.x + p.box.w / 2, p.box.y + p.box.h / 2], q.pts));
  const kept = panels.filter(p => !hole(p));
  const index = new Map(kept.map((p, i) => [panels.indexOf(p), i]));
  for (const p of kept) p.links = p.links.map(l => ({ ...l, to: index.get(l.to) }));
  return kept;
}

const BASE_ROOT = ['tray', 'mailer'];
const INSET = 0.8;
export function foldTree(panels, type) {
  const done = new Set();
  const rank = i => [new Set(panels[i].links.map(l => l.to)).size, Math.round(panels[i].area), panels[i].box.y];
  const order = panels.map((_, i) => i).sort((a, b) => { const x = rank(a), y = rank(b); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]; });
  if (type === 'snap') {
    // sisi depan = dinding ketiga dari kiri; produk biasanya didesain di sisi ini
    const walls = panels.map((_, i) => i).filter(i => rank(i)[0] >= 3).sort((a, b) => panels[a].box.x - panels[b].box.x);
    if (walls[2] !== undefined) order.unshift(walls[2]);
  }
  const roots = [];
  for (const r of order) {
    if (done.has(r)) continue;
    done.add(r); roots.push(r);
    Object.assign(panels[r], { parent: null, stage: 0, angle: 0, order: 0 });
    const queue = [r];
    while (queue.length) {
      const i = queue.shift();
      for (const link of panels[i].links) {
        if (done.has(link.to)) continue;
        done.add(link.to); queue.push(link.to);
        const c = panels[link.to], par = panels[i];
        const vertical = Math.abs(link.a[0] - link.b[0]) < Math.abs(link.a[1] - link.b[1]);
        let stage = 0, angle = Math.PI / 2;
        if (BASE_ROOT.includes(type)) {
          if (par.parent === null) stage = vertical ? 2 : 0;
          else if (vertical && par.hinge.vertical) { stage = 3; angle = type === 'mailer' && par.parent === r ? Math.PI : angle; }
          else if (vertical) stage = par.stage === 4 ? 3 : 1;
          else if (par.stage === 4) stage = 3;
          else stage = 4;
        } else if (!vertical) {
          stage = par.parent === null || par.hinge.vertical ? 2 : 1;
        }
        Object.assign(c, { parent: i, stage, angle, hinge: { a: link.a, b: link.b, vertical } });
      }
    }
  }
  if (!BASE_ROOT.includes(type)) {
    orderFlaps(panels, type);
    // lidah = tekukan di ujung tutup, harus masuk ke dalam dinding
    // lidah lem: sempit, menempel di balik dinding seberang
    for (const p of panels) p.glue = p.parent !== null && p.hinge.vertical && p.box.w <= 40 && !panels.some(c => c.parent === panels.indexOf(p));
    for (const p of panels) p.tongue = p.parent !== null && !p.hinge.vertical && panels[p.parent].parent !== null && !panels[p.parent].hinge.vertical;
  }
  if (BASE_ROOT.includes(type)) layerFlaps(panels);
  // berapa lembar bahan yang ada di luar panel ini setelah dirakit
  const below = p => { const q = panels[p.parent].box; return p.box.y + p.box.h / 2 > q.y + q.h / 2; };
  const flaps = panels.filter(p => p.parent !== null && !p.hinge.vertical && !p.tongue);
  for (const p of panels) {
    if (BASE_ROOT.includes(type)) p.layer = p.flip ? -p.depth : p.depth;
    else if (p.glue || p.tongue) p.layer = 1;
    else p.layer = flaps.includes(p) ? Math.max(...flaps.filter(q => below(q) === below(p)).map(q => q.stage)) - p.stage : 0;
  }
  return roots;
}

// Urutan lapisan dari luar (0) ke dalam, supaya lidah yang bertumpuk tidak terlihat belang.
function layerFlaps(panels) {
  for (const p of panels) {
    const par = panels[p.parent];
    p.depth = 0;
    p.flip = p.angle === Math.PI; // dinding dalam: sisi cetaknya menghadap ke dalam
    if (p.parent === null || par.parent === null) continue;
    if (p.flip) p.depth = 3;
    else if (p.hinge.vertical) p.depth = par.stage === 4 ? 2 : 1;
    else if (par.stage === 4) p.depth = 1;
  }
}

// Tutup kecil harus melipat lebih dulu dari tutup besar, supaya tidak saling tembus.
function orderFlaps(panels, type) {
  const flaps = panels.map((p, i) => ({ p, i })).filter(({ p }) => p.parent !== null && !p.hinge.vertical && p.stage === 2);
  if (!flaps.length) return;
  const hasTongue = i => panels.some(p => p.parent === i);
  const widest = Math.max(...flaps.map(f => f.p.box.w));
  const walls = [...new Set(flaps.map(f => f.p.parent))].sort((a, b) => panels[a].box.x - panels[b].box.x);
  const tucked = flaps.some(f => hasTongue(f.i));
  const uneven = flaps.some(f => f.p.box.w < widest - 8);
  for (const { p, i } of flaps) {
    // tuck end: tutup berlidah terakhir. Lainnya: yang sempit dulu; kalau sama lebar, selang-seling.
    const minor = tucked ? !hasTongue(i) : uneven ? p.box.w < widest - 8 : walls.indexOf(p.parent) % 2 === 1;
    if (minor) p.stage = 1;
  }
  if (type === 'snap') {
    // dasar: sisi depan bertakik dulu, lalu samping, terakhir lidah sisi belakang
    const front = panels.find(p => p.parent === null), y = front.box.y + front.box.h / 2;
    for (const { p } of flaps) if (p.box.y > y) p.stage = panels[p.parent] === front ? 1 : p.parent === walls[0] ? 3 : 2;
  }
}

/** Matriks tiap panel untuk progres lipat 0..1. Titik datar (x, y) dipetakan ke (x, -y, 0). */
export function foldMatrices(panels, progress) {
  const stages = Math.max(...panels.map(p => p.stage)) + 1;
  const out = new Array(panels.length);
  const get = i => {
    if (out[i]) return out[i];
    const p = panels[i];
    if (p.parent === null) return (out[i] = new Matrix4());
    const step = q => Math.min(1, Math.max(0, progress * stages - q.stage));
    const k = step(p);
    // selagi tutup menutup, lidah ditekuk lebih dalam supaya tidak lewat di luar dinding
    const extra = p.tongue ? 0.6 * Math.sin(Math.PI * step(panels[p.parent])) : 0;
    const a = new Vector3(p.hinge.a[0], -p.hinge.a[1], 0), b = new Vector3(p.hinge.b[0], -p.hinge.b[1], 0);
    const axis = b.clone().sub(a).normalize();
    // selalu melipat menjauhi sisi cetak (+z), sehingga desain ada di luar box
    const rot = new Matrix4().makeTranslation(a.x, a.y, a.z)
      .multiply(new Matrix4().makeRotationAxis(axis, sign(p) * (p.angle * k + extra)))
      .multiply(new Matrix4().makeTranslation(-a.x, -a.y, -a.z));
    // lidah digeser sedikit ke arah tutupnya, jadi masuk di balik dinding
    if (p.tongue) {
      const q = panels[p.parent].box, n = new Vector3(-axis.y, axis.x, 0);
      if (n.dot(new Vector3(q.x + q.w / 2, -(q.y + q.h / 2), 0).sub(a)) < 0) n.negate();
      rot.premultiply(new Matrix4().makeTranslation(n.x * INSET, n.y * INSET, 0));
    }
    return (out[i] = get(p.parent).clone().multiply(rot));
  };
  panels.forEach((_, i) => get(i));
  return out;
}
// +1 bila pusat anak berada di kanan sumbu (setelah sumbu Y dibalik)
function sign(child) {
  const { a, b } = child.hinge, c = child.box;
  const cross = (b[0] - a[0]) * -(c.y + c.h / 2 - a[1]) - -(b[1] - a[1]) * (c.x + c.w / 2 - a[0]);
  return cross < 0 ? 1 : -1;
}

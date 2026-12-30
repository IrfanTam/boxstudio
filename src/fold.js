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

/** Lubang (garis potong tersendiri) yang berada di dalam satu panel. */
export const holesIn = (d, p) => d.cut.filter(l => {
  const b = bbox(l);
  return b.w * b.h < p.area / 2 && inside([b.x + b.w / 2, b.y + b.h / 2], p.pts);
});

const BASE_ROOT = ['tray', 'mailer', 'lock', 'rigid'];
const LOCK_BASE = ['snap', 'carry', 'gable'];
/** Panel yang alasnya di tengah (laci, tutup-alas, mailer) berbaring; lainnya berdiri. */
export const isLying = (panels, i) => { while (panels[i].parent !== null) i = panels[i].parent; return !!panels[i].base; };
const INSET = 0.8;
export function foldTree(panels, type, t = 0) {
  const done = new Set();
  const near = i => new Set(panels[i].links.map(l => l.to));
  // rigid box: dinding dan alasnya sama-sama bertetangga empat, tetapi hanya alas yang dikelilingi dinding
  const rank = i => [type === 'rigid' ? [...near(i)].reduce((n, j) => n + near(j).size, 0) : near(i).size, Math.round(panels[i].area), panels[i].box.y];
  const order = panels.map((_, i) => i).sort((a, b) => { const x = rank(a), y = rank(b); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]; });
  if (LOCK_BASE.includes(type) || type === 'hang') {
    // sisi depan = dinding ketiga dari kiri; produk biasanya didesain di sisi ini. Model gantungan: dinding pertama.
    const many = panels.map((_, i) => i).filter(i => rank(i)[0] >= 3), foot = i => panels[i].box.y + panels[i].box.h;
    const low = Math.max(...many.map(foot));
    const walls = many.filter(i => foot(i) > low - 1).sort((a, b) => panels[a].box.x - panels[b].box.x);
    const front = walls[type === 'hang' ? 0 : 2];
    if (front !== undefined) order.unshift(front);
  }
  const triangle = p => p.keys.length === 3;
  const roots = [];
  for (const r of order) {
    if (done.has(r)) continue;
    done.add(r); roots.push(r);
    const base = BASE_ROOT.includes(type) || (type === 'drawer' && rank(r)[0] >= 4);
    Object.assign(panels[r], { parent: null, stage: 0, angle: 0, order: 0, base });
    const queue = [r];
    while (queue.length) {
      const i = queue.shift();
      for (const link of panels[i].links) {
        if (done.has(link.to)) continue;
        const c = panels[link.to], par = panels[i];
        const vertical = Math.abs(link.a[0] - link.b[0]) < Math.abs(link.a[1] - link.b[1]);
        // gable: segitiga kecil ikut lipatan samping, bukan ikut atap
        if (type === 'gable' && Math.abs(link.a[0] - link.b[0]) < 0.01 && (triangle(c) || triangle(par))) continue;
        done.add(link.to); queue.push(link.to);
        let stage = 0, angle = Math.PI / 2;
        if (type === 'rigid') {
          const wall = par.parent === null;
          stage = wall ? (vertical ? 2 : 0) : vertical !== par.hinge.vertical ? 1 : par.wall ? 3 : 4;
          c.wall = wall;
        } else if (base) {
          if (par.parent === null) stage = vertical ? 2 : 0;
          else if (vertical && par.hinge.vertical) { stage = 3; angle = type !== 'tray' && type !== 'drawer' && par.parent === r ? Math.PI : angle; }
          else if (vertical) stage = par.stage === 4 ? 3 : 1;
          else if (par.stage === 4) stage = 3;
          else stage = 4;
        } else if (!vertical) {
          stage = par.parent === null || par.hinge.vertical ? 2 : 1;
        }
        Object.assign(c, { parent: i, stage, angle, hinge: { a: link.a, b: link.b, vertical }, base });
      }
    }
  }
  const boxed = panels.filter(p => !p.base);
  if (type === 'gable') foldGable(panels, t);
  if (boxed.length) orderFlaps(panels, type);
  // lidah = tekukan di ujung tutup, harus masuk ke dalam dinding
  // lidah lem: sempit, menempel di balik dinding seberang
  for (const p of boxed) if (!p.roof) {
    p.glue = p.parent !== null && p.hinge.vertical && p.box.w <= 40 && !panels.some(c => c.parent === panels.indexOf(p) || (c.box.x < p.box.x - 1 && !c.base));
    p.tongue = p.parent !== null && !p.hinge.vertical && panels[p.parent].parent !== null && !panels[p.parent].hinge.vertical;
  }
  if (type === 'rigid') for (const p of panels) Object.assign(p, { depth: p.stage === 1 ? 1 : 0, flip: false });
  else if (boxed.length < panels.length) layerFlaps(panels);
  // berapa lembar bahan yang ada di luar panel ini setelah dirakit
  const below = p => { const q = panels[p.parent].box; return p.box.y + p.box.h / 2 > q.y + q.h / 2; };
  const flaps = boxed.filter(p => p.parent !== null && !p.hinge.vertical && !p.tongue && !p.roof);
  for (const p of panels) {
    if (p.base) p.layer = p.flip ? -p.depth : p.depth;
    else if (p.roof) continue;
    else if (p.glue || p.tongue) p.layer = 1;
    else p.layer = flaps.includes(p) ? Math.max(...flaps.filter(q => below(q) === below(p)).map(q => q.stage)) - p.stage : 0;
  }
  if (type === 'hang') {
    // lapis kedua gantungan: dilipat balik ke punggung sisi belakang
    const back = boxed.filter(p => p.parent !== null && p.hinge.vertical).reduce((a, p) => (p.area > a.area ? p : a));
    const fold = boxed.find(p => p.parent === panels.indexOf(back) && p.box.y < back.box.y);
    if (fold) Object.assign(fold, { angle: Math.PI, flip: true, layer: -2 });
  }
  return roots;
}

/** Atap gable: sudutnya dihitung supaya kedua atap bertemu dan segitiga samping terlipat rata di baliknya. */
function foldGable(panels, t) {
  const front = panels.find(p => p.parent === null), foot = front.box.y + front.box.h;
  const wall = p => p.parent === null || (p.hinge.vertical && Math.abs(p.box.y + p.box.h - foot) < 1);
  const middle = panels.find(p => p.keys.length === 3 && wall(panels[p.parent]));
  if (!middle) return;
  const R = middle.box.h, h = middle.box.w / 2;
  for (const p of panels) {
    if (p.parent === null || wall(p) || p.box.y + p.box.h > front.box.y + 1) continue;
    const par = panels[p.parent], tri = p.keys.length === 3;
    const [angle, layer] = tri && wall(par) ? [Math.asin(h / R), 0]
      : tri ? [-Math.acos(-(h * h) / (R * R)), -3]
        : wall(par) ? [Math.asin((h - t) / R), 0]
          : p.hinge.vertical ? [Math.PI, -2] // lidah lem atap
            : [-Math.asin((h - t) / R), 0]; // bagian yang dipegang, tegak lurus
    Object.assign(p, { roof: true, stage: 4, angle, layer });
  }
}

// Urutan lapisan dari luar (0) ke dalam, supaya lidah yang bertumpuk tidak terlihat belang.
function layerFlaps(panels) {
  for (const p of panels) {
    if (!p.base) continue;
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
  const flaps = panels.map((p, i) => ({ p, i })).filter(({ p }) => !p.base && !p.roof && p.parent !== null && !p.hinge.vertical && p.stage === 2);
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
  if (type === 'fol') {
    // tutup tumpuk: dua flap sempit dulu (berurutan bila saling menimpa), lalu dua flap lebar bertumpuk
    for (const top of [true, false]) {
      const side = flaps.filter(({ p }) => (p.box.y < panels[p.parent].box.y) === top).sort((a, b) => a.p.box.w - b.p.box.w || walls.indexOf(b.p.parent) % 2 - walls.indexOf(a.p.parent) % 2);
      const clash = side.length === 4 && side[0].p.box.h + side[1].p.box.h > side[3].p.box.w;
      side.forEach(({ p }, i) => { p.stage = [1, clash ? 2 : 1, clash ? 3 : 2, clash ? 4 : 3][i]; });
    }
  }
  if (type === 'carry') for (const { p, i } of flaps) if (hasTongue(i) && panels[p.parent].parent !== null) p.stage = 3; // tutup luar terakhir
  if (LOCK_BASE.includes(type)) {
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
  // pusat kotak segitiga siku jatuh tepat di sisi miringnya, jadi pakai titik beratnya
  const [x, y] = child.pts.length === 3 ? [0, 1].map(k => child.pts.reduce((n, p) => n + p[k], 0) / 3) : [c.x + c.w / 2, c.y + c.h / 2];
  const cross = (b[0] - a[0]) * -(y - a[1]) - -(b[1] - a[1]) * (x - a[0]);
  return cross < 0 ? 1 : -1;
}

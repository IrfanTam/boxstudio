// Rupa bahan di pratinjau 3D: gelombang kardus, serat kayu, akrilik, dan plastik cetak 3D.
import * as THREE from 'three';
import { MATERIALS, COLORS } from './materials.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
/** Angka acak yang selalu sama, supaya serat tidak berubah saat model digambar ulang. */
const seeded = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

// ---------- kardus ----------
/** Penampang kardus: lembaran luar, gelombang, lembaran dalam. y ke bawah = ke arah dalam box. */
function fluteSection(ctx, look, w, h, t, across = true, pitches = look.waves.map(q => q[0])) {
  const k = h / t, liner = Math.max(1, Math.min(0.45, t * 0.14) * k), sum = look.waves.reduce((a, q) => a + q[1], 0);
  ctx.fillStyle = across ? '#5d4527' : '#a37f4b';
  ctx.fillRect(0, 0, w, h);
  const step = (h - liner) / sum;
  let y = liner / 2;
  look.waves.forEach(([, part], i) => {
    const bottom = y + part * step, mid = (y + bottom) / 2, amp = Math.max(0, (bottom - y - liner) / 2);
    ctx.strokeStyle = '#d3ab74'; ctx.lineWidth = liner * 0.95; ctx.lineJoin = 'round';
    if (across) {
      ctx.beginPath();
      for (let x = -2; x <= w + 2; x++) ctx.lineTo(x, mid - amp * Math.cos(x / (pitches[i] * k) * 2 * Math.PI));
      ctx.stroke();
    }
    y = bottom;
  });
  ctx.fillStyle = '#e0bd8a';
  let at = 0;
  ctx.fillRect(0, 0, w, liner);
  for (const [, part] of look.waves) { at += part * step; ctx.fillRect(0, at, w, liner); }
}
const WAVE = 39; // panjang satu ubin tekstur (mm); jumlah gelombang dibulatkan agar menyambung
function texture(c, repeat = true) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
const made = new Map();
const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
function sideTexture(id, t, across) {
  const look = MATERIALS.carton[id];
  return texture(once(`${id}/${t}/${across}`, () => {
    if (made.size > 60) made.clear();
    const k = Math.min(26, 128 / t), c = canvas(WAVE * k, t * k);
    fluteSection(c.getContext('2d'), look, c.width, c.height, t, across, look.waves.map(([p]) => WAVE / Math.round(WAVE / p)));
    return c;
  }));
}
/** Bahan sisi dan punggung lembaran kardus; dipakai bersama oleh semua panel. */
export function sheetMaterials(id, t) {
  const look = MATERIALS.carton[id];
  // tepi mundur sedikit di belakang permukaan cetak yang sebidang
  const edge = extra => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, ...extra });
  return {
    back: new THREE.MeshStandardMaterial({ color: look.back, side: THREE.BackSide, roughness: 0.95 }),
    across: edge(look.waves ? { map: sideTexture(id, t, true) } : { color: look.side }),
    fold: edge({ color: look.back }), // punggung lipatan, terlihat bila tutupnya masuk ke dalam
    along: edge(look.waves ? { map: sideTexture(id, t, false) } : { color: look.side }),
  };
}
/** Tepi potong panel setebal t. Gelombang terlihat di tepi yang melintang (arah x pada pola). */
export function sheetEdges(panel, t) {
  const crease = (a, b) => panel.links.some(l => (l.a === a && l.b === b) || (l.a === b && l.b === a));
  const sets = { across: [], along: [], fold: [] };
  panel.pts.forEach((a, i) => {
    const b = panel.pts[(i + 1) % panel.pts.length];
    sets[crease(a, b) ? 'fold' : Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 'across' : 'along'].push([a, b]);
  });
  return Object.entries(sets).filter(([, list]) => list.length).map(([kind, list]) => {
    const pos = [], uv = [];
    for (const [a, b] of list) {
      const u0 = (kind === 'across' ? a[0] : a[1]) / WAVE, u1 = (kind === 'across' ? b[0] : b[1]) / WAVE;
      const p = [[a, 0, u0], [b, 0, u1], [b, -t, u1], [a, 0, u0], [b, -t, u1], [a, -t, u0]];
      for (const [q, z, u] of p) { pos.push(q[0], -q[1], z); uv.push(u, z ? 0 : 1); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return [kind, geo];
  });
}

// ---------- koper ----------
const plies = t => Math.max(3, 2 * Math.round(t / 2.8) + 1);
function plyEdge(ctx, w, h, t) {
  const n = plies(t), rnd = seeded(7);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? '#8f6a41' : '#d9b886';
    ctx.fillRect(0, i * h / n, w, h / n + 1);
    ctx.fillStyle = i % 2 ? 'rgba(60,35,15,.28)' : 'rgba(140,95,50,.22)';
    for (let j = 0; j < w / 9; j++) ctx.fillRect(rnd() * w, (i + rnd()) * h / n, i % 2 ? 2 : 6 + rnd() * 22, 1);
  }
}
const GRAIN = 400; // mm per ubin serat
const grain = () => once('grain', () => {
  const c = canvas(1024, 1024), ctx = c.getContext('2d'), rnd = seeded(42), T = 2 * Math.PI;
  ctx.fillStyle = '#c99f69'; ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 230; i++) {
    const y = rnd() * 1024, a = 3 + rnd() * 9, ph = rnd() * T, dark = rnd() < 0.72;
    ctx.strokeStyle = dark ? `rgba(112,72,34,${0.1 + rnd() * 0.3})` : `rgba(240,208,158,${0.15 + rnd() * 0.3})`;
    ctx.lineWidth = 0.7 + rnd() * (dark ? 3 : 8);
    // digambar tiga kali agar ubin menyambung ke atas dan bawah
    for (const dy of [-1024, 0, 1024]) {
      ctx.beginPath();
      for (let x = 0; x <= 1024; x += 16) ctx.lineTo(x, y + dy + a * Math.sin(x / 1024 * T + ph) + a * 0.4 * Math.sin(x / 1024 * 3 * T + ph * 2));
      ctx.stroke();
    }
  }
  return c;
});
/** Satu panel koper. Dua muka terluas berserat, tepinya memperlihatkan lapisan kayu; akrilik bening. */
export function panelMesh(id, sx, sy, sz, t) {
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  if (id === 'akrilik') {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xbfe3f2, transparent: true, opacity: 0.22, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false }));
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x4d9db8 })));
    return m;
  }
  const size = [sx, sy, sz], thin = size.indexOf(Math.min(...size)), uv = geo.attributes.uv;
  const face = new THREE.MeshStandardMaterial({ map: texture(grain()), roughness: 0.75 });
  const edgeMap = () => texture(once(`ply/${t}`, () => { const c = canvas(512, 96); plyEdge(c.getContext('2d'), 512, 96, t); return c; }));
  const flat = new THREE.MeshStandardMaterial({ map: edgeMap(), roughness: 0.9 });
  // urutan muka BoxGeometry: ±x, ±y, ±z; u dan v tiap muka memakai sumbu berikut
  const axes = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
  const mats = axes.map(([a, b], i) => {
    const isFace = Math.floor(i / 2) === thin;
    for (let j = i * 4; j < i * 4 + 4; j++) {
      const u = uv.getX(j) * size[a], v = uv.getY(j) * size[b];
      if (isFace) { const long = size[a] >= size[b]; uv.setXY(j, (long ? u : v) / GRAIN, (long ? v : u) / GRAIN); }
      else if (b === thin) uv.setXY(j, u / 100, v / t);
      else uv.setXY(j, v / 100, u / t);
    }
    return isFace ? face : flat;
  });
  const m = new THREE.Mesh(geo, mats);
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x4a3420 })));
  return m;
}

// ---------- casing ----------
export function plastic(mat, color) {
  const clear = color === 'bening';
  return { color: COLORS[color][1], line: color === 'hitam' ? 0x85898f : 0x3f3a33,
    extra: { roughness: MATERIALS.enc[mat].roughness, ...(clear && { transparent: true, opacity: 0.35, depthWrite: false }) } };
}

// ---------- contoh penampang ----------
/** Penampang bahan yang diperbesar, satu skala untuk semua bahan pada jenis yang sama. */
export function sample(mode, id, t) {
  const k = mode === 'carton' ? 7 : 3.5, dpr = 2, w = 168, h = Math.min(90, Math.max(2, t * k));
  const c = canvas(w * dpr, h * dpr), ctx = c.getContext('2d');
  const look = MATERIALS[mode][id];
  if (mode === 'carton' && look.waves) fluteSection(ctx, look, c.width, c.height, t);
  else if (mode === 'carton') { ctx.fillStyle = look.back; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = look.side; ctx.fillRect(0, c.height * 0.3, c.width, c.height * 0.45); ctx.fillStyle = look.out; ctx.fillRect(0, 0, c.width, c.height * 0.3); }
  else if (id === 'akrilik') { const g = ctx.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, '#d5eef7'); g.addColorStop(0.5, '#8cc6da'); g.addColorStop(1, '#c4e6f2'); ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height); }
  else plyEdge(ctx, c.width, c.height, t);
  c.style.width = `${w}px`; c.style.height = `${h}px`;
  return c;
}

// ---------- isi dus ----------
const beads = () => once('beads', () => {
  const c = canvas(512, 512), ctx = c.getContext('2d'), rnd = seeded(11);
  ctx.fillStyle = '#f3f4f4'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * 512, y = rnd() * 512, q = 7 + rnd() * 5;
    ctx.fillStyle = `rgba(255,255,255,${0.5 + rnd() * 0.5})`; ctx.strokeStyle = 'rgba(150,158,165,.38)';
    ctx.beginPath(); ctx.arc(x, y, q, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  }
  return c;
});
const pores = () => once('pores', () => {
  const c = canvas(256, 256), ctx = c.getContext('2d'), rnd = seeded(5);
  ctx.fillStyle = '#55606e'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { ctx.fillStyle = rnd() < 0.5 ? 'rgba(25,32,42,.35)' : 'rgba(150,163,180,.25)'; ctx.fillRect(rnd() * 256, rnd() * 256, 1.6, 1.6); }
  return c;
});
/** Balok busa atau styrofoam dengan rongga sesuai alatnya. Dasar di y = 0, tengah di x dan z. */
export function foamBlock(kind, { L, W, H, items }) {
  const map = texture(kind === 'sterofoam' ? beads() : pores()), g = new THREE.Group();
  map.repeat.set(1 / 70, 1 / 70); // koordinat ekstrusi dalam mm
  const look = new THREE.MeshStandardMaterial({ ...(kind === 'karton' ? { color: 0xc49a62 } : { map }), roughness: 0.95 }), line = new THREE.LineBasicMaterial({ color: 0x64748b });
  const levels = [...new Set([0, ...items.map(i => Math.min(i.depth, H)), H])].sort((a, b) => a - b);
  levels.slice(1).forEach((to, n) => {
    const from = levels[n], s = new THREE.Shape([[0, 0], [L, 0], [L, W], [0, W]].map(q => new THREE.Vector2(...q)));
    for (const i of items) if (Math.min(i.depth, H) >= to) {
      const hole = new THREE.Path(), e = 0.05, x0 = Math.max(e, i.x), y0 = Math.max(e, i.y), x1 = Math.min(L - e, i.x + i.w), y1 = Math.min(W - e, i.y + i.h);
      if (x1 <= x0 || y1 <= y0) continue;
      if (i.shape === 'bulat') hole.absellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 0, 2 * Math.PI, true); else hole.setFromPoints([[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(q => new THREE.Vector2(...q)));
      s.holes.push(hole);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: to - from, bevelEnabled: false, curveSegments: 32 }), m = new THREE.Mesh(geo, look);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), line));
    m.rotation.x = Math.PI / 2; // y pola -> z, kedalaman ke bawah
    m.position.set(-L / 2, H - from, -W / 2);
    g.add(m);
  });
  return g;
}

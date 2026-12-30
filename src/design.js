// Lapisan desain. Posisi elemen disimpan relatif terhadap panel (u, v), ukuran dalam mm.
import { bbox, inside } from './fold.js';

export const emptyDesign = () => ({ bg: '#ffffff', faces: {}, items: [] });
export const KRAFT = '#c8a06a';
export const BLEED = 3;

export function center(it, panels) {
  const b = (panels[it.panel] ?? panels[0]).box;
  return [b.x + it.u * b.w, b.y + it.v * b.h];
}
/** Ikat elemen ke panel tempat pusatnya berada (atau yang terdekat). */
export function anchor(it, [x, y], panels) {
  let i = panels.findIndex(p => inside([x, y], p.pts));
  if (i < 0) {
    const dist = p => Math.hypot(x - p.box.x - p.box.w / 2, y - p.box.y - p.box.h / 2);
    i = panels.reduce((best, p, j) => (dist(p) < dist(panels[best]) ? j : best), 0);
  }
  const b = panels[i].box;
  Object.assign(it, { panel: i, u: (x - b.x) / b.w, v: (y - b.y) / b.h });
}

export const TYPES = ['image', 'text', 'rect', 'ellipse', 'triangle', 'star', 'hexagon', 'arrow'];
/** Titik sudut bentuk di sekitar (0, 0). Dipakai bersama oleh layar dan PDF. Lingkaran digambar terpisah. */
export function shapePoints({ type, w, h, radius = 0 }) {
  const [a, b] = [w / 2, h / 2], ring = (n, f) => Array.from({ length: n }, (_, i) => { const q = -Math.PI / 2 + 2 * Math.PI * i / n, k = f(i); return [a * k * Math.cos(q), b * k * Math.sin(q)]; });
  if (type === 'triangle') return [[0, -b], [a, b], [-a, b]];
  if (type === 'star') return ring(10, i => (i % 2 ? 0.42 : 1));
  if (type === 'hexagon') return ring(6, () => 1);
  if (type === 'arrow') { const head = Math.min(a, b) * 1.1; return [[-a, -b * 0.4], [a - head, -b * 0.4], [a - head, -b], [a, 0], [a - head, b], [a - head, b * 0.4], [-a, b * 0.4]]; }
  const q = Math.min(radius, a, b);
  if (!(q > 0)) return [[-a, -b], [a, -b], [a, b], [-a, b]];
  return [[a - q, q - b, -1], [a - q, b - q, 0], [q - a, b - q, 1], [q - a, q - b, 2]].flatMap(([x, y, k]) => Array.from({ length: 9 }, (_, i) => { const g = Math.PI / 2 * (k + i / 8); return [x + q * Math.cos(g), y + q * Math.sin(g)]; }));
}
/** Lebar satu baris teks pada ukuran huruf 100, termasuk jarak antar huruf. measure = ctx dengan font terpasang. */
export const lineWidth = (measure, line, it) => (it.spacing ? [...line].reduce((a, ch) => a + measure.measureText(ch).width, 0) + Math.max(0, [...line].length - 1) * it.spacing / it.size * 100 : measure.measureText(line).width);
export const fontOf = it => `${it.italic ? 'italic ' : ''}${it.bold ? 'bold ' : ''}100px ${it.font}`;
/** Titik awal baris relatif terhadap pusat teks: rata kiri, tengah, atau kanan. */
export const lineStart = (it, width, widest) => (it.align === 'left' ? -widest / 2 : it.align === 'right' ? widest / 2 - width : -width / 2);

const images = new Map();
export function image(src, onload) {
  if (!images.has(src)) {
    const img = new Image();
    images.set(src, img);
    img.src = src;
  }
  const img = images.get(src);
  // gambar bisa sudah diminta bagian lain sebelum selesai dimuat
  if (onload && !img.complete) img.addEventListener('load', onload, { once: true });
  return img;
}

const trace = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };

export function paintItem(ctx, it, panels) {
  const [x, y] = center(it, panels);
  ctx.save();
  if (it.clip && panels[it.panel]) { trace(ctx, panels[it.panel].pts); ctx.clip(); }
  ctx.translate(x, y);
  ctx.rotate(it.rot * Math.PI / 180);
  ctx.globalAlpha = it.opacity ?? 1;
  if (it.type !== 'text') ctx.scale(it.flipX ? -1 : 1, it.flipY ? -1 : 1);
  const { w, h } = it;
  if (it.type === 'image') {
    const img = image(it.src);
    if (img.complete && img.naturalWidth) ctx.drawImage(img, -w / 2, -h / 2, w, h);
  } else if (it.type === 'text') {
    ctx.fillStyle = it.fill;
    ctx.font = fontOf(it);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lines = it.text.split('\n'), k = it.size / 100;
    // lebar kotak pilih mengikuti teks
    const widths = lines.map(l => lineWidth(ctx, l, it)), widest = Math.max(...widths);
    it.w = Math.max(widest, 20) * k;
    it.h = lines.length * it.size * 1.2;
    ctx.scale(k, k);
    lines.forEach((l, i) => {
      const y = (i - (lines.length - 1) / 2) * 120;
      let x = lineStart(it, widths[i], widest);
      if (!it.spacing) return ctx.fillText(l, x, y);
      for (const ch of l) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + it.spacing / k; }
    });
  } else {
    ctx.beginPath();
    if (it.type === 'ellipse') ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    else trace(ctx, shapePoints(it));
    if (!it.noFill) { ctx.fillStyle = it.fill; ctx.fill(); }
    if (it.strokeW > 0) { ctx.lineWidth = it.strokeW; ctx.strokeStyle = it.stroke; ctx.stroke(); }
  }
  ctx.restore();
}

/** Gambar warna sisi + elemen. ctx sudah dalam satuan mm. bleed memperluas 3 mm keluar garis potong. */
export function paint(ctx, design, panels, bleed = 0) {
  const color = i => design.faces[i] ?? design.bg;
  if (bleed) panels.forEach((p, i) => {
    trace(ctx, p.pts);
    ctx.lineWidth = bleed * 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color(i);
    ctx.stroke();
  });
  panels.forEach((p, i) => {
    trace(ctx, p.pts);
    ctx.fillStyle = ctx.strokeStyle = color(i);
    ctx.fill();
    ctx.lineWidth = 0.3; // menutup celah antar panel
    ctx.stroke();
  });
  // elemen dipotong mengikuti bentuk pola (plus bleed)
  const c = ctx.canvas, layer = document.createElement('canvas'), mask = document.createElement('canvas');
  layer.width = mask.width = c.width; layer.height = mask.height = c.height;
  const lc = layer.getContext('2d'), mc = mask.getContext('2d'), m = ctx.getTransform();
  lc.setTransform(m); mc.setTransform(m);
  for (const it of design.items) if (!it.hidden) paintItem(lc, it, panels);
  for (const p of panels) {
    trace(mc, p.pts);
    mc.fill();
    mc.lineWidth = Math.max(bleed * 2, 0.3);
    mc.stroke();
  }
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.globalCompositeOperation = 'destination-in';
  lc.drawImage(mask, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
}

/** Canvas artwork untuk area pola dengan margin tertentu (mm). */
export function artwork(design, panels, d, pxPerMm, margin = 0, bleed = 0) {
  const c = document.createElement('canvas');
  c.width = Math.ceil((d.width + 2 * margin) * pxPerMm);
  c.height = Math.ceil((d.height + 2 * margin) * pxPerMm);
  const ctx = c.getContext('2d');
  ctx.setTransform(pxPerMm, 0, 0, pxPerMm, margin * pxPerMm, margin * pxPerMm);
  paint(ctx, design, panels, bleed);
  return c;
}

/** Terima hanya data desain yang dikenal (dari file proyek). */
export function cleanDesign(raw) {
  const out = emptyDesign();
  const color = v => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
  const num = (v, d) => (Number.isFinite(v) ? v : d);
  out.bg = color(raw?.bg) ?? out.bg;
  for (const [k, v] of Object.entries(raw?.faces ?? {})) if (/^\d+$/.test(k) && color(v)) out.faces[k] = v;
  for (const it of raw?.items ?? []) {
    if (!TYPES.includes(it?.type)) continue;
    if (it.type === 'image' && !String(it.src).startsWith('data:image/')) continue;
    out.items.push({ type: it.type, src: it.type === 'image' ? String(it.src) : undefined, text: String(it.text ?? ''), font: ['sans-serif', 'serif', 'monospace'].includes(it.font) ? it.font : 'sans-serif',
      bold: !!it.bold, italic: !!it.italic, align: ['left', 'right'].includes(it.align) ? it.align : 'center', spacing: num(it.spacing, 0), opacity: Math.min(1, Math.max(0, num(it.opacity, 1))), radius: Math.max(0, num(it.radius, 0)),
      flipX: !!it.flipX, flipY: !!it.flipY, clip: !!it.clip, hidden: !!it.hidden, ...(typeof it.group === 'string' && { group: it.group.slice(0, 20) }), ...(typeof it.name === 'string' && { name: it.name.slice(0, 60) }), locked: !!it.locked, noFill: !!it.noFill, fill: color(it.fill) ?? '#1f2a37', stroke: color(it.stroke) ?? '#000000', strokeW: num(it.strokeW, 0),
      w: num(it.w, 30), h: num(it.h, 30), size: num(it.size, 12), rot: num(it.rot, 0), panel: num(it.panel, 0), u: num(it.u, 0.5), v: num(it.v, 0.5) });
  }
  return out;
}

export { bbox };

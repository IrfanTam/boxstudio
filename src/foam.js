// Layout busa: alat ditata dari tampilan atas, satuan mm.
import { r } from './geometry.js';

export const GAP = 10;
export const cleanItems = list => (Array.isArray(list) ? list : []).filter(i => i && [i.w, i.h, i.depth, i.x, i.y].every(Number.isFinite))
  .map(i => ({ name: String(i.name ?? 'Alat').slice(0, 40), shape: i.shape === 'bulat' ? 'bulat' : 'kotak', w: i.w, h: i.shape === 'bulat' ? i.w : i.h, depth: i.depth, x: i.x, y: i.y }));

export function problems(items, area, H) {
  const bad = new Set(), notes = [];
  items.forEach((a, i) => {
    if (a.x < GAP || a.y < GAP || a.x + a.w > area.L - GAP || a.y + a.h > area.W - GAP) { bad.add(i); notes.push(`${a.name}: kurang dari ${GAP} mm dari tepi busa`); }
    if (a.depth > H) notes.push(`${a.name}: kedalaman melebihi tebal busa (${H} mm)`);
    items.forEach((b, j) => {
      if (j <= i) return;
      if (a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP) { bad.add(i); bad.add(j); notes.push(`${a.name} dan ${b.name}: jarak kurang dari ${GAP} mm`); }
    });
  });
  return { bad, notes };
}

/** Susun per baris lalu kembalikan ukuran minimum area busa. */
export function arrange(items, maxL) {
  const sorted = [...items].sort((a, b) => b.h - a.h);
  const limit = Math.max(maxL, ...sorted.map(i => i.w + 2 * GAP));
  let x = GAP, y = GAP, row = 0, L = 0;
  for (const it of sorted) {
    if (x + it.w + GAP > limit) { x = GAP; y += row + GAP; row = 0; }
    it.x = x; it.y = y;
    x += it.w + GAP; row = Math.max(row, it.h); L = Math.max(L, x);
  }
  return { L, W: y + row + GAP };
}

export const outline = i => (i.shape === 'bulat'
  ? Array.from({ length: 73 }, (_, k) => [i.x + i.w / 2 + i.w / 2 * Math.cos(k * Math.PI / 36), i.y + i.h / 2 + i.h / 2 * Math.sin(k * Math.PI / 36)])
  : [[i.x, i.y], [i.x + i.w, i.y], [i.x + i.w, i.y + i.h], [i.x, i.y + i.h], [i.x, i.y]]);

export function foamDrawing(items, area) {
  return { width: area.L, height: area.W, crease: [], cut: [[[0, 0], [area.L, 0], [area.L, area.W], [0, area.W], [0, 0]], ...items.map(outline)],
    labels: items.map(i => ({ x: i.x + i.w / 2, y: i.y + i.h / 2, text: `${i.name} (dalam ${r(i.depth)})`, max: i.w })) };
}

/** Editor tampilan atas: seret alat untuk memindahkan. */
export function foamEditor(host, { items, area, H, onChange, onFit, color = '#475569', through = false }) {
  const NS = 'http://www.w3.org/2000/svg';
  host.innerHTML = '<div class="bar"></div><div class="stage"></div>';
  const [bar, stage] = host.children;
  const button = (text, fn) => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: fn });
  const add = shape => {
    const size = Math.round(Math.min(area.L, area.W) / 4);
    items.push({ name: `Alat ${items.length + 1}`, shape, w: size, h: size, depth: through ? H : Math.min(H, 50), x: GAP, y: GAP });
    onChange(true);
  };
  bar.append(button('+ Alat kotak', () => add('kotak')), button('+ Alat bulat', () => add('bulat')));
  if (items.length) bar.append(button('Susun otomatis', () => { arrange(items, area.L); onChange(true); }));
  if (items.length && onFit) bar.append(button('Sesuaikan ukuran koper', onFit));
  const { bad, notes } = problems(items, area, through ? Infinity : H);
  if (notes.length) bar.append(Object.assign(document.createElement('span'), { className: 'warn', textContent: `⚠ ${notes[0]}${notes.length > 1 ? ` (+${notes.length - 1} lagi)` : ''}` }));

  const svg = document.createElementNS(NS, 'svg'), m = Math.max(area.L, area.W) * 0.04;
  svg.setAttribute('viewBox', `${-m} ${-m} ${area.L + 2 * m} ${area.W + 2 * m}`);
  const node = (tag, attrs, parent = svg) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    parent.append(e);
    return e;
  };
  node('rect', { width: area.L, height: area.W, fill: color, stroke: '#94a3b8', 'vector-effect': 'non-scaling-stroke' });
  items.forEach((it, i) => {
    const g = node('g', { transform: `translate(${it.x},${it.y})`, 'data-item': i, style: 'cursor:move' });
    const style = { fill: '#38bdf8', stroke: bad.has(i) ? '#ef4444' : '#0c4a6e', 'stroke-width': bad.has(i) ? 4 : 1.5, 'vector-effect': 'non-scaling-stroke' };
    if (it.shape === 'bulat') node('ellipse', { cx: it.w / 2, cy: it.h / 2, rx: it.w / 2, ry: it.h / 2, ...style }, g);
    else node('rect', { width: it.w, height: it.h, rx: 2, ...style }, g);
    node('text', { x: it.w / 2, y: it.h / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': Math.min(m * 0.7, it.w / (it.name.length * 0.6)) }, g).textContent = it.name;
  });
  stage.append(svg);

  let drag = null;
  const point = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
  svg.onpointerdown = e => {
    const g = e.target.closest('[data-item]');
    if (!g) return;
    const i = +g.dataset.item, p = point(e);
    drag = { i, g, dx: p[0] - items[i].x, dy: p[1] - items[i].y, moved: false };
    svg.setPointerCapture(e.pointerId);
  };
  svg.onpointermove = e => {
    if (!drag) return;
    const p = point(e), it = items[drag.i];
    it.x = Math.round(Math.min(area.L - it.w, Math.max(0, p[0] - drag.dx)));
    it.y = Math.round(Math.min(area.W - it.h, Math.max(0, p[1] - drag.dy)));
    drag.moved = true;
    drag.g.setAttribute('transform', `translate(${it.x},${it.y})`);
  };
  svg.onpointerup = () => { if (drag?.moved) onChange(false); drag = null; };
}

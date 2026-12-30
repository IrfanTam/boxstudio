import { r } from './geometry.js';
import { shape, extent } from './dims.js';

/** Estimasi biaya. unit = pemakaian bahan per 1 produk (m², lembar, atau kg). */
export function cost({ unit, unitLabel, price, qty, waste, other, parts = [] }) {
  const need = unit * qty * (1 + waste / 100);
  // lembaran utuh dibeli, tidak bisa pecahan
  const buy = unitLabel === 'lembar' ? Math.ceil(need - 1e-9) : need;
  // parts: bahan tambahan (isi dus), dengan sisa bahan yang sama
  const more = parts.map(p => { const n = p.unit * qty * (1 + waste / 100); return { ...p, need: n, material: n * p.price }; });
  const material = buy * price, extra = other * qty, total = material + extra + more.reduce((a, p) => a + p.material, 0);
  return { need: buy, unitLabel, material, more, extra, total, perPcs: total / qty };
}
export const rupiah = n => 'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// ---------- PDF ----------
const MM = 72 / 25.4;
const f = n => +n.toFixed(3);
const latin1 = s => Uint8Array.from(s, ch => { const c = ch.charCodeAt(0); return c < 256 ? c : 63; });
const esc = s => String(s).replace(/[\\()]/g, '\\$&').replace(/[\r\n]+/g, ' ');

/** pages: [{w,h (mm), content, image?: {data, pxW, pxH}}] -> Uint8Array */
export function makePDF(pages) {
  const objs = [null, null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  const kids = [];
  const add = o => objs.push(o);
  for (const p of pages) {
    let xobj = '';
    if (p.image) {
      const n = add([`<< /Type /XObject /Subtype /Image /Width ${p.image.pxW} /Height ${p.image.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.image.data.length} >>\nstream\n`, p.image.data, '\nendstream']);
      xobj = `/XObject << /Im ${n} 0 R >>`;
    }
    const c = add(`<< /Length ${p.content.length} >>\nstream\n${p.content}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(p.w * MM)} ${f(p.h * MM)}] /Resources << /Font << /F1 3 0 R >> ${xobj} >> /Contents ${c} 0 R >>`));
  }
  objs[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[1] = `<< /Type /Pages /Kids [${kids.map(k => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  const chunks = [];
  let len = 0;
  const push = x => { const b = typeof x === 'string' ? latin1(x) : x; chunks.push(b); len += b.length; };
  push('%PDF-1.4\n');
  const off = objs.map((o, i) => { const at = len; push(`${i + 1} 0 obj\n`); [o].flat().forEach(push); push('\nendobj\n'); return at; });
  const x = len;
  push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}`);
  push(`trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  const out = new Uint8Array(len);
  chunks.reduce((at, b) => (out.set(b, at), at + b.length), 0);
  return out;
}

/** Alat gambar dengan koordinat mm, titik (0,0) di kiri atas halaman. */
function pen(pageH) {
  const ops = [];
  const X = x => f(x * MM), Y = y => f((pageH - y) * MM);
  return {
    ops,
    line(pts, kind = 'black') {
      const style = { cut: '0.88 0 0 RG [] 0 d 0.7 w', crease: '0 0.34 0.85 RG [8 4] 0 d 0.7 w', black: '0 0 0 RG [] 0 d 0.5 w' }[kind];
      ops.push(`${style} ${pts.map((p, i) => `${X(p[0])} ${Y(p[1])} ${i ? 'l' : 'm'}`).join(' ')} S`);
    },
    dim(q, size, place) {
      const s = shape(q, size), k = place.s, at = ([x, y]) => [place.x + x * k, place.y + y * k];
      for (const l of s.lines) ops.push(`0 0 0 RG [] 0 d 0.35 w ${l.map(at).map((p, i) => `${X(p[0])} ${Y(p[1])} ${i ? 'l' : 'm'}`).join(' ')} S`);
      for (const a of s.arrows) ops.push(`0 g ${a.map(at).map((p, i) => `${X(p[0])} ${Y(p[1])} ${i ? 'l' : 'm'}`).join(' ')} f`);
      // titik tengah teks -> titik awal baris dasar
      const pt = size * k * MM * 1.35, half = s.w * k / 2, low = size * k * 0.48, [x, y] = at([s.x, s.y]);
      ops.push(s.rot ? `0 g BT /F1 ${f(pt)} Tf 0 1 -1 0 ${X(x + low)} ${Y(y + half)} Tm (${s.text}) Tj ET` : `0 g BT /F1 ${f(pt)} Tf ${X(x - half)} ${Y(y + low)} Td (${s.text}) Tj ET`);
    },
    text(x, y, s, size = 9) { ops.push(`0 g BT /F1 ${size} Tf ${X(x)} ${Y(y)} Td (${esc(s)}) Tj ET`); },
    label(x, y, s, size) { ops.push(`0 g BT /F1 ${f(size)} Tf ${X(x - [...String(s)].length * size * 0.5 / MM / 2)} ${Y(y)} Td (${esc(s)}) Tj ET`); },
    clip(x, y, w, h) { ops.push(`q ${X(x)} ${Y(y + h)} ${f(w * MM)} ${f(h * MM)} re W n`); },
    unclip() { ops.push('Q'); },
    image(x, y, w, h) { ops.push(`q ${f(w * MM)} 0 0 ${f(h * MM)} ${X(x)} ${Y(y + h)} cm /Im Do Q`); },
    content() { return ops.join('\n'); },
  };
}

const A4 = { w: 210, h: 297, m: 10, overlap: 10 };
export function tileCount(d) {
  const cw = A4.w - 2 * A4.m, ch = A4.h - 2 * A4.m - 14, sx = cw - A4.overlap, sy = ch - A4.overlap;
  const cols = Math.max(1, Math.ceil((d.width - A4.overlap) / sx)), rows = Math.max(1, Math.ceil((d.height - A4.overlap) / sy));
  return { cols, rows, total: cols * rows, cw, ch, sx, sy };
}

/** Pola skala 1:1 dipecah ke halaman A4 dengan tumpang tindih 10 mm. */
export function tiledPDF(d, name) {
  const { cols, rows, total, cw, ch, sx, sy } = tileCount(d);
  if (total > 200) throw new Error(`Butuh ${total} halaman A4. Gunakan PDF 1:1 di plotter.`);
  const pages = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const g = pen(A4.h), m = A4.m;
    const mv = l => l.map(([x, y]) => [x - col * sx + m, y - row * sy + m]);
    g.clip(m, m, cw, ch);
    d.crease.forEach(l => g.line(mv(l), 'crease'));
    d.cut.forEach(l => g.line(mv(l), 'cut'));
    g.unclip();
    g.line([[m, m], [m + cw, m], [m + cw, m + ch], [m, m + ch], [m, m]]);
    // tanda batas tumpang tindih
    if (col < cols - 1) g.line([[m + sx, m - 4], [m + sx, m]]);
    if (row < rows - 1) g.line([[m - 4, m + sy], [m, m + sy]]);
    const by = A4.h - 12;
    g.text(m, by, `${name} - baris ${row + 1}/${rows}, kolom ${col + 1}/${cols} - cetak skala 100%`);
    g.line([[m, by + 5], [m + 100, by + 5]]);
    g.line([[m, by + 3], [m, by + 7]]);
    g.line([[m + 100, by + 3], [m + 100, by + 7]]);
    g.text(m + 103, by + 6, 'garis ini harus 100 mm', 8);
    pages.push({ w: A4.w, h: A4.h, content: g.content() });
  }
  return makePDF(pages);
}

/** Lembar gambar kerja A4 landscape. drawing boleh null (casing). */
export function sheetPDF({ title, project, company, date, rows, drawing, image }) {
  const W = 297, H = 210, g = pen(H);
  g.line([[8, 8], [W - 8, 8], [W - 8, H - 8], [8, H - 8], [8, 8]]);
  g.line([[8, 26], [W - 8, 26]]);
  g.line([[200, 26], [200, H - 8]]);
  g.text(12, 17, project || 'Tanpa nama', 16);
  g.text(12, 23, title, 9);
  g.text(204, 16, company || '-', 10);
  g.text(204, 23, `Tanggal: ${date}`, 9);
  let y = 33;
  for (const [k, v] of rows) {
    if (y > H - 20) { g.text(204, y, '... lihat daftar CSV', 7); break; }
    g.text(204, y, k, 7);
    g.text(204, y + 3.4, v, 9);
    y += 8;
  }
  // gambar 3D di atas, pola di bawah
  const imgH = drawing ? 78 : 165;
  if (image) {
    const s = Math.min(184 / image.pxW, imgH / image.pxH);
    g.image(12 + (184 - image.pxW * s) / 2, 30, image.pxW * s, image.pxH * s);
  }
  if (drawing) {
    const boxY = 112, bw = 172, bh = 74, s = Math.min(bw / drawing.width, bh / drawing.height);
    const ox = 20 + (bw - drawing.width * s) / 2, oy = boxY + (bh - drawing.height * s) / 2;
    const mv = l => l.map(([x, y]) => [ox + x * s, oy + y * s]);
    drawing.crease.forEach(l => g.line(mv(l), 'crease'));
    drawing.cut.forEach(l => g.line(mv(l), 'cut'));
    const w = drawing.width * s, h = drawing.height * s;
    g.line([[ox, oy + h + 4], [ox + w, oy + h + 4]]);
    g.text(ox + w / 2 - 8, oy + h + 8, `${r(drawing.width)} mm`, 8);
    g.line([[ox - 4, oy], [ox - 4, oy + h]]);
    g.text(10, oy - 2, `tinggi ${r(drawing.height)} mm`, 8);
    g.text(12, H - 11, 'Merah: potong. Biru putus-putus: lipat / batas lembaran. Gambar pola tidak berskala 1:1.', 7);
  }
  g.text(204, H - 11, 'Dibuat dengan BoxStudio - PT Visi Rekayasa Nusantara', 7);
  return makePDF([{ w: W, h: H, content: g.content(), image }]);
}

const SCALES = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50];
/** Gambar dimensi A3: pola dengan ukuran tiap panel, flap, dan lubang. dimsFor(size) menghitung dimensi. */
export function dimensionPDF({ d, dimsFor, title, project, company, date, rows, image, texts, legend = 'Merah: potong. Biru putus-putus: lipat.' }) {
  const W = 420, H = 297, m = 10, block = 44, g = pen(H);
  const area = { x: m + 4, y: m + 4, w: W - 2 * m - 8, h: H - 2 * m - block - 8 };
  // skala bulat terbesar yang memuat pola beserta dimensinya; angka tetap 2,6 mm di kertas
  let n, dims, size, e;
  for (n of SCALES) {
    size = 2.6 * n;
    dims = dimsFor(size); e = extent(d, dims, size);
    for (const q of texts?.(size) ?? []) e.y1 = Math.max(e.y1, q.y + size);
    if ((e.x1 - e.x0) / n <= area.w && (e.y1 - e.y0) / n <= area.h) break;
  }
  const place = { s: 1 / n, x: area.x + (area.w - (e.x1 - e.x0) / n) / 2 - e.x0 / n, y: area.y + (area.h - (e.y1 - e.y0) / n) / 2 - e.y0 / n };
  const mv = l => l.map(([x, y]) => [place.x + x / n, place.y + y / n]);
  d.crease.forEach(l => g.line(mv(l), 'crease'));
  d.cut.forEach(l => g.line(mv(l), 'cut'));
  for (const l of d.frame ?? []) g.line(mv(l));
  for (const q of dims) g.dim(q, size, place);
  for (const q of texts?.(size) ?? []) g.label(place.x + q.x / n, place.y + q.y / n, q.text, size / n * MM * 1.35);
  // kepala gambar
  const y = H - m - block, x1 = 74, x2 = 180;
  g.line([[m, m], [W - m, m], [W - m, H - m], [m, H - m], [m, m]]);
  g.line([[m, y], [W - m, y]]);
  for (const x of [x1, x2]) g.line([[x, y], [x, H - m]]);
  if (image) {
    const s = Math.min((x1 - m - 4) / image.pxW, (block - 4) / image.pxH);
    g.image(m + (x1 - m - image.pxW * s) / 2, y + (block - image.pxH * s) / 2, image.pxW * s, image.pxH * s);
  }
  g.text(x1 + 4, y + 9, project || 'Tanpa nama', 15);
  g.text(x1 + 4, y + 16, title, 10);
  g.text(x1 + 4, y + 23, company || '-', 9);
  g.text(x1 + 4, y + 31, `Skala 1:${String(n).replace('.', ',')} (A3)    Satuan: mm    Tanggal: ${date}`, 9);
  g.text(x1 + 4, y + 39, legend, 8);
  const columns = Math.max(2, Math.min(3, Math.ceil(rows.length / 5))), wide = 224 / columns;
  rows.slice(0, 15).forEach(([k, v], i) => {
    const x = x2 + 4 + Math.floor(i / 5) * wide, ry = y + 8 + (i % 5) * 7.6;
    g.text(x, ry, k, 8);
    g.text(x + (columns > 2 ? 34 : 40), ry, v, columns > 2 ? 8 : 9);
  });
  return makePDF([{ w: W, h: H, content: g.content(), image }]);
}

/** PDF cetak: halaman 1 artwork (dengan bleed), halaman 2 garis potong/lipat pada posisi yang sama. */
export function printPDF(d, image, margin, name) {
  const W = d.width + 2 * margin, H = d.height + 2 * margin;
  if (Math.max(W, H) > 5000) throw new Error('Pola terlalu besar untuk PDF cetak');
  const a = pen(H);
  a.image(0, 0, W, H);
  const b = pen(H), mv = l => l.map(([x, y]) => [x + margin, y + margin]);
  d.crease.forEach(l => b.line(mv(l), 'crease'));
  d.cut.forEach(l => b.line(mv(l), 'cut'));
  b.text(2, H - 2, `${name} - garis potong dan lipat, skala 1:1`, 7);
  return makePDF([{ w: W, h: H, content: a.content(), image }, { w: W, h: H, content: b.content() }]);
}

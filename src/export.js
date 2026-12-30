import { shape } from './dims.js';

const f = n => +n.toFixed(3);

export function toSVG(d) {
  const line = (l, color, dash) => `<polyline fill="none" stroke="${color}" stroke-width="0.35"${dash ? ' stroke-dasharray="4 2"' : ''} points="${l.map(p => p.map(f).join(',')).join(' ')}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(d.width)}mm" height="${f(d.height)}mm" viewBox="0 0 ${f(d.width)} ${f(d.height)}">
<g id="CREASE">${d.crease.map(l => line(l, '#0057d9', true)).join('')}</g>
<g id="CUT">${d.cut.map(l => line(l, '#e00000')).join('')}</g>
</svg>`;
}

/** DXF R12, layer CUT (merah) dan CREASE (biru). Sumbu Y dibalik ke konvensi CAD.
 * Dengan dims, ditambah layer DIMENSI (garis, panah, angka) yang bisa dimatikan sebelum memotong. */
export function toDXF(d, dims = [], size = 5, texts = []) {
  const out = [0, 'SECTION', 2, 'ENTITIES'];
  const add = (lines, layer, color) => {
    for (const l of lines) for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      out.push(0, 'LINE', 8, layer, 62, color, 10, f(a[0]), 20, f(d.height - a[1]), 11, f(b[0]), 21, f(d.height - b[1]));
    }
  };
  add(d.cut, 'CUT', 1);
  add(d.crease, 'CREASE', 5);
  add(d.frame ?? [], 'LEMBAR', 8);
  const pt = (code, [x, y]) => [code, f(x), code + 10, f(d.height - y)];
  for (const q of dims) {
    const s = shape(q, size);
    add(s.lines, 'DIMENSI', 7);
    for (const [a, b, c] of s.arrows) out.push(0, 'SOLID', 8, 'DIMENSI', 62, 7, ...pt(10, a), ...pt(11, b), ...pt(12, c), ...pt(13, c));
    out.push(0, 'TEXT', 8, 'DIMENSI', 62, 7, ...pt(10, [s.x, s.y]), 40, f(size), 1, s.text, 50, s.rot, 72, 1, ...pt(11, [s.x, s.y]), 73, 2);
  }
  for (const q of texts) out.push(0, 'TEXT', 8, 'DIMENSI', 62, 7, ...pt(10, [q.x, q.y]), 40, f(size), 1, q.text, 72, 1, ...pt(11, [q.x, q.y]), 73, 2);
  out.push(0, 'ENDSEC', 0, 'EOF');
  return out.join('\n') + '\n';
}

/** PDF vektor skala 1:1, satu halaman seukuran pola + margin 10 mm. */
export function toPDF(d) {
  const k = 72 / 25.4, m = 10;
  const W = (d.width + 2 * m) * k, H = (d.height + 2 * m) * k;
  // PDF membatasi halaman 14400 pt; di atas itu pakai UserUnit.
  const u = Math.max(1, Math.ceil(Math.max(W, H) / 14400));
  const s = k / u;
  const path = l => l.map((p, i) => `${f((p[0] + m) * s)} ${f((d.height - p[1] + m) * s)} ${i ? 'l' : 'm'}`).join(' ') + ' S';
  const body = [`${f(0.3 * s)} w`, `0 0.34 0.85 RG [${f(4 * s)} ${f(2 * s)}] 0 d`, ...d.crease.map(path),
    '0.88 0 0 RG [] 0 d', ...d.cut.map(path)].join('\n');
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(W / u)} ${f(H / u)}] /UserUnit ${u} /Contents 4 0 R >>`,
    `<< /Length ${body.length} >>\nstream\n${body}\nendstream`];
  let pdf = '%PDF-1.6\n';
  const off = objs.map((o, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const x = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}`;
  return pdf + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
}

export function toCSV(c) {
  const rows = [['Potongan', 'Panjang (mm)', 'Lebar (mm)', 'Jumlah']];
  for (const p of c.panels) rows.push([p.name, +p.w.toFixed(1), +p.h.toFixed(1), p.qty]);
  for (const b of c.foams) rows.push([`${b.name}, tebal ${+b.size[2].toFixed(1)}`, +b.size[0].toFixed(1), +b.size[1].toFixed(1), 1]);
  for (const [k, v] of Object.entries(c.hardware)) rows.push([k, '', '', v]);
  return rows.map(q => q.map(v => `"${v}"`).join(',')).join('\r\n');
}

export function toSTL(mesh) {
  const { vertProperties: v, triVerts: t, numProp: n } = mesh;
  const count = t.length / 3, buf = new ArrayBuffer(84 + count * 50), dv = new DataView(buf);
  dv.setUint32(80, count, true);
  for (let i = 0; i < count; i++) {
    const p = [0, 1, 2].map(j => [0, 1, 2].map(a => v[t[i * 3 + j] * n + a]));
    const a = p[1].map((q, j) => q - p[0][j]), b = p[2].map((q, j) => q - p[0][j]);
    const nr = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const len = Math.hypot(...nr) || 1;
    [...nr.map(q => q / len), ...p.flat()].forEach((q, j) => dv.setFloat32(84 + i * 50 + j * 4, q, true));
  }
  return buf;
}

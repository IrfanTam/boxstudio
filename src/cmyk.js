// PDF desain dalam CMYK: warna sisi, bentuk, dan teks tetap vektor (bisa diedit);
// gambar menjadi objek terpisah. Halaman 2 berisi garis potong dan lipat.
import { bytes, covers } from './winansi.js';
import { BLEED, center, image, paintItem, shapePoints, lineWidth, lineStart, fontOf } from './design.js';

const MM = 72 / 25.4;
const n = v => +v.toFixed(3);
export function cmyk(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const k = 1 - Math.max(r, g, b);
  return k >= 1 ? [0, 0, 0, 1] : [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k];
}
const fillColor = hex => `${cmyk(hex).map(n).join(' ')} k`;
const strokeColor = hex => `${cmyk(hex).map(n).join(' ')} K`;
const path = pts => `${pts.map(([x, y], i) => `${n(x)} ${n(y)} ${i ? 'l' : 'm'}`).join(' ')} h`;
const ccw = pts => (pts.reduce((a, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return a + x * v - u * y; }, 0) < 0 ? [...pts].reverse() : pts);

// bidang potong untuk elemen: semua sisi pola ditambah bleed di sekelilingnya
function clipPath(panels) {
  const parts = [];
  for (const p of panels) {
    parts.push(path(ccw(p.pts)));
    p.pts.forEach(([x, y], i) => {
      const [u, v] = p.pts[(i + 1) % p.pts.length], len = Math.hypot(u - x, v - y);
      if (len < 0.01) return;
      const dx = (u - x) / len * BLEED, dy = (v - y) / len * BLEED;
      parts.push(path(ccw([[x - dx - dy, y - dy + dx], [u + dx - dy, v + dy + dx], [u + dx + dy, v + dy - dx], [x - dx + dy, y - dy - dx]])));
    });
  }
  return `${parts.join(' ')} W n`;
}

const FONTS = {
  // urutan: biasa, tebal, miring, tebal miring
  'sans-serif': ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'], serif: ['Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic'], monospace: ['Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique'],
};
const FONT_NAMES = Object.values(FONTS).flat();

const pdfText = s => s.replace(/[\\()]/g, '\\$&');
const deflate = async data => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

/** Piksel RGBA -> CMYK + lapisan transparansi. */
async function pixels(it) {
  const text = it.type === 'text', img = text ? null : image(it.src);
  await img?.decode();
  // simbol, QR, dan barcode perlu tepi yang tajam
  const scale = Math.min((text || it.src.startsWith('data:image/svg') ? 900 : 300) / 25.4, 3000 / Math.max(it.w, it.h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(it.w * scale)); c.height = Math.max(1, Math.round(it.h * scale));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (text) {
    ctx.scale(c.width / it.w, c.height / it.h);
    paintItem(ctx, { ...it, rot: 0, opacity: 1, clip: false, panel: 0, u: 0.5, v: 0.5 }, [{ box: { x: 0, y: 0, w: it.w, h: it.h } }]);
  } else ctx.drawImage(img, 0, 0, c.width, c.height);
  const src = ctx.getImageData(0, 0, c.width, c.height).data, count = c.width * c.height;
  const color = new Uint8Array(count * 4), alpha = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const r = src[4 * i] / 255, g = src[4 * i + 1] / 255, b = src[4 * i + 2] / 255, k = 1 - Math.max(r, g, b), d = 1 - k || 1;
    color[4 * i] = Math.round((1 - r - k) / d * 255);
    color[4 * i + 1] = Math.round((1 - g - k) / d * 255);
    color[4 * i + 2] = Math.round((1 - b - k) / d * 255);
    color[4 * i + 3] = Math.round(k * 255);
    if (k >= 1) color.fill(0, 4 * i, 4 * i + 3);
    alpha[i] = src[4 * i + 3];
  }
  return { w: c.width, h: c.height, color: await deflate(color), alpha: await deflate(alpha) };
}

export async function cmykPDF(d, design, panels, name) {
  const margin = BLEED + 5, W = d.width + 2 * margin, H = d.height + 2 * margin;
  if (Math.max(W, H) > 5000) throw new Error('Pola terlalu besar untuk PDF cetak');
  const objs = [null, null];
  const add = o => objs.push(o);
  const fonts = FONT_NAMES.map((f, i) => `/F${i} ${add(`<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`)} 0 R`).join(' ');
  const measure = document.createElement('canvas').getContext('2d');
  const images = [];
  // koordinat: mm, titik (0,0) di kiri atas pola
  const base = `${n(MM)} 0 0 ${n(-MM)} ${n(margin * MM)} ${n((H - margin) * MM)} cm`;
  const color = i => design.faces[i] ?? design.bg;
  const art = ['q', base, `1 j ${BLEED * 2} w`, ...panels.map((p, i) => `${strokeColor(color(i))} ${path(p.pts)} S`),
    '0.3 w', ...panels.map((p, i) => `${strokeColor(color(i))} ${fillColor(color(i))} ${path(p.pts)} B`),
    '0 j', clipPath(panels)];
  const alphas = [1];
  for (const it of design.items) {
    if (it.hidden) continue;
    // huruf yang tidak ada di font PDF bawaan dicetak sebagai gambar tajam, bukan diganti tanda tanya
    const drawn = it.type === 'text' && !covers(it.text.replaceAll('\n', ''));
    const [x, y] = center(it, panels), a = it.rot * Math.PI / 180, w = it.w + (drawn ? it.size : 0), h = it.h + (drawn ? it.size : 0);
    art.push('q');
    if (it.clip && panels[it.panel]) art.push(`${path(panels[it.panel].pts)} W n`);
    if (it.opacity < 1) { if (!alphas.includes(it.opacity)) alphas.push(it.opacity); art.push(`/G${alphas.indexOf(it.opacity)} gs`); }
    art.push(`${n(Math.cos(a))} ${n(Math.sin(a))} ${n(-Math.sin(a))} ${n(Math.cos(a))} ${n(x)} ${n(y)} cm`);
    if (it.type !== 'text' && (it.flipX || it.flipY)) art.push(`${it.flipX ? -1 : 1} 0 0 ${it.flipY ? -1 : 1} 0 0 cm`);
    if (it.type === 'image' || drawn) {
      const p = await pixels({ ...it, w, h });
      const stream = (space, data, extra = '') => [`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /${space} /BitsPerComponent 8 /Filter /FlateDecode${extra} /Length ${data.length} >>\nstream\n`, data, '\nendstream'];
      const mask = add(stream('DeviceGray', p.alpha));
      images.push(add(stream('DeviceCMYK', p.color, ` /SMask ${mask} 0 R`)));
      art.push(`${n(w)} 0 0 ${n(-h)} ${n(-w / 2)} ${n(h / 2)} cm /Im${images.length - 1} Do`);
    } else if (it.type === 'text') {
      const font = (FONTS[it.font] ?? FONTS['sans-serif'])[(it.bold ? 1 : 0) + (it.italic ? 2 : 0)];
      measure.font = fontOf(it);
      const lines = it.text.split('\n');
      const widths = lines.map(l => lineWidth(measure, l, it)), widest = Math.max(...widths);
      art.push(fillColor(it.fill));
      lines.forEach((line, i) => {
        const tx = lineStart(it, widths[i], widest) * it.size / 100;
        const ty = (i - (lines.length - 1) / 2) * it.size * 1.2 + it.size * 0.35;
        art.push(`BT /F${FONT_NAMES.indexOf(font)} ${n(it.size)} Tf ${n(it.spacing ?? 0)} Tc 1 0 0 -1 ${n(tx)} ${n(ty)} Tm (${pdfText(line)}) Tj ET`);
      });
    } else {
      if (it.type === 'ellipse') {
        const rx = w / 2, ry = h / 2, cx = rx * 0.5523, cy = ry * 0.5523;
        art.push(`${n(rx)} 0 m ${n(rx)} ${n(cy)} ${n(cx)} ${n(ry)} 0 ${n(ry)} c ${n(-cx)} ${n(ry)} ${n(-rx)} ${n(cy)} ${n(-rx)} 0 c ${n(-rx)} ${n(-cy)} ${n(-cx)} ${n(-ry)} 0 ${n(-ry)} c ${n(cx)} ${n(-ry)} ${n(rx)} ${n(-cy)} ${n(rx)} 0 c h`);
      } else art.push(path(shapePoints(it)));
      const stroked = it.strokeW > 0, filled = !it.noFill;
      if (stroked) art.push(`${n(it.strokeW)} w ${strokeColor(it.stroke)}`);
      if (filled) art.push(fillColor(it.fill));
      art.push(filled && stroked ? 'B' : filled ? 'f' : stroked ? 'S' : 'n');
    }
    art.push('Q');
  }
  art.push('Q');
  const open = l => l.map(([x, y], i) => `${n(x)} ${n(y)} ${i ? 'l' : 'm'}`).join(' ') + ' S';
  const lines = ['q', base, '0.25 w', '1 0.6 0 0 K [3 1.5] 0 d', ...d.crease.map(open), '0 1 1 0 K [] 0 d', ...d.cut.map(open), 'Q',
    `0 0 0 1 k BT /F0 7 Tf ${n(2 * MM)} ${n(2 * MM)} Td (${pdfText(`${name} - garis potong dan lipat, skala 1:1`)}) Tj ET`];
  const states = alphas.map((v, i) => `/G${i} << /Type /ExtGState /ca ${n(v)} /CA ${n(v)} >>`).join(' ');
  const xobj = images.map((id, i) => `/Im${i} ${id} 0 R`).join(' ');
  const kids = [art, lines].map(ops => {
    const body = bytes(ops.join('\n'));
    const content = add([`<< /Length ${body.length} >>\nstream\n`, body, '\nendstream']);
    return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W * MM)} ${n(H * MM)}] /Resources << /Font << ${fonts} >> /XObject << ${xobj} >> /ExtGState << ${states} >> >> /Contents ${content} 0 R >>`);
  });
  objs[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[1] = `<< /Type /Pages /Kids [${kids.map(k => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  const chunks = [];
  let len = 0;
  const push = x => { const b = typeof x === 'string' ? bytes(x) : x; chunks.push(b); len += b.length; };
  push('%PDF-1.4\n');
  const off = objs.map((o, i) => { const at = len; push(`${i + 1} 0 obj\n`); [o].flat().forEach(push); push('\nendobj\n'); return at; });
  const xref = len;
  push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}`);
  push(`trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len);
  chunks.reduce((at, b) => (out.set(b, at), at + b.length), 0);
  return out;
}

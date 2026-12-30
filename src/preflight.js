// Cek sebelum cetak: teks/gambar dekat garis potong atau lipat, gambar pecah, teks terlalu kecil.
import { center, image } from './design.js';
import { shifted } from './color.js';
import { inside } from './fold.js';
import { SAFE } from './extras.js';

/** Apakah ruas a-b menyentuh kotak (-hw..hw, -hh..hh)? (Liang-Barsky) */
export function hits([x0, y0], [x1, y1], hw, hh) {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dy = y1 - y0;
  for (const [p, q] of [[-dx, x0 + hw], [dx, hw - x0], [-dy, y0 + hh], [dy, hh - y0]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

const label = it => (it.type === 'text' ? `Teks "${it.text.split('\n')[0].slice(0, 24)}"` : it.src.startsWith('data:image/svg') ? 'Simbol/QR' : 'Gambar');

export function preflight(design, panels, d) {
  const out = [];
  design.items.forEach(it => {
    // kotak dan lingkaran sering sengaja menyeberang garis, jadi tidak dicek
    if (it.hidden || (it.type !== 'text' && it.type !== 'image')) return;
    const c = center(it, panels), a = it.rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const local = ([x, y]) => [(x - c[0]) * cos + (y - c[1]) * sin, (y - c[1]) * cos - (x - c[0]) * sin];
    const hw = it.w / 2, hh = (it.type === 'text' ? it.h * 0.85 : it.h) / 2;
    const near = (lines, m) => lines.some(l => l.some((p, i) => i && hits(local(l[i - 1]), local(p), hw + m, hh + m)));
    const name = label(it);
    // gambar yang sengaja dipotong di tepi sisi memang menyentuh garis
    if (!(it.clip && it.type === 'image')) {
      if (near(d.cut, 0)) out.push(`${name} terkena garis potong.`);
      else if (near(d.crease, 0)) out.push(`${name} terkena garis lipat.`);
      else if (!panels.some(p => inside(c, p.pts))) out.push(`${name} berada di luar pola.`);
      else if (near([...d.cut, ...d.crease], SAFE - 0.01)) out.push(`${name} kurang dari ${SAFE} mm dari garis potong/lipat.`);
    }
    if (it.type === 'image' && !it.src.startsWith('data:image/svg')) {
      const img = image(it.src), dpi = img.naturalWidth && Math.min(img.naturalWidth / it.w, img.naturalHeight / it.h) * 25.4;
      if (dpi && dpi < 150) out.push(`${name} bisa pecah: hanya ${Math.round(dpi)} dpi (minimal 150). Kecilkan atau pakai gambar lebih besar.`);
    }
    if (it.type === 'text' && it.size < 2) out.push(`${name} terlalu kecil untuk terbaca (tinggi ${it.size} mm).`);
  });
  const used = [design.bg, ...Object.values(design.faces ?? {})];
  for (const it of design.items) if (!it.hidden && it.type !== 'image') { if (!it.noFill) used.push(it.fill); if (it.strokeW > 0) used.push(it.stroke); }
  for (const hex of new Set(used)) {
    const ink = hex && shifted(hex);
    if (ink) out.push(`Warna ${hex} terlalu cerah untuk tinta cetak, hasilnya kira-kira ${ink}.`);
  }
  return out;
}

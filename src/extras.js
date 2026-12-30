// Label sisi, area aman, simbol kemasan, dan QR code.
import { Vector3, Matrix4, Euler } from 'three';
import QRCode from 'qrcode';
import { foldMatrices, isLying } from './fold.js';

export const SAFE = 3;

/** Nama sisi tiap panel berdasarkan arah hadapnya setelah dilipat. */
export function panelNames(panels, type) {
  const m = foldMatrices(panels, 1);
  const turn = new Matrix4().makeRotationFromEuler(new Euler(Math.PI / 2, Math.PI, 0, 'YXZ')), flat = new Euler(-Math.PI / 2, 0, 0);
  const rootOf = i => (panels[i].parent === null ? i : rootOf(panels[i].parent));
  const roots = [...new Set(panels.map((_, i) => rootOf(i)))];
  const lidRoot = type === 'tray' || type === 'rigid' ? roots.reduce((a, b) => (panels[a].box.x > panels[b].box.x ? a : b)) : -1;
  const biggest = Math.max(...panels.map(p => p.area));
  return panels.map((p, i) => {
    const lid = rootOf(i) === lidRoot;
    const n = new Vector3(0, 0, 1).transformDirection(m[i]);
    // tutup box dipasang terbalik di atas alas
    if (lid || (type === 'drawer' && !isLying(panels, i))) n.applyEuler(flat); else if (isLying(panels, i)) n.transformDirection(turn);
    const [x, y, z] = n.toArray(), ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    let name = ay >= ax && ay >= az ? (y > 0 ? 'Atas' : 'Bawah') : ax >= az ? (x > 0 ? 'Kanan' : 'Kiri') : z > 0 ? 'Depan' : 'Belakang';
    if (lid) name = `Tutup ${name.toLowerCase()}`;
    if (type === 'drawer') name = `${isLying(panels, i) ? 'Laci' : 'Selongsong'} ${name.toLowerCase()}`;
    if (type === 'rigid' && p.parent !== null && !p.wall) return 'Lidah';
    if (p.hinge?.vertical && !p.base && !p.glue) return name; // dinding, walau sempit
    if (p.links.length === 1 && p.area < biggest * 0.25 && Math.min(p.box.w, p.box.h) < 40) name = 'Lidah';
    return name;
  });
}

const svg = body => `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="94" height="94"/>${body}</svg>`)}`;
export const SYMBOLS = {
  'Mudah pecah': svg('<path d="M32 18h36l-4 20c-2 10-8 14-14 14s-12-4-14-14zM50 52v26M34 80h32M52 18l-8 14 10 6-6 14"/>'),
  'Sisi ini di atas': svg('<path d="M33 70V24M22 36l11-13 11 13M67 70V24M56 36l11-13 11 13M18 81h64"/>'),
  'Jangan kena air': svg('<path d="M14 46c4-20 20-28 36-28s32 8 36 28zM50 46v28c0 9-12 9-12 1M50 12v6M24 56l-4 10M76 56l4 10M66 60l-3 8"/>'),
  'Daur ulang': svg('<path d="M40 30l8-13q3-4 6 0l10 17M70 45l10 18q2 7-5 8H62M42 71H24q-7-1-5-8l10-17M58 33l7 2 2-8M68 64l-7 7 7 7M22 49l7-3 3 8"/>'),
};

export async function qrImage(text) {
  const s = await QRCode.toString(text, { type: 'svg', margin: 2, width: 512, errorCorrectionLevel: 'M' });
  return `data:image/svg+xml;base64,${btoa(s)}`;
}

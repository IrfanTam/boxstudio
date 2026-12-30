// Barcode EAN-13 sebagai gambar SVG.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const flip = s => s.replace(/[01]/g, c => (c === '0' ? '1' : '0'));
const code = { L: d => L[d], R: d => flip(L[d]), G: d => [...flip(L[d])].reverse().join('') };

/** Digit pemeriksa untuk 12 angka pertama. */
export const checkDigit = s => (10 - [...s.slice(0, 12)].reduce((a, c, i) => a + +c * (i % 2 ? 3 : 1), 0) % 10) % 10;
/** Lengkapi 12 angka menjadi 13; null bila bukan EAN-13 yang benar. */
export function ean13(text) {
  const s = text.replace(/[\s-]/g, '');
  if (!/^\d{12,13}$/.test(s)) return null;
  const full = s.slice(0, 12) + checkDigit(s);
  return s.length === 12 || s === full ? full : null;
}
export const bars = s => `101${[...s.slice(1, 7)].map((c, i) => code[PARITY[+s[0]][i]](+c)).join('')}01010${[...s.slice(7)].map(c => code.R(+c)).join('')}101`;

/** Ukuran nominal cetak EAN-13, termasuk ruang kosong di kiri dan kanan. */
export const EAN_SIZE = { w: 37.29, h: 25.93 };
export function barcodeImage(s) {
  const long = i => i < 3 || i > 91 || (i > 44 && i < 50);
  const rects = [...bars(s)].map((b, i) => (b === '1' ? `<rect x="${11 + i}" y="2" width="1" height="${long(i) ? 69 : 64}"/>` : '')).join('');
  const text = (t, x, w) => `<text x="${x}" y="76" textLength="${w}" font-family="Arial,Helvetica,sans-serif" font-size="10">${t}</text>`;
  return `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="1130" height="786" viewBox="0 0 113 78.6"><rect width="113" height="78.6" fill="#fff"/>${rects}${text(s[0], 2, 6)}${text(s.slice(1, 7), 16, 38)}${text(s.slice(7), 62, 38)}</svg>`)}`;
}

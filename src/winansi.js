// Teks di PDF memakai kode WinAnsi. Tanda baca seperti – • “ ” … punya kode sendiri di sana.
const EXTRA = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const PLAIN = { '≥': '>=', '≤': '<=', '≠': '!=', '≈': '~', '−': '-', '→': '->', '←': '<-', '✓': 'v', '\u2009': ' ', '\u202f': ' ' };
const code = ch => { const c = ch.charCodeAt(0), i = EXTRA.indexOf(ch); return i >= 0 ? 128 + i : c < 256 ? c : -1; };
/** Benar bila semua huruf bisa ditulis dengan font PDF bawaan. */
export const covers = s => [...s].every(ch => ch.length === 1 && code(ch) >= 0);
/** Tanda yang tidak ada di WinAnsi diganti padanan sederhananya. */
export const plain = s => [...s].map(ch => PLAIN[ch] ?? ch).join('');
export const bytes = s => Uint8Array.from(s, ch => { const c = ch.length === 1 ? code(ch) : -1; return c < 0 ? 63 : c; });

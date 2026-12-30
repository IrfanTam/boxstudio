// Data bahan: nama, tebal umum, massa jenis, dan rupa di pratinjau 3D.
// Tebal adalah nilai awal yang umum; sesuaikan dengan hasil sampel dari vendor.

/** waves: lapisan gelombang dari luar ke dalam [jarak antar gelombang (mm), bagian tebal]. */
export const MATERIALS = {
  carton: {
    e: { name: 'E-flute', out: '#c8a06a', back: '#b8945f', waves: [[3.4, 1]] },
    b: { name: 'B-flute', out: '#c8a06a', back: '#b8945f', waves: [[6.4, 1]] },
    c: { name: 'C-flute', out: '#c8a06a', back: '#b8945f', waves: [[7.8, 1]] },
    bc: { name: 'BC double wall', out: '#c8a06a', back: '#b8945f', waves: [[6.4, 3], [7.8, 4]] },
    board: { name: 'Karton tebal (greyboard)', out: '#ffffff', back: '#a39f95', side: '#aaa69c' },
    ivory: { name: 'Ivory', out: '#ffffff', back: '#f7f3e8', side: '#ece6d6' },
    duplex: { name: 'Duplex', out: '#ffffff', back: '#a8a59d', side: '#98958d' },
  },
  // massa jenis dalam kg/m³
  case: {
    multiplex: { name: 'Multiplex', density: 600 },
    akrilik: { name: 'Akrilik', density: 1190 },
  },
  // massa jenis dalam g/cm³
  enc: {
    pla: { name: 'PLA', density: 1.24, roughness: 0.5 },
    petg: { name: 'PETG', density: 1.27, roughness: 0.2 },
    abs: { name: 'ABS', density: 1.04, roughness: 0.9 },
  },
};

const flute = [['e', 'E-flute (1,5 mm)', 1.5], ['b', 'B-flute (3 mm)', 3], ['c', 'C-flute (4 mm)', 4], ['bc', 'BC double wall (7 mm)', 7]];
const thin = [['ivory', 'Ivory 310 gsm (0,4 mm)', 0.4], ['duplex', 'Duplex 400 gsm (0,5 mm)', 0.5], ['e', 'E-flute (1,5 mm)', 1.5]];
const board = [1.5, 2, 2.5, 3].map(t => ['board', `Karton tebal ${String(t).replace('.', ',')} mm`, t]);
const CASE = [['multiplex', 'Multiplex 9 mm', 9], ['multiplex', 'Multiplex 12 mm', 12], ['multiplex', 'Multiplex 15 mm', 15], ['akrilik', 'Akrilik 5 mm', 5]];
/** Pilihan bahan [id, label, tebal] untuk satu jenis desain. */
export const presets = (mode, type) => mode === 'case' ? CASE : type === 'rigid' ? board : ['rsc', 'hsc', 'fol', 'mailer', 'lock', 'carry'].includes(type) ? flute : thin;

/** Tebak bahan dari tebalnya, untuk proyek lama yang belum menyimpan nama bahan. */
export function guess(mode, { type, t }) {
  if (mode === 'enc') return 'pla';
  const list = presets(mode, type), exact = list.find(m => m[2] === t);
  if (exact || mode === 'case') return exact?.[0] ?? 'multiplex';
  return list.reduce((a, b) => (Math.abs(b[2] - t) < Math.abs(a[2] - t) ? b : a))[0];
}
/** Bahan yang tersimpan bila masih cocok dengan jenis desainnya, kalau tidak ditebak dari tebal. */
export const known = (mode, p, id) => (mode === 'enc' ? Object.hasOwn(MATERIALS.enc, id ?? '') : presets(mode, p.type).some(m => m[0] === id)) ? id : guess(mode, p);

/** Nama bahan untuk dokumen; tebal ditulis terpisah. */
export const materialName = (mode, p) => presets(mode, p.type).find(m => m[0] === p.mat && m[2] === p.t)?.[1].match(/^.* gsm/)?.[0] ?? MATERIALS[mode][p.mat].name;

/** Warna filamen. Bening hanya untuk PETG. */
export const COLORS = {
  biru: ['Biru', 0x3b82f6], oranye: ['Oranye', 0xf59e0b], putih: ['Putih', 0xf4f4f2], hitam: ['Hitam', 0x2b2d31], abu: ['Abu-abu', 0x8d949e],
  merah: ['Merah', 0xd93a34], hijau: ['Hijau', 0x2f9e5b], kuning: ['Kuning', 0xf6cf3a], bening: ['Bening', 0xdcebf2],
};
export const colorsFor = mat => Object.keys(COLORS).filter(k => k !== 'bening' || mat === 'petg');
export const knownColor = (mat, id, fallback) => colorsFor(mat).includes(id) ? id : fallback;

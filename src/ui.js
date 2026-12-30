import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import Module from 'manifold-3d';
import logo from './vrn.png';
import { findPanels, foldTree, foldMatrices, holesIn, isLying } from './fold.js';
import { emptyDesign, cleanDesign, artwork, image, BLEED, KRAFT } from './design.js';
import { createGizmo } from './gizmo.js';
import { createEditor } from './editor.js';
import { createHistory } from './history.js';
import * as projects from './projects.js';
import { cleanItems, problems, arrange, foamDrawing, foamEditor, NOTCHES } from './foam.js';
import wasmBinary from '../node_modules/manifold-3d/manifold.wasm';
import { r, snap, outerSize, panelSize, rsc, fol, tuck, hang, hsc, sleeve, tray, mailer, lock, lidHeight, hardCase, layoutDrawing } from './geometry.js';
import { carry, gable, drawer, rigid, rigidBoard, rigidParts, rigidSlab, WRAP } from './models.js';
import { toSVG, toDXF, toPDF, toCSV, toSTL } from './export.js';
import { enclosure, FACES } from './enclosure.js';
import { cost, rupiah, tiledPDF, tileCount, sheetPDF, printPDF, dimensionPDF } from './features.js';
import { cmykPDF } from './cmyk.js';
import { preflight } from './preflight.js';
import { chain, dimensions, rectDimensions, dimSize, mm } from './dims.js';
import { icon, fillIcons, toast } from './icons.js';
import { split, KINDS } from './split.js';
import { MATERIALS, COLORS, colorsFor, presets, guess, known, knownColor, materialName } from './materials.js';
import { sheetMaterials, sheetEdges, panelMesh, plastic, sample, foamBlock } from './looks.js';
import * as inner from './inner.js';
import { SHEETS, layoutSheet, sheetDrawing, sheetSize } from './sheet.js';
import * as ship from './logistics.js';

const $ = s => document.querySelector(s);
const MODELS = {
  rsc: { name: 'Kardus kirim (RSC 0201)', short: 'RSC', draw: rsc, grip: true, size: { L: 300, W: 200, H: 150, t: 3 } },
  fol: { name: 'Kardus tutup tumpuk penuh (0203)', short: 'Tutup tumpuk', draw: fol, grip: true, size: { L: 300, W: 200, H: 150, t: 3 } },
  hsc: { name: 'Kardus tanpa tutup atas (0200)', short: 'Tanpa tutup', draw: hsc, grip: true, size: { L: 300, W: 200, H: 150, t: 3 } },
  carry: { name: 'Box tentengan atas, dasar mengunci', short: 'Tentengan', draw: carry, size: { L: 280, W: 180, H: 200, t: 3 } },
  gable: { name: 'Box gable, atap jadi tentengan', short: 'Gable', draw: gable, size: { L: 200, W: 120, H: 110, t: 0.5 } },
  mailer: { name: 'Mailer kunci, tanpa lakban', short: 'Mailer', draw: mailer, size: { L: 250, W: 180, H: 50, t: 1.5 } },
  lock: { name: 'Dinding ganda, telinga pengunci', short: 'Kunci telinga', draw: lock, size: { L: 170, W: 110, H: 75, t: 1.5 } },
  snap: { name: 'Box dasar mengunci, tutup selip', short: 'Dasar kunci', draw: snap, size: { L: 120, W: 80, H: 160, t: 1.5 } },
  tuck: { name: 'Box produk (tuck end)', short: 'Tuck end', draw: tuck, size: { L: 60, W: 40, H: 120, t: 0.4 } },
  hang: { name: 'Box produk dengan gantungan rak', short: 'Gantungan', draw: hang, size: { L: 70, W: 30, H: 110, t: 0.4 } },
  tray: { name: 'Tutup-alas (box sepatu)', short: 'Tutup-alas', draw: tray, size: { L: 200, W: 120, H: 60, t: 0.5 } },
  drawer: { name: 'Box laci dan selongsong', short: 'Laci', draw: drawer, size: { L: 150, W: 100, H: 40, t: 0.5 } },
  rigid: { name: 'Rigid box, karton tebal dilapis kertas', short: 'Rigid box', draw: rigid, size: { L: 165, W: 85, H: 45, t: 2 } },
  sleeve: { name: 'Sleeve / selongsong', short: 'Sleeve', draw: sleeve, size: { L: 100, W: 150, H: 40, t: 0.4 } },
};
const ICONS = { carton: 'box', case: 'case', enc: 'chip' };
const state = {
  single: true, // satu proyek hanya satu jenis
  mode: 'carton',
  design: { bg: KRAFT, faces: {}, items: [] },
  inner: inner.emptyInner(),
  plan: ship.emptyPlan(),
  project: { name: 'Box 1', company: 'PT Visi Rekayasa Nusantara' },
  rab: {
    carton: { price: 8000, sheet: 23000, thick: 15000, wrap: 12000, board: 8000, busa: 2000000, sterofoam: 700000, qty: 100, waste: 10, other: 0 },
    case: { price: 180000, qty: 1, waste: 0, other: 250000 },
    enc: { price: 200000, qty: 1, waste: 10, other: 0 },
  },
  carton: { type: 'rsc', mat: 'b', L: 300, W: 200, H: 150, t: 3, grip: false, handle: 'lubang', lidH: 0 },
  case: { items: [], mat: 'multiplex', L: 350, W: 250, H: 100, foam: 25, t: 9, lid: 60, kerf: 3, sheetW: 2440, sheetH: 1220 },
  enc: { mat: 'pla', baseColor: 'biru', lidColor: 'oranye', L: 90, W: 60, H: 30, t: 2, gap: 0.3, boss: true, bossH: 5, bossD: 2.5, bossInset: 4,
    holes: [{ face: 'depan', shape: 'kotak', x: 25, y: 9, w: 10, h: 5 }, { face: 'kanan', shape: 'bulat', x: 30, y: 15, w: 8, h: 8 }] },
};
const FIELDS = {
  carton: [['L', 'Panjang dalam (mm)'], ['W', 'Lebar dalam (mm)'], ['H', 'Tinggi dalam (mm)'], ['t', 'Tebal bahan (mm)']],
  case: [['L', 'Panjang alat (mm)'], ['W', 'Lebar alat (mm)'], ['H', 'Tinggi alat (mm)'], ['foam', 'Tebal busa (mm)'], ['t', 'Tebal panel (mm)'], ['lid', 'Tinggi dalam tutup (mm)'], ['kerf', 'Lebar mata potong (mm)'], ['sheetW', 'Panjang lembaran (mm)'], ['sheetH', 'Lebar lembaran (mm)']],
  enc: [['L', 'Panjang dalam (mm)'], ['W', 'Lebar dalam (mm)'], ['H', 'Tinggi dalam (mm)'], ['t', 'Tebal dinding (mm)'], ['gap', 'Celah tutup (mm)'], ['boss', 'Dudukan PCB', 'check'], ['bossH', 'Tinggi dudukan (mm)'], ['bossD', 'Diameter lubang sekrup (mm)'], ['bossInset', 'Jarak dudukan ke dinding (mm)']],
};

// ---------- form ----------
function input(obj, key, label, kind) {
  const el = document.createElement('label');
  const unit = kind ? null : label.match(/ \((mm|%|Rp|kg|kN\/m)\)$/);
  el.textContent = unit ? label.slice(0, unit.index) : label;
  let c;
  if (Array.isArray(kind)) {
    c = document.createElement('select');
    for (const [v, t] of kind) c.add(new Option(t, v));
  } else {
    c = document.createElement('input');
    c.type = kind === 'check' ? 'checkbox' : kind === 'text' ? 'text' : 'number';
    if (c.type === 'number') { c.step = 'any'; c.min = 0; }
  }
  if (kind === 'check') c.checked = obj[key]; else c.value = obj[key];
  if (c.type === 'number') c.onchange = () => { if (c.value === '') c.value = obj[key]; };
  // Enter menutup kolom, supaya pintasan papan ketik langsung bisa dipakai
  c.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); c.blur(); } };
  c.oninput = () => {
    if (c.type === 'number' && c.value === '') return; // sedang diketik ulang
    obj[key] = kind === 'check' ? c.checked : Array.isArray(kind) || kind === 'text' ? c.value : c.value === '' ? NaN : +c.value;
    if (key === 't') syncPreset();
    if (obj.shape === 'bulat' && key === 'w') obj.h = obj.w;
    if ('depth' in obj && ['w', 'h', 'depth'].includes(key) && !(obj[key] > 0)) return;
    update();
  };
  if (unit) {
    const wrap = document.createElement('span'), u = document.createElement('span');
    wrap.className = 'unit'; u.textContent = unit[1];
    wrap.append(c, u);
    el.append(wrap);
  } else el.append(c);
  return el;
}
function section(title, ...kids) {
  const d = document.createElement('details'), s = document.createElement('summary');
  s.textContent = title;
  d.open = !closed.has(title);
  d.ontoggle = () => closed[d.open ? 'delete' : 'add'](title);
  d.append(s, ...kids);
  return d;
}
/** Daftar alat yang duduk di dalam busa atau dudukan. */
const toolFields = (items, depth = true) => items.map((item, i) => {
  const box = document.createElement('div');
  box.className = 'hole';
  box.append(input(item, 'name', `Nama alat ${i + 1}`, 'text'), input(item, 'w', item.shape === 'bulat' ? 'Diameter (mm)' : 'Panjang (mm)'));
  if (item.shape === 'kotak') box.append(input(item, 'h', 'Lebar (mm)'));
  if (depth) box.append(input(item, 'depth', 'Kedalaman (mm)'));
  item.notch ??= '';
  box.append(chooser(item, 'notch', 'Takik jari', NOTCHES, () => { item.notchD ??= 24; }));
  if (item.notch) box.append(input(item, 'notchD', 'Diameter takik (mm)'));
  box.append(button('Hapus', () => { items.splice(i, 1); buildForm(); update(); }));
  return box;
});
/** Pilihan yang menyusun ulang form setelah diganti. */
function chooser(obj, key, label, kind, after) {
  const el = input(obj, key, label, kind), c = el.querySelector('input,select');
  c.oninput = null;
  c.onchange = () => { obj[key] = kind === 'check' ? c.checked : c.value; after?.(); buildForm(); update(); };
  return el;
}
/** Isi dus: pengisi (sekat, dudukan, busa, styrofoam) dan box kecil. */
function innerFields(p) {
  const q = state.inner, out = [];
  out.push(chooser(q, 'fill', 'Pengisi', Object.entries(inner.FILLS), () => { q.fillH = 0; q.pad = 0; inner.fitInner(q, p); boxView = q.fill === 'tanpa' ? 'pola' : 'isi'; }));
  if (q.fill === 'sekat') out.push(input(q, 'cols', 'Ruang memanjang'), input(q, 'rows', 'Ruang melebar'));
  if (q.fill !== 'tanpa') out.push(input(q, 'fillH', { sekat: 'Tinggi sekat (mm)', dudukan: 'Tinggi dudukan (mm)' }[q.fill] ?? 'Tebal balok (mm)'));
  if (inner.isFoam(q)) out.push(input(q, 'pad', 'Lembar penutup atas (mm)'));
  if (inner.isFoam(q) || q.fill === 'dudukan') out.push(...toolFields(q.items, q.fill !== 'dudukan'));
  out.push(chooser(q, 'kit', 'Box kecil (kabel, aksesori)', 'check', () => { inner.fitInner(q, p); boxView = q.kit ? 'kit' : boxView === 'kit' ? 'pola' : boxView; }));
  if (q.kit) out.push(chooser(q, 'kitPos', 'Letak box kecil', Object.entries(inner.PLACES), () => { q.kitL = q.kitW = q.kitH = q.fillH = 0; inner.fitInner(q, p); }), input(q, 'kitType', 'Model box kecil', Object.entries(inner.KITS)), input(q, 'kitL', 'Panjang luar (mm)'), input(q, 'kitW', 'Lebar luar (mm)'), input(q, 'kitH', 'Tinggi luar (mm)'),
    button('Desain box kecil sebagai proyek sendiri', openKit));
  if (q.kit || q.fill === 'sekat' || q.fill === 'dudukan') out.push(input(q, 't', 'Tebal karton isi (mm)'));
  return out;
}
const labels = list => Object.entries(list).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v.name ?? v]);
/** Susunan pola di lembar karton. */
function sheetFields() {
  const q = state.plan, out = [chooser(q, 'sheet', 'Ukuran lembar', labels(SHEETS))];
  if (state.carton.type === 'rigid') out.unshift(input(q, 'wrapSheet', 'Susun kertas pembungkus', 'check'), hint('Matikan untuk menyusun karton tebalnya.'));
  if (q.sheet === 'khusus') out.push(input(q, 'sheetW', 'Searah lebar pola (mm)'), input(q, 'sheetH', 'Searah tinggi pola (mm)'));
  return [...out, input(q, 'margin', 'Tepi kosong (mm)'), input(q, 'gap', 'Jarak antar pola (mm)'), input(q, 'turn', 'Pola boleh diputar 90°', 'check'),
    hint('Arah gelombang karton biasanya mengikuti tinggi dus. Kalau pola diputar 90°, dus jadi lebih lemah saat ditumpuk.'), result('sheetinfo')];
}
/** Kekuatan tumpuk, palet, dan kontainer. */
function shipFields() {
  const q = state.plan, out = [input(q, 'weight', 'Berat dus berisi (kg)'), input(q, 'days', 'Lama ditumpuk', labels(ship.DAYS)), input(q, 'humid', 'Kelembapan gudang', labels(ship.HUMID)), input(q, 'pattern', 'Susunan lapis', labels(ship.PATTERN)),
    input(q, 'ect', 'ECT karton, 0 = otomatis (kN/m)'), input(q, 'safety', 'Faktor aman'), chooser(q, 'pallet', 'Palet', labels(ship.PALLETS))];
  if (q.pallet === 'khusus') out.push(input(q, 'palL', 'Panjang palet (mm)'), input(q, 'palW', 'Lebar palet (mm)'));
  return [...out, input(q, 'maxH', 'Tinggi maksimal dengan palet (mm)'), input(q, 'maxKg', 'Muatan maksimal palet (kg)'), input(q, 'box', 'Kontainer', labels(ship.CONTAINERS)), input(q, 'onPallet', 'Kontainer diisi pakai palet', 'check'),
    input(q, 'slack', 'Kelonggaran antar dus (mm)'), result('shipinfo')];
}
const hint = textContent => Object.assign(document.createElement('p'), { className: 'hint', textContent });
const result = id => Object.assign(document.createElement('div'), { id });
function openKit() {
  const s = inner.kitInner(inner.cleanInner(state.inner)), data = JSON.parse(defaults), type = state.inner.kitType === 'buka' ? 'tray' : 'tuck';
  if (!(Math.min(s.L, s.W, s.H) > 0)) return toast('Ukuran box kecil belum benar');
  commit();
  data.project = { ...state.project, name: `${state.project.name} - box kecil` };
  Object.assign(data.carton, s, { type, mat: guess('carton', { type, t: s.t }) });
  data.design.bg = MATERIALS.carton[data.carton.mat].out;
  openProject(data);
  toast('Box kecil dibuka sebagai proyek baru. Proyek dusnya ada di Proyek terakhir.');
}
/** Pilihan yang hanya berlaku untuk model tertentu. */
function modelOptions(p) {
  if (p.type === 'carry') return [input(p, 'handle', 'Tentengan', [['lubang', 'Lubang tangan'], ['plastik', 'Pegangan plastik']])];
  if (p.type === 'rigid') return [input(p, 'lidH', 'Tinggi tutup, 0 = penuh (mm)')];
  return MODELS[p.type].grip ? [input(p, 'grip', 'Lubang tangan di samping', 'check')] : [];
}
const closed = new Set(['Lembar karton', 'Kirim dan tumpuk']);
const thumbs = {};
function modelPicker(p) {
  const grid = document.createElement('div'), name = document.createElement('p');
  grid.className = 'models'; name.className = 'modelname'; name.textContent = MODELS[p.type].name;
  for (const [type, m] of Object.entries(MODELS)) {
    const d = m.draw(m.size), b = button('', () => { p.type = type; Object.assign(p, m.size); setMaterial(guess('carton', p)); inner.fitInner(state.inner, p); buildForm(); update(); });
    thumbs[type] ??= `<svg viewBox="-1 -1 ${r(d.width) + 2} ${r(d.height) + 2}" aria-hidden="true">${[...d.cut, ...d.crease].map(l => `<polyline vector-effect="non-scaling-stroke" points="${l.map(q => q.map(r).join()).join(' ')}"/>`).join('')}</svg>`;
    b.innerHTML = `${thumbs[type]}<span>${m.short}</span>`;
    b.title = m.name;
    b.classList.toggle('on', type === p.type);
    b.setAttribute('aria-pressed', type === p.type);
    grid.append(b);
  }
  return [grid, name];
}
function button(text, fn) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = text; b.onclick = fn;
  return b;
}
function buildForm() {
  const p = state[state.mode], q = state.rab[state.mode], parts = [];
  const name = input(state.project, 'name', 'Nama proyek', 'text'), company = input(state.project, 'company', 'Perusahaan', 'text');
  name.className = company.className = 'wide';
  parts.push(section('Proyek', name, company));
  const fields = FIELDS[state.mode].map(([k, l, kind]) => input(p, k, l, kind));
  if (state.mode === 'carton') parts.push(section('Model dan ukuran', ...modelPicker(p), presetSelect(p), ...fields, ...modelOptions(p)));
  else if (state.mode === 'case') parts.push(section('Ukuran', presetSelect(p), ...fields));
  else parts.push(section('Bahan dan warna', plasticSelect(p), ...[['baseColor', 'Warna alas'], ['lidColor', 'Warna tutup']].map(([k, l]) => input(p, k, l, colorsFor(p.mat).map(c => [c, COLORS[c][0]])))), section('Ukuran', ...fields));
  if (state.mode === 'carton' && !inner.NO_INNER.includes(p.type)) parts.push(section('Isi dus', ...innerFields(p)));
  if (state.mode === 'case' && p.items.length) parts.push(section('Alat di dalam busa', ...toolFields(p.items)));
  if (state.mode === 'enc') parts.push(section('Lubang konektor dan tombol', ...p.holes.map((hole, i) => {
    const box = document.createElement('div');
    box.className = 'hole';
    box.append(input(hole, 'face', `Lubang ${i + 1}: sisi`, FACES.map(f => [f, f])),
      input(hole, 'shape', 'Bentuk', [['kotak', 'kotak'], ['bulat', 'bulat']]),
      input(hole, 'x', 'Posisi X dari kiri (mm)'), input(hole, 'y', 'Posisi Y dari bawah (mm)'),
      input(hole, 'w', 'Lebar / diameter (mm)'), input(hole, 'h', 'Tinggi, kotak (mm)'),
      button('Hapus', () => { p.holes.splice(i, 1); buildForm(); update(); }));
    return box;
  }), button('+ Tambah lubang', () => { p.holes.push({ face: 'depan', shape: 'kotak', x: p.L / 2, y: p.H / 2, w: 10, h: 5 }); buildForm(); update(); })));
  const info = document.createElement('div'), rab = document.createElement('div');
  info.id = 'info'; rab.id = 'rab';
  const unit = { carton: 'per m²', case: 'per lembar', enc: 'per kg filamen' }[state.mode];
  const carton = state.mode === 'carton', prices = [];
  if (carton) {
    const s = state.inner, inside = !inner.NO_INNER.includes(p.type);
    if (p.type === 'rigid') prices.push(input(q, 'thick', 'Harga karton tebal per m² (Rp)'), input(q, 'wrap', 'Harga kertas cetak per m² (Rp)'));
    else prices.push(chooser(state.plan, 'bySheet', 'Hitung per lembar utuh', 'check'), state.plan.bySheet ? input(q, 'sheet', 'Harga per lembar (Rp)') : input(q, 'price', 'Harga dus per m² (Rp)'));
    if (inside && (s.kit || s.fill === 'sekat' || s.fill === 'dudukan')) prices.push(input(q, 'board', 'Harga karton isi per m² (Rp)'));
    if (inside && inner.isFoam(s)) prices.push(input(q, s.fill, `Harga ${inner.FILLS[s.fill].toLowerCase()} per m³ (Rp)`));
  } else prices.push(input(q, 'price', `Harga ${unit} (Rp)`));
  if (carton) parts.push(section('Lembar karton', ...sheetFields()), section('Kirim dan tumpuk', ...shipFields()));
  parts.push(section('Hasil ukuran', info), section('Estimasi biaya (RAB)', ...prices, input(q, 'qty', 'Jumlah produksi'),
    input(q, 'waste', 'Sisa / waste (%)'), input(q, 'other', 'Biaya lain per pcs (Rp)'), rab));
  $('#form').replaceChildren(...parts);
  syncPreset();
}
const materials = () => presets(state.mode, state.carton.type);
/** Ganti bahan. Warna dasar ikut berganti selama masih memakai warna bahan sebelumnya. */
function setMaterial(id) {
  const p = state[state.mode];
  if (state.mode === 'carton' && state.design.bg === MATERIALS.carton[p.mat].out) state.design.bg = MATERIALS.carton[id].out;
  p.mat = id;
}
function presetSelect(p) {
  const c = document.createElement('select'), el = document.createElement('label');
  el.textContent = 'Bahan';
  c.id = 'preset';
  materials().forEach(([, name], i) => c.add(new Option(name, i)));
  c.add(new Option('', ''));
  c.onchange = () => { const m = materials()[c.value]; if (c.value === '') return; p.t = m[2]; setMaterial(m[0]); buildForm(); update(); };
  el.append(c);
  return el;
}
/** Tebal yang diketik sendiri tetap memakai bahan yang sama. */
function syncPreset() {
  const c = $('#preset');
  if (!c) return;
  const p = state[state.mode], i = materials().findIndex(m => m[0] === p.mat && m[2] === p.t), custom = c.options[c.options.length - 1];
  custom.textContent = `${MATERIALS[state.mode][p.mat].name}, tebal khusus`;
  custom.hidden = i >= 0;
  c.value = i < 0 ? '' : i;
}
function plasticSelect(p) {
  const el = input(p, 'mat', 'Bahan', Object.entries(MATERIALS.enc).map(([k, m]) => [k, m.name])), c = el.querySelector('select');
  c.oninput = null;
  c.onchange = () => {
    p.mat = c.value;
    p.baseColor = knownColor(p.mat, p.baseColor, 'putih');
    p.lidColor = knownColor(p.mat, p.lidColor, 'putih');
    buildForm(); update();
  };
  return el;
}
/** Penampang bahan yang diperbesar di pojok pratinjau 3D. */
function showSample(on) {
  const box = $('#sample'), p = state[state.mode];
  box.hidden = !on || state.mode === 'enc';
  if (box.hidden) return;
  const text = document.createElement('span');
  text.textContent = `${materialName(state.mode, p)}, ${mm(p.t)} mm`;
  box.replaceChildren(sample(state.mode, p.mat, p.t), text);
}

// ---------- 3D ----------
const host = $('#view');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(devicePixelRatio);
host.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xfbfcfd);
const camera = new THREE.PerspectiveCamera(35, 1, 1, 100000);
const controls = new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(1, 2, 1.5);
scene.add(sun);
let model = new THREE.Group(), lastFit = '';
const draw = () => { renderer.render(scene, camera); gizmo(); };
const gizmo = createGizmo(host, camera, controls, () => draw(), () => { frame(HOME.clone(), 1); draw(); });
controls.addEventListener('change', draw);
new ResizeObserver(() => {
  renderer.setSize(host.clientWidth, host.clientHeight);
  camera.aspect = host.clientWidth / host.clientHeight;
  camera.updateProjectionMatrix();
  draw();
}).observe(host);

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.85, flatShading: true, ...extra });
function solid(geo, color, extra, line = 0x3f3a33) {
  const m = new THREE.Mesh(geo, mat(color, extra));
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: line })));
  return m;
}
const block = (sx, sy, sz, x, y, z, color, extra) => { const m = solid(new THREE.BoxGeometry(sx, sy, sz), color, extra); m.position.set(x, y, z); return m; };
function group(x, y, z, ...kids) { const g = new THREE.Group(); g.position.set(x, y, z); if (kids.length) g.add(...kids); return g; }

let flat = null; // { d, panels, roots }
function foldedModel() {
  const { d, panels, roots } = flat, p = +$('#fold').value / 100;
  const size = Math.max(d.width, d.height);
  const tex = new THREE.CanvasTexture(artwork(state.design, panels, d, Math.min(8, 2048 / size)));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const outside = new THREE.MeshStandardMaterial({ map: tex, side: THREE.FrontSide, roughness: 0.85 });
  const { mat, type } = state.carton, hard = type === 'rigid', thick = state.carton.t, t = hard ? WRAP : thick, sheet = sheetMaterials(hard ? 'ivory' : mat, t);
  if (hard) sheet.slab = new THREE.MeshStandardMaterial({ color: 0xaaa69c, roughness: 0.95 });
  const edge = new THREE.LineBasicMaterial({ color: 0x3f3a33 });
  const content = p === 1 && hasInner() ? innerModel() : null;
  if (content && $('#peek').checked) for (const m of [outside, ...Object.values(sheet)]) Object.assign(m, { transparent: true, opacity: 0.13, depthWrite: false });
  const matrices = foldMatrices(panels, p);
  const rootOf = i => (panels[i].parent === null ? i : rootOf(panels[i].parent));
  const all = new THREE.Group();
  roots.forEach(root => {
    const g = new THREE.Group(), lying = isLying(panels, root);
    panels.forEach((panel, i) => {
      if (rootOf(i) !== root) return;
      const pts = panel.pts.map(([x, y]) => new THREE.Vector2(x, -y));
      const face = new THREE.Shape(pts), holes = holesIn(d, panel).map(l => (l.length > 3 && l[0][0] === l.at(-1)[0] && l[0][1] === l.at(-1)[1] ? l.slice(0, -1) : l));
      face.holes = holes.map(l => new THREE.Path(l.map(([x, y]) => new THREE.Vector2(x, -y))));
      const geo = new THREE.ShapeGeometry(face);
      const pos = geo.attributes.position, uv = geo.attributes.uv;
      for (let k = 0; k < pos.count; k++) uv.setXY(k, pos.getX(k) / d.width, 1 + pos.getY(k) / d.height);
      geo.computeVertexNormals();
      const part = new THREE.Group();
      part.add(new THREE.Mesh(geo, outside), new THREE.Mesh(geo.clone().translate(0, 0, -t), sheet.back),
        ...[panel, ...holes.map(l => ({ pts: l, links: [] }))].flatMap(q => [
          ...sheetEdges(q, t).map(([kind, g]) => new THREE.Mesh(g, sheet[kind])),
          new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(q.pts.map(([x, y]) => new THREE.Vector3(x, -y, 0))), edge)]));
      const slab = hard && rigidSlab(panels, i, thick);
      if (slab) { const [x, y, w, h] = slab, m = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick - t), sheet.slab); m.position.set(x + w / 2, -(y + h / 2), -t - (thick - t) / 2); part.add(m); }
      if (state.carton.type === 'carry' && state.carton.handle === 'plastik' && holes.length === 3) part.add(strap(holes, t, p));
      // lembaran yang bertumpuk disusun sesuai tebal bahan
      part.matrixAutoUpdate = false;
      const shift = -panel.layer * Math.max(t, size / 2000);
      part.matrix.copy(matrices[i]).multiply(new THREE.Matrix4().makeTranslation(0, 0, shift * p));
      g.add(part);
    });
    // putar ke posisi berdiri/berbaring di sekitar pusat panel utama
    const b = panels[root].box, c = new THREE.Vector3(b.x + b.w / 2, -(b.y + b.h / 2), 0);
    const inner = new THREE.Group();
    inner.position.copy(c).negate();
    inner.add(g);
    const turn = new THREE.Group();
    turn.position.copy(c);
    turn.add(inner);
    if (lying) turn.rotation.set(p * Math.PI / 2, p * Math.PI, 0, 'YXZ');
    all.add(turn);
  });
  if (state.carton.type === 'drawer' && all.children.length === 2) {
    // selongsong rebah di atas laci, laci ditarik keluar setengah
    const [tray, shell] = [...all.children].sort((m, n) => m.position.x - n.position.x), q = state.carton;
    shell.rotation.set(-p * Math.PI / 2, 0, 0);
    shell.position.lerp(new THREE.Vector3(tray.position.x, tray.position.y + q.H + 2 * q.t + 0.5, tray.position.z - q.W * 0.55), p);
  }
  if (content) {
    // letakkan isi di dasar box (atau laci/alasnya), di tengah
    const holder = [...all.children].sort((m, n) => m.position.x - n.position.x)[0];
    holder.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(holder), mid = b.getCenter(new THREE.Vector3());
    content.position.set(mid.x, b.min.y + (hard ? thick + t : 2 * t), mid.z);
  }
  // tutup box tutup-alas diangkat di atas alasnya
  if ((state.carton.type === 'tray' || hard) && all.children.length === 2) {
    const [x, y] = all.children.map(o => o).sort((m, n) => m.position.x - n.position.x);
    const lift = hard ? rigidParts(state.carton).reduce((a, q) => a + q.h, state.carton.H * 0.3) : state.carton.H * 1.8;
    y.position.lerp(new THREE.Vector3(x.position.x, x.position.y + lift, x.position.z), p);
    y.rotation.set(-p * Math.PI / 2, 0, 0);
  }
  if (content) all.add(content);
  return all;
}
const hasInner = () => state.mode === 'carton' && !inner.NO_INNER.includes(state.carton.type) && (state.inner.kit || state.inner.fill !== 'tanpa');
const innerData = () => ({ ...inner.cleanInner(state.inner), items: state.inner.items });
/** Isi dus dalam 3D. Dasar di y = 0, tengah ruang dalam di x = z = 0. */
function innerModel() {
  const p = state.carton, q = innerData(), g = new THREE.Group(), area = inner.fillArea(q, p), left = area.x - p.L / 2, back = area.y - p.W / 2, midZ = back + area.W / 2, t = q.t, board = 0xc49a62;
  const put = (sx, sy, sz, x, y, z) => { if (sx > 0 && sy > 0 && sz > 0) g.add(block(sx, sy, sz, x, y, z, board)); };
  if (q.kit) {
    const [L, W, H] = [q.kitL, q.kitW, q.kitH], spot = inner.kitSpot(q, p), white = 0xe9dcc3, x = 0, host = new THREE.Group();
    // di atas busa berpenutup, penutupnya digambar terangkat; box kecil ikut naik
    host.position.set(spot.x, spot.y + (q.kitPos === 'atas' && inner.isFoam(q) && q.pad > 0 ? p.H * 0.35 : 0), spot.z);
    g.add(host);
    if (q.kitType === 'tutup') {
      host.add(block(L, H, W, x, H / 2, 0, white));
      const seam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([[-1, -1], [-1, 0.96], [1, 0.96], [1, -1]].map(([i, j]) => new THREE.Vector3(x + i * (L / 2 - 1), H + 0.3, j * (W / 2 - 1)))), new THREE.LineBasicMaterial({ color: 0x7a5a30 }));
      host.add(seam);
    } else host.add(block(L, t, W, x, t / 2, 0, white), ...[1, -1].flatMap(s => [block(L, H, t, x, H / 2, s * (W - t) / 2, white), block(t, H, W - 2 * t, x + s * (L - t) / 2, H / 2, 0, white)]));
  }
  if (inner.isFoam(q) && q.fillH > 0 && area.L > 0) {
    const body = foamBlock(q.fill, { L: area.L, W: area.W, H: q.fillH, items: q.items });
    body.position.set(left + area.L / 2, 0, midZ);
    g.add(body);
    if (q.pad > 0) { const lid = foamBlock(q.fill, { L: area.L, W: area.W, H: q.pad, items: [] }); lid.position.set(left + area.L / 2, q.fillH + p.H * 0.35, midZ); g.add(lid); }
  } else if (q.fill === 'sekat') {
    const c = inner.cellSize(q, p), h = q.fillH;
    for (let i = 1; i < q.cols; i++) put(t, h, area.W - 1, left + 0.5 + i * (c.L + t) - t / 2, h / 2, midZ);
    for (let i = 1; i < q.rows; i++) put(area.L - 1, h, t, left + area.L / 2, h / 2, back + 0.5 + i * (c.W + t) - t / 2);
  } else if (q.fill === 'dudukan') {
    const h = q.fillH, L = area.L - 1, W = area.W - 1, x = left + area.L / 2;
    const holes = q.items.length ? q.items.map(i => ({ ...i, x: i.x - 0.5, y: i.y - 0.5, depth: t })) : [{ shape: 'bulat', w: 20, h: 20, x: L / 2 - 10, y: W / 2 - 10, depth: t }];
    const top = foamBlock('karton', { L, W, H: t, items: holes });
    top.position.set(x, h - t, midZ);
    g.add(top);
    for (const s of [1, -1]) { put(L - 10, h - t, t, x, (h - t) / 2, midZ + s * (W - t) / 2); put(t, h - t, W - 10, x + s * (L - t) / 2, (h - t) / 2, midZ); }
  }
  return g;
}
/** Pegangan plastik: kakinya masuk ke dua celah kecil, batangnya melengkung keluar dari jendela tutup luar. */
function strap(holes, t, p) {
  const box = holes.map(l => new THREE.Box2().setFromPoints(l.map(([x, y]) => new THREE.Vector2(x, -y)))).sort((a, b) => (a.max.x - a.min.x) - (b.max.x - b.min.x));
  const ends = box.slice(0, 2).map(b => b.getCenter(new THREE.Vector2())).sort((a, b) => a.x - b.x), len = ends[1].x - ends[0].x, rise = t + 4 + 14 * p;
  const curve = new THREE.CatmullRomCurve3([[0, -t - 2], [0.02, t + 1], [0.2, rise], [0.8, rise], [0.98, t + 1], [1, -t - 2]].map(([k, z]) => new THREE.Vector3(ends[0].x + k * len, ends[0].y, z)));
  const strip = new THREE.Shape([[-1.2, -8], [1.2, -8], [1.2, 8], [-1.2, 8]].map(q => new THREE.Vector2(...q)));
  return new THREE.Mesh(new THREE.ExtrudeGeometry(strip, { steps: 40, extrudePath: curve, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.4 }));
}
function showCarton() {
  show(inShip() ? shipModel(boxView) : foldedModel());
}
const inShip = () => boxView === 'palet' || boxView === 'kontainer';
/** Gambar 3D untuk dokumen: selalu dus, atau susunan palet/kontainer, apa pun tab yang sedang dibuka. */
function picture(view = 'pola') {
  if (state.mode !== 'carton') return snapshot();
  const now = boxView;
  if (inShip() || view !== 'pola') { boxView = view; showCarton(); }
  const image = snapshot();
  if (boxView !== now) { boxView = now; showCarton(); }
  return image;
}
/** Banyak dus sekaligus; tiap dus: [tengah x, alas y, tengah z, panjang, lebar]. */
function boxes(list, H, colors = ['#cfa671', '#c49a62']) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 64;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#5d4524'; g.lineWidth = 3; g.strokeRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c), mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), list.length), m = new THREE.Matrix4(), tint = colors.map(v => new THREE.Color(v));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  list.forEach(([x, y, z, l, w], i) => { mesh.setMatrixAt(i, m.makeScale(l, H, w).setPosition(x, y + H / 2, z)); mesh.setColorAt(i, tint[l >= w ? 0 : 1]); });
  return mesh;
}
/** Dus satu tumpukan dengan sudut kiri belakang di x0, z0. Lapis selang-seling dibalik. */
function piles(items, layers, count, A, B, x0, y0, z0, H, cross) {
  const out = [], turn = ship.crossed(items, A, B), slack = state.plan.slack || 0;
  for (let k = 0; k < layers && out.length < count; k++) for (const i of cross && k % 2 ? turn : items) { if (out.length >= count) break; out.push([x0 + i.x + i.w / 2, y0 + k * H, z0 + i.y + i.h / 2, i.w - slack, i.h - slack]); }
  return out;
}
const woods = (A, B, x, y, z) => {
  const slats = 7, gap = B / 40, w = (B - (slats - 1) * gap) / slats, out = [];
  for (let i = 0; i < slats; i++) out.push([[A, 22, w], [x + A / 2, y + ship.PALLET.h - 11, z + i * (w + gap) + w / 2]]);
  for (const i of [0, 1, 2]) out.push([[90, ship.PALLET.h - 44, B], [x + 45 + i * (A - 90) / 2, y + ship.PALLET.h / 2, z + B / 2]], [[90, 22, B], [x + 45 + i * (A - 90) / 2, y + 11, z + B / 2]]);
  return out;
};
function shipModel(view) {
  const { size, pal, box } = freight(), g = new THREE.Group(), wood = [], list = [], cross = state.plan.pattern === 'silang', H = size[2];
  const put = (x, y, z, count) => { wood.push(...woods(pal.A, pal.B, x, y, z)); for (const v of piles(pal.items, pal.layers, count, pal.A, pal.B, x, y + ship.PALLET.h, z, H, cross)) list.push(v); };
  if (view === 'palet') { if (pal.count) put(-pal.A / 2, 0, -pal.B / 2, pal.count); }
  else {
    const { c } = box, x0 = -c.L / 2, z0 = -c.W / 2;
    if (state.plan.onPallet) {
      // palet yang diputar digambar dengan memutar kelompoknya
      let left = box.units;
      for (let k = 0; k < box.tiers; k++) for (const i of box.items) {
        if (left-- <= 0) break;
        const n = list.length, m = wood.length, turned = i.w < i.h !== pal.A < pal.B && pal.A !== pal.B, X = x0 + i.x + i.w / 2, Z = z0 + i.y + i.h / 2;
        put(-pal.A / 2, k * pal.tall, -pal.B / 2, pal.count);
        for (let j = n; j < list.length; j++) { const [x, y, z, l, w] = list[j]; list[j] = turned ? [X + z, y, Z + x, w, l] : [X + x, y, Z + z, l, w]; }
        for (let j = m; j < wood.length; j++) { const [[sx, sy, sz], [x, y, z]] = wood[j]; wood[j] = turned ? [[sz, sy, sx], [X + z, y, Z + x]] : [[sx, sy, sz], [X + x, y, Z + z]]; }
      }
    } else for (const v of piles(box.items, box.tiers, box.count, c.L, c.W, x0, 0, z0, H, cross)) list.push(v);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(c.L, c.H, c.W)), new THREE.LineBasicMaterial({ color: 0x33507a }));
    frame.position.y = c.H / 2;
    g.add(frame, block(c.L, 40, c.W, 0, -21, 0, 0x8a94a3));
  }
  if (wood.length) {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xb98d57, roughness: 0.95 }), wood.length), t = new THREE.Matrix4();
    wood.forEach(([s, at], i) => m.setMatrixAt(i, t.makeScale(...s).setPosition(...at)));
    g.add(m);
  }
  // muatan yang sangat banyak digambar sebagai balok besar supaya tetap lancar
  if (list.length > 60000) {
    const b = new THREE.Box3();
    for (const [x, y, z, l, w] of list) b.expandByPoint(new THREE.Vector3(x - l / 2, y, z - w / 2)).expandByPoint(new THREE.Vector3(x + l / 2, y + H, z + w / 2));
    const s = b.getSize(new THREE.Vector3()), m = b.getCenter(new THREE.Vector3());
    g.add(block(s.x, s.y, s.z, m.x, m.y, m.z, 0xcfa671));
  } else if (list.length) g.add(boxes(list, H));
  return g;
}
const memo = {};
/** Hasil terakhir dipakai lagi selama angkanya sama. */
function once(name, key, make) {
  const k = JSON.stringify(key);
  if (memo[name]?.k !== k) memo[name] = { k, v: make() };
  return memo[name].v;
}
const plan = () => ship.cleanPlan(state.plan, SHEETS);
function freight() {
  const p = state.carton, q = plan();
  return once('ship', [p, q], () => {
    const size = ship.packSize(p.type, p), strong = ship.stack({ type: p.type, mat: p.mat, t: p.t, size, hole: (p.grip && MODELS[p.type].grip) || p.type === 'carry' && p.handle === 'lubang' }, q);
    const pal = ship.loadPallet(size, q, strong.layers);
    return { size, strong, pal, box: ship.loadContainer(size, q, strong.layers, pal) };
  });
}
function nested(d) {
  const q = plan(), [W, H] = sheetSize(q, Object.hasOwn(ship.ECT, state.carton.mat)), qty = Math.max(1, state.rab.carton.qty || 1), board = state.carton.type === 'rigid' && !q.wrapSheet;
  return once('sheet', [state.carton, q.margin, q.gap, q.turn, W, H, qty, board], () => layoutSheet(board ? rigidBoard(state.carton) : d, { qty, W, H, margin: q.margin, gap: q.gap, turn: q.turn }));
}
function caseModel(c, p, open) {
  const { outer: o, inner: n } = c, t = p.t;
  const panel = (sx, sy, sz, x, y, z) => { const m = panelMesh(p.mat, sx, sy, sz, t); m.position.set(x, y, z); return m; };
  const shell = (hw, plateY, wallY) => [
    panel(o.L, t, o.W, 0, plateY, 0),
    panel(o.L, hw, t, 0, wallY, o.W / 2 - t / 2), panel(o.L, hw, t, 0, wallY, -o.W / 2 + t / 2),
    panel(t, hw, n.W, o.L / 2 - t / 2, wallY, 0), panel(t, hw, n.W, -o.L / 2 + t / 2, wallY, 0)];
  const g = group(0, 0, 0, ...shell(c.base, t / 2, t + c.base / 2));
  const foam = 0x475569, f = p.foam, mid = c.base - f;
  if (f > 0) {
    g.add(block(n.L, f, n.W, 0, t + f / 2, 0, foam));
    if (mid > 0) for (const s of [1, -1]) g.add(block(n.L, mid, f, 0, t + f + mid / 2, s * (n.W - f) / 2, foam), block(f, mid, p.W, s * (n.L - f) / 2, t + f + mid / 2, 0, foam));
  }
  if (p.items.length) {
    for (const it of p.items) {
      const depth = Math.min(it.depth, p.H);
      const geo = it.shape === 'bulat' ? new THREE.CylinderGeometry(it.w / 2, it.w / 2, depth, 40) : new THREE.BoxGeometry(it.w, depth, it.h);
      const m = solid(geo, 0x38bdf8);
      m.position.set(it.x + it.w / 2 - n.L / 2, t + f + p.H - depth / 2 + 0.5, it.y + it.h / 2 - n.W / 2);
      g.add(m);
    }
  } else g.add(block(p.L, p.H, p.W, 0, t + f + p.H / 2, 0, 0x38bdf8));
  // tutup: engsel di tepi belakang atas badan
  const lid = group(0, t + c.base, -o.W / 2);
  const inside = group(0, 0, o.W / 2, ...shell(c.lid, c.lid + t / 2, c.lid / 2));
  if (f > 0) inside.add(block(n.L, f, n.W, 0, c.lid - f / 2, 0, foam));
  lid.add(inside);
  lid.rotation.x = -open * Math.PI * 0.65;
  g.add(lid);
  return g;
}
function toGeo(manifold) {
  const m = manifold.getMesh(), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(m.vertProperties.slice(), 3));
  geo.setIndex(new THREE.BufferAttribute(m.triVerts.slice(), 1));
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
function encModel(e, open) {
  const { L, W, H } = e.outer;
  const p = state.enc, look = [p.baseColor, p.lidColor].map(c => plastic(p.mat, c));
  const [base, lid] = [e.base, e.lid].map((m, i) => solid(toGeo(m), look[i].color, look[i].extra, look[i].line));
  // koordinat cetak (Z atas) -> tampilan; tutup dibalik ke posisi terpasang
  lid.rotation.x = Math.PI;
  lid.position.set(0, W, H + open * H * 1.5);
  const g = group(-L / 2, 0, W / 2, base, lid);
  g.rotation.x = -Math.PI / 2;
  return group(0, 0, 0, g);
}

function show(next) {
  scene.remove(model);
  model.traverse(o => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); } });
  model = next;
  scene.add(model);
  const p = state[state.mode];
  const key = state.mode + (state.mode === 'carton' && inShip() ? boxView + JSON.stringify([p, state.plan]) : JSON.stringify([p.type, p.L, p.W, p.H]));
  const changed = key !== lastFit;
  // karton ikut berubah di tiap tahap lipatan; model lain hanya saat ukurannya diganti
  if (changed || state.mode === 'carton') {
    const zoom = changed || !fitted ? 1 : camera.position.distanceTo(controls.target) / fitted;
    if (frame(camera.position.clone().sub(controls.target), zoom)) lastFit = key;
  }
  draw();
}

const HOME = new THREE.Vector3(0.65, 0.65, 0.9).normalize();
let fitted = 0;
/** Arahkan kamera agar seluruh model muat; zoom 1 = pas layar. */
function frame(dir, zoom) {
  model.updateMatrixWorld(true); // tanpa ini ukuran terukur masih pola datar
  const box = new THREE.Box3().setFromObject(model);
  const mid = box.getCenter(new THREE.Vector3()), radius = box.getSize(new THREE.Vector3()).length() / 2;
  if (!(radius > 0 && Number.isFinite(radius))) return false;
  if (!(dir.length() > 1e-6 && Number.isFinite(dir.length()))) dir = HOME.clone();
  const half = THREE.MathUtils.degToRad(camera.fov / 2);
  fitted = radius / Math.sin(Math.min(half, Math.atan(Math.tan(half) * (camera.aspect || 1)))) * 1.05;
  camera.near = fitted / 100; camera.far = fitted * 100;
  camera.updateProjectionMatrix();
  controls.minDistance = fitted * 0.25; controls.maxDistance = fitted * 6;
  controls.target.copy(mid);
  camera.position.copy(mid).addScaledVector(dir.normalize(), fitted * (zoom > 0 && Number.isFinite(zoom) ? zoom : 1));
  controls.update();
  return true;
}

// ---------- 2D ----------
const NS = 'http://www.w3.org/2000/svg';
function show2D(d, title) {
  $('#cap2').textContent = title;
  $('#plan').hidden = false;
  const svg = document.createElementNS(NS, 'svg'), m = Math.max(d.width, d.height) * 0.05;
  svg.setAttribute('viewBox', `${-m} ${-m} ${d.width + 2 * m} ${d.height + 2 * m}`);
  const add = (tag, attrs, text) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text) e.textContent = text;
    svg.append(e);
  };
  const line = (l, stroke, dash) => add('polyline', { points: l.join(' '), fill: 'none', stroke, 'stroke-width': 1.3, 'vector-effect': 'non-scaling-stroke', ...(dash && { 'stroke-dasharray': '6 4' }) });
  d.crease.forEach(l => line(l, '#0057d9', true));
  d.cut.forEach(l => line(l, '#e00000'));
  d.frame?.forEach(l => line(l, '#46536a'));
  const fs = Math.max(m * 0.45, (d.height + 2 * m) / 30);
  for (const t of d.labels ?? []) add('text', { x: t.x, y: t.y, 'text-anchor': 'middle', 'font-size': Math.min(fs, t.max / (t.text.length * 0.55)) }, t.text);
  add('text', { x: d.width / 2, y: d.height + m * 0.75, 'text-anchor': 'middle', 'font-size': fs }, `${mm((d.real ?? [d.width])[0])} mm`);
  add('text', { transform: `translate(${-m * 0.3},${d.height / 2}) rotate(-90)`, 'text-anchor': 'middle', 'font-size': fs }, `${mm(d.real?.[1] ?? d.height)} mm`);
  $('#plan').replaceChildren(svg);
}

// ---------- update ----------
function download(name, data) {
  if (window.boxstudioSave) return window.boxstudioSave(name, data); // halaman preview
  toast(`${name} disimpan`);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const table = rows => `<table>${rows.map(q => `<tr>${q.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</table>`;
function jpeg(canvas, quality) {
  const bin = atob(canvas.toDataURL('image/jpeg', quality).split(',')[1]);
  return { data: Uint8Array.from(bin, ch => ch.charCodeAt(0)), pxW: canvas.width, pxH: canvas.height };
}
function designPDF(d, panels, name) {
  const margin = BLEED + 5, W = d.width + 2 * margin, H = d.height + 2 * margin;
  // 300 dpi, dibatasi agar kanvas tidak melebihi kemampuan komputer
  const px = Math.min(300 / 25.4, 12000 / Math.max(W, H), Math.sqrt(50e6 / (W * H)));
  const art = artwork(state.design, panels, d, px, margin, BLEED);
  const c = document.createElement('canvas');
  c.width = art.width; c.height = art.height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(art, 0, 0);
  if (px < 299 / 25.4) $('#err').textContent = `Catatan: pola besar, resolusi cetak ${Math.round(px * 25.4)} dpi`;
  return printPDF(d, jpeg(c, 0.95), margin, name);
}
/** Gambar 3D saat ini, dipotong pas di sekitar model dengan latar putih. */
function snapshot() {
  const background = scene.background;
  scene.background = new THREE.Color(0xffffff);
  draw();
  const src = renderer.domElement, all = document.createElement('canvas'), c = document.createElement('canvas');
  all.width = src.width; all.height = src.height;
  const ctx = all.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0);
  scene.background = background;
  draw();
  const px = ctx.getImageData(0, 0, all.width, all.height).data;
  let [x0, y0, x1, y1] = [all.width, all.height, 0, 0];
  for (let y = 0; y < all.height; y += 2) for (let x = 0; x < all.width; x += 2) {
    const i = 4 * (y * all.width + x);
    if (px[i] + px[i + 1] + px[i + 2] > 750) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x1 <= x0 || y1 <= y0) [x0, y0, x1, y1] = [0, 0, all.width, all.height];
  c.width = x1 - x0 + 16; c.height = y1 - y0 + 16;
  const out = c.getContext('2d');
  out.fillStyle = '#fff'; out.fillRect(0, 0, c.width, c.height);
  out.drawImage(all, x0, y0, x1 - x0, y1 - y0, 8, 8, x1 - x0, y1 - y0);
  const bin = atob(c.toDataURL('image/jpeg', 0.9).split(',')[1]);
  return { data: Uint8Array.from(bin, ch => ch.charCodeAt(0)), pxW: c.width, pxH: c.height };
}
/** Tampilkan hasil cek. Dengan `next`, ekspor berjalan jika aman atau user memilih tetap lanjut. */
function check(d, panels, next) {
  const issues = preflight(state.design, panels, d);
  if (next && !issues.length) return next();
  const box = $('#checkbox');
  $('#checklist').replaceChildren(...(issues.length ? issues : ['Aman. Tidak ada masalah yang terdeteksi.']).map(t => Object.assign(document.createElement('li'), { textContent: t })));
  $('#checkgo').hidden = !next;
  box.returnValue = '';
  box.onclose = () => { if (box.returnValue === 'go') next(); };
  box.showModal();
}
function guard(fn) {
  try { fn(); } catch (e) { $('#err').textContent = e.message; }
}
function rabRows(unit, unitLabel, parts = [], price) {
  const q = state.rab[state.mode];
  const used = price ?? q.price;
  if (!(used >= 0 && parts.every(v => v.price >= 0) && q.waste >= 0 && q.other >= 0 && q.qty >= 1)) return { html: table([['Isi angka yang valid, jumlah minimal 1', '']]), rows: [] };
  const c = cost({ unit, unitLabel, ...q, price: used, parts });
  const rows = [['Kebutuhan bahan', `${String(+c.need.toFixed(3)).replace('.', ',')} ${unitLabel}`], [parts.length ? 'Biaya dus' : 'Biaya bahan', rupiah(c.material)], ...c.more.flatMap(v => [[`Kebutuhan ${v.name}`, `${String(+v.need.toFixed(3)).replace('.', ',')} ${v.unitLabel}`], [`Biaya ${v.name}`, rupiah(v.material)]]), ['Biaya lain', rupiah(c.extra)], ['Total', rupiah(c.total)], ['Per pcs', rupiah(c.perPcs)]];
  return { html: table(rows), rows };
}
const today = () => new Date().toLocaleDateString('id-ID');
/** Satu pilihan ekspor: [format, judul, keterangan, aksi]. */
const sheetExport = (title, spec, drawing, name) => ['PDF', 'Lembar ringkasan', 'A4, gambar 3D dan data utama', () => guard(() => download(`${name}_ringkasan.pdf`, sheetPDF({
  title, project: state.project.name, company: state.project.company, date: today(), rows: spec, drawing, image: picture() })))];
const rabExport = rows => ['CSV', 'Estimasi biaya (RAB)', 'Bisa dibuka di Excel', () => download('rab.csv', '\ufeff' + [['Proyek', state.project.name], ['Jumlah produksi', state.rab[state.mode].qty], ...rows]
  .map(q => q.map(v => `"${String(v).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`).join(',')).join('\r\n'))];
/** dimsFor(size) menghitung garis dimensi untuk tinggi angka tertentu. */
const dimensionExports = (d, dimsFor, title, rows, name) => [
  ['PDF', 'Gambar dimensi', 'A3 berskala, semua ukuran tertulis', () => guard(() => download(`${name}_dimensi.pdf`, dimensionPDF({ d, dimsFor, title, rows, project: state.project.name, company: state.project.company, date: today(), image: picture() })))],
  ['DXF', 'Gambar dimensi', 'Untuk AutoCAD, dimensi di layer terpisah', () => download(`${name}_dimensi.dxf`, toDXF(d, dimsFor(dimSize(d)), dimSize(d)))]];
const cutExports = (d, name) => [
  ['DXF', 'Pola potong', 'Hanya garis potong dan lipat', () => download(`${name}.dxf`, toDXF(d))],
  ['PDF', 'Pola potong 1:1', 'Satu halaman ukuran asli', () => download(`${name}.pdf`, toPDF(d))],
  ['PDF', 'Pola potong A4', `${tileCount(d).total} halaman, disambung`, () => guard(() => download(`${name}_A4.pdf`, tiledPDF(d, name)))],
  ['SVG', 'Pola potong', 'Untuk Illustrator atau CorelDRAW', () => download(`${name}.svg`, toSVG(d))]];

let wasm, current = null;
function validate(p) {
  for (const [k, label, kind] of FIELDS[state.mode]) {
    if (kind) continue;
    const zeroOk = ['foam', 'kerf', 'gap'].includes(k);
    if (!Number.isFinite(p[k]) || p[k] < 0 || (!zeroOk && p[k] === 0) || p[k] > 10000) throw new Error(`Isi "${label}" dengan angka ${zeroOk ? '0' : 'lebih dari 0'} sampai 10000`);
  }
  if (state.mode === 'enc') {
    if (p.boss && (2 * p.bossInset >= Math.min(p.L, p.W) || p.bossH >= p.H)) throw new Error('Dudukan PCB tidak muat di dalam casing');
    if (Math.min(p.L, p.W) <= 2 * p.gap + 4) throw new Error('Ukuran dalam terlalu kecil');
    for (const h of p.holes) if (!(h.w > 0 && (h.shape === 'bulat' || h.h > 0) && Number.isFinite(h.x) && Number.isFinite(h.y))) throw new Error('Data lubang belum lengkap');
  }
}
let history = createHistory(), projectId = null;
let recordTimer, ready = false, applying = false;
const buttons = () => { $('#undo').disabled = !history.canUndo; $('#redo').disabled = !history.canRedo; };
function commit() {
  clearTimeout(recordTimer);
  if (ready && history.record(state)) { projects.save(projectId, JSON.stringify(state)); buttons(); }
}
function remember() {
  if (!ready || applying) return;
  clearTimeout(recordTimer);
  recordTimer = setTimeout(commit, 500);
}
function step(dir) {
  commit();
  const s = history[dir]();
  if (!s) return;
  applying = true;
  Object.assign(state, s);
  setMode(state.mode);
  applying = false;
  projects.save(projectId, JSON.stringify(state));
  buttons();
}
let boxView = 'pola';
const OPENS = { lembar: 'Lembar karton', palet: 'Kirim dan tumpuk', kontainer: 'Kirim dan tumpuk' };
/** Tab di atas pola: dus, isinya, lembar karton, palet, dan kontainer. */
function boxTabs() {
  const q = state.inner, has = hasInner();
  const tabs = [['pola', state.carton.type === 'rigid' ? 'Kertas pembungkus' : 'Pola dus'], ...(has && q.fill !== 'tanpa' ? [['isi', inner.FILLS[q.fill]]] : []), ...(has && q.kit ? [['kit', 'Box kecil']] : []), ...(state.carton.type === 'rigid' ? [['tebal', 'Karton tebal']] : []), ['lembar', 'Lembar'], ['palet', 'Palet'], ['kontainer', 'Kontainer']];
  if (!tabs.some(([k]) => k === boxView)) boxView = 'pola';
  $('#boxtabs').hidden = false;
  $('#boxtabs').replaceChildren(...tabs.map(([k, text]) => {
    const b = button(text, () => { boxView = k; if (closed.delete(OPENS[k])) buildForm(); update(); });
    b.classList.toggle('on', k === boxView);
    return b;
  }));
}
/** Nama dua potongan pada model yang terdiri dari dua bagian, dari kiri. */
const PARTS = { tray: ['alas', 'tutup'], drawer: ['laci', 'selongsong'], rigid: ['alas', 'tutup'] };
/** Susunan di lembar karton: hasil hitungan, gambar, dan ekspor. */
function showSheet(d, name) {
  const s = nested(d), qty = Math.max(1, state.rab.carton.qty || 1), rows = [['Ukuran lembar', `${mm(s.W)} x ${mm(s.H)} mm`]];
  if (!s.count) return { rows: [...rows, ['Pola tidak muat', 'Pakai lembar lebih besar']], exports: [], s };
  const [one, two] = PARTS[state.carton.type] ?? [], split = s.each && s.each.map((n, i) => [`Lembar khusus ${[one, two][i]}`, `${Math.ceil(qty / n)} lembar, isi ${n}`]);
  rows.push(...(split ?? [['Isi tiap lembar', `${s.count} dus`]]), ['Karton terpakai', `${Math.round(s.used * 100)}%`], [`Lembar untuk ${qty} dus`, `${s.total} lembar`]);
  const drawing = () => sheetDrawing(s), title = 'Susunan di lembar karton', file = `${name}_lembar`;
  if (boxView === 'lembar') { $('#note2').textContent = `${split ? `${s.each[0]} ${one} atau ${s.each[1]} ${two}` : `${s.count} dus`} per lembar, terpakai ${Math.round(s.used * 100)}%`; show2D({ ...drawing(), real: [s.W, s.H] }, title); }
  return { s, rows, exports: [['PDF', title, 'A3 berskala', () => guard(() => download(`${file}.pdf`, dimensionPDF({ d: drawing(), dimsFor: around(s.W, s.H, s.sheets.length > 1 ? s.W : 0), title, rows, project: state.project.name, company: state.project.company, date: today(), image: picture(), legend: 'Hitam: tepi lembar. Merah: potong. Biru putus-putus: lipat.' })))],
    ['DXF', title, 'Lembar penuh untuk mesin potong', () => download(`${file}.dxf`, toDXF(drawing()))]] };
}
const around = (W, H, top = 0) => size => [...(top ? chain('x', [0, W], -size * 2.4, 0) : chain('x', [0, W], H + size * 2.4, H)), ...chain('y', [0, H], W + size * 2.4, W)];
/** Kekuatan tumpuk, palet, dan kontainer. */
function showShip(name) {
  const { size, strong, pal, box } = freight(), q = plan(), qty = Math.max(1, state.rab.carton.qty || 1), kg = v => `${mm(Math.round(v))} kg`, rows = [['Ukuran luar dus', `${size.map(mm).join(' x ')} mm`]];
  if (strong.why) rows.push(['Kekuatan tumpuk', strong.why]);
  else rows.push(['Kuat tekan di lab (BCT)', kg(strong.bct)], ['Beban aman di atas dus', kg(strong.safe)], ['Tumpukan maksimal', strong.layers === null ? 'Isi berat dus dulu' : `${strong.layers} lapis`]);
  const base = rows.slice();
  const palRows = [['Isi palet', pal.count ? `${pal.count} dus (${pal.per} x ${pal.layers} lapis)` : '0 dus'], ['Dibatasi oleh', pal.limit], ...(pal.count ? [['Tinggi dengan palet', `${mm(r(pal.tall))} mm`], ...(q.weight > 0 ? [['Berat dengan palet', kg(pal.kg)]] : []), [`Palet untuk ${qty} dus`, `${Math.ceil(qty / pal.count)} palet`]] : [])];
  const boxRows = [['Kontainer', box.c.name], ['Isi kontainer', box.count ? `${box.count} dus${q.onPallet ? ` (${box.units} palet)` : ''}` : '0 dus'], ['Dibatasi oleh', box.limit], ...(box.count ? [...(q.weight > 0 ? [['Berat muatan', kg(box.kg)]] : []), [`Kontainer untuk ${qty} dus`, `${Math.ceil(qty / box.count)} kontainer`]] : [])];
  rows.push(...palRows, ...boxRows);
  const views = { palet: () => ship.topView(pal.A, pal.B, pal.items, q.slack), kontainer: () => ship.topView(box.c.L, box.c.W, box.items, q.onPallet ? 10 : q.slack) }, out = [];
  if (inShip()) { show2D(views[boxView](), boxView === 'palet' ? 'Satu lapis di palet, tampak atas' : `Kontainer ${box.c.name}, tampak atas`); $('#note2').textContent = boxView === 'palet' ? `${pal.count} dus per palet` : `${box.count} dus per kontainer`; }
  for (const [view, title, list, n] of [['palet', 'Susunan di palet', [...base, ...palRows], pal.count], ['kontainer', 'Susunan di kontainer', [...base, ...boxRows], box.count]]) if (n) out.push(['PDF', title, 'A3, tampak atas dan gambar 3D', () => guard(() => {
    const d = views[view]();
    download(`${name}_${view}.pdf`, dimensionPDF({ d, dimsFor: around(d.width, d.height), title, rows: list.map(([k, v]) => [k, String(v).slice(0, 34)]), project: state.project.name, company: state.project.company, date: today(), image: picture(view), legend: 'Hitam: tepi palet atau kontainer. Merah: letak muatan. Angka adalah perkiraan.' }));
  })]);
  return { rows, exports: out };
}
/** Pola dan ekspor untuk isi dus. */
function showInner(p) {
  const q = innerData(), notes = inner.notes(q, p), rows = [], out = [], area = inner.fillArea(q, p), size = (...v) => `${v.map(mm).join(' x ')} mm`;
  let fill = null, small = null;
  try { fill = area.L > 0 && q.fillH > 0 ? inner.filling(q, p) : null; } catch { /* alasannya ada di notes */ }
  try { small = q.kit ? inner.kit(q) : null; } catch { notes.push('Ukuran box kecil belum benar'); }
  if (fill && q.fill === 'sekat') rows.push(['Ukuran tiap ruang', size(fill.cell.L, fill.cell.W, q.fillH)], ...fill.kinds.map(k => [k.name, `${k.qty} lembar`]));
  if (fill && q.fill === 'dudukan') rows.push(['Dudukan', size(area.L - 1, area.W - 1, q.fillH)]);
  if (fill && inner.isFoam(q)) rows.push([inner.FILLS[q.fill], size(area.L, area.W, q.fillH)], ...(q.pad > 0 ? [['Lembar penutup', size(area.L, area.W, q.pad)]] : []));
  if (small) { const s = inner.kitInner(q); rows.push(['Box kecil, ukuran dalam', size(s.L, s.W, s.H)]); }
  if (fill) {
    const title = inner.FILLS[q.fill], file = q.fill;
    out.push([`Isi dus: ${title.toLowerCase()}`, fill.views ? foamExports(fill.views, fill.d, title, rows.slice(0, q.pad > 0 ? 2 : 1), file)
      : [...dimensionExports(fill.d, fill.dims, title, [...rows.slice(0, 3), ['Bahan', `Karton, tebal ${mm(q.t)} mm`]], file), ...cutExports(fill.d, file)]]);
  }
  if (small) out.push(['Isi dus: box kecil', [...dimensionExports(small.d, small.dims, 'Box kecil', [rows.at(-1), ['Ukuran luar', size(q.kitL, q.kitW, q.kitH)], ['Bahan', `Karton, tebal ${mm(q.t)} mm`]], 'box_kecil'), ...cutExports(small.d, 'box_kecil')]]);
  if (boxView === 'isi' || boxView === 'kit') {
    $('#design').hidden = true;
    $('#note2').textContent = '';
    if (boxView === 'kit' && small) show2D(small.d, 'Pola box kecil');
    else if (boxView === 'isi' && fill && q.fill === 'sekat') show2D(fill.d, 'Pola sekat');
    else if (boxView === 'isi' && area.L > 0) {
      $('#foam').hidden = false;
      $('#cap2').textContent = q.fill === 'dudukan' ? 'Lubang dudukan, tampak atas' : `${inner.FILLS[q.fill]}, tampak atas`;
      foamEditor($('#foam'), { items: state.inner.items, area, H: q.fillH, through: q.fill === 'dudukan', color: { busa: '#475569', sterofoam: '#eef0f1', dudukan: '#c49a62' }[q.fill], onChange: rebuild => { if (rebuild) buildForm(); update(); } });
    }
  }
  return { notes, rows, exports: out };
}
/** Ekspor busa: gambar 3 tampak untuk pembuat busa dan garis potong dari atas. */
function foamExports(v, top, title, rows, file) {
  const legend = 'Garis putus-putus: rongga yang tidak terlihat dari sisi itu.';
  return [['PDF', 'Gambar 3 tampak', 'A3 berskala, untuk pembuat busa', () => guard(() => download(`${file}_3_tampak.pdf`, dimensionPDF({ ...v, dimsFor: v.dims, legend, title, rows: [...rows, ...v.rows], project: state.project.name, company: state.project.company, date: today(), image: picture() })))],
    ['DXF', 'Gambar 3 tampak', 'Untuk AutoCAD, dengan dimensi', () => { const s = dimSize(v.d); download(`${file}_3_tampak.dxf`, toDXF(v.d, v.dims(s), s, v.texts(s))); }],
    ...cutExports(top, `${file}_potong`)];
}
let caseView = 'potong';
function fitCase() {
  const p = state.case, size = arrange(p.items, Math.sqrt(p.items.reduce((a, i) => a + (i.w + 10) * (i.h + 10), 0)) * 1.3);
  p.L = Math.max(10, Math.ceil(size.L - 2 * p.foam));
  p.W = Math.max(10, Math.ceil(size.W - 2 * p.foam));
  p.H = Math.ceil(Math.max(...p.items.map(i => i.depth)));
  buildForm();
  update();
}
for (const b of document.querySelectorAll('#casetabs button')) b.onclick = () => {
  caseView = b.dataset.view;
  document.querySelectorAll('#casetabs button').forEach(x => x.classList.toggle('on', x === b));
  update();
};
function update() {
  remember();
  const p = state[state.mode], open = +$('#angle').value / 100;
  $('#err').textContent = '';
  $('#design').hidden = true;
  $('#foam').hidden = true;
  $('#casetabs').hidden = true;
  $('#boxtabs').hidden = true;
  if (state.mode === 'carton') boxTabs();
  $('#peekbox').hidden = !hasInner() || inShip();
  $('#plan').hidden = true;
  $('#where').textContent = $('#where').title = state.project.name.trim() || 'Tanpa nama';
  $('#cap2').textContent = $('#note2').textContent = '';
  $('#foldbox').hidden = state.mode !== 'carton' || inShip();
  $('#open').hidden = state.mode === 'carton';
  $('#two').style.display = state.mode === 'enc' ? 'none' : '';
  $('main').style.gridTemplateRows = state.mode === 'enc' ? '1fr' : state.mode === 'carton' ? 'minmax(0,2fr) minmax(0,3fr)' : 'minmax(0,1fr) minmax(0,1fr)';
  let exports = [], info = '', cost = '', planInfo = ['', ''];
  if (state.mode === 'enc') restore();
  try {
    validate(p);
    if (state.mode === 'carton') {
      const d = MODELS[p.type].draw(p);
      const panels = findPanels(d);
      flat = { d, panels, roots: foldTree(panels, p.type, p.t) };
      showCarton();
      $('#design').hidden = ['tebal', 'lembar', 'palet', 'kontainer'].includes(boxView);
      editor.set(state.design, panels, d, p.type, MATERIALS.carton[p.mat].out);
      const outer = outerSize(p.type, p), size = v => `${v.map(mm).join(' x ')} mm`;
      $('#cap2').textContent = 'Pola dan desain';
      $('#note2').textContent = `Bentangan ${mm(d.width)} x ${mm(d.height)} mm`;
      const name = `${p.type}_${p.L}x${p.W}x${p.H}`;
      const sheet = showSheet(d, name), goods = showShip(name), price = state.rab.carton, more = [];
      if (hasInner()) {
        let used = { board: 0, foam: 0 };
        try { used = inner.usage(innerData(), p); } catch { /* alasannya ditulis di bawah oleh notes */ }
        if (used.board > 0) more.push({ name: 'karton isi', unit: used.board, unitLabel: 'm²', price: price.board });
        if (used.foam > 0) more.push({ name: inner.FILLS[state.inner.fill].toLowerCase(), unit: used.foam, unitLabel: 'm³', price: price[state.inner.fill] });
      }
      const board = p.type === 'rigid' ? rigidBoard(p) : null, bySheet = state.plan.bySheet && !board, whole = bySheet && sheet.s.count > 0;
      if (board) more.unshift({ name: 'kertas cetak', unit: d.width * d.height / 1e6, unitLabel: 'm²', price: price.wrap });
      if (board && boxView === 'tebal') { show2D(board, 'Karton tebal, garis biru = alur V'); $('#note2').textContent = `Bentangan ${mm(board.width)} x ${mm(board.height)} mm`; }
      const rab = whole ? rabRows(sheet.s.total / Math.max(1, price.qty || 1), 'lembar', more, price.sheet) : board ? rabRows(board.width * board.height / 1e6, 'm²', more, price.thick) : rabRows(d.width * d.height / 1e6, 'm²', more);
      cost = bySheet && !whole ? table([['Pola tidak muat di lembar karton', '']]) : rab.html;
      planInfo = [table(sheet.rows), table(goods.rows)];
      const sizes = [['Ukuran dalam', size([p.L, p.W, p.H])], ['Ukuran panel', size(panelSize(p.type, p))], ...(outer ? [['Ukuran luar (kira-kira)', size(outer)]] : []), [board ? 'Bentangan kertas' : 'Bentangan', size([d.width, d.height])], ...(board ? [['Bentangan karton tebal', size([board.width, board.height])]] : [])];
      info = table([...sizes, ['Luas bahan', `${mm(d.width * d.height / 1e4)} dm²`], ['Volume dalam', `${mm(p.L * p.W * p.H / 1e6)} L`]]);
      const spec = [['Model', MODELS[p.type].name], ...sizes, ['Bahan', `${materialName('carton', p)}, tebal ${mm(p.t)} mm`]];
      const dimsFor = s => dimensions(d, panels, s);
      exports = [
        ['Dimensi untuk vendor dan arsip', dimensionExports(d, dimsFor, MODELS[p.type].name, spec.slice(1), name)],
        ['Percetakan', [['Cek', 'Cek sebelum cetak', 'Periksa teks dan gambar', () => check(d, panels)],
          ['PDF', 'Desain CMYK (vektor)', 'Untuk percetakan, standar warna FOGRA39', () => check(d, panels, async () => { try { download(`${name}_cmyk.pdf`, await cmykPDF(d, state.design, panels, name)); } catch (e) { toast(e.message); } })],
          ['PDF', 'Desain RGB', 'Untuk dilihat atau printer kantor', () => check(d, panels, () => guard(() => download(`${name}_cetak.pdf`, designPDF(d, panels, name))))]]],
        ['Pemotongan', cutExports(d, name)],
        ...(sheet.exports.length + goods.exports.length ? [['Produksi dan kirim', [...sheet.exports, ...goods.exports]]] : []),
        ['Dokumen', [sheetExport('Pola kemasan', spec, d, name), rabExport(rab.rows)]]];
      if (board) {
        const boardPanels = findPanels(board), rows = [...spec.slice(1), ['Pengerjaan', 'Alur V 90 derajat di sisi dalam']];
        foldTree(boardPanels, 'tray');
        exports.splice(1, 0, ['Karton tebal', [...dimensionExports(board, s => dimensions(board, boardPanels, s), 'Karton tebal rigid box', rows, `${name}_karton`), ...cutExports(board, `${name}_karton`)]]);
      }
      if (hasInner()) {
        const part = showInner(p);
        $('#err').textContent = part.notes.join('\n');
        info += table(part.rows);
        exports.splice(1, 0, ...part.exports);
      }
    } else if (state.mode === 'case') {
      const c = hardCase({ ...p, density: MATERIALS.case[p.mat].density }), d = layoutDrawing(c.layout);
      const area = { L: c.inner.L, W: c.inner.W };
      if (p.items.length) c.foams[2].name = 'Busa tengah (potong sesuai layout)';
      show(caseModel(c, p, open));
      $('#casetabs').hidden = false;
      if (caseView === 'busa') {
        $('#foam').hidden = false;
        $('#cap2').textContent = 'Layout busa, tampak atas';
        foamEditor($('#foam'), { items: p.items, area, H: p.H, onFit: fitCase, onChange: rebuild => { if (rebuild) buildForm(); update(); } });
      } else show2D(d, `Susunan potong: ${c.layout.sheets.length} lembar ${p.sheetW} x ${p.sheetH} mm`);
      info = table([['Ukuran luar', `${r(c.outer.L)} x ${r(c.outer.W)} x ${r(c.outer.H)}`], ['Berat panel (perkiraan)', `${mm(Math.round(c.weightKg * 100) / 100)} kg`],
        ...c.panels.map(q => [`${q.name} (${q.qty}x)`, `${r(q.w)} x ${r(q.h)}`]), ...c.foams.map(q => [q.name, q.size.map(r).join(' x ')]),
        ...Object.entries(c.hardware).map(([k, v]) => [k, `${v} buah`])]);
      const rab = rabRows(c.layout.sheets.length, 'lembar');
      const spec = [['Ukuran alat', `${p.L} x ${p.W} x ${p.H} mm`], ['Ukuran luar', `${r(c.outer.L)} x ${r(c.outer.W)} x ${r(c.outer.H)} mm`],
        ['Bahan', `${materialName('case', p)}, tebal ${mm(p.t)} mm; busa ${p.foam} mm`],
        ...c.panels.map(q => [`${q.name} (${q.qty}x)`, `${r(q.w)} x ${r(q.h)} mm`]), ...Object.entries(c.hardware).map(([k, v]) => [k, `${v} buah`])];
      cost = rab.html;
      // RAB dihitung per lembar utuh untuk seluruh jumlah produksi
      const caseDims = s => rectDimensions(d, s);
      exports = [
        ['Dimensi untuk vendor dan arsip', dimensionExports(d, caseDims, 'Hard case, susunan potong', spec, 'hardcase')],
        ['Pemotongan panel', cutExports(d, 'hardcase_potong')],
        ['Dokumen', [['CSV', 'Daftar potong', 'Panel, busa, dan perangkat keras', () => download('hardcase_daftar.csv', '\ufeff' + toCSV(c))],
          sheetExport('Hard case', spec, d, 'hardcase'), rabExport(rab.rows)]]];
      if (p.items.length || p.foam > 0) {
        // tanpa daftar alat, busa tengah berlubang seukuran alat
        const cavities = p.items.length ? p.items : [{ name: 'Alat', shape: 'kotak', w: p.L, h: p.W, depth: p.H, x: p.foam, y: p.foam }];
        const foam = foamDrawing(cavities, area), { notes } = problems(p.items, area, p.H);
        $('#err').textContent = notes.join('\n');
        const views = inner.threeViews({ ...area, H: p.H, items: cavities });
        const plain = c.foams.slice(0, 2).map(q => [q.name, `${q.size.map(mm).join(' x ')} mm`]);
        exports.splice(2, 0, ['Layout busa', [...foamExports(views, foam, 'Busa tengah', [['Busa tengah', `${mm(area.L)} x ${mm(area.W)} x ${mm(p.H)} mm`], ...(p.foam > 0 ? plain : [])], 'layout_busa').slice(0, 2), ['DXF', 'Busa', 'Garis potong alat', () => download('layout_busa.dxf', toDXF(foam))],
          ['DXF', 'Busa dengan dimensi', 'Ukuran tiap alat', () => download('layout_busa_dimensi.dxf', toDXF(foam, rectDimensions(foam, dimSize(foam)), dimSize(foam)))],
          ['PDF', 'Busa 1:1', 'Satu halaman ukuran asli', () => download('layout_busa.pdf', toPDF(foam))], ['SVG', 'Busa', 'Untuk laser cutting', () => download('layout_busa.svg', toSVG(foam))]]]);
      }
    } else {
      if (!wasm) return;
      current?.base.delete(); current?.lid.delete(); current = null;
      current = enclosure(wasm, p);
      show(encModel(current, open));
      $('#err').textContent = current.warnings.join('\n');
      const o = current.outer, grams = (current.base.volume() + current.lid.volume()) / 1000 * MATERIALS.enc[p.mat].density;
      info = table([['Ukuran luar', `${r(o.L)} x ${r(o.W)} x ${r(o.H)} mm`], ['Volume plastik (solid)', `${((current.base.volume() + current.lid.volume()) / 1000).toFixed(1)} cm³`],
        ['Berat bila solid', `${Math.round(grams)} g`]]);
      const e = current;
      // dihitung solid (batas atas)
      const rab = rabRows(grams / 1000, 'kg');
      const spec = [['Ukuran dalam', `${p.L} x ${p.W} x ${p.H} mm`], ['Ukuran luar', `${r(o.L)} x ${r(o.W)} x ${r(o.H)} mm`], ['Tebal dinding', `${p.t} mm`],
        ['Bahan', `${MATERIALS.enc[p.mat].name}, alas ${COLORS[p.baseColor][0].toLowerCase()}, tutup ${COLORS[p.lidColor][0].toLowerCase()}`],
        ...p.holes.map((h, i) => [`Lubang ${i + 1} (${h.face})`, `${h.shape === 'bulat' ? 'd ' + h.w : h.w + ' x ' + h.h} di X ${h.x}, Y ${h.y}`])];
      cost = rab.html;
      exports = [['Cetak 3D', [['STL', 'Alas casing', 'Siap masuk slicer', () => download('casing_alas.stl', toSTL(e.base.getMesh()))], ['STL', 'Tutup casing', 'Siap masuk slicer', () => download('casing_tutup.stl', toSTL(e.lid.getMesh()))]]],
        ['Dokumen', [sheetExport('Casing elektronik', spec, null, 'casing'), rabExport(rab.rows)]]];
    }
  } catch (err) {
    $('#err').textContent = err.message;
    $('#plan').hidden = true;
    show(new THREE.Group());
    $('#design').hidden = true;
  }
  $('#info').innerHTML = info;
  if (state.mode === 'carton') ['#sheetinfo', '#shipinfo'].forEach((id, i) => { $(id).innerHTML = planInfo[i]; });
  showSample(exports.length > 0 && !(state.mode === 'carton' && inShip()));
  $('#rab').innerHTML = cost;
  setTimeout(remember);
  $('#export').disabled = !exports.length;
  $('#exports').replaceChildren(...exports.flatMap(([title, list]) => {
    const h = document.createElement('h3'), grid = document.createElement('div');
    h.textContent = title;
    grid.className = 'grid';
    grid.append(...list.map(([format, name, note, fn]) => {
      const b = button('', () => { $('#exportbox').close(); fn(); });
      b.append(...[['em', format], ['b', name], ['small', note]].map(([tag, textContent]) => Object.assign(document.createElement(tag), { textContent })));
      return b;
    }));
    return [h, grid];
  }));
}
$('#export').onclick = () => $('#exportbox').showModal();
for (const box of document.querySelectorAll('dialog')) box.addEventListener('click', e => { if (e.target === box) box.close(); });
function restore() {
  $('main').classList.remove('max');
  document.querySelectorAll('main section').forEach(x => x.classList.remove('big'));
}
for (const b of document.querySelectorAll('.grow')) b.onclick = () => {
  const big = b.closest('section'), on = !big.classList.contains('big');
  restore();
  big.classList.toggle('big', on);
  $('main').classList.toggle('max', on);
};
fillIcons(document);

function setMode(m) {
  state.mode = m;
  $('#kind').innerHTML = icon(ICONS[m]);
  $('#kind').title = KINDS[m];
  buildForm();
  update();
}
$('#angle').oninput = update;
$('#peek').oninput = () => { if (state.mode === 'carton' && flat) showCarton(); };
$('#fold').oninput = () => { if (state.mode === 'carton' && flat) showCarton(); };
$('#logo').src = $('#logo2').src = $('#logo3').src = logo;
$('#about').onclick = () => $('#aboutbox').showModal();
const fileName = () => state.project.name.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').trim().slice(0, 60) || 'proyek';
$('#save').onclick = () => download(`${fileName()}.boxstudio.json`, JSON.stringify(state, null, 2));
$('#load').onclick = () => $('#file').click();
function loadProject(data) {
    if (!['carton', 'case', 'enc'].includes(data.mode)) throw new Error();
    for (const k of ['name', 'company']) if (typeof data.project?.[k] === 'string') state.project[k] = data.project[k];
    for (const m of ['carton', 'case', 'enc']) for (const k of Object.keys(state.rab[m])) if (Number.isFinite(data.rab?.[m]?.[k])) state.rab[m][k] = data.rab[m][k];
    // harga yang belum ada di proyek lama kembali ke nilai awal, bukan dari proyek sebelumnya
    for (const k of ['sheet', 'thick', 'wrap', 'board', 'busa', 'sterofoam']) if (!Number.isFinite(data.rab?.carton?.[k])) state.rab.carton[k] = JSON.parse(defaults).rab.carton[k];
    if (data.carton && !Object.hasOwn(MODELS, data.carton.type)) throw new Error();
    for (const k of ['carton', 'case', 'enc']) for (const key of Object.keys(state[k])) {
      const v = data[k]?.[key];
      if (v !== undefined && typeof v === typeof state[k][key]) state[k][key] = v;
    }
    // pilihan model tidak terbawa dari proyek sebelumnya
    state.carton.grip = data.carton?.grip === true;
    state.carton.lidH = data.carton?.lidH > 0 ? data.carton.lidH : 0;
    state.carton.handle = data.carton?.handle === 'plastik' ? 'plastik' : 'lubang';
    // proyek lama belum menyimpan nama bahan
    for (const k of ['carton', 'case', 'enc']) state[k].mat = known(k, state[k], data[k]?.mat);
    state.inner = inner.cleanInner(data.inner);
    state.plan = ship.cleanPlan(data.plan, SHEETS);
    boxView = 'pola';
    state.enc.baseColor = knownColor(state.enc.mat, data.enc?.baseColor, 'biru');
    state.enc.lidColor = knownColor(state.enc.mat, data.enc?.lidColor, 'oranye');
    // hanya terima nilai lubang yang dikenal
    state.enc.holes = state.enc.holes.filter(h => FACES.includes(h.face)).map(h => ({ face: h.face, shape: h.shape === 'bulat' ? 'bulat' : 'kotak', x: +h.x, y: +h.y, w: +h.w, h: +h.h }));
    state.case.items = cleanItems(data.case?.items);
    state.design = data.design ? cleanDesign(data.design) : emptyDesign();
    setMode(data.mode);
}
$('#file').onchange = async e => {
  try {
    const [main, ...others] = split(JSON.parse(await e.target.files[0].text()), JSON.parse(defaults));
    openProject(main);
    for (const d of others) await projects.save(newId(), JSON.stringify(d));
    if (others.length) { await projects.save(projectId, JSON.stringify(state)); toast(`File ini berisi ${others.length + 1} jenis desain. Jenis lainnya ada di Proyek terakhir.`); }
  } catch { $('#err').textContent = 'File proyek tidak valid'; }
  e.target.value = '';
};
const defaults = JSON.stringify(state);
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
function openProject(data, id = newId()) {
  ready = false;
  $('#menu').hidden = true;
  loadProject(data);
  projectId = id;
  history = createHistory();
  history.record(state);
  ready = true;
  buttons();
  projects.save(projectId, JSON.stringify(state));
}
async function showMenu() {
  commit();
  ready = false;
  for (const p of [...await projects.list()]) {
    let parts;
    try { parts = split(JSON.parse(p.data), JSON.parse(defaults)); } catch { continue; }
    if (parts.length > 1) await projects.replace(p.id, parts.map((d, i) => ({ id: i ? newId() : p.id, data: JSON.stringify(d) })));
  }
  const saved = await projects.list();
  const cards = saved.map(p => {
    let data;
    try { data = JSON.parse(p.data); } catch { return null; }
    const card = document.createElement('div');
    card.className = 'card';
    const name = document.createElement('b'), info = document.createElement('small');
    name.textContent = data.project?.name || 'Tanpa nama';
    info.textContent = `${KINDS[data.mode] ?? ''} · ${new Date(p.updated).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`;
    const del = button('Hapus', async e => {
      e.stopPropagation();
      if (del.textContent === 'Hapus') { del.textContent = 'Yakin hapus?'; return; }
      await projects.remove(p.id);
      if (p.id === projectId) projectId = null;
      showMenu();
    });
    card.innerHTML = icon(ICONS[data.mode] ?? 'box');
    card.append(name, info, del);
    card.onclick = () => { try { openProject(data, p.id); } catch { info.textContent = 'File proyek rusak'; } };
    return card;
  }).filter(Boolean);
  $('#recent').replaceChildren(...(cards.length ? cards : [Object.assign(document.createElement('p'), { textContent: 'Belum ada proyek. Pilih jenis di atas untuk mulai.' })]));
  $('#back').hidden = !projectId;
  $('#menu').hidden = false;
}
$('#home').onclick = $('#logo').onclick = showMenu;
$('#keys').onclick = () => $('#keysbox').showModal();
$('#back').onclick = () => { $('#menu').hidden = true; ready = true; };
for (const b of document.querySelectorAll('[data-new]')) b.onclick = () => {
  const data = JSON.parse(defaults);
  data.mode = b.dataset.new;
  data.project.name = { carton: 'Box baru', case: 'Koper baru', enc: 'Casing baru' }[data.mode];
  openProject(data);
};
$('#openfile').onclick = () => $('#file').click();
$('#undo').onclick = () => step('undo');
$('#redo').onclick = () => step('redo');
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (document.querySelector('dialog[open]')) return;
  if (!$('#menu').hidden) { if (k === 'escape' && !$('#back').hidden) $('#back').click(); return; }
  const does = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey ? { s: '#save', o: '#load', e: '#export' }[k] : k === '?' && !document.activeElement?.matches('input, textarea') ? '#keys' : null;
  if (does) { e.preventDefault(); if (!$(does).disabled) $(does).click(); return; }
  if (!$('#menu').hidden || !(e.ctrlKey || e.metaKey) || (k !== 'z' && k !== 'y')) return;
  if (document.activeElement?.matches('input[type=text], textarea')) return; // undo bawaan kolom teks
  e.preventDefault();
  step(k === 'y' || e.shiftKey ? 'redo' : 'undo');
});
const editor = createEditor($('#design'), () => { remember(); if (state.mode === 'carton' && flat) showCarton(); });
setMode('carton');
showMenu();
Module({ wasmBinary }).then(w => { w.setup(); wasm = w; if (state.mode === 'enc') update(); });

// Editor desain di atas pola: pilih satu atau banyak elemen, geser, ubah ukuran, putar, ratakan.
import { inside } from './fold.js';
import { panelNames, SAFE, SYMBOLS, qrImage } from './extras.js';
import { paint, center, anchor, image, emptyDesign, cleanDesign } from './design.js';
import { align, bounds, corners, distribute, gridFit, moveBy, rotateItems, scaleItems, snapBox, units } from './arrange.js';
import { barcodeImage, ean13, EAN_SIZE } from './barcode.js';
import { r } from './geometry.js';
import { dimensions, shape } from './dims.js';
import { icon, toast } from './icons.js';

const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const SHAPES = {
  Kotak: { type: 'rect', fill: '#3b82f6' }, 'Kotak sudut bulat': { type: 'rect', fill: '#3b82f6', round: true }, Lingkaran: { type: 'ellipse', fill: '#f59e0b', square: true },
  Segitiga: { type: 'triangle', fill: '#10b981', square: true }, Bintang: { type: 'star', fill: '#f59e0b', square: true }, 'Segi enam': { type: 'hexagon', fill: '#8b5cf6', square: true },
  Panah: { type: 'arrow', fill: '#1f2a37' }, Garis: { type: 'rect', fill: '#1f2a37', line: true, name: 'Garis' },
};
const KEYS = { r: 'Kotak', o: 'Lingkaran', l: 'Garis', t: 'Teks' }; // seret atau klik di pola untuk membuatnya
const LABELS = { image: 'Gambar', rect: 'Kotak', ellipse: 'Lingkaran', triangle: 'Segitiga', star: 'Bintang', hexagon: 'Segi enam', arrow: 'Panah' };
const TYPE_ICON = { text: 'text', image: 'image', ellipse: 'ellipse', triangle: 'triangle', star: 'star' };
const title = it => it.name || (it.type === 'text' ? it.text.split('\n')[0].slice(0, 40) || 'Teks' : LABELS[it.type]);
const newGroup = () => `g${Math.random().toString(36).slice(2, 9)}`;

export function createEditor(host, onChange) {
  const bar = el('div', { className: 'bar' }), body = el('div', { className: 'editor' });
  const stage = el('div', { className: 'stage' }), canvas = el('canvas', { tabIndex: 0 }), side = el('div', { className: 'inspector' });
  const props = el('div', { className: 'props' }), layers = el('div', { className: 'layers' });
  stage.append(canvas);
  side.append(props, layers);
  body.append(stage, side);
  host.append(bar, body);
  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/svg+xml', multiple: true, hidden: true });
  host.append(file);

  let stock = '#ffffff'; // warna bahan yang dipilih
  let design = emptyDesign(), panels = [], d = null, sel = [], face = null, view = { s: 1, x: 0, y: 0 }, drag = null;
  let zoom = 1, pan = [0, 0], guides = [], names = [], replacing = null, hand = false, space = false, making = null;
  const show = { labels: true, safe: true, dims: true, magnet: true };

  const button = (text, fn, hint) => el('button', { type: 'button', textContent: text, onclick: fn, title: hint ?? text });
  // tombol bergambar; tanpa teks berarti hanya ikon
  const tool = (name, text, fn, hint) => { const b = button('', fn, hint ?? text); b.innerHTML = icon(name); if (text) b.append(text); b.setAttribute('aria-label', hint ?? text); return b; };
  const cut = () => el('span', { className: 'cut' });
  const free = () => sel.filter(it => !it.locked);

  // ---------- menambah elemen ----------
  function mainPanel() {
    if (face !== null) return face;
    const largest = panels.reduce((b, p, i) => (p.area > panels[b].area ? i : b), 0);
    const front = panels.findIndex((p, i) => names[i] === 'Depan' && p.area > panels[largest].area * 0.5);
    return front < 0 ? largest : front;
  }
  const blank = it => ({ rot: 0, font: 'sans-serif', fill: '#1f2a37', stroke: '#000000', strokeW: 0, text: '', size: 12, w: 30, h: 30, ...it });
  function add(it) {
    if (!panels.length) return;
    const b = panels[mainPanel()].box, item = blank(it);
    anchor(item, [b.x + b.w / 2, b.y + b.h / 2], panels);
    design.items.push(item);
    select([item]);
  }
  function select(items) { sel = items; face = null; changed(true); }
  const base = () => Math.min(...panels.map(p => Math.max(p.box.w, p.box.h)).sort((a, b) => b - a).slice(0, 2));
  function picker(id, label, options, fn) {
    const s = el('select', { id, title: `Tambah ${label.toLowerCase()}` });
    s.add(new Option(label, ''));
    for (const name of options) s.add(new Option(name, name));
    s.onchange = () => { const name = s.value; s.value = ''; s.blur(); if (name) fn(name); };
    return s;
  }
  function shapeOf(name) {
    const { square, line, round, ...it } = SHAPES[name], b = base();
    return { ...it, w: r(square ? b / 3 : b / 2), h: line ? 1 : r(square ? b / 3 : b / 4), ...(round && { radius: r(b / 24) }) };
  }
  const addShape = name => add(shapeOf(name));
  const newText = () => ({ type: 'text', text: 'Nama Produk', size: r(base() / 10), bold: true });
  /** Siapkan alat gambar: berikutnya seret di pola untuk membuatnya, atau klik untuk ukuran biasa. */
  function arm(name) {
    if (name) setHand(false);
    making = name;
    pointer.classList.toggle('on', !name && !hand);
    canvas.style.cursor = name ? 'crosshair' : hand ? 'grab' : '';
  }
  /** Ukuran elemen yang sedang digambar, dari titik awal seretan ke posisi sekarang. */
  function dragMake(p, e) {
    const { p: [x0, y0], name } = drag;
    if (name === 'Teks') return;
    let dx = p[0] - x0, dy = p[1] - y0;
    if (e.shiftKey && name !== 'Garis') { const m = Math.max(Math.abs(dx), Math.abs(dy)); dx = m * (Math.sign(dx) || 1); dy = m * (Math.sign(dy) || 1); }
    if (name === 'Garis') { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    if (!drag.item) { drag.item = blank(shapeOf(name)); design.items.push(drag.item); sel = [drag.item]; face = null; }
    Object.assign(drag.item, { w: Math.max(name === 'Garis' ? 1 : 0.5, r(Math.abs(dx))), h: Math.max(name === 'Garis' ? 1 : 0.5, r(Math.abs(dy))) });
    anchor(drag.item, [x0 + dx / 2, y0 + dy / 2], panels);
  }
  function addSymbol(name) {
    const src = SYMBOLS[name], s = r(base() / 4);
    image(src, () => draw());
    add({ type: 'image', src, w: s, h: s, name });
  }
  const pointer = tool('pointer', '', () => setHand(false), 'Pilih. Seret di area kosong untuk memilih banyak sekaligus (V)');
  const grab = tool('hand', '', () => setHand(true), 'Geser tampilan (H, atau tahan spasi)');
  function setHand(on) {
    hand = on; making = null;
    pointer.classList.toggle('on', !on); grab.classList.toggle('on', on);
    canvas.style.cursor = on ? 'grab' : '';
  }
  const options = el('details', { className: 'pop' }), summary = el('summary', { title: 'Pilihan tampilan' }), menu = el('div');
  summary.innerHTML = `${icon('view')}Tampilan`;
  options.append(summary, menu);
  menu.append(toggle('Dimensi', 'dims'), toggle('Label sisi', 'labels'), toggle('Area aman', 'safe'), toggle('Tempel ke garis bantu', 'magnet'));
  document.addEventListener('pointerdown', e => { if (!options.contains(e.target)) options.open = false; });
  bar.append(pointer, grab, cut(),
    tool('text', 'Teks', () => add(newText()), 'Tambah teks (T)'),
    tool('image', 'Gambar', pickFiles, 'Tambah gambar atau logo (I). Bisa memilih beberapa file sekaligus'),
    picker('shapes', 'Bentuk', Object.keys(SHAPES), addShape), picker('symbols', 'Simbol', Object.keys(SYMBOLS), addSymbol),
    tool('qr', 'QR', askQR, 'Tambah QR code (Q)'), tool('barcode', 'Barcode', askBarcode, 'Tambah barcode EAN-13 (B)'), cut(),
    options, tool('minus', '', () => zoomBy(1 / 1.3), 'Perkecil tampilan (-)'), tool('plus', '', () => zoomBy(1.3), 'Perbesar tampilan (+)'),
    tool('fit', '', fit, 'Pas layar (0)'), cut(),
    tool('trash', '', () => { Object.assign(design, emptyDesign()); face = null; select([]); }, 'Hapus semua desain (bisa diurungkan)'));
  setHand(false);
  function toggle(label, key) {
    const wrap = el('label', { textContent: label, className: 'check' }), c = el('input', { type: 'checkbox', checked: true });
    c.onchange = () => { show[key] = c.checked; refreshProps(); draw(); };
    wrap.prepend(c);
    return wrap;
  }

  // satu dialog untuk isian QR dan barcode
  const box = el('dialog'), form = el('form', { method: 'dialog' }), heading = el('h3'), hint = el('p'), text = el('input', { type: 'text', id: 'asktext', maxLength: 500 }), row = el('p', { className: 'row' });
  row.append(el('button', { value: 'ok', id: 'askok', className: 'primary', textContent: 'Tambah' }), el('button', { value: 'batal', textContent: 'Batal' }));
  form.append(heading, hint, text, row);
  box.append(form);
  host.append(box);
  let answer = null;
  function ask(titleText, hintText, placeholder, fn) {
    heading.textContent = titleText; hint.textContent = hintText;
    text.value = ''; text.placeholder = placeholder;
    answer = fn; box.returnValue = '';
    box.showModal();
  }
  box.onclose = () => { const v = text.value.trim(); if (box.returnValue === 'ok' && v) answer(v); };
  function askQR() {
    ask('QR code', 'Isi tautan atau teks', 'https://...', async v => {
      try { const src = await qrImage(v), s = r(base() / 3); image(src, () => draw()); add({ type: 'image', src, w: s, h: s, name: 'QR code' }); }
      catch { toast('Teks terlalu panjang untuk QR code'); }
    });
  }
  function askBarcode() {
    ask('Barcode EAN-13', 'Isi 12 atau 13 angka. Angka terakhir adalah angka pemeriksa dan bisa dihitung otomatis.', '899123456789', v => {
      const code = ean13(v);
      if (!code) return toast('Isi 12 angka, atau 13 angka dengan angka pemeriksa yang benar');
      const src = barcodeImage(code), k = Math.min(1, base() / 1.5 / EAN_SIZE.w);
      image(src, () => draw());
      add({ type: 'image', src, w: r(EAN_SIZE.w * k), h: r(EAN_SIZE.h * k), name: `Barcode ${code}` });
      if (k < 0.8) toast('Barcode lebih kecil dari 80% ukuran standar, mungkin sulit dipindai');
    });
  }

  function pickFiles() { replacing = null; file.multiple = true; file.click(); }
  // ---------- gambar dari file, seret, atau tempel ----------
  file.onchange = () => {
    const list = [...file.files];
    file.value = '';
    if (list.length) addFiles(list);
  };
  const usable = f => /^image\/(png|jpeg|svg\+xml)$/.test(f.type);
  async function read(f) {
    const src = await new Promise((ok, no) => { const q = new FileReader(); q.onload = () => ok(q.result); q.onerror = no; q.readAsDataURL(f); });
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = src; });
    image(src, () => draw());
    return { src, ratio: img.naturalHeight / img.naturalWidth || 1, name: f.name.replace(/\.\w+$/, '') };
  }
  async function addFiles(files, at) {
    const target = replacing;
    replacing = null;
    const good = files.filter(f => usable(f) && f.size <= 8e6), pics = [];
    for (const f of good) try { pics.push(await read(f)); } catch { /* dihitung di bawah */ }
    const failed = files.length - pics.length;
    if (failed) toast(`${failed} file dilewati. Pakai PNG, JPG, atau SVG, maksimal 8 MB`);
    if (!pics.length || !panels.length) return;
    if (target && design.items.includes(target)) {
      Object.assign(target, { src: pics[0].src, h: r(target.w * pics[0].ratio), name: pics[0].name });
      return changed(true);
    }
    const under = at ? panels.findIndex(p => inside(at, p.pts)) : -1, b = panels[under < 0 ? mainPanel() : under].box;
    const pad = Math.max(SAFE + 1, Math.min(b.w, b.h) * 0.06);
    const cells = pics.length > 1 ? gridFit(pics.map(q => q.ratio), { x: b.x + pad, y: b.y + pad, w: b.w - 2 * pad, h: b.h - 2 * pad })
      : (() => { const w = Math.min(base() / 2, b.w * 0.8, b.h * 0.8 / pics[0].ratio); return [{ x: at?.[0] ?? b.x + b.w / 2, y: at?.[1] ?? b.y + b.h / 2, w, h: w * pics[0].ratio }]; })();
    const items = pics.map((q, i) => { const c = cells[i], it = blank({ type: 'image', src: q.src, name: q.name, w: r(c.w), h: r(c.h) }); anchor(it, [c.x, c.y], panels); return it; });
    design.items.push(...items);
    select(items);
    if (items.length > 1) toast(`${items.length} gambar ditambahkan dan terpilih semua. Seret satu, semuanya ikut.`);
  }
  stage.ondragover = e => e.preventDefault();
  stage.ondrop = e => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles([...e.dataTransfer.files], point(e)); };

  // ---------- mengubah pilihan ----------
  const act = fn => () => { const list = free(); if (!list.length) return; fn(list); changed(true); };
  const remove = act(list => { design.items = design.items.filter(it => !list.includes(it)); sel = sel.filter(it => !list.includes(it)); });
  function copyOf(items, dx = 8, dy = 8) {
    const map = new Map(), copies = items.map(it => {
      const c = { ...it, locked: false };
      if (c.group) { if (!map.has(c.group)) map.set(c.group, newGroup()); c.group = map.get(c.group); }
      return c;
    });
    moveBy(copies, dx, dy, panels);
    design.items.push(...copies);
    return copies;
  }
  const duplicate = (items = sel) => { if (panels.length && items.length) select(copyOf(items)); };
  const group = act(list => { const id = newGroup(); list.forEach(it => { it.group = id; }); });
  const ungroup = act(list => list.forEach(it => { delete it.group; }));
  /** Pindah urutan lapisan: 'top', 'up', 'down', 'bottom'. */
  const order = to => act(list => {
    const all = design.items, picked = all.filter(it => list.includes(it)), rest = all.filter(it => !list.includes(it));
    if (to === 'top') design.items = [...rest, ...picked];
    else if (to === 'bottom') design.items = [...picked, ...rest];
    else if (to === 'up') for (let i = all.length - 2; i >= 0; i--) { if (list.includes(all[i]) && !list.includes(all[i + 1])) [all[i], all[i + 1]] = [all[i + 1], all[i]]; }
    else for (let i = 1; i < all.length; i++) if (list.includes(all[i]) && !list.includes(all[i - 1])) [all[i], all[i - 1]] = [all[i - 1], all[i]];
  })();
  const flip = key => act(list => {
    const b = bounds(list, panels), [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
    for (const it of list) {
      const [x, y] = center(it, panels);
      if (it.type !== 'text') it[key] = !it[key];
      it.rot = -it.rot || 0;
      anchor(it, key === 'flipX' ? [2 * cx - x, y] : [x, 2 * cy - y], panels);
    }
  });
  /** Salin pilihan ke sisi lain, dengan jarak yang sama dari pusat sisinya. */
  function copyTo(i) {
    const from = panels[sel[0].panel].box, to = panels[i].box;
    select(copyOf(sel, to.x + to.w / 2 - from.x - from.w / 2, to.y + to.h / 2 - from.y - from.h / 2));
  }
  /** Gambar atau bentuk menutup satu sisi penuh dan dipotong di garis sisinya. */
  const cover = act(([it]) => {
    const b = panels[it.panel].box, k = it.type === 'image' ? Math.max(b.w / it.w, b.h / it.h) : 0;
    Object.assign(it, { rot: 0, clip: true, w: r(k ? it.w * k : b.w), h: r(k ? it.h * k : b.h), u: 0.5, v: 0.5 });
  });
  /** Klik satu anggota grup berarti memilih seluruh grupnya. */
  const family = it => (it.group ? design.items.filter(q => q.group === it.group && !q.hidden) : [it]);
  const onFace = i => design.items.filter(it => it.panel === i && !it.locked && !it.hidden);

  // ---------- panel properti ----------
  function field(label, type, value, oninput, extra = {}) {
    const wrap = el('label', { textContent: label });
    const input = el(type === 'area' ? 'textarea' : type === 'select' ? 'select' : 'input');
    if (type === 'select') for (const o of extra.options) input.add(Array.isArray(o) ? new Option(o[1], o[0]) : new Option(o, o));
    else if (type !== 'area') input.type = type;
    if (type === 'number') { input.step = extra.step ?? 'any'; if (extra.min !== undefined) input.min = extra.min; }
    if (type === 'range') { input.min = 0; input.max = 100; }
    if (type === 'color') input.setAttribute('list', 'usedcolors');
    if (type === 'area') { input.rows = 2; wrap.className = 'wide'; }
    if (type === 'checkbox') input.checked = value; else input.value = value;
    input.oninput = () => {
      const v = type === 'checkbox' ? input.checked : type === 'number' || type === 'range' ? +input.value : input.value;
      if (type === 'number' && (input.value === '' || !Number.isFinite(v))) return;
      oninput(v);
      changed(false);
    };
    wrap.append(input);
    return wrap;
  }
  const part = (label, ...kids) => { const s = el('div', { className: 'part' }); if (label) s.append(el('h4', { textContent: label })); s.append(...kids); return s; };
  const icons = (...kids) => { const s = el('div', { className: 'icons' }); s.append(...kids); return s; };
  const colors = el('datalist', { id: 'usedcolors' });
  host.append(colors);
  const warning = el('span', { className: 'warn' });
  // teks dan gambar harus berada di dalam area aman sisinya
  function unsafe() {
    return design.items.filter(it => {
      if (it.hidden || (it.type !== 'text' && it.type !== 'image') || (it.clip && it.type === 'image')) return false;
      const b = panels[it.panel]?.box;
      return b && corners(it, panels).some(([x, y]) => x < b.x + SAFE - 0.01 || y < b.y + SAFE - 0.01 || x > b.x + b.w - SAFE + 0.01 || y > b.y + b.h - SAFE + 0.01);
    });
  }
  function refreshWarning() {
    const n = show.safe && panels.length ? unsafe().length : 0;
    warning.textContent = n ? `⚠ ${n} teks/gambar melewati area aman` : '';
  }
  const alignTools = many => icons(...[['alignL', 'left', 'Rata kiri'], ['alignC', 'center', 'Rata tengah mendatar'], ['alignR', 'right', 'Rata kanan'], ['alignT', 'top', 'Rata atas'], ['alignM', 'middle', 'Rata tengah tegak'], ['alignB', 'bottom', 'Rata bawah']]
    .map(([i, mode, label]) => tool(i, '', act(list => align(list, mode, panels)), `${label} ${many ? 'antar elemen' : 'pada sisi'}`)),
  ...(many ? [['spreadH', 'x', 'Samakan jarak mendatar'], ['spreadV', 'y', 'Samakan jarak tegak']].map(([i, axis, label]) => {
    const b = tool(i, '', act(list => distribute(list, axis, panels)), label);
    b.disabled = units(free()).length < 3;
    return b;
  }) : []));
  const orderTools = () => icons(tool('top', '', () => order('top'), 'Paling depan'), tool('front', '', () => order('up'), 'Maju satu lapis (])'), tool('back', '', () => order('down'), 'Mundur satu lapis ([)'), tool('bottom', '', () => order('bottom'), 'Paling belakang'),
    tool('flipH', '', flip('flipX'), 'Cerminkan kiri-kanan'), tool('flipV', '', flip('flipY'), 'Cerminkan atas-bawah'));
  function targets() {
    const count = {}, list = [];
    panels.forEach((p, i) => {
      if (names[i] === 'Lidah' || (sel[0] && i === sel[0].panel)) return;
      count[names[i]] = (count[names[i]] ?? 0) + 1;
      list.push([i, count[names[i]] > 1 ? `${names[i]} ${count[names[i]]}` : names[i], p.area]);
    });
    const largest = Math.max(...panels.map(p => p.area));
    return list.filter(q => q[2] > largest * 0.05);
  }
  function copyToField() {
    const f = field('Salin ke sisi', 'select', '', () => {}, { options: [['', 'Pilih sisi'], ...targets()] }), s = f.querySelector('select');
    s.oninput = () => { if (s.value !== '') copyTo(+s.value); };
    return f;
  }
  const lockField = on => field('Kunci', 'checkbox', on, v => { sel.forEach(it => { it.locked = v; }); refreshLater(); });
  const opacityField = list => field('Kepekatan (%)', 'number', Math.round((list[0].opacity ?? 1) * 100), v => { if (v >= 0 && v <= 100) list.forEach(it => { it.opacity = v / 100; }); }, { min: 0 });
  function single(it) {
    const set = k => v => { it[k] = v; }, b = panels[it.panel]?.box, [x, y] = b ? center(it, panels) : [0, 0], out = [];
    if (it.type === 'text') out.push(part('Teks', field('Isi', 'area', it.text, set('text')), field('Tinggi huruf (mm)', 'number', it.size, v => { if (v > 0) it.size = v; }),
      field('Font', 'select', it.font, set('font'), { options: [['sans-serif', 'Tanpa kait'], ['serif', 'Berkait'], ['monospace', 'Mesin tik']] }),
      field('Tebal', 'checkbox', it.bold, set('bold')), field('Miring', 'checkbox', it.italic, set('italic')),
      field('Rata baris', 'select', it.align ?? 'center', set('align'), { options: [['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan']] }),
      field('Jarak huruf (mm)', 'number', it.spacing ?? 0, set('spacing')), field('Warna', 'color', it.fill, set('fill')), opacityField([it])));
    else if (it.type === 'image') out.push(part('Gambar', opacityField([it]), field('Potong di tepi sisi', 'checkbox', !!it.clip, set('clip')),
      icons(button('Penuhi sisi', cover, 'Gambar menutup seluruh sisi ini'), button('Ganti', () => { replacing = it; file.multiple = false; file.click(); }, 'Ganti file gambar, letaknya tetap'))));
    else out.push(part(title(it), field('Isi', 'color', it.fill, set('fill')), field('Tanpa isi', 'checkbox', !!it.noFill, set('noFill')),
      field('Garis tepi', 'color', it.stroke, set('stroke')), field('Tebal garis (mm)', 'number', it.strokeW, v => { if (v >= 0) it.strokeW = v; }, { min: 0 }),
      ...(it.type === 'rect' ? [field('Sudut bulat (mm)', 'number', it.radius ?? 0, v => { if (v >= 0) it.radius = v; }, { min: 0 })] : []), opacityField([it]),
      field('Potong di tepi sisi', 'checkbox', !!it.clip, set('clip')), icons(button('Penuhi sisi', cover, 'Bentuk menutup seluruh sisi ini'))));
    const move = axis => v => { if (b) moveBy([it], axis === 0 ? b.x + v + it.w / 2 - center(it, panels)[0] : 0, axis === 1 ? b.y + v + it.h / 2 - center(it, panels)[1] : 0, panels); };
    const ratio = it.h / it.w, pair = el('div', { className: 'pair' });
    pair.append(field('X', 'number', r(x - it.w / 2 - (b?.x ?? 0)), move(0)), field('Y', 'number', r(y - it.h / 2 - (b?.y ?? 0)), move(1)));
    if (it.type !== 'text') pair.append(field('L', 'number', r(it.w), v => { if (v > 0) { it.w = v; if (it.type === 'image') it.h = v * ratio; } }, { min: 0 }),
      field('T', 'number', r(it.h), v => { if (v > 0) { it.h = v; if (it.type === 'image') it.w = v / ratio; } }, { min: 0 }));
    pair.append(field('Putar', 'number', r(it.rot), set('rot')));
    out.push(part('Letak, ukuran (mm), putaran (°)', pair));
    return out;
  }
  function many() {
    const list = free(), out = [], flat = list.filter(it => it.type !== 'image');
    const grouped = list.length > 1 && list[0].group && list.every(it => it.group === list[0].group);
    out.push(part(`${sel.length} elemen terpilih`, icons(tool('group', 'Grup', group, 'Jadikan satu grup (Ctrl/Cmd+G)'), tool('ungroup', 'Lepas grup', ungroup, 'Lepas grup (Ctrl/Cmd+Shift+G)')),
      el('p', { className: 'hint', textContent: grouped ? 'Satu grup. Klik dua kali untuk memilih satu anggotanya.' : 'Seret, putar, atau perbesar bersama.' })));
    out[0].querySelectorAll('button')[1].disabled = !list.some(it => it.group);
    if (list.length) out.push(part('Ubah bersama', ...(flat.length ? [field('Warna isi', 'color', flat[0].fill, v => flat.forEach(it => { it.fill = v; }))] : []), opacityField(list)));
    return out;
  }
  function refreshProps() {
    sel = sel.filter(it => design.items.includes(it));
    const used = [...new Set([design.bg, ...Object.values(design.faces), ...design.items.filter(it => it.type !== 'image').map(it => it.fill)])];
    colors.replaceChildren(...[...used, '#ffffff', '#000000'].slice(0, 16).map(value => el('option', { value })));
    const out = [];
    if (sel.length && sel.every(it => it.locked)) {
      out.push(part(sel.length > 1 ? `${sel.length} elemen terkunci` : 'Elemen terkunci', lockField(true), icons(tool('copy', 'Duplikat', () => duplicate()))));
    } else if (sel.length) {
      const several = units(free()).length > 1;
      out.push(...(sel.length > 1 ? many() : single(sel[0])), part(several ? 'Ratakan antar elemen' : 'Ratakan pada sisi', alignTools(several)), part('Lapisan', orderTools()),
        part('', copyToField(), lockField(false), icons(tool('copy', 'Duplikat', () => duplicate(), 'Duplikat (Ctrl/Cmd+D)'), tool('trash', 'Hapus', remove, 'Hapus (Delete)'))));
    } else {
      if (face !== null) {
        const here = onFace(face);
        const pickAll = button(`Pilih ${here.length} elemen di sisi ini`, () => select(here));
        out.push(part(`Sisi ${names[face]?.toLowerCase() ?? ''}`, field('Warna sisi ini', 'color', design.faces[face] ?? design.bg, v => { design.faces[face] = v; }),
          button('Ikut warna dasar', () => { delete design.faces[face]; changed(true); }), ...(here.length ? [pickAll] : [])));
      }
      out.push(part('Warna kemasan', field('Warna dasar', 'color', design.bg, v => { design.bg = v; }), button('Ikut warna bahan', () => { design.bg = stock; changed(true); })),
        el('p', { className: 'hint', textContent: 'Klik sisi atau elemen untuk mengubahnya. Seret di area kosong, atau Shift+klik, untuk memilih banyak elemen.' }));
    }
    props.replaceChildren(warning, ...out);
    refreshLayers();
  }
  function refreshLayers() {
    const rows = [...design.items].reverse().map(it => {
      const line = el('div', { className: `layer${sel.includes(it) ? ' on' : ''}${it.hidden ? ' off' : ''}` });
      const name = tool(TYPE_ICON[it.type] ?? 'rect', '', e => {
        const f = family(it);
        if (it.hidden) return;
        select(e.shiftKey || e.ctrlKey || e.metaKey ? (sel.includes(it) ? sel.filter(q => !f.includes(q)) : [...new Set([...sel, ...f])]) : f);
      }, `Pilih ${title(it)}`);
      name.append(el('span', { textContent: title(it) }));
      name.className = 'name';
      line.append(name, tool(it.hidden ? 'eyeoff' : 'eye', '', () => { it.hidden = !it.hidden; if (it.hidden) sel = sel.filter(q => q !== it); changed(true); }, it.hidden ? 'Tampilkan' : 'Sembunyikan'),
        tool(it.locked ? 'lock' : 'unlock', '', () => { it.locked = !it.locked; changed(true); }, it.locked ? 'Buka kunci' : 'Kunci'));
      return line;
    });
    const all = design.items.filter(it => !it.locked && !it.hidden);
    const head = el('div', { className: 'layerhead' });
    head.append(el('h4', { textContent: `Daftar elemen (${design.items.length})` }), button('Pilih semua', () => select(all), 'Pilih semua elemen (Ctrl/Cmd+A)'));
    layers.replaceChildren(...(rows.length ? [head, ...rows] : []));
  }
  const refreshLater = () => setTimeout(() => { refreshProps(); draw(); });

  // ---------- salin / tempel lewat clipboard sistem; gambar dari luar juga bisa ditempel ----------
  const typing = () => document.activeElement?.matches('input:not([type=checkbox]):not([type=color]):not([type=range]), textarea, select');
  const idle = () => host.hidden || !host.offsetParent || typing() || document.querySelector('dialog[open]') || document.querySelector('#menu:not([hidden])');
  const copy = e => {
    if (idle() || !sel.length) return;
    e.clipboardData.setData('text/plain', 'boxstudio:' + JSON.stringify(design.items.filter(it => sel.includes(it))));
    e.preventDefault();
    if (e.type === 'cut') remove();
  };
  document.addEventListener('copy', copy);
  document.addEventListener('cut', copy);
  document.addEventListener('paste', e => {
    if (idle()) return;
    const files = [...e.clipboardData.files].filter(usable), data = e.clipboardData.getData('text/plain');
    if (files.length) { replacing = null; addFiles(files); }
    else if (data.startsWith('boxstudio:')) {
      try { duplicate(cleanDesign({ items: [JSON.parse(data.slice(10))].flat() }).items.filter(it => (it.panel = Math.min(it.panel, panels.length - 1)) >= 0)); } catch { return; }
    } else return;
    e.preventDefault();
  });

  // ---------- tampilan ----------
  function fit() { zoom = 1; pan = [0, 0]; draw(); }
  function zoomBy(k, at) {
    const shift = show.dims ? 15 : 0;
    const next = Math.min(8, Math.max(0.5, zoom * k)), ratio = next / zoom;
    const [cx, cy] = at ?? [stage.clientWidth / 2, stage.clientHeight / 2];
    pan = [cx - (cx - view.x) * ratio - ((stage.clientWidth - d.width * view.s * ratio) / 2 - shift),
      cy - (cy - view.y) * ratio - ((stage.clientHeight - d.height * view.s * ratio) / 2 - shift)];
    zoom = next;
    draw();
  }
  canvas.onwheel = e => {
    e.preventDefault();
    const b = canvas.getBoundingClientRect();
    zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, [e.clientX - b.left, e.clientY - b.top]);
  };
  /** Bingkai pilihan: mengikuti putaran bila satu elemen, tegak lurus bila banyak. */
  function frame() {
    const list = free();
    if (!list.length) return null;
    if (list.length === 1) { const [x, y] = center(list[0], panels); return { x, y, w: list[0].w, h: list[0].h, rot: list[0].rot, list }; }
    const b = bounds(list, panels);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h, rot: 0, list };
  }
  const place = (f, i, j) => { const a = f.rot * Math.PI / 180, dx = i * f.w / 2, dy = j * f.h / 2; return [f.x + dx * Math.cos(a) - dy * Math.sin(a), f.y + dx * Math.sin(a) + dy * Math.cos(a)]; };
  const stretchy = f => f.list.length === 1 && f.list[0].type !== 'text' && f.list[0].type !== 'image';
  /** Pegangan di sudut dan tepi bingkai; benda kecil di layar cukup satu supaya masih bisa digeser. */
  function grips(f) {
    const small = Math.min(f.w, f.h) * view.s < 34;
    const list = small ? [[1, 1]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    if (stretchy(f)) { if (f.w * view.s > 60) list.push([0, 1], ...(small ? [] : [[0, -1]])); if (f.h * view.s > 60 || small) list.push([1, 0], ...(small ? [] : [[-1, 0]])); }
    return list.map(([i, j]) => ({ i, j, at: place(f, i, j) }));
  }
  const turnAt = f => { const a = f.rot * Math.PI / 180, k = f.h / 2 + 22 / view.s; return [f.x + k * Math.sin(a), f.y - k * Math.cos(a)]; };
  function draw() {
    const W = stage.clientWidth, H = stage.clientHeight, ratio = devicePixelRatio;
    if (!d || !W || !H) return;
    canvas.width = W * ratio; canvas.height = H * ratio;
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    // dimensi butuh ruang di luar pola: kiri/atas 40 px, kanan/bawah 70 px
    const room = show.dims ? [110, 100] : [40, 40], shift = show.dims ? 15 : 0;
    const s = Math.max(0.02, Math.min((W - room[0]) / d.width, (H - room[1]) / d.height)) * zoom;
    view = { s, x: (W - d.width * s) / 2 - shift + pan[0], y: (H - d.height * s) / 2 - shift + pan[1] };
    const ctx = canvas.getContext('2d');
    ctx.setTransform(s * ratio, 0, 0, s * ratio, view.x * ratio, view.y * ratio);
    paint(ctx, design, panels);
    const lines = (list, color, dash) => {
      ctx.strokeStyle = color; ctx.lineWidth = 1.2 / s; ctx.setLineDash(dash.map(v => v / s));
      for (const l of list) { ctx.beginPath(); l.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
      ctx.setLineDash([]);
    };
    lines(d.crease, '#0057d9', [6, 4]);
    lines(d.cut, '#e00000', []);
    const big = panels.filter(p => Math.min(p.box.w, p.box.h) * s > 26);
    if (show.safe) for (const p of big) {
      const { x, y, w, h } = p.box;
      lines([[[x + SAFE, y + SAFE], [x + w - SAFE, y + SAFE], [x + w - SAFE, y + h - SAFE], [x + SAFE, y + h - SAFE], [x + SAFE, y + SAFE]]], '#16a34a', [2, 3]);
    }
    for (const it of show.safe ? unsafe() : []) { const c = corners(it, panels); lines([[...c, c[0]]], '#dc2626', []); }
    if (show.labels) {
      // ukuran huruf tetap di layar; dilewati bila sisinya terlalu kecil
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
      panels.forEach((p, i) => {
        // sisi ujung memuat angka kedalaman, jadi namanya hanya muncul saat dimensi dimatikan
        if (show.dims && p.parent !== null && p.links.length === 1) return;
        const { x, y, w, h } = p.box, size = show.dims ? '' : `${Math.round(w)} × ${Math.round(h)}`;
        ctx.font = `${11 / s}px system-ui`;
        if (Math.max(ctx.measureText(names[i]).width, ctx.measureText(size).width) > w - 4 / s || h * s < 30) return;
        ctx.lineWidth = 3 / s; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.fillStyle = '#111827';
        [names[i], size].forEach((t, k) => { const ty = y + h - ((show.dims ? 8 : 17) - k * 13) / s; if (!t) return; ctx.strokeText(t, x + w / 2, ty); ctx.fillText(t, x + w / 2, ty); });
      });
    }
    if (show.dims) {
      const size = 7.6 / s;
      ctx.font = `${size * 1.35}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const parts = dimensions(d, panels, size).map(q => shape(q, size));
      ctx.strokeStyle = ctx.fillStyle = '#111827'; ctx.lineWidth = 0.8 / s;
      for (const q of parts) {
        for (const [a, b] of q.lines) { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
        for (const [a, b, c] of q.arrows) { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.fill(); }
      }
      ctx.lineWidth = 3 / s; ctx.strokeStyle = 'rgba(255,255,255,.9)';
      for (const q of parts) {
        ctx.save();
        ctx.translate(q.x, q.y); ctx.rotate(-q.rot * Math.PI / 180);
        ctx.strokeText(q.text, 0, 0); ctx.fillText(q.text, 0, 0);
        ctx.restore();
      }
    }
    refreshWarning();
    const loop = pts => [...pts, pts[0]];
    if (face !== null && panels[face]) lines([loop(panels[face].pts)], '#16a34a', [3, 2]);
    for (const g of guides) lines([g], '#db2777', [5, 3]);
    for (const it of sel) lines([loop(corners(it, panels))], it.locked ? '#6b7280' : '#0f5fd7', it.locked ? [2, 3] : []);
    const f = drag?.mode === 'marquee' ? null : frame();
    if (f) {
      if (f.list.length > 1) lines([loop(bounds4(f))], '#0f5fd7', [4, 3]);
      lines([[place(f, 0, -1), turnAt(f)]], '#0f5fd7', []);
      ctx.lineWidth = 1.5 / s; ctx.strokeStyle = '#0f5fd7'; ctx.fillStyle = '#fff';
      for (const { at: [x, y] } of grips(f)) { ctx.fillRect(x - 4.5 / s, y - 4.5 / s, 9 / s, 9 / s); ctx.strokeRect(x - 4.5 / s, y - 4.5 / s, 9 / s, 9 / s); }
      const [x, y] = turnAt(f);
      ctx.beginPath(); ctx.arc(x, y, 5 / s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (drag?.mode === 'marquee' && drag.box) {
      const b = drag.box;
      ctx.fillStyle = 'rgba(15,95,215,.12)'; ctx.fillRect(b.x, b.y, b.w, b.h);
      lines([loop([[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]])], '#0f5fd7', []);
    }
  }
  const bounds4 = f => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => place(f, i, j));
  let timer;
  function changed(panel) {
    sel = sel.filter(it => design.items.includes(it));
    draw(); // lebar teks diukur saat digambar, jadi panel properti menyusul
    if (panel) refreshProps();
    clearTimeout(timer);
    timer = setTimeout(onChange, 120);
  }

  // ---------- mouse dan sentuhan ----------
  const point = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left - view.x) / view.s, (e.clientY - b.top - view.y) / view.s]; };
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 9 / view.s;
  const hitAt = (p, test = () => true) => [...design.items].reverse().find(it => !it.hidden && test(it) && inside(p, corners(it, panels)));
  const snapshot = list => list.map(it => { const [x, y] = center(it, panels); return { ...it, x, y }; });
  canvas.onpointerdown = e => {
    canvas.focus();
    canvas.setPointerCapture(e.pointerId);
    const p = point(e), more = e.shiftKey || e.ctrlKey || e.metaKey, screen = [e.clientX, e.clientY];
    if (hand || space || e.button === 1) { drag = { mode: 'pan', screen, pan: [...pan] }; canvas.style.cursor = 'grabbing'; return; }
    if (e.button !== 0) return;
    if (making) { drag = { mode: 'make', screen, p, name: making }; return; }
    const f = frame();
    if (f && !more) {
      const start = { screen, p, f, list: f.list, from: snapshot(f.list) };
      if (near(p, turnAt(f))) return void (drag = { mode: 'turn', ...start, a: Math.atan2(p[1] - f.y, p[0] - f.x) });
      const g = grips(f).find(q => near(p, q.at));
      if (g) return void (drag = { mode: 'size', ...start, i: g.i, j: g.j });
    }
    const hit = hitAt(p, it => !it.locked);
    if (!hit) {
      // elemen terkunci dilewati saat menyeret, tetapi klik biasa tetap memilihnya
      drag = { mode: 'marquee', screen, p, keep: more ? [...sel] : [], more };
      return;
    }
    const mates = family(hit).filter(it => !it.locked), had = sel.includes(hit);
    if (more) { sel = had ? sel.filter(it => !mates.includes(it)) : [...sel, ...mates]; face = null; refreshProps(); draw(); return; }
    if (!had) sel = mates;
    if (e.altKey) sel = copyOf(free(), 0, 0);
    face = null;
    const list = free();
    drag = { mode: 'move', screen, p, list, from: snapshot(list), box: bounds(list, panels), narrow: had && !e.altKey ? mates : null };
    refreshProps();
    draw();
  };
  canvas.onpointermove = e => {
    const p = point(e);
    if (!drag) return void hover(p);
    const far = Math.hypot(e.clientX - drag.screen[0], e.clientY - drag.screen[1]) > 4;
    if (!drag.moved && !far) return;
    drag.moved = true;
    if (drag.mode === 'pan') { pan = [drag.pan[0] + e.clientX - drag.screen[0], drag.pan[1] + e.clientY - drag.screen[1]]; return draw(); }
    if (drag.mode === 'marquee') {
      const b = drag.box = { x: Math.min(p[0], drag.p[0]), y: Math.min(p[1], drag.p[1]), w: Math.abs(p[0] - drag.p[0]), h: Math.abs(p[1] - drag.p[1]) };
      const inBox = design.items.filter(it => { if (it.locked || it.hidden) return false; const q = bounds([it], panels); return q.x < b.x + b.w && b.x < q.x + q.w && q.y < b.y + b.h && b.y < q.y + q.h; });
      sel = [...new Set([...drag.keep, ...inBox.flatMap(family).filter(it => !it.locked)])];
      face = null;
      return draw();
    }
    ({ move: dragMove, turn: dragTurn, size: dragSize, make: dragMake })[drag.mode](p, e);
    changed(false);
  };
  function dragMove(p, e) {
    let dx = p[0] - drag.p[0], dy = p[1] - drag.p[1];
    // Shift menahan gerakan lurus
    if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    const b = { ...drag.box, x: drag.box.x + dx, y: drag.box.y + dy };
    guides = [];
    if (show.magnet) {
      const mid = [b.x + b.w / 2, b.y + b.h / 2], i = panels.findIndex(q => inside(mid, q.pts));
      const others = design.items.filter(it => it.panel === i && !it.hidden && !drag.list.includes(it)).map(it => bounds([it], panels));
      const snap = snapBox(b, [...(i < 0 ? [] : [panels[i].box]), ...others], 6 / view.s);
      if (!e.shiftKey || dx) dx += snap.dx;
      if (!e.shiftKey || dy) dy += snap.dy;
      guides = snap.guides;
    }
    drag.list.forEach((it, i) => anchor(it, [drag.from[i].x + dx, drag.from[i].y + dy], panels));
  }
  function dragTurn(p) {
    const { f, from } = drag, one = from.length === 1;
    let deg = (Math.atan2(p[1] - f.y, p[0] - f.x) - drag.a) * 180 / Math.PI;
    // tertarik ke kelipatan 45 derajat
    const total = one ? from[0].rot + deg : deg, step = Math.round(total / 45) * 45;
    deg += Math.abs(total - step) < 4 ? step - total : Math.round(total) - total;
    rotateItems(drag.list, from, [f.x, f.y], deg, panels);
  }
  function dragSize(p, e) {
    const { f, i, j, list, from } = drag, a = f.rot * Math.PI / 180, dx = p[0] - f.x, dy = p[1] - f.y;
    const local = [dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a)];
    // titik tetap = sudut seberang, atau pusat bila Alt ditahan
    const fix = e.altKey ? [0, 0] : [-i * f.w / 2, -j * f.h / 2], span = [i * f.w / 2 - fix[0], j * f.h / 2 - fix[1]], at = [local[0] - fix[0], local[1] - fix[1]];
    const world = ([x, y]) => [f.x + x * Math.cos(a) - y * Math.sin(a), f.y + x * Math.sin(a) + y * Math.cos(a)];
    if (stretchy(f) && !(e.shiftKey && i && j)) {
      const two = e.altKey ? 2 : 1, w = i ? Math.max(0.5, at[0] * i * two) : f.w, h = j ? Math.max(0.5, at[1] * j * two) : f.h;
      list[0].w = r(w); list[0].h = r(h);
      anchor(list[0], world(e.altKey ? [0, 0] : [fix[0] + i * w / 2, fix[1] + j * h / 2]), panels);
      return;
    }
    const k = Math.max(0.02, (at[0] * span[0] + at[1] * span[1]) / (span[0] ** 2 + span[1] ** 2));
    scaleItems(list, from, world(fix), k, panels);
  }
  function hover(p) {
    if (making) return void (canvas.style.cursor = 'crosshair');
    if (hand || space) return void (canvas.style.cursor = 'grab');
    const f = frame(), g = f && grips(f).find(q => near(p, q.at));
    const dir = g && (Math.round((Math.atan2(g.j * f.h, g.i * f.w) * 180 / Math.PI + f.rot) / 45) + 8) % 4;
    canvas.style.cursor = f && near(p, turnAt(f)) ? 'crosshair' : g ? ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][dir] : hitAt(p, it => !it.locked) ? 'move' : '';
  }
  canvas.onpointerup = canvas.onpointercancel = e => {
    if (!drag) return;
    const { mode, moved, p, narrow, more, name, item } = drag;
    drag = null; guides = [];
    if (mode === 'make') {
      arm(null);
      if (item) return changed(true);
      if (e.type !== 'pointerup') return;
      const it = blank(name === 'Teks' ? newText() : shapeOf(name));
      anchor(it, p, panels); design.items.push(it); select([it]);
      if (name === 'Teks') props.querySelector('textarea')?.select();
      return;
    }
    if (mode === 'pan') { canvas.style.cursor = hand || space ? 'grab' : ''; return; }
    if (mode === 'marquee' && !moved) {
      const locked = hitAt(p, it => it.locked), i = panels.findIndex(q => inside(p, q.pts));
      if (!more) { sel = locked ? [locked] : []; face = locked || i < 0 ? null : i; }
    }
    // klik tanpa menggeser pada pilihan banyak: persempit ke elemen yang diklik
    if (mode === 'move' && !moved && narrow && e.type === 'pointerup') sel = narrow;
    refreshProps();
    if (moved && mode !== 'marquee') changed(false); else draw();
  };
  canvas.ondblclick = e => {
    const hit = hitAt(point(e), it => !it.locked);
    if (hit) { sel = [hit]; face = null; refreshProps(); draw(); if (hit.type === 'text') props.querySelector('textarea')?.select(); }
  };

  // ---------- papan ketik ----------
  document.addEventListener('keyup', e => { if (e.key === ' ') { space = false; canvas.style.cursor = hand ? 'grab' : ''; } });
  document.addEventListener('keydown', e => {
    if (idle() || !panels.length) return;
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), step = e.shiftKey ? 10 : 1;
    const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
    if (ctrl && k === 'a') select(design.items.filter(it => !it.locked && !it.hidden));
    else if (ctrl && k === 'd') duplicate();
    else if (ctrl && k === 'g') (e.shiftKey ? ungroup : group)();
    else if (ctrl) return;
    else if (k === ' ' && document.activeElement === canvas) { space = true; canvas.style.cursor = 'grab'; }
    else if (k === 'escape' && making) arm(null);
    else if (k === 'escape' && (sel.length || face !== null)) { face = null; sel = []; refreshProps(); draw(); }
    else if (k === 'v') setHand(false);
    else if (k === 'h') setHand(true);
    else if (KEYS[k]) arm(KEYS[k]);
    else if (k === 'i') pickFiles();
    else if (k === 'q') askQR();
    else if (k === 'b') askBarcode();
    else if (k === '0') fit();
    else if (k === '+' || k === '=') zoomBy(1.3);
    else if (k === '-') zoomBy(1 / 1.3);
    else if (!sel.length) return;
    else if (k === 'delete' || k === 'backspace') remove();
    else if (k === ']') order('up');
    else if (k === '[') order('down');
    else if (arrows[k]) { if (document.activeElement?.type === 'range') return; moveBy(free(), arrows[k][0] * step, arrows[k][1] * step, panels); changed(true); }
    else return;
    e.preventDefault();
  });
  new ResizeObserver(draw).observe(stage);

  return {
    set(nextDesign, nextPanels, drawing, type, materialColor) {
      stock = materialColor;
      if (nextDesign !== design) { sel = []; face = null; }
      if (d && (d.width !== drawing.width || d.height !== drawing.height)) { zoom = 1; pan = [0, 0]; }
      design = nextDesign; panels = nextPanels; d = drawing;
      names = panelNames(panels, type);
      if (face !== null && face >= panels.length) face = null;
      for (const it of design.items) if (it.type === 'image') image(it.src, () => changed(false));
      refreshProps();
      draw();
    },
    draw,
  };
}

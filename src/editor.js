// Editor desain di atas pola: pilih, geser, ubah ukuran, putar.
import { inside } from './fold.js';
import { panelNames, SAFE, SYMBOLS, qrImage } from './extras.js';
import { paint, center, anchor, image, emptyDesign, cleanDesign } from './design.js';
import { r } from './geometry.js';
import { dimensions, shape } from './dims.js';
import { icon, toast } from './icons.js';

const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);

export function createEditor(host, onChange) {
  const bar = el('div', { className: 'bar' }), props = el('div', { className: 'bar props' });
  const stage = el('div', { className: 'stage' }), canvas = el('canvas', { tabIndex: 0 });
  stage.append(canvas);
  host.append(bar, props, stage);
  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/svg+xml', hidden: true });
  host.append(file);

  let stock = '#ffffff'; // warna bahan yang dipilih
  let design = emptyDesign(), panels = [], d = null, sel = null, face = null, view = { s: 1, x: 0, y: 0 }, drag = null;
  let zoom = 1, pan = [0, 0], guides = [], clip = null, names = [];
  const show = { labels: true, safe: true, dims: true };

  const button = (text, fn, title) => el('button', { type: 'button', textContent: text, onclick: fn, title: title ?? text });
  // tombol bergambar; tanpa teks berarti hanya ikon
  const tool = (name, text, fn, title) => { const b = button('', fn, title ?? text); b.innerHTML = icon(name); if (text) b.append(text); b.setAttribute('aria-label', title ?? text); return b; };
  const cut = () => el('span', { className: 'cut' });
  function add(it) {
    if (!panels.length) return;
    const big = face ?? panels.reduce((b, p, i) => (p.area > panels[b].area ? i : b), 0);
    const b = panels[big].box;
    const item = { rot: 0, font: 'sans-serif', fill: '#1f2a37', stroke: '#000000', strokeW: 0, text: '', size: 12, w: 30, h: 30, ...it };
    anchor(item, [b.x + b.w / 2, b.y + b.h / 2], panels);
    design.items.push(item);
    sel = item; face = null;
    changed(true);
  }
  const base = () => Math.min(...panels.map(p => Math.max(p.box.w, p.box.h)).sort((a, b) => b - a).slice(0, 2));
  bar.append(
    tool('text', 'Teks', () => add({ type: 'text', text: 'Nama Produk', size: r(base() / 10), bold: true }), 'Tambah teks'),
    tool('image', 'Gambar', () => file.click(), 'Tambah gambar atau logo'),
    tool('rect', 'Kotak', () => add({ type: 'rect', w: r(base() / 2), h: r(base() / 4), fill: '#3b82f6' }), 'Tambah kotak'),
    tool('ellipse', 'Lingkaran', () => add({ type: 'ellipse', w: r(base() / 3), h: r(base() / 3), fill: '#f59e0b' }), 'Tambah lingkaran'),
    symbolSelect(), tool('qr', 'QR code', () => askQR(), 'Tambah QR code'), cut(),
    toggle('Dimensi', 'dims'), toggle('Label sisi', 'labels'), toggle('Area aman', 'safe'), cut(),
    tool('minus', '', () => zoomBy(1 / 1.3), 'Perkecil tampilan'), tool('plus', '', () => zoomBy(1.3), 'Perbesar tampilan'),
    tool('fit', '', () => { zoom = 1; pan = [0, 0]; draw(); }, 'Pas layar'), cut(),
    tool('trash', '', () => { Object.assign(design, emptyDesign()); sel = face = null; changed(true); }, 'Hapus semua desain (bisa diurungkan)'));
  function toggle(label, key) {
    const wrap = el('label', { textContent: label, className: 'check' }), c = el('input', { type: 'checkbox', checked: true });
    c.onchange = () => { show[key] = c.checked; refreshProps(); draw(); };
    wrap.prepend(c);
    return wrap;
  }
  function symbolSelect() {
    const s = el('select', { id: 'symbols', title: 'Tambah simbol kemasan' });
    s.add(new Option('Simbol', ''));
    for (const name of Object.keys(SYMBOLS)) s.add(new Option(name, name));
    s.onchange = () => {
      const src = SYMBOLS[s.value];
      s.value = '';
      if (src) image(src, () => {}) && add({ type: 'image', src, w: r(base() / 4), h: r(base() / 4) });
    };
    return s;
  }
  const qr = el('dialog');
  qr.innerHTML = '<form method="dialog"><h3>QR code</h3><p>Isi tautan atau teks</p><input type="text" id="qrtext" placeholder="https://..." maxlength="500"><p><button value="ok" id="qrok">Tambah</button> <button value="batal">Batal</button></p></form>';
  host.append(qr);
  function askQR() { qr.returnValue = ''; qr.querySelector('input').value = ''; qr.showModal(); }
  qr.onclose = async () => {
    const text = qr.querySelector('input').value.trim();
    if (qr.returnValue !== 'ok' || !text) return;
    try { const src = await qrImage(text); const s = r(base() / 3); add({ type: 'image', src, w: s, h: s }); }
    catch { toast('Teks terlalu panjang untuk QR code'); }
  };
  // teks dan gambar harus berada di dalam area aman sisinya
  function unsafe() {
    return design.items.filter(it => {
      if (it.type !== 'text' && it.type !== 'image') return false;
      const b = panels[it.panel]?.box;
      return b && handles(it).corners.some(([x, y]) => x < b.x + SAFE || y < b.y + SAFE || x > b.x + b.w - SAFE || y > b.y + b.h - SAFE);
    });
  }
  file.onchange = () => {
    const f = file.files[0];
    file.value = '';
    if (f) addFile(f);
  };
  function addFile(f) {
    if (f.size > 8e6) return toast('Ukuran gambar maksimal 8 MB');
    const reader = new FileReader();
    reader.onload = () => {
      const img = image(reader.result, () => {
        const w = r(base() / 2);
        add({ type: 'image', src: reader.result, w, h: r(w * (img.naturalHeight / img.naturalWidth || 1)) });
      });
    };
    reader.readAsDataURL(f);
  }

  function field(label, type, value, oninput, extra = {}) {
    const wrap = el('label', { textContent: label });
    const input = el(type === 'area' ? 'textarea' : type === 'select' ? 'select' : 'input');
    if (type === 'select') for (const o of extra.options) input.add(new Option(o, o));
    else if (type !== 'area') input.type = type;
    if (type === 'area') input.rows = 1;
    if (type === 'checkbox') input.checked = value; else input.value = value;
    input.oninput = () => {
      const v = type === 'checkbox' ? input.checked : type === 'number' ? +input.value : input.value;
      if (type === 'number' && (input.value === '' || !Number.isFinite(v))) return;
      oninput(v);
      changed(false);
    };
    wrap.append(input);
    return wrap;
  }
  const warning = el('span', { className: 'warn' });
  function refreshWarning() {
    const n = show.safe && panels.length ? unsafe().length : 0;
    warning.textContent = n ? `⚠ ${n} teks/gambar melewati area aman` : '';
  }
  function refreshProps() {
    props.replaceChildren(warning);
    if (sel?.locked) {
      props.append(el('b', { textContent: 'Elemen terkunci' }), field('Kunci', 'checkbox', true, v => { sel.locked = v; refreshLater(); }),
        button('Duplikat', () => duplicate(sel)));
    } else if (sel) {
      const it = sel, set = k => v => { it[k] = v; };
      if (it.type === 'text') props.append(field('Teks', 'area', it.text, set('text')), field('Tinggi huruf (mm)', 'number', it.size, set('size')),
        field('Font', 'select', it.font, set('font'), { options: ['sans-serif', 'serif', 'monospace'] }), field('Tebal', 'checkbox', it.bold, set('bold')), field('Warna', 'color', it.fill, set('fill')));
      else {
        // gambar menjaga proporsi
        const ratio = it.h / it.w;
        props.append(field('L (mm)', 'number', r(it.w), v => { if (v > 0) { it.w = v; if (it.type === 'image') it.h = v * ratio; } }),
          it.type === 'image' ? '' : field('T (mm)', 'number', r(it.h), v => { if (v > 0) it.h = v; }));
        if (it.type !== 'image') props.append(field('Isi', 'color', it.fill, set('fill')), field('Tanpa isi', 'checkbox', !!it.noFill, set('noFill')),
          field('Garis', 'color', it.stroke, set('stroke')), field('Tebal garis', 'number', it.strokeW, set('strokeW')));
      }
      const move = front => { design.items.splice(design.items.indexOf(it), 1); design.items[front ? 'push' : 'unshift'](it); changed(true); };
      props.append(field('Putar (°)', 'number', Math.round(it.rot), set('rot')), button('Ke depan', () => move(true)), button('Ke belakang', () => move(false)),
        button('Tengahkan', () => { const b = panels[it.panel]; if (b) { it.u = 0.5; it.v = 0.5; changed(true); } }),
        button('Duplikat', () => duplicate(it)), field('Kunci', 'checkbox', false, v => { it.locked = v; refreshLater(); }), button('Hapus', remove));
    } else {
      if (face !== null) props.append(el('b', { textContent: `Sisi terpilih` }),
        field('Warna sisi ini', 'color', design.faces[face] ?? design.bg, v => { design.faces[face] = v; }),
        button('Ikut warna dasar', () => { delete design.faces[face]; changed(true); }));
      props.append(field('Warna dasar', 'color', design.bg, v => { design.bg = v; }),
        button('Ikut warna bahan', () => { design.bg = stock; changed(true); }),
        el('span', { className: 'hint', textContent: 'Klik sisi atau elemen untuk mengubahnya' }));
    }
  }
  const refreshLater = () => setTimeout(() => { refreshProps(); draw(); });
  function duplicate(it) {
    if (!panels.length) return;
    const [x, y] = center(it, panels), copy = { ...it, locked: false };
    anchor(copy, [x + 8, y + 8], panels);
    design.items.push(copy);
    sel = copy; face = null;
    changed(true);
  }
  // salin / tempel lewat clipboard sistem; gambar dari luar juga bisa ditempel
  const typing = () => document.activeElement?.matches('input:not([type=checkbox]):not([type=color]):not([type=range]), textarea');
  document.addEventListener('copy', e => {
    if (host.hidden || !sel || typing()) return;
    clip = 'boxstudio:' + JSON.stringify(sel);
    e.clipboardData.setData('text/plain', clip);
    e.preventDefault();
  });
  document.addEventListener('paste', e => {
    if (host.hidden || typing()) return;
    const f = [...e.clipboardData.files].find(f => /^image\/(png|jpeg|svg\+xml)$/.test(f.type));
    const text = e.clipboardData.getData('text/plain');
    if (f) addFile(f);
    else if (text.startsWith('boxstudio:')) {
      try {
        const [item] = cleanDesign({ items: [JSON.parse(text.slice(10))] }).items;
        if (item) duplicate(item);
      } catch { return; }
    } else return;
    e.preventDefault();
  });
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
  function remove() {
    if (sel.locked) return;
    design.items.splice(design.items.indexOf(sel), 1);
    sel = null;
    changed(true);
  }

  // ---------- kanvas ----------
  const handles = it => {
    const [x, y] = center(it, panels), a = it.rot * Math.PI / 180;
    const at = (dx, dy) => [x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a)];
    return { corners: [at(-it.w / 2, -it.h / 2), at(it.w / 2, -it.h / 2), at(it.w / 2, it.h / 2), at(-it.w / 2, it.h / 2)],
      size: at(it.w / 2, it.h / 2), turn: at(0, -it.h / 2 - 22 / view.s), top: at(0, -it.h / 2) };
  };
  function draw() {
    const W = stage.clientWidth, H = stage.clientHeight, ratio = devicePixelRatio;
    if (!d || !W || !H) return;
    canvas.width = W * ratio; canvas.height = H * ratio;
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    // dimensi butuh ruang di luar pola: kiri/atas 40 px, kanan/bawah 70 px
    const room = show.dims ? [110, 100] : [40, 40], shift = show.dims ? 15 : 0;
    const s = Math.min((W - room[0]) / d.width, (H - room[1]) / d.height) * zoom;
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
    for (const it of show.safe ? unsafe() : []) lines([[...handles(it).corners, handles(it).corners[0]]], '#dc2626', []);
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
    if (face !== null && panels[face]) lines([[...panels[face].pts, panels[face].pts[0]]], '#16a34a', [3, 2]);
    for (const g of guides) lines([g], '#db2777', [5, 3]);
    if (sel?.locked) lines([[...handles(sel).corners, handles(sel).corners[0]]], '#6b7280', [2, 3]);
    else if (sel) {
      const h = handles(sel);
      lines([[...h.corners, h.corners[0]], [h.top, h.turn]], '#111827', [4, 3]);
      ctx.fillStyle = '#111827';
      for (const [x, y] of [h.turn, h.size]) ctx.fillRect(x - 5 / s, y - 5 / s, 10 / s, 10 / s);
    }
  }
  let timer;
  function changed(panel) {
    if (panel) refreshProps();
    draw();
    clearTimeout(timer);
    timer = setTimeout(onChange, 120);
  }
  const point = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left - view.x) / view.s, (e.clientY - b.top - view.y) / view.s]; };
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 9 / view.s;
  canvas.onpointerdown = e => {
    canvas.focus();
    canvas.setPointerCapture(e.pointerId);
    const p = point(e);
    if (sel && !sel.locked) {
      const h = handles(sel);
      if (near(p, h.turn)) return void (drag = { mode: 'turn' });
      if (near(p, h.size)) return void (drag = { mode: 'size', w: sel.w, h: sel.h, size: sel.size, start: Math.hypot(sel.w, sel.h) / 2 });
    }
    const hit = [...design.items].reverse().find(it => inside(p, handles(it).corners));
    sel = hit ?? null;
    const i = panels.findIndex(q => inside(p, q.pts));
    face = hit || i < 0 ? null : i;
    if (hit && !hit.locked) { const c = center(hit, panels); drag = { mode: 'move', dx: p[0] - c[0], dy: p[1] - c[1] }; }
    else if (!hit) drag = { mode: 'pan', from: [e.clientX, e.clientY], pan: [...pan] };
    refreshProps();
    draw();
  };
  canvas.onpointermove = e => {
    if (drag?.mode === 'pan') {
      const dx = e.clientX - drag.from[0], dy = e.clientY - drag.from[1];
      if (Math.hypot(dx, dy) > 4) { pan = [drag.pan[0] + dx, drag.pan[1] + dy]; draw(); }
      return;
    }
    if (!drag || !sel) return;
    const p = point(e), c = center(sel, panels);
    if (drag.mode === 'move') {
      let x = p[0] - drag.dx, y = p[1] - drag.dy;
      anchor(sel, [x, y], panels);
      // tempel ke garis tengah sisi
      const b = panels[sel.panel].box, mx = b.x + b.w / 2, my = b.y + b.h / 2;
      guides = [];
      if (Math.abs(x - mx) < 6 / view.s) { x = mx; guides.push([[mx, b.y], [mx, b.y + b.h]]); }
      if (Math.abs(y - my) < 6 / view.s) { y = my; guides.push([[b.x, my], [b.x + b.w, my]]); }
      anchor(sel, [x, y], panels);
    }
    else if (drag.mode === 'turn') {
      let a = Math.atan2(p[1] - c[1], p[0] - c[0]) * 180 / Math.PI + 90;
      if (Math.abs(a - Math.round(a / 45) * 45) < 4) a = Math.round(a / 45) * 45;
      sel.rot = Math.round(a);
    } else if (sel.type === 'rect' || sel.type === 'ellipse') {
      const a = -sel.rot * Math.PI / 180, dx = p[0] - c[0], dy = p[1] - c[1];
      sel.w = Math.max(2, r(2 * Math.abs(dx * Math.cos(a) - dy * Math.sin(a))));
      sel.h = Math.max(2, r(2 * Math.abs(dx * Math.sin(a) + dy * Math.cos(a))));
    } else {
      const k = Math.max(0.05, Math.hypot(p[0] - c[0], p[1] - c[1]) / drag.start);
      if (sel.type === 'text') sel.size = r(drag.size * k);
      else { sel.w = r(drag.w * k); sel.h = r(drag.h * k); }
    }
    changed(false);
  };
  canvas.onpointerup = () => {
    if (!drag) return;
    const moved = drag.mode !== 'pan';
    drag = null; guides = [];
    refreshProps();
    if (moved) changed(false); else draw();
  };
  canvas.onkeydown = e => {
    if (!sel) return;
    const step = e.shiftKey ? 10 : 1, arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (e.key === 'Delete' || e.key === 'Backspace') remove();
    else if (arrows[e.key] && !sel.locked) { const c = center(sel, panels); anchor(sel, [c[0] + arrows[e.key][0] * step, c[1] + arrows[e.key][1] * step], panels); changed(false); }
    else return;
    e.preventDefault();
  };
  new ResizeObserver(draw).observe(stage);

  return {
    set(nextDesign, nextPanels, drawing, type, materialColor) {
      stock = materialColor;
      if (nextDesign !== design) sel = face = null;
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

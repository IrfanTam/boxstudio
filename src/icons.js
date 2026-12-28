// Ikon garis 24x24 dan pemberitahuan singkat.
const PATHS = {
  menu: 'M4 6h16M4 12h16M4 18h16', undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  open: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', save: 'M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v5h8V3M7 21v-7h8v7',
  export: 'M12 15V3M7 8l5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01',
  text: 'M5 6V4h14v2M12 4v16M9 20h6', rect: 'M4 6h16v12H4z', ellipse: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9v.01',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6M14 20h3', minus: 'M5 12h14', plus: 'M12 5v14M5 12h14', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', front: 'M12 19V5M6 11l6-6 6 6', back: 'M12 5v14M6 13l6 6 6-6', center: 'M12 3v18M3 12h18M8 8h8v8H8z',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7', box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', case: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  check: 'M4 12l5 5L20 6', close: 'M6 6l12 12M18 6L6 18',
};
export const icon = name => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
/** Isi elemen ber-atribut data-i dengan ikonnya. */
export const fillIcons = root => root.querySelectorAll('[data-i]').forEach(e => e.insertAdjacentHTML('afterbegin', icon(e.dataset.i)));

export function toast(text) {
  const n = document.querySelector('#toast');
  n.textContent = text;
  n.hidden = false;
  clearTimeout(n.timer);
  n.timer = setTimeout(() => { n.hidden = true; }, 4000);
}

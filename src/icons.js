// Ikon garis 24x24 dan pemberitahuan singkat.
const PATHS = {
  home: 'M4 11l8-7 8 7M6 10v10h4v-6h4v6h4V10', keys: 'M3 7h18v11H3zM7 11v.01M10.500 11v.01M14 11v.01M17 11v.01M8 14.500h8',
  menu: 'M4 6h16M4 12h16M4 18h16', undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  open: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', save: 'M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v5h8V3M7 21v-7h8v7',
  export: 'M12 15V3M7 8l5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01',
  text: 'M5 6V4h14v2M12 4v16M9 20h6', rect: 'M4 6h16v12H4z', ellipse: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9v.01',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6M14 20h3', minus: 'M5 12h14', plus: 'M12 5v14M5 12h14', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', front: 'M12 19V5M6 11l6-6 6 6', back: 'M12 5v14M6 13l6 6 6-6', center: 'M12 3v18M3 12h18M8 8h8v8H8z',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7', box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', case: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  pointer: 'M5 3l14 8-6 2-3 6z', hand: 'M8 13V6a1.5 1.5 0 0 1 3 0v5V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7c-3 0-4-2-6-6-1-2 1-3 2-2z',
  alignL: 'M4 3v18M8 6h12v4H8zM8 14h7v4H8z', alignC: 'M12 3v3M12 10v4M12 18v3M5 6h14v4H5zM8 14h8v4H8z', alignR: 'M20 3v18M4 6h12v4H4zM9 14h7v4H9z',
  alignT: 'M3 4h18M6 8h4v12H6zM14 8h4v7h-4z', alignM: 'M3 12h3M10 12h4M18 12h3M6 5h4v14H6zM14 8h4v8h-4z', alignB: 'M3 20h18M6 4h4v12H6zM14 9h4v7h-4z',
  spreadH: 'M4 4v16M20 4v16M9 7h6v10H9z', spreadV: 'M4 4h16M4 20h16M7 9h10v6H7z', flipH: 'M12 3v18M9 7v10H3zM15 7v10h6z', flipV: 'M3 12h18M7 9h10V3zM7 15h10v6z',
  top: 'M5 4h14M12 20V8M7 13l5-5 5 5', bottom: 'M5 20h14M12 4v12M7 11l5 5 5-5', group: 'M4 4h11v11H4zM9 9h11v11H9z', ungroup: 'M3 3h8v8H3zM13 13h8v8h-8z',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', eyeoff: 'M4 4l16 16M9 6.500A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3 3.500M6 8a17 17 0 0 0-4 4s4 6 10 6a10 10 0 0 0 4-1',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', unlock: 'M6 11h12v9H6zM8 11V7a4 4 0 0 1 7.500-1.500', barcode: 'M4 5v14M7 5v14M10 5v14M12 5v14M16 5v14M20 5v14', symbol: 'M4 4h16v16H4zM9 7h6l-.5 4a2.500 2.500 0 0 1-5 0zM12 14v3M9.500 17h5',
  triangle: 'M12 5l8 14H4z', star: 'M12 3l2.700 5.900 6.300.7-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.7z', view: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M10 15v4',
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

// Riwayat undo/redo. Gambar (data URL) disimpan sekali saja.
export function createHistory(limit = 80) {
  const blobs = [], ids = new Map();
  let past = [], future = [], now = null;
  const pack = state => JSON.stringify(state, (k, v) => {
    if (typeof v !== 'string' || !v.startsWith('data:')) return v;
    if (!ids.has(v)) { ids.set(v, blobs.length); blobs.push(v); }
    return `blob:${ids.get(v)}`;
  });
  const unpack = s => JSON.parse(s, (k, v) => (k === 'src' && typeof v === 'string' && v.startsWith('blob:') ? blobs[+v.slice(5)] : v));
  return {
    record(state) {
      const s = pack(state);
      if (s === now) return false;
      if (now !== null) { past.push(now); if (past.length > limit) past.shift(); future = []; }
      now = s;
      return true;
    },
    undo() { if (!past.length) return null; future.push(now); now = past.pop(); return unpack(now); },
    redo() { if (!future.length) return null; past.push(now); now = future.pop(); return unpack(now); },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
  };
}


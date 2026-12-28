// Proyek versi 1.0 bisa berisi kardus, koper, dan casing sekaligus. Sekarang satu proyek hanya satu jenis.
export const KINDS = { carton: 'Kardus / karton', case: 'Koper / hard case', enc: 'Casing elektronik' };
const PARTS = { carton: ['carton', 'design'], case: ['case'], enc: ['enc'] };

/** Pecah data proyek per jenis. Jenis yang masih sama dengan nilai awal tidak ikut. Yang pertama = jenis yang terakhir dibuka. */
export function split(data, defaults) {
  if (data.single || !PARTS[data.mode]) return [data];
  const touched = kind => PARTS[kind].some(part => Object.keys(defaults[part]).some(k => data[part]?.[k] !== undefined && JSON.stringify(data[part][k]) !== JSON.stringify(defaults[part][k])));
  const others = Object.keys(PARTS).filter(kind => kind !== data.mode && touched(kind));
  return [{ ...data, single: true }, ...others.map(mode => ({ ...data, single: true, mode, project: { ...data.project, name: `${data.project?.name || 'Tanpa nama'} (${KINDS[mode].split(' ')[0]})` } }))];
}

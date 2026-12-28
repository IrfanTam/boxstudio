import test from 'node:test';
import assert from 'node:assert/strict';
import { split } from '../src/split.js';

const defaults = { single: true, mode: 'carton', project: { name: 'Box 1' }, carton: { L: 300 }, design: { items: [] }, case: { L: 350, items: [] }, enc: { L: 90 } };
const old = extra => ({ ...structuredClone(defaults), single: undefined, ...extra });

test('proyek lama dengan satu jenis tetap satu', () => {
  assert.equal(split(old({ carton: { L: 120 } }), defaults).length, 1);
});
test('proyek lama dengan beberapa jenis dipecah tanpa kehilangan data', () => {
  const parts = split(old({ mode: 'case', project: { name: 'Alat A' }, design: { items: [1] }, enc: { L: 70 } }), defaults);
  assert.deepEqual(parts.map(p => p.mode), ['case', 'carton', 'enc']);
  assert.deepEqual(parts.map(p => p.project.name), ['Alat A', 'Alat A (Kardus)', 'Alat A (Casing)']);
  assert.deepEqual(parts[1].design.items, [1]);
  assert.equal(parts[2].enc.L, 70);
  for (const p of parts) assert.equal(split(p, defaults).length, 1);
});

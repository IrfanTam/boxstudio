import test from 'node:test';
import assert from 'node:assert/strict';
import { bytes, covers, plain } from '../src/winansi.js';

test('tanda baca umum punya kode sendiri di PDF', () => {
  const enc = new TextDecoder('windows-1252');
  for (const s of ['50–210 BPM', '• “Halo” ‘a’ … — €5 ™', '±2 µm × é']) { assert.ok(covers(s)); assert.equal(enc.decode(bytes(s)), s); }
  assert.ok(!covers('≥ 5') && !covers('😀') && !covers('Ω'));
  assert.equal(plain('≥ 5 → 6'), '>= 5 -> 6');
});

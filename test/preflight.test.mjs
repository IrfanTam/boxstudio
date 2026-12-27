import test from 'node:test';
import assert from 'node:assert';
import { preflight, hits } from '../src/preflight.js';

const panels = [{ pts: [[0, 0], [100, 0], [100, 100], [0, 100]], box: { x: 0, y: 0, w: 100, h: 100 } }];
const d = { cut: [[[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]]], crease: [] };
const text = (u, v, rot = 0) => ({ type: 'text', text: 'A', w: 20, h: 12, size: 10, rot, panel: 0, u, v });
const run = it => preflight({ items: [it] }, panels, d);

test('tengah panel aman', () => assert.deepEqual(run(text(0.5, 0.5)), []));
test('terkena garis potong', () => assert.match(run(text(0.05, 0.5))[0], /terkena garis potong/));
test('kurang dari 3 mm', () => assert.match(run(text(0.12, 0.5))[0], /kurang dari 3 mm/));
test('rotasi diperhitungkan', () => assert.equal(run(text(0.12, 0.5, 90)).length, 0));
test('ruas di luar kotak', () => assert.equal(hits([5, 5], [6, 6], 1, 1), false));

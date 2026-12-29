import test from 'node:test';
import assert from 'node:assert/strict';
import { viewNote, blockerPhrase } from '../../src/next/core/view-note.js';

const a = o => ({ pitch: 0, pitchBlocker: '', cover: 0, coverBlocker: '', mass: null, ...o });

test('a clear seat has no note and no warning', () => assert.deepEqual(viewNote(a({})), { note: '', warn: '' }));
test('a roof mast in front of the pitch is a persistent warning that names it', () => {
  const v = viewNote(a({ pitch: 0.99, pitchBlocker: 'V10I_truss_masts', cover: 0.6, coverBlocker: 'V10I_truss_masts' }));
  assert.match(v.note, /molto limitata: circa 99 % del campo è coperto da un pilone/); assert.equal(v.warn, 'Campo coperto ~99 % (pilone)');
});
test('a figure that refers to the framed part of the pitch says so', () => assert.match(viewNote(a({ pitch: 0.8, inFrame: true, pitchBlocker: 'DETAIL_player_tunnel_4' })).note, /del campo inquadrato è coperto dal tunnel/));
test('the player tunnel is named', () => assert.match(viewNote(a({ pitch: 0.2, pitchBlocker: 'DETAIL_player_tunnel_4' })).warn, /tunnel/));
test('a scoreboard that only takes part of the frame still warns above the threshold', () => {
  assert.equal(viewNote(a({ cover: 0.3, coverBlocker: 'V10SB_display_NE' })).warn, 'Inquadratura coperta ~30 % (tabellone)');
  assert.equal(viewNote(a({ cover: 0.15, coverBlocker: 'V10SB_display_NE' })).warn, '');
});
test('under the second tier with a free pitch: information, not a warning', () => {
  const v = viewNote(a({ cover: 0.5, coverBlocker: 'STRUCT_mezzanine_slab' })); assert.match(v.note, /sotto il secondo anello/); assert.equal(v.warn, '');
});
test('a column is not mistaken for the deck above', () => assert.notEqual(viewNote(a({ cover: 0.5, coverBlocker: 'STRUCT_V10_columns' })).warn, ''));
test('an eye inside the model mass is declared as not guaranteed', () => assert.match(viewNote(a({ mass: {} })).warn, /non garantita/));
test('unknown meshes fall back to a generic word', () => assert.equal(blockerPhrase('X').short, 'struttura'));

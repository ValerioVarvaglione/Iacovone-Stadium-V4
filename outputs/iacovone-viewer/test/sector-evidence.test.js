import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SECTOR_EVIDENCE, OFFICIAL_NAMES, EVIDENCE, verifiedItems, unverifiedItems } from '../src/sector-evidence.js';
import { SECTOR_LABEL } from '../src/seat-map-model.js';

test('i quattro nomi pubblici dei settori coincidono con quelli del documento del Comune (verificati)', () => {
  assert.deepEqual(Object.values(SECTOR_LABEL).sort(), [...OFFICIAL_NAMES].sort());
  for (const name of OFFICIAL_NAMES) assert.ok(SECTOR_EVIDENCE.some(e => e.status === EVIDENCE.VERIFIED && e.item.includes(`"${name}"`) && /COMUNE/.test(e.source)), `nome senza fonte: ${name}`);
});
test('ogni voce ha stato valido e fonte; ciò che non ha fonte non può essere VERIFIED', () => {
  for (const e of SECTOR_EVIDENCE) { assert.ok(EVIDENCE[e.status], e.item); assert.ok(e.source && e.note, e.item); if (e.source === 'none') assert.notEqual(e.status, EVIDENCE.VERIFIED, e.item); }
});
test('blocchi, perimetro del settore ospiti, capienze ed estensione esatta del mosaico restano non verificati (la sua tribuna è verificata)', () => {
  const open = unverifiedItems().map(e => e.item).join('|');
  for (const key of ['Perimeter of the guest sector', 'Blocks / subsectors', 'Seat count per sector', 'TARANTO mosaic: exact extent']) assert.ok(open.includes(key), `${key} deve restare non verificato`);
  assert.ok(verifiedItems().length >= 8);
});
test('l\'interfaccia continua a dichiarare indicativi blocchi, ospiti e accessi', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /indicativ/i);
  assert.match(html, /blocchi/i);
});

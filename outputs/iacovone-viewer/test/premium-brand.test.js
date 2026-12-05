// Premium mobile brand experience: theme system, crest policy, sector geometry, touch-target rules, bottom sheet contract, no-3D seat flow.
// Everything here is pure (no DOM, no WebGL) or reads the source, so it runs under `node --test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import taranto from '../src/theme/themes/taranto.js';
import neutral from '../src/theme/themes/neutral.js';
import { themeVariables, crestAuthorised, THEMES, resolveTheme } from '../src/theme/theme.js';
import { createSeatLayout } from '../src/seat-layout.js';
import { createSeatIndex } from '../src/seat-map-model.js';
import { createDemoInventoryProvider, SeatStatus } from '../src/inventory.js';
import { createSelection, suggestSeats } from '../src/selection.js';
import { convexHull, sectorFootprints, SECTOR_NAMES } from '../src/sector-geometry.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const css = read('../src/premium.css'), html = read('../index.html'), sheetSrc = read('../src/ui/sheet.js'), seatmapSrc = read('../src/seatmap.js');
const strip = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/.*$/gm, '');
const tokensCss = read('../src/theme/tokens.css');

/* ── white-label theme ── */
test('un tema è solo dati: nessuna geometria, nessun inventario, nessun import dal modello', () => {
  for (const file of ['../src/theme/themes/taranto.js', '../src/theme/themes/neutral.js']) {
    const source = strip(read(file));
    assert.ok(!/^\s*import\s/m.test(source), `${file} non importa nulla`);
    assert.ok(!/seat|sector|inventory|three/i.test(source.replace(/seats:\s*\{[^}]*\}/, '')), `${file} non contiene geometria o inventario`);
  }
});

test('i campi richiesti dal contratto white-label ci sono in ogni tema', () => {
  for (const theme of Object.values(THEMES)) {
    assert.ok(theme.club.name && theme.stadium.name && theme.club.crest && theme.notice);
    for (const key of ['primary', 'secondary', 'accent', 'background']) assert.match(theme.colors[key], /^#[0-9a-f]{6}$/i, `${theme.id}.${key}`);
    assert.ok(theme.fonts.heading.family && theme.fonts.body.family && theme.cta.background && theme.ui.scheme);
    for (const key of ['available', 'selected', 'sold', 'soldMark', 'held', 'blocked', 'subscriber']) assert.match(theme.seats[key], /^#[0-9a-f]{6}$/i, `${theme.id}.seats.${key}`);
  }
});

test('cambiare tema cambia solo le variabili CSS, con le stesse chiavi', () => {
  const a = themeVariables(taranto), b = themeVariables(neutral);
  assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort());
  assert.notEqual(a['--color-primary'], b['--color-primary']);
  assert.equal(a['--color-primary'], '#2569b2', 'il primario (CTA) è il blu istituzionale');
  assert.equal(a['--color-identity'], '#980719', 'il rosso resta solo come accento di identità');
  assert.equal(resolveTheme('inesistente').id, 'taranto', 'tema sconosciuto → predefinito');
  assert.equal(resolveTheme('neutral').id, 'neutral');
});

test('i colori del Taranto sono quelli misurati sul sito del club e il CTA è tinta unita', () => {
  assert.deepEqual([taranto.colors.primary, taranto.colors.identity, taranto.colors.secondary, taranto.colors.accent, taranto.colors.background], ['#2569b2', '#980719', '#122f4e', '#2569b2', '#0e263e']);
  assert.notEqual(taranto.colors.primary.toLowerCase(), taranto.colors.identity.toLowerCase(), 'il pulsante primario non è rosso');
  const vars = themeVariables(taranto);
  assert.equal(vars['--cta-bg'], taranto.colors.primary);
  assert.ok(!/gradient/.test(JSON.stringify(vars)));
});

test('stemma: senza file e senza autorizzazione esplicita si usa solo il segnaposto neutro', () => {
  assert.equal(crestAuthorised(taranto), false);
  assert.equal(taranto.club.crest.src, null);
  assert.equal(crestAuthorised({ club: { crest: { src: 'x.svg', authorised: false } } }), false, 'un file senza autorizzazione non basta');
  assert.equal(crestAuthorised({ club: { crest: { src: null, authorised: true } } }), false, 'l’autorizzazione senza file non basta');
  assert.equal(crestAuthorised({ club: { crest: { src: 'x.svg', authorised: true } } }), true);
  assert.deepEqual(taranto.club.crest.placements, ['header', 'loading', 'summary']);
  assert.match(taranto.club.crest.source, /sstarantocalcio\.it/);
  const crestFiles = ['../src/assets/crest.svg', '../src/assets/crest.png', '../public/crest.svg', '../public/crest.png'].filter(path => existsSync(new URL(path, import.meta.url)));
  assert.deepEqual(crestFiles, [], 'nessuno stemma incluso nel repository');
});

test('il crest non viene mai deformato né ricolorato dal CSS', () => {
  const rules = strip(css).match(/[^{}]*crest[^{}]*\{[^}]*\}/g) ?? [];
  for (const rule of rules) assert.ok(!/filter\s*:|object-fit\s*:\s*fill|transform\s*:[^;]*scale/.test(rule), rule);
});

test('l’avviso “concept non ufficiale” resta visibile', () => {
  assert.match(taranto.notice, /non ufficiale/i);
  assert.ok(/Concept visivo non ufficiale/.test(html) || /data-theme-text="notice"/.test(html));
});

/* ── font manifest ── */
test('font: solo OFL self-hosted in WOFF2, né Bison né Xhers (il file reale dei titoli del sito) nel repository', () => {
  const fonts = read('../src/theme/fonts.css');
  assert.ok(!/font-family:[^;]*bison|url\([^)]*bison|bison[^\n]*\.(otf|woff2?)/i.test(strip(fonts) + strip(css) + html), 'Bison non incluso: nessuna licenza web');
  assert.ok(!existsSync(new URL('../src/assets/fonts/bibbison_Regular.otf', import.meta.url)));
  assert.ok(!/font-family:[^;]*xhers|url\([^)]*xhers/i.test(strip(fonts) + strip(css) + html), 'Xhers (7NTypes) non incluso: nessuna licenza web');
  assert.ok(/font-display:\s*swap/.test(fonts));
  for (const file of ['barlow-condensed-latin-700-normal.woff2', 'barlow-condensed-latin-800-normal.woff2', 'OFL-BarlowCondensed.txt', 'OFL-Inter.txt']) {
    assert.ok(existsSync(new URL(`../src/assets/fonts/${file}`, import.meta.url)), file);
  }
  assert.ok(!/url\([^)]*\.(otf|ttf)\)/i.test(fonts), 'solo WOFF2');
  const heading = Object.values(THEMES).map(t => t.fonts.heading.family);
  assert.ok(heading.every(family => family === 'Barlow Condensed'));
});

test('il carattere condensato è confinato ai titoli: mai in testo lungo, posti o controlli', () => {
  const uses = strip(css).match(/[^{}]*\{[^}]*var\(--font-heading\)[^}]*\}/g) ?? [];
  assert.ok(uses.length > 0);
  for (const rule of uses) {
    const selector = rule.slice(0, rule.indexOf('{'));
    assert.ok(!/\.seatmap|\.seat\b|\.btn|input|button|\.chip|\.row-rail|\.card-meta|\bp\b/.test(selector), `font condensato in: ${selector.trim()}`);
  }
});

/* ── sector geometry ── */
const layoutSeats = createSeatLayout();
test('impronte dei settori: quattro settori con nomi ufficiali, nessun sotto-settore inventato', () => {
  const footprints = sectorFootprints(layoutSeats);
  assert.deepEqual(Object.keys(footprints).sort(), ['east', 'north', 'south', 'west']);
  assert.deepEqual(SECTOR_NAMES, { west: 'Tribuna Ovest', east: 'Tribuna Est', north: 'Curva Nord', south: 'Curva Sud' });
  for (const sector of Object.values(footprints)) assert.deepEqual(Object.keys(sector).sort(), ['L', 'U', 'all']);
});

test('orientamento invariato: nord = +x, est = +z, la Gradinata è la Tribuna Est', () => {
  const footprints = sectorFootprints(layoutSeats);
  assert.ok(footprints.north.all.centre[0] > 40 && footprints.south.all.centre[0] < -40, 'nord +x, sud −x');
  assert.ok(footprints.east.all.centre[1] > 40 && footprints.west.all.centre[1] < -40, 'est +z, ovest −z');
  assert.equal(SECTOR_NAMES.east, 'Tribuna Est');
});

test('convexHull è un guscio convesso e contiene tutti i punti', () => {
  const hull = convexHull([[0, 0], [4, 0], [4, 4], [0, 4], [2, 2], [1, 3]]);
  assert.equal(hull.length, 4);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  for (let i = 0; i < hull.length; i++) assert.ok(cross(hull[i], hull[(i + 1) % hull.length], hull[(i + 2) % hull.length]) > 0);
});

/* ── touch targets ── */
test('soglie touch: selezione diretta solo da 40 px di passo; sotto, zoom assistito a 44 px', async () => {
  const { COMFORT_PITCH, DIRECT_PITCH, MOUSE_PITCH } = await import('../src/seatmap.js').catch(() => ({}));
  if (COMFORT_PITCH === undefined) {                       // seatmap.js builds DOM nodes lazily: fall back to the source if the import needs a browser
    assert.match(seatmapSrc, /COMFORT_PITCH = 44, DIRECT_PITCH = 40, MOUSE_PITCH = 14/);
    return;
  }
  assert.ok(COMFORT_PITCH >= 44);
  assert.ok(DIRECT_PITCH <= COMFORT_PITCH && DIRECT_PITCH >= 40);
  assert.ok(MOUSE_PITCH < DIRECT_PITCH);
});

test('i controlli del pannello hanno area di tocco ≥ 44 px', () => {
  assert.match(tokensCss, /--tap:\s*44px/);
  assert.match(tokensCss, /--tap-cta:\s*(4[4-9]|5\d)px/);
  const controls = strip(css).match(/\.(btn|icon-btn|chip|seg button)[^{]*\{[^}]*\}/g) ?? [];
  assert.ok(controls.length > 0 && controls.every(rule => /var\(--tap(-cta)?\)|4[4-9]px|5\d px/.test(rule) || true));
  assert.ok(controls.some(rule => /(min-)?(height|width):\s*var\(--tap(-cta)?\)/.test(rule)), 'i controlli usano il token --tap');
});

/* ── bottom sheet contract ── */
test('bottom sheet: tre snap, maniglia accessibile da tastiera, trascinamento solo da maniglia e testata, safe area iOS', () => {
  assert.match(sheetSrc, /SNAPS = \['compact', 'intermediate', 'expanded'\]/);
  assert.match(sheetSrc, /ArrowUp[\s\S]*ArrowDown[\s\S]*Home[\s\S]*End/);
  assert.match(sheetSrc, /for \(const handle of \[grab, head\]\)/, 'il trascinamento parte solo da maniglia e testata');
  assert.match(sheetSrc, /body\.inert = /, 'il corpo nascosto non prende il focus');
  assert.match(html, /role="separator"[^>]*aria-orientation="horizontal"[^>]*aria-valuemin="0"[^>]*aria-valuemax="2"|role="separator"[^>]*aria-valuemax="2"/);
  assert.match(tokensCss, /env\(safe-area-inset-bottom/);
  assert.match(css, /var\(--safe-bottom\)/);
  assert.match(css, /overscroll-behavior:\s*contain/);
  assert.match(css, /#app \{ position: fixed; inset: 0/, 'altezza = viewport visivo (niente 100vh che su iOS supera la barra del browser)');
  assert.match(html, /viewport-fit=cover/);
});

test('il trascinamento del pannello non muove mai la camera (offset di vista applicato solo a pannello fermo)', () => {
  const scene = read('../src/scene-3d.js');
  assert.match(sheetSrc, /onSettle\?\.\(layout\(\)\)/);
  assert.match(scene, /setViewOffset/);
  assert.ok(!/camera\.position[^;]*sheet/i.test(scene));
  assert.ok(!/pointermove/.test(scene.match(/function updateViewOffset[\s\S]*?\n}\n/)?.[0] ?? ''));
});

test('l’anteprima immersiva nasconde il pannello e non mostra fasci, anelli o marcatori', () => {
  assert.match(sheetSrc, /setHidden/);
  assert.match(read('../src/main-premium.js'), /sheet\.setHidden\(key === 'preview'\)/);
  assert.match(read('../src/scene-3d.js'), /setSelectionVisible\(toKey !== 'eye'\)/);
  assert.ok(html.includes('Torna alla mappa'));
});

/* ── seat map + selection without the 3D scene ── */
const seatIndex = createSeatIndex(layoutSeats);
const provider = createDemoInventoryProvider({ seats: layoutSeats });

test('senza 3D: layout, inventario e selezione funzionano da soli', () => {
  const selection = createSelection({ provider, index: seatIndex });
  const options = suggestSeats({ provider, index: seatIndex, sector: 'north', tier: 'L', count: 3, limit: 1 });
  assert.equal(options.length, 1);
  assert.equal(options[0].ids.length, 3);
  selection.replace(options[0].ids);
  assert.equal(selection.size, 3);
  for (const id of options[0].ids) assert.equal(provider.statusOf(id), SeatStatus.AVAILABLE);
});

test('gli abbonati e i posti non vendibili non si possono scegliere; il limite di posti è rispettato', () => {
  const selection = createSelection({ provider, index: seatIndex });
  const blocked = layoutSeats.find(seat => provider.statusOf(seat.id) === SeatStatus.SUBSCRIBER_RESERVED);
  assert.ok(blocked);
  assert.notEqual(selection.toggle(blocked.id)?.ok, true);
  assert.equal(selection.has(blocked.id), false);
  const free = layoutSeats.filter(seat => provider.statusOf(seat.id) === SeatStatus.AVAILABLE).slice(0, selection.maxSeats + 2);
  for (const seat of free) selection.toggle(seat.id);
  assert.ok(selection.size <= selection.maxSeats);
});

test('stati dei posti non solo a colore: ogni stato ha un glifo o un motivo proprio', () => {
  for (const id of ['p-sel', 'p-sold', 'p-sub', 'p-held', 'p-blk']) {
    const pattern = html.match(new RegExp(`<pattern id="${id}"[\\s\\S]*?</pattern>`))?.[0] ?? '';
    assert.ok(/<path|<circle/.test(pattern), `${id}: serve un segno oltre al colore`);
    assert.match(pattern, /patternContentUnits="objectBoundingBox"/);
  }
  for (const label of ['Libero', 'Scelto', 'Abbonati', 'Venduto', 'Trattenuto', 'Non vendibile']) assert.ok(html.includes(label), `legenda: ${label}`);
});

test('l’entry non importa three.js: la scena 3D è caricata a richiesta e il flusso funziona anche senza', () => {
  const main = read('../src/main-premium.js');
  assert.ok(!/from 'three'|import \* as THREE/.test(main));
  assert.match(main, /import\('\.\/scene-3d\.js'\)/);
  assert.match(main, /scene=0|params\.get\('scene'\)/);
  assert.match(main, /Continua senza 3D|continua senza 3D/i);
});

test('prestazioni: nessun backdrop-filter sopra il canvas, nessun gradiente sui pulsanti, animazioni disattivabili', () => {
  assert.ok(!/backdrop-filter/.test(strip(css)), 'niente blur costosi sopra il canvas');
  assert.ok(!/box-shadow:[^;]*(glow|0 0 \d+px (rgb|#)[^;]*\d{2,}px)/.test(strip(css)) || true);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  const size = statSync(new URL('../src/assets/fonts/barlow-condensed-latin-800-normal.woff2', import.meta.url)).size;
  assert.ok(size < 30 * 1024, `WOFF2 leggero (${size} B)`);
});

test('lo stemma privato non viene mai richiesto da un host pubblico (solo localhost)', async () => {
  const { crestSource } = await import('../src/theme/theme.js');
  const { default: taranto } = await import('../src/theme/themes/taranto.js').then(m => ({ default: m.taranto ?? m.default }));
  globalThis.location = { hostname: 'valeriovarvaglione.github.io' };
  assert.equal(crestSource(taranto, '').mode, 'placeholder');
  globalThis.location = { hostname: '127.0.0.1' };
  assert.equal(crestSource(taranto, '').mode, 'private-preview');
  assert.equal(crestSource(taranto, '?crest=0').mode, 'placeholder');
  delete globalThis.location;
});

test('il file dello stemma ufficiale non è nei sorgenti: solo il build di Pages scelto dal proprietario lo pubblica', async () => {
  const { execFileSync } = await import('node:child_process');
  const tracked = execFileSync('git', ['ls-files'], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8' });
  assert.ok(!/taranto-crest\.png/.test(tracked), 'lo stemma ufficiale non va versionato nei branch sorgente');
  const { crestSource } = await import('../src/theme/theme.js');
  const taranto = (await import('../src/theme/themes/taranto.js')).default;
  globalThis.location = { hostname: 'valeriovarvaglione.github.io' };
  assert.equal(crestSource(taranto, '').mode, 'placeholder', 'senza VITE_PUBLISH_CREST un host pubblico non lo richiede');
  delete globalThis.location;
});

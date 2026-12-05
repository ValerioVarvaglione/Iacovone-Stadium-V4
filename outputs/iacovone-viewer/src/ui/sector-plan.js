// Flat sector map (north up): the stadium seen from above as four tappable stands. Used when the 3D scene is off (no WebGL, ?scene=0, load error, "Continua senza 3D"),
// so sector selection and the seat map never depend on the 3D model. Geometry comes from the seat layout only.
import { sectorFootprints, planPoint, SECTOR_NAMES } from '../sector-geometry.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (name, attrs = {}) => { const node = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v); return node; };

export function createSectorPlan({ host, seats, onPick, freeCount }) {
  const footprints = sectorFootprints(seats);
  host.classList.add('sector-plan');
  const svg = el('svg', { viewBox: '-96 -110 192 220', role: 'group', 'aria-label': 'Mappa dei settori, il nord è in alto', preserveAspectRatio: 'xMidYMid meet' });
  const pitch = el('rect', { x: -34, y: -52.5, width: 68, height: 105, rx: 2, class: 'plan-pitch' });
  const lines = el('path', { d: 'M-34 0H34M0 -52.5V52.5', class: 'plan-lines' });
  svg.append(pitch, lines, el('circle', { cx: 0, cy: 0, r: 9, class: 'plan-lines' }));
  const shapes = {};
  for (const sector of Object.keys(SECTOR_NAMES)) {
    const fp = footprints[sector].all, g = el('g', { class: 'plan-sector', 'data-sector': sector, role: 'button', tabindex: '0', 'aria-pressed': 'false' });
    const poly = el('polygon', { points: fp.points.map(p => planPoint(p).map(v => v.toFixed(1)).join(',')).join(' ') });
    const [cx, cy] = planPoint(fp.centre);
    const [first, ...rest] = SECTOR_NAMES[sector].split(' ');
    const label = el('text', { x: cx.toFixed(1), y: (cy - 5).toFixed(1), 'text-anchor': 'middle', class: 'plan-label' });
    for (const [i, word] of [first, rest.join(' ')].entries()) { const t = el('tspan', { x: cx.toFixed(1), dy: i ? '6.4' : '0' }); t.textContent = word; label.append(t); }
    const count = el('text', { x: cx.toFixed(1), y: (cy + 11).toFixed(1), 'text-anchor': 'middle', class: 'plan-count' });
    g.append(poly, label, count); svg.append(g); shapes[sector] = { g, count };
    g.setAttribute('aria-label', SECTOR_NAMES[sector]);
    const pick = () => onPick(sector);
    g.addEventListener('click', pick);
    g.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(); } });
  }
  const north = el('g', { 'aria-hidden': 'true', class: 'plan-north' });
  north.append(el('path', { d: 'M84 -96 89 -84H79z', class: 'plan-arrow' }));
  const nt = el('text', { x: 84, y: -99, 'text-anchor': 'middle', class: 'plan-n' }); nt.textContent = 'N'; north.append(nt);
  svg.append(north);
  host.append(svg);
  return {
    select(sector) { for (const [name, shape] of Object.entries(shapes)) { shape.g.classList.toggle('on', name === sector); shape.g.setAttribute('aria-pressed', String(name === sector)); } },
    refreshCounts() { for (const [name, shape] of Object.entries(shapes)) shape.count.textContent = `${freeCount(name).toLocaleString('it-IT')} liberi`; },
    show(on) { host.hidden = !on; },
  };
}

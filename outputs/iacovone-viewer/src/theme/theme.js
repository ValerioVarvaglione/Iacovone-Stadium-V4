// White-label theme runtime: turns a theme object (themes/*.js) into CSS custom properties, the document title colour and the crest markup.
// Nothing here knows about the stadium model, the seats or the booking flow.
import taranto from './themes/taranto.js';
import neutral from './themes/neutral.js';

export const THEMES = { taranto, neutral };
export const DEFAULT_THEME = 'taranto';
export const resolveTheme = id => THEMES[id] ?? THEMES[DEFAULT_THEME];

const px = (value, fallback) => (typeof value === 'string' ? value : fallback);

/** CSS custom properties for a theme: the single contract between a theme and the stylesheet (see src/theme/tokens.css). */
export function themeVariables(theme) {
  const { colors: c, fonts: f, seats: s, ui, cta } = theme;
  const heading = `'${f.heading.family}', ${f.heading.fallback}`;
  const body = `'${f.body.family}', ${f.body.fallback}`;
  return {
    '--color-primary': c.primary, '--color-secondary': c.secondary, '--color-accent': c.accent,
    '--color-bg': c.background, '--color-surface': c.surface, '--color-on-surface': c.onSurface, '--color-muted': c.muted,
    '--font-heading': heading, '--font-body': body,
    '--heading-weight': String(f.heading.weight), '--heading-transform': f.heading.uppercase ? 'uppercase' : 'none', '--heading-tracking': f.heading.letterSpacing ?? '0',
    '--radius-control': px(ui.radiusControl, '4px'), '--radius-sheet': px(ui.radiusSheet, '16px'),
    '--cta-bg': cta.background === 'primary' ? c.primary : cta.background, '--cta-fg': cta.color,
    '--seat-available': s.available, '--seat-selected': s.selected, '--seat-sold': s.sold, '--seat-sold-mark': s.soldMark,
    '--seat-held': s.held, '--seat-blocked': s.blocked, '--seat-subscriber': s.subscriber,
  };
}

export function applyTheme(theme, root = document.documentElement) {
  for (const [name, value] of Object.entries(themeVariables(theme))) root.style.setProperty(name, value);
  root.dataset.theme = theme.id; root.dataset.scheme = theme.ui.scheme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.colors.secondary);
  for (const node of document.querySelectorAll('[data-theme-text]')) {       // club / stadium names come from the theme, never from the markup
    const [group, key] = node.dataset.themeText.split('.');
    const value = group === 'club' ? theme.club[key] : group === 'stadium' ? theme.stadium[key] : theme[group];
    if (typeof value === 'string') node.textContent = value;
  }
  document.title = `${theme.stadium.name} — Anteprima biglietti · ${theme.club.name}`;
  for (const node of document.querySelectorAll('[data-crest]')) node.replaceChildren(crestElement(theme, node.dataset.crest));
  return theme;
}

/** True only when the theme carries a crest file AND says its use is authorised. Otherwise the neutral placeholder is drawn. */
export const crestAuthorised = theme => Boolean(theme.club.crest.src && theme.club.crest.authorised);

/** The crest is drawn as-is: no recolouring, no stretching (an <img> with its natural aspect). The placeholder is a neutral outline shield with the monogram. */
export function crestElement(theme, placement = 'header') {
  const crest = theme.club.crest;
  if (crestAuthorised(theme) && crest.placements.includes(placement)) {
    const img = document.createElement('img');
    img.src = crest.src; img.alt = `Stemma ${theme.club.name}`; img.decoding = 'async'; img.className = 'crest-img';
    return img;
  }
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 40 48'); svg.setAttribute('class', 'crest-placeholder'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', crest.alt);
  svg.innerHTML = '<path d="M20 2.5 4 7v17c0 10 7 17 16 21.5C29 41 36 34 36 24V7z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>'
    + `<text x="20" y="31" text-anchor="middle" font-size="22" font-weight="800" fill="currentColor" style="font-family:var(--font-heading)">${crest.monogram}</text>`;
  return svg;
}

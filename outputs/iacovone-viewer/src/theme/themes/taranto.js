/*
  Theme: SS Taranto Calcio × Stadio Iacovone. A theme is DATA ONLY: club identity, colours, fonts, CTA treatment and seat colours.
  It never contains stadium geometry or seat inventory (those live in seat-layout.js / inventory.js), so another club or venue is a new file next to this one.

  Colour values were measured on sstarantocalcio.it (see docs/CLUB_BRAND_AUDIT.md). Where we deviate from the club site (rounded corners for touch
  targets) the token says so.
*/
export default {
  id: 'taranto',
  club: {
    name: 'SS Taranto Calcio',
    short: 'Taranto',
    crest: {
      // The new crest ("Stemma 6", chosen by the supporters' vote that closed on 22 Aug 2025) is NOT bundled: the club has not published a file with a usage licence.
      // `src` stays null and `authorised` false, so the public build draws the neutral placeholder below. Never the previous crest, never recoloured or deformed.
      src: null,
      authorised: false,
      monogram: 'T',
      alt: 'Segnaposto dello stemma del club',
      placements: ['header', 'loading', 'summary'],
      source: 'https://www.sstarantocalcio.it/news/458602483206/ss-taranto-calcio-chiusa-la-consultazione-online-ecco-il-nuovo-logo-scelto-dai-tifosi',
    },
  },
  stadium: { name: 'Stadio Iacovone', line1: 'Stadio', line2: 'Iacovone', city: 'Taranto' },
  notice: 'Concept visivo non ufficiale',
  colors: {
    primary: '#980719',        // CTA, selection (club --secondary_color)
    secondary: '#122f4e',      // app bar, headings on light surfaces (club --primary_color)
    accent: '#2569b2',         // links, available seats, focus ring (club --border_color)
    background: '#0e263e',     // loading screen, canvas backdrop (club --tertiary_color)
    surface: '#ffffff',
    onSurface: '#0e263e',
    muted: '#44556a',
  },
  ui: { scheme: 'light', radiusControl: '4px', radiusSheet: '16px' },
  fonts: {
    heading: { family: 'Barlow Condensed', weight: 800, fallback: "'Arial Narrow', 'Roboto Condensed', sans-serif", uppercase: true, letterSpacing: '0.01em' },
    body: { family: 'Inter Variable', fallback: "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif" },
  },
  cta: { background: 'primary', color: '#ffffff', radius: 'control' },   // solid colour, no gradient
  seats: { available: '#2569b2', selected: '#980719', sold: '#b4bec9', soldMark: '#4b5a6b', held: '#a15c00', blocked: '#6a7787', subscriber: '#122f4e' },
};

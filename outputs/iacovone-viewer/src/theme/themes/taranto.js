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
      // OFFICIAL asset (found with DevTools on https://www.sstarantocalcio.it/ : the header <img>), see docs/CLUB_BRAND_AUDIT.md §Stemma:
      //   https://slyvi-tstorage.slyvi.it/tli_2180419401473_6be02649a3d0e5dfc732355e3653502eaece1ebb_1759343253878949.png  (PNG, RGBA, 300 × 399 px, 32.6 kB, last-modified 2025-10-01)
      // The user authorised it for their PRIVATE LOCAL preview only. The file is therefore NOT in the repository: it lives in the gitignored folder `private/`
      // (served at /private/taranto-crest.png by `npm run dev` and by Avvia-Iacovone-Premium-Brand.command). A public build has no such file, the <img> fails to load
      // and the neutral placeholder is drawn instead. `authorised: true` (= the file is committed and cleared for public use) is deliberately NOT set.
      // Never redrawn, recoloured or stretched; ?crest=0 forces the placeholder.
      src: null,
      authorised: false,
      privatePreview: 'private/taranto-crest.png',
      // Used ONLY by a build made with VITE_PUBLISH_CREST=1: on 2026-12-05 the owner asked to show the official crest on the public GitHub Pages preview
      // (their decision and responsibility; no written club authorisation is on file). The source branches never contain the file: it is copied into the gh-pages branch only.
      publishedPreview: 'crest/taranto-crest.png',
      natural: [300, 399],
      monogram: 'T',
      alt: 'Stemma SS Taranto Calcio',
      placeholderAlt: 'Segnaposto dello stemma del club',
      placements: ['header', 'loading', 'summary'],
      source: 'https://www.sstarantocalcio.it/',
      newsSource: 'https://www.sstarantocalcio.it/news/458602483206/ss-taranto-calcio-chiusa-la-consultazione-online-ecco-il-nuovo-logo-scelto-dai-tifosi',
    },
  },
  stadium: { name: 'Stadio Iacovone', line1: 'Stadio', line2: 'Iacovone', city: 'Taranto' },
  notice: 'Concept visivo non ufficiale',
  colors: {
    primary: '#2569b2',        // primary CTA: the club's institutional blue (club --border_color), solid, no gradient
    identity: '#980719',       // the club red: identity accent only (progress, badges, selection accents, never a primary button) (club --secondary_color)
    secondary: '#122f4e',      // app bar, headings on light surfaces (club --primary_color)
    accent: '#2569b2',         // links, available seats, focus ring (same blue as primary in this theme, kept as a separate token)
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

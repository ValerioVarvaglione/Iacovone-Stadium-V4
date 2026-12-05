/* A second theme, proving the system is white-label: another club only needs a file like this one. Dark scheme, green primary, no crest authorised. */
export default {
  id: 'neutral',
  club: { name: 'Club Demo', short: 'Demo', crest: { src: null, authorised: false, privatePreview: null, monogram: 'D', alt: 'Segnaposto dello stemma', placeholderAlt: 'Segnaposto dello stemma', placements: ['header', 'loading', 'summary'], source: null } },
  stadium: { name: 'Stadio Iacovone', line1: 'Stadio', line2: 'Iacovone', city: 'Taranto' },
  notice: 'Concept visivo non ufficiale',
  colors: { primary: '#0f7b4b', identity: '#35d07f', secondary: '#1f2933', accent: '#3aa0ff', background: '#10161c', surface: '#1b242d', onSurface: '#f2f5f8', muted: '#b4c0cc' },
  ui: { scheme: 'dark', radiusControl: '8px', radiusSheet: '20px' },
  fonts: {
    heading: { family: 'Barlow Condensed', weight: 700, fallback: "'Arial Narrow', sans-serif", uppercase: true, letterSpacing: '0.02em' },
    body: { family: 'Inter Variable', fallback: 'Inter, system-ui, sans-serif' },
  },
  cta: { background: 'primary', color: '#ffffff', radius: 'control' },
  seats: { available: '#3aa0ff', selected: '#35d07f', sold: '#4a5766', soldMark: '#cbd5df', held: '#f2b84b', blocked: '#8593a3', subscriber: '#9fb3c8' },
};

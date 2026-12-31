// NX-4 · Address ↔ step of the purchase. The browser's back button therefore works everywhere and a reload comes back to the same step. Pure functions.
const SPECIAL = { confronta: 'compare', riepilogo: 'cart', checkout: 'pay', fatto: 'done' }, NAME = Object.fromEntries(Object.entries(SPECIAL).map(([k, v]) => [v, k]));
/** a link cut in half can end with a broken %: read as it is, it leads to the nearest step like any unknown word */
const read = t => { try { return decodeURI(t); } catch { return t; } };
/** anything unknown falls back to the nearest step that exists */
export function parse(hash, { venue, model: m, events }) {
  const p = read((hash || '').replace(/^#?\/?/, '')).split('/').filter(Boolean), e = events.find(x => x.id === p[0]); if (!e) return { v: 'event' }; const event = e.id; if (!p[1]) return { v: 'areas', event }; if (Object.prototype.hasOwnProperty.call(SPECIAL, p[1])) return { v: SPECIAL[p[1]], event };
  if (p[1] === 'posto') { const i = m.byId.get(p[2]); return i !== undefined && m.place[i] >= 0 ? { v: 'seat', event, seat: i } : { v: 'areas', event }; }
  const [s, t] = p[1].split('-'), sector = venue.slugs.indexOf(s), tier = t === undefined ? null : venue.tierSlugs.indexOf(t); if (sector < 0 || tier === -1) return { v: 'areas', event }; if (!p[2]) return { v: 'stand', event, sector, tier };
  const b = m.blocks.find(x => x.sector === sector && x.tier === tier && x.n === Number(p[2])); return b ? { v: 'block', event, sector, tier, block: b.id } : { v: 'stand', event, sector, tier };
}
export function format(r, { venue, model: m }) {
  if (r.v === 'event' || !r.event) return '#/'; const base = `#/${r.event}`; if (r.v === 'areas') return base; if (NAME[r.v]) return `${base}/${NAME[r.v]}`; if (r.v === 'seat') return `${base}/posto/${m.ids[r.seat]}`;
  const b = r.v === 'block' ? m.blocks[r.block] : null, sector = b ? b.sector : r.sector, tier = b ? b.tier : r.tier; return `${base}/${venue.slugs[sector]}${tier == null ? '' : `-${venue.tierSlugs[tier]}`}${b ? `/${b.n}` : ''}`;
}

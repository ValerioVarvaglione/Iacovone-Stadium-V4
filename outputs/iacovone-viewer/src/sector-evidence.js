/*
 Evidence register of the stadium's commercial/sector configuration (V6 · C).
 The geographic correction of V5 proves WHERE the stands are, not how the stadium is commercially divided. This register states, item by item, what
 a source supports. Nothing here changes the 3D model or the seat IDs; the viewer keeps saying "indicative" for everything that is not VERIFIED.

 Sources:
  COMUNE   Comune di Taranto / Giochi del Mediterraneo 2026, "Informazioni per l'accesso degli Spettatori alla Cerimonia di Chiusura – Stadio Iacovone", 01.09.2026
           https://cloud.municipiumapp.it/s3/7152/allegati/cerimonia-di-chiusura-info.pdf  (configuration of ONE event, not a permanent subdivision)
  MAPPA    Taranto 2026 / Antenna Sud, mobility and sector map, 02.09.2026 (north up): Curva Nord top, Curva Sud bottom, Tribuna Ovest left (via Ancona), Tribuna Est right (Tangenziale Sud)
           https://www.antennasud.com/media/2026/09/Screenshot-2026-09-02-alle-14.50.01.png
  TA2026   https://www.ta2026.com/news/cerimonia-di-chiusura-allo-stadio-iacovone-tutte-le-informazioni-per-laccesso-degli-spettatori/  (Check Point Nord = via Maestri del Lavoro, Check Point Sud = via Lago Maggiore)
  MRB      MondoRossoBlu, "Stadio Iacovone, prende forma la scritta TARANTO": 'nel settore inferiore della Gradinata (la nuova "Tribuna Est")'
  ANTENNA  AntennaSud 18.05.2026, "completata la scritta TARANTO in Gradinata": 'settore inferiore della Gradinata'; AntennaSud (cantiere): 'fari ... partendo dalla Gradinata' / 'tribuna est'
  RAI      RaiNews/ANSA 09.10.2026: 'scritta "Iacovone Stadium" sulla facciata esterna, illuminata sul lato della tribuna Ovest' (planned work); guest sector works completed
  FIGC     FIGC, Italia-Finlandia 05.12.2026 ticket prices: Tribuna d'Onore (with Casa Azzurre), Tribuna Ovest, Tribuna Est, Curva Nord (+ reduced)
  PRESS    Giornale RossoBlu / Blunote (Taranto-Novoli, Taranto-Taurisano, Vivaticket price lists): Curva Nord, Tribuna Est, Tribuna Ovest, Curva Sud = settore ospiti
  OSM      OpenStreetMap snapshot 2026-12-03: grandstands of the OLD stadium (way/397709745 Curva Nord, 397709746 Curva Sud, 397709747 Gradinata Est, 397712072 Tribuna)
  GABALLO  construction photos, Gaballo Engineering, Sept 2026 (two rings, stairs and vomitories, inscription made of seats)
  VERBALE  Commissario Giochi del Mediterraneo, verbale conclusivo 2024, p. 42 (site plan: accesses and paths along the perimeter; 2024 design scheme)
*/
export const EVIDENCE = { VERIFIED: 'VERIFIED', OBSERVED: 'OBSERVED', ESTIMATED: 'ESTIMATED', INDICATIVE: 'INDICATIVE', UNKNOWN: 'UNKNOWN' };

export const SECTOR_EVIDENCE = [
  { item: 'Name "Curva Nord" (north end, +x)',            status: 'VERIFIED',   source: 'COMUNE (named in the ceremony configuration; Check Point Nord) + OSM (old Curva Nord on the same side)', note: 'name and side agree' },
  { item: 'Name "Curva Sud" (south end, −x)',             status: 'VERIFIED',   source: 'COMUNE (Check Point Sud) + OSM', note: 'name and side agree' },
  { item: 'Name "Tribuna Est" (east side, +z, Campo B side)', status: 'VERIFIED', source: 'COMUNE (Check Point Nord, also the accessible seats for Tribuna Est)', note: 'OSM calls the old east stand "Gradinata Est": that is the old stadium, not used for the new name' },
  { item: 'Name "Tribuna Ovest" (west side, −z)',         status: 'VERIFIED',   source: 'COMUNE', note: 'the document splits it into "Lato Nord" and "Lato Sud"' },
  { item: 'Alias: the "Gradinata" is the Tribuna Est',    status: 'VERIFIED',   source: 'MRB (Gradinata = "la nuova Tribuna Est") + ANTENNA (Gradinata/tribuna est) + COMUNE/FIGC/PRESS (ticket sectors: Tribuna Est, never a separate Gradinata)', note: 'one stand, two names: the viewer uses the ticket name "Tribuna Est"' },
  { item: 'Compass of the four stands: Curva Nord top, Curva Sud bottom, Tribuna Ovest left, Tribuna Est right (north up)', status: 'VERIFIED', source: 'MAPPA (official mobility map) + TA2026 (Check Point Nord/Sud streets) + OSM streets registered on the model with a pure rotation (test/orientation-v6.test.js)', note: 'three independent indicators, none of them the old stadium' },
  { item: 'Campo B east of the stadium, on the Tribuna Est side, opposite the sign', status: 'VERIFIED', source: 'OSM way 85729793 (E +122 m, N -17 m from the pitch centre) + MAPPA (green area right/lower)', note: 'registered on the model: z > 0' },
  { item: 'Ticket sectors: Curva Nord, Tribuna Est, Tribuna Ovest, Curva Sud (guest), Tribuna d\'Onore (FIGC, with Casa Azzurre, Tribuna Ovest side)', status: 'VERIFIED', source: 'FIGC + PRESS (price lists); the live ticketing seat map (ticketing.figc.it) answered HTTP 500 and could not be read', note: 'rings, blocks and numbering are NOT in any public source found' },
  { item: 'Tribuna d\'Onore is part of the Tribuna Ovest', status: 'INDICATIVE', source: 'FIGC lists it beside Tribuna Ovest at the top price; AntennaSud places the media room in "Tribuna"', note: 'not drawn as a separate sector; the model has no VIP block' },
  { item: 'Two rings: 1° anello (assigned seat), 2° anello (unreserved)', status: 'VERIFIED', source: 'COMUNE (ceremony); GABALLO photos show two rings', note: 'ceremony rule for seat assignment, not a permanent policy. The viewer maps 1° = lower (L), 2° = upper (U): ordering is an assumption' },
  { item: 'Guest sector exists inside Curva Sud ("Curva Sud – Ospiti")', status: 'VERIFIED', source: 'COMUNE + RAI (guest sector works) + PRESS (Curva Sud = settore ospiti)', note: 'existence and parent stand only' },
  { item: 'Perimeter of the guest sector (which blocks, which rows)', status: 'UNKNOWN', source: 'none', note: 'not modelled: the viewer does not mark any guest seats' },
  { item: 'Tribuna Ovest split into Lato Nord / Lato Sud',  status: 'VERIFIED', source: 'COMUNE', note: 'the dividing line is not documented; the model has one west stand (no split)' },
  { item: 'Access points: Check Point Nord (Curva Nord, Tribuna Est, Tribuna Ovest–Lato Nord) and Check Point Sud (Curva Sud, Tribuna Ovest–Lato Sud)', status: 'VERIFIED', source: 'COMUNE', note: 'valid for the closing ceremony of 01.09.2026 only; permanent gates not documented; not modelled' },
  { item: 'Blocks / subsectors inside each ring and their numbering', status: 'UNKNOWN', source: 'none', note: 'the model has no blocks; seat IDs (e.g. L-09-0313) are internal and indicative, not official numbers' },
  { item: 'Seat count per sector',                         status: 'UNKNOWN', source: 'none (StadiumDB 16 306 and other figures are contradictory/undated)', note: 'model counts are a geometric consequence of the parameters, not a capacity' },
  { item: 'Stand and ring of the TARANTO mosaic (Gradinata = Tribuna Est, lower ring)', status: 'VERIFIED', source: 'MRB + ANTENNA (two press reports, photos)', note: 'read from the Tribuna Ovest; V5 had it on the west stand by estimate' },
  { item: 'TARANTO mosaic: exact extent, rows and glyph grid', status: 'ESTIMATED', source: 'ANTENNA photos show the seats but give no drawing', note: 'the artwork is rebuilt by hand in branding.js; seat ids unchanged' },
  { item: 'Side of the exterior sign IACOVONE STADIUM (Tribuna Ovest façade)', status: 'VERIFIED', source: 'RAI (commissioner Ferrarese, 09.10.2026)', note: 'a PLANNED work at that date: not confirmed as built' },
  { item: 'Wording, colour, size and height of the sign', status: 'INDICATIVE', source: 'concept', note: 'a proposal configurable in branding.js' },
  { item: 'Position and number of ground-floor openings / entrances in the model', status: 'INDICATIVE', source: 'VERBALE p. 42 shows accesses along the perimeter (2024 scheme); the model uses a generic arcade', note: 'do not read as the real gates' },
];

export const OFFICIAL_NAMES = ['Curva Nord', 'Curva Sud', 'Tribuna Est', 'Tribuna Ovest'];
export const verifiedItems = () => SECTOR_EVIDENCE.filter(entry => entry.status === EVIDENCE.VERIFIED);
export const unverifiedItems = () => SECTOR_EVIDENCE.filter(entry => entry.status !== EVIDENCE.VERIFIED);

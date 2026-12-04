/*
 Evidence register of the stadium's commercial/sector configuration (V6 · C).
 The geographic correction of V5 proves WHERE the stands are, not how the stadium is commercially divided. This register states, item by item, what
 a source supports. Nothing here changes the 3D model or the seat IDs; the viewer keeps saying "indicative" for everything that is not VERIFIED.

 Sources:
  COMUNE   Comune di Taranto / Giochi del Mediterraneo 2026, "Informazioni per l'accesso degli Spettatori alla Cerimonia di Chiusura – Stadio Iacovone", 01.09.2026
           https://cloud.municipiumapp.it/s3/7152/allegati/cerimonia-di-chiusura-info.pdf  (configuration of ONE event, not a permanent subdivision)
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
  { item: 'No separate "Gradinata" in the new stadium',   status: 'VERIFIED',   source: 'COMUNE lists only Curva Nord/Sud and Tribuna Est/Ovest', note: '"Gradinata" is not used by the viewer; only the old OSM stand carried that name' },
  { item: 'Two rings: 1° anello (assigned seat), 2° anello (unreserved)', status: 'VERIFIED', source: 'COMUNE (ceremony); GABALLO photos show two rings', note: 'ceremony rule for seat assignment, not a permanent policy. The viewer maps 1° = lower (L), 2° = upper (U): ordering is an assumption' },
  { item: 'Guest sector exists inside Curva Sud ("Curva Sud – Ospiti")', status: 'VERIFIED', source: 'COMUNE', note: 'existence and parent stand only' },
  { item: 'Perimeter of the guest sector (which blocks, which rows)', status: 'UNKNOWN', source: 'none', note: 'not modelled: the viewer does not mark any guest seats' },
  { item: 'Tribuna Ovest split into Lato Nord / Lato Sud',  status: 'VERIFIED', source: 'COMUNE', note: 'the dividing line is not documented; the model has one west stand (no split)' },
  { item: 'Access points: Check Point Nord (Curva Nord, Tribuna Est, Tribuna Ovest–Lato Nord) and Check Point Sud (Curva Sud, Tribuna Ovest–Lato Sud)', status: 'VERIFIED', source: 'COMUNE', note: 'valid for the closing ceremony of 01.09.2026 only; permanent gates not documented; not modelled' },
  { item: 'Blocks / subsectors inside each ring and their numbering', status: 'UNKNOWN', source: 'none', note: 'the model has no blocks; seat IDs (e.g. L-09-0313) are internal and indicative, not official numbers' },
  { item: 'Seat count per sector',                         status: 'UNKNOWN', source: 'none (StadiumDB 16 306 and other figures are contradictory/undated)', note: 'model counts are a geometric consequence of the parameters, not a capacity' },
  { item: 'Position of the TARANTO mosaic (Tribuna Ovest, lower ring)', status: 'ESTIMATED', source: 'GABALLO photo shows an inscription made of seats; the stand is not stated', note: 'a proposal configurable in branding.js' },
  { item: 'Position of the exterior sign IACOVONE STADIUM (east side)', status: 'INDICATIVE', source: 'concept; no verified signage', note: 'a proposal configurable in branding.js' },
  { item: 'Position and number of ground-floor openings / entrances in the model', status: 'INDICATIVE', source: 'VERBALE p. 42 shows accesses along the perimeter (2024 scheme); the model uses a generic arcade', note: 'do not read as the real gates' },
];

export const OFFICIAL_NAMES = ['Curva Nord', 'Curva Sud', 'Tribuna Est', 'Tribuna Ovest'];
export const verifiedItems = () => SECTOR_EVIDENCE.filter(entry => entry.status === EVIDENCE.VERIFIED);
export const unverifiedItems = () => SECTOR_EVIDENCE.filter(entry => entry.status !== EVIDENCE.VERIFIED);

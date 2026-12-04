/*
 Stadium branding: every identity parameter that is not geometry lives here, so another venue (or another sponsor
 name) can be configured without touching the renderer. The multi-stadium architecture reads the same shape.

 Classification of what is configured (see docs/ARCHITECTURAL_VISUAL_FIDELITY_V3.md):
   - stadium name and the position / colour of the exterior sign ........... PROPOSAL (not an official design)
   - seat colours and the TARANTO mosaic ................................... OBSERVED in a public video frame, rebuilt by hand
   - sign typeface ......................................................... ORIGINAL procedural glyphs (no third-party font)
*/
export const BRANDING = {
  stadiumName: 'IACOVONE STADIUM',

  /** Exterior sign: separate 3D object, never a texture. Heights in metres. */
  sign: {
    enabled: true,
    text: 'IACOVONE STADIUM',
    sides: ['east'],            // façades that carry the sign: Tribuna Est side (three.js +z), the side Campo B (OSM way 85729793) lies on; the choice of side is a PROPOSAL
    color: 0x1a4bd0,            // royal blue
    nightEmissive: 0x2a5cff,    // faint backlight so the sign stays readable after dark
    capHeight: 5.9,             // letter height
    bottom: 15.6,               // y of the letter baseline on the façade
    depth: 0.8,                 // real extrusion thickness
    weight: 0.205,              // stroke thickness / cap height (ExtraBold–Black)
    tracking: 0.115,            // gap between letters / cap height
    wordGap: 0.42,
    bevel: 0.09,                // metres
    gap: 0.3,                   // clearance between the façade and the back of the letters
  },

  /** Seat colours (instance colours, never textures). Independent of availability, selection and subscribers. */
  seats: {
    red: 0xa80f26,              // club crimson measured on sstarantocalcio.it, lifted slightly for the sector cameras
    blue: 0x2468b0,
    white: 0xffffff,
    letterBlue: 0x2f78ff,       // mosaic letters: a markedly brighter royal blue than the ordinary blue seats and the red field (luminance contrast ≥ 2:1), so the artwork reads from oblique sector cameras
    pattern: 'speckle',         // mixed red/blue seats, as in the public interior footage
    blueRatio: { L: 0.5, U: 0.3 },
    seed: 7,
  },

  /** Seat mosaic. Letters are blue seats on a mostly red field with a one-seat white outline; seats at aisles stay missing,
      which is what interrupts the letters at stairs and accesses. Reading direction is as seen from the opposite stand. */
  mosaic: {
    enabled: true,
    text: 'TARANTO',
    sector: 'west',             // Tribuna Ovest (three.js -z; OSM way 397712072 'Tribuna'), facing Tribuna Est across the pitch. Sector keys are verified against OSM: test/geo-orientation.test.js
    tier: 'L',
    rowStart: 1,                // first row of the artwork
    cellMetres: 2.7,            // width of one mosaic pixel along the stand: three seats (0.9 m pitch), so pixels are ≈ square (2 rows ≈ 2.7 m of rake)
    cellRows: 2,                // rows per mosaic pixel (7 pixel rows → 14 rows)
    gapCells: 1,                // blank cells between letters (one seat of white outline each side leaves a red seat between letters)
    outlineMetres: 0.9,         // outline thickness along the stand: one seat
    outlineRows: 1,             // one seat row of white above and below: measured in the sector cameras, the full ring is what makes the letter shapes read; without it the horizontal bars dissolve into vertical stripes
    fieldBlueRatio: 0.03,       // sparse blue speckle left in the red field
    letter: 'letterBlue', outline: 'white', field: 'red',
  },

  palette: {
    primary: 0x1a4bd0,          // blue
    secondary: 0xc5192d,        // red
    outline: 0xf4f4f1,          // white
  },
};

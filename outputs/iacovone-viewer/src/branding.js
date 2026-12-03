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
    sides: ['east'],            // façades that carry the sign (east = +z, the main approach seen from the first frame)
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

  palette: {
    primary: 0x1a4bd0,          // blue
    secondary: 0xc5192d,        // red
    outline: 0xf4f4f1,          // white
  },
};

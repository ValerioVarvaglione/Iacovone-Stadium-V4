/*
 Semantic categories and the explicit per-mode visibility matrix (V7).

 History: V5 faded every FACADE_* mesh with the roof in sector mode, leaving the stands over a few thin posts (fixed in V6 with fine groups). The V6 LED-screen
 fix then moved a single object between groups. V7 replaces any "what is it near / how high is it" reasoning with semantics:

   * every exported mesh carries a category written in Blender (`v7_category`, stage8_semantic_categories.py → glTF extras) and the category of its host (`v7_host`);
   * MATRIX lists, for every viewer mode, whether each of the 13 categories is drawn — explicit, no thresholds;
   * a hung element (trusses, floodlights, scoreboard, roof attachments, exterior letters) is shown exactly when its host is shown (HOST_OF), and a test enforces it.

 In sector mode only what blocks the view of the stands disappears: roof, trusses, floodlights, scoreboard, façade skin and the letters on it.
 Foundations, structure (piers, walls, plinth, glazing, stand bodies), grandstands, seats, pitch and the urban context are always drawn.
*/
export const CATEGORIES = ['FOUNDATION', 'STRUCTURE', 'FACADE', 'ROOF', 'ROOF_TRUSSES', 'ROOF_ATTACHMENTS', 'GRANDSTANDS', 'SEATS', 'SIGNAGE', 'SCOREBOARD', 'FLOODLIGHTS', 'PITCH', 'URBAN_CONTEXT'];

/* what carries what: a hung category follows its host in every mode */
export const HOST_OF = { ROOF_TRUSSES: 'ROOF', ROOF_ATTACHMENTS: 'ROOF', SCOREBOARD: 'ROOF', FLOODLIGHTS: 'ROOF', SIGNAGE: 'FACADE' };

/* viewer camera key → drawn? (1 yes, 0 no). `eye` = view from the seat: roof and skin are back (the camera is inside). */
const ON = 1, OFF = 0;
const row = (roofSystem, skin) => ({
  FOUNDATION: ON, STRUCTURE: ON, GRANDSTANDS: ON, SEATS: ON, PITCH: ON, URBAN_CONTEXT: ON,
  FACADE: skin, SIGNAGE: skin,
  ROOF: roofSystem, ROOF_TRUSSES: roofSystem, ROOF_ATTACHMENTS: roofSystem, SCOREBOARD: roofSystem, FLOODLIGHTS: roofSystem,
});
export const MATRIX = {
  explore:  row(ON, ON),
  overview: row(OFF, OFF),   // sector step, no sector chosen
  focus:    row(OFF, OFF),   // sector chosen
  drawer:   row(OFF, OFF),
  eye:      row(ON, ON),
};

/* fine groups (v6_group, kept for the fade code and the old GLBs) → category */
export const CATEGORY_OF_GROUP = {
  foundation: 'FOUNDATION', structure: 'STRUCTURE', pillars: 'STRUCTURE', envelope_base: 'STRUCTURE', lower_stand: 'GRANDSTANDS', upper_stand: 'GRANDSTANDS', accesses: 'GRANDSTANDS',
  facade_skin: 'FACADE', roof: 'ROOF', trusses: 'ROOF_TRUSSES', seats: 'SEATS', pitch: 'PITCH', urban: 'URBAN_CONTEXT',
};
export const GROUPS = Object.keys(CATEGORY_OF_GROUP);

/* fallback for GLBs without extras: name → fine group (the Blender rules, mirrored) */
const NAME_RULES = [
  [/^FOUND_/, 'foundation'], [/^STRUCT_outer_piers/, 'pillars'], [/^(STRUCT_|BASE_V51)/, 'structure'],
  [/^ARCH_lower_rake/, 'lower_stand'], [/^ARCH_(upper_rake|mid_concourse|concourse_guard)/, 'upper_stand'], [/^ARCH_pitch_parapet/, 'pitch'],
  [/^FACADE_(base_plinth|dark_glazing|glass_reveal)/, 'envelope_base'], [/^FACADE_/, 'facade_skin'],
  [/^ROOF_/, 'roof'], [/^TRUSS_/, 'trusses'], [/^LIGHT_V4_floodlight/, 'trusses'], [/^SIGN_screen/, 'trusses'], [/^SIGN/, 'facade_skin'],
  [/^(PITCH_|ENV_|GOAL_|DETAIL_corner)/, 'pitch'], [/^DETAIL_player_tunnel/, 'accesses'], [/^(URB_|CAMPO_B)/, 'urban'], [/_ROW_|^SEAT/, 'seats'],
];
const NAME_CATEGORY = [[/^LIGHT_V4_floodlight/, 'FLOODLIGHTS'], [/^SIGN_screen/, 'SCOREBOARD'], [/^SIGN/, 'SIGNAGE'], [/^ROOF_V7_/, 'ROOF_ATTACHMENTS']];

export function groupOf(object) {
  const tagged = object.userData?.v6_group;
  if (tagged) return tagged;
  const name = object.name ?? '';
  return NAME_RULES.find(([rx]) => rx.test(name))?.[1] ?? null;
}
/* semantic category: Blender's `v7_category`; else the name overrides; else the fine group */
export function categoryOf(object) {
  const tagged = object.userData?.v7_category;
  if (tagged) return tagged;
  const name = object.name ?? '';
  return NAME_CATEGORY.find(([rx]) => rx.test(name))?.[1] ?? CATEGORY_OF_GROUP[groupOf(object)] ?? null;
}
export const hostOf = category => HOST_OF[category] ?? category;

/* fade channel the viewer animates: 'roof' for the roof system, 'skin' for the façade skin and its letters, null = always drawn */
export function channelOfCategory(category) {
  const host = hostOf(category);
  return host === 'ROOF' ? 'roof' : host === 'FACADE' ? 'skin' : null;
}
/* compatible with V6 callers: takes a fine group name or a category */
export const channelOf = key => channelOfCategory(CATEGORIES.includes(key) ? key : CATEGORY_OF_GROUP[key]);

/* is a category (or fine group) drawn in this camera mode (steady state)? */
export function visibleIn(key, mode) {
  const category = CATEGORIES.includes(key) ? key : CATEGORY_OF_GROUP[key], row_ = MATRIX[mode];
  return !row_ || !category || row_[category] > 0;
}

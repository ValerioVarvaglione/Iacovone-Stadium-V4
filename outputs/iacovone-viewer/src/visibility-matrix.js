/*
 Structural groups and the per-mode visibility matrix (V6).

 V5 bug: every FACADE_* mesh (ground-floor plinth, glazing, glass reveal AND the cladding panels) faded together with the roof in sector mode, and the
 model had no other body under the stands, so the rakes hovered over a few thin posts. Objects with different structural functions now belong to
 different groups; only the groups of the "roof" and "skin" fade channels ever disappear, everything else is always drawn.

 The group of each mesh is written in Blender (stage4_structure.py → custom property `v6_group` → glTF extras → `userData.v6_group`). When an
 older GLB without the property is loaded, `groupOf` falls back to the object name.
*/
export const GROUPS = ['foundation', 'structure', 'pillars', 'lower_stand', 'upper_stand', 'envelope_base', 'facade_skin', 'roof', 'trusses', 'seats', 'accesses', 'pitch', 'urban'];

/* fade channel of each group: 'roof' (roof + trusses + floodlight gantries), 'skin' (outer cladding + exterior signage), null = always visible */
export const CHANNEL = { roof: 'roof', trusses: 'roof', facade_skin: 'skin' };

/* viewer camera key → opacity of each channel (1 visible, 0 hidden). `eye` hides the roof only while travelling (handled by the fade logic in main-premium.js). */
export const MATRIX = {
  explore:  { roof: 1, skin: 1 },
  overview: { roof: 0, skin: 0 },   // sector step, no sector chosen
  focus:    { roof: 0, skin: 0 },   // sector chosen
  drawer:   { roof: 0, skin: 0 },
  eye:      { roof: 1, skin: 1 },   // view from the seat: roof and skin are back (the camera is inside)
};

const NAME_RULES = [
  [/^FOUND_/, 'foundation'], [/^STRUCT_outer_piers/, 'pillars'], [/^(STRUCT_|BASE_V51)/, 'structure'],
  [/^ARCH_lower_rake/, 'lower_stand'], [/^ARCH_(upper_rake|mid_concourse|concourse_guard)/, 'upper_stand'], [/^ARCH_pitch_parapet/, 'pitch'],
  [/^FACADE_(base_plinth|dark_glazing|glass_reveal)/, 'envelope_base'], [/^FACADE_/, 'facade_skin'],
  [/^ROOF_/, 'roof'], [/^TRUSS_/, 'trusses'], [/^LIGHT_V4_floodlight/, 'trusses'], [/^SIGN_screen/, 'trusses'], [/^SIGN/, 'facade_skin'],
  [/^(PITCH_|ENV_|GOAL_|DETAIL_corner)/, 'pitch'], [/^DETAIL_player_tunnel/, 'accesses'], [/^(URB_|CAMPO_B)/, 'urban'], [/_ROW_|^SEAT/, 'seats'],
];
export function groupOf(object) {
  const tagged = object.userData?.v6_group;
  if (tagged) return tagged;
  const name = object.name ?? '';
  return NAME_RULES.find(([rx]) => rx.test(name))?.[1] ?? null;
}
export const channelOf = group => CHANNEL[group] ?? null;

/* is a group drawn in this camera mode (steady state)? */
export function visibleIn(group, key) {
  const channel = channelOf(group), mode = MATRIX[key];
  return !channel || !mode || mode[channel] > 0;
}

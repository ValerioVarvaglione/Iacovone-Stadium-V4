// R3 ASSET: mobile-first split of the stadium GLB into priority tiers, from the SAME optimised glTF-Transform document (no new dependency).
// Tier of a node = first matching rule on its NAME (the export is flat: every node is a scene root, no hierarchy, extras carry v6_group / v7_category).
//   core    stadium (stands, roof, skin, trusses, pitch, interiors, signage, scoreboard), forecourt, asphalt road mesh (night lamp layout reads it)   -> UI + seat selection + 3D are released when this arrives
//   ground  terrain and near ground (walks, kerbs, markings, V10U samples, parking)                                                                      -> fade-in, no gate
//   context buildings (OSM), the LOD pilot building, the distant impostor backdrop, Campo B                                                                -> fade-in, no gate
// Textures shared with a lower tier (asphalt: forecourt in core, roads/ground in ground) are NOT duplicated: the later tier keeps a 4x4 stub named `@shared/<name>` and the viewer rebinds it to the already decoded core texture.
import { prune, cloneDocument } from '@gltf-transform/functions';
import sharp from 'sharp';
export const TIER_RULES = [
  { tier: 'core', test: n => !/^(URB_|V10U_)/.test(n) || n === 'URB_ground_asphalt' },
  { tier: 'ground', test: n => /^(URB_terrain|URB_ground_|URB_parking_|V10U_)/.test(n) },
  { tier: 'context', test: () => true },
];
export const TIERS = [{ name: 'core', priority: 0 }, { name: 'ground', priority: 1 }, { name: 'context', priority: 2 }];
export const tierOf = name => TIER_RULES.find(r => r.test(name)).tier;

/** returns [{ name, priority, doc, nodes, sharedStubs }] ; `doc` is a pruned clone, ready for extensions + io.write */
export async function splitDocument(doc, { tiers = TIERS } = {}) {
  const originalNodes = doc.getRoot().listNodes(), assignment = originalNodes.map(n => tierOf(n.getName()));
  const out = [], seenTextures = new Set();
  for (const { name, priority } of tiers) {
    const clone = cloneDocument(doc), nodes = clone.getRoot().listNodes();
    nodes.forEach((node, i) => { if (assignment[i] !== name) node.dispose(); });
    await clone.transform(prune({ keepSolidTextures: true }));
    const textures = clone.getRoot().listTextures(), sharedStubs = [];
    const stub = {};
    for (const tex of textures) {
      const key = tex.getName();
      if (seenTextures.has(key)) {                                   // already shipped by a lower tier: keep a tiny placeholder, the viewer rebinds the real texture by name
        const mime = tex.getMimeType(), img = sharp({ create: { width: 4, height: 4, channels: 3, background: { r: 128, g: 128, b: 128 } } });
        stub[mime] ??= new Uint8Array(await (mime === 'image/png' ? img.png() : img.jpeg({ quality: 70 })).toBuffer());
        tex.setImage(stub[mime]).setName(`@shared/${key}`); sharedStubs.push(key);
      }
    }
    for (const tex of textures) { const k = tex.getName(); if (!k.startsWith('@shared/')) seenTextures.add(k); }
    out.push({ name, priority, doc: clone, nodes: clone.getRoot().listNodes().filter(n => n.getMesh()).length, sharedStubs });
  }
  const total = originalNodes.length, assigned = out.reduce((s, t) => s + t.doc.getRoot().listNodes().length, 0);
  if (assigned !== total) throw Error(`split lost or duplicated nodes: ${assigned} vs ${total}`);
  return out;
}

// NX-4.5 · Near buildings: photographic materials anchored to the walls and roofs (metres of the world, not of the screen), on the same geometry and the same baked light as NX-4.3.1.
// uMat = public/nx4/materials.webp, CC0 scans brought to mean 0.5 (scripts/nx45/materials.py): 0 bitumen sheets 1 plaster 2 paint that peels 3 concrete 4 clay tiles. The colour belongs to the building, the scan gives what a colour cannot: grain, seams, stains.
export const PHOTO = /* glsl */`
uniform mediump sampler2DArray uMat;
vec3 mt(vec2 p, float k){ return texture(uMat, vec3(p, k)).rgb; }
vec3 scan(vec2 p, float k){ vec3 c = mt(p, k); return c * 2.0; }
/* flat roofs (photos 1, 3, 4, 6, 9): most are dark sheets greyed by dust; some are painted with aluminium that wears off, some freshly white, some bare screed */
vec3 roofPhoto(vec2 p, float s, float fw){ float ty = h1(s * 41.0), an = floor(h1(s * 13.0) * 2.0) * 1.5708 + 0.17, c = cos(an), q = sin(an); vec2 u = vec2(c * p.x - q * p.y, q * p.x + c * p.y) + s * 37.0;
  vec3 wear = scan(u.yx / 13.7, 2.0); float w = dot(wear, LUM), big = vn(p * 0.13 + s * 90.0), mid = vn(p * 0.55 + s * 31.0);
  vec3 dust = vec3(0.235, 0.208, 0.168), sheet = vec3(0.098, 0.091, 0.085) * scan(u / 20.0, 0.0), a;
  if (ty < 0.56) { a = mix(sheet, dust, clamp(0.16 + 0.62 * smoothstep(0.35, 0.85, mid) * smoothstep(1.35, 0.55, w), 0.0, 0.62)); }
  else if (ty < 0.72) a = mix(sheet * 1.25, vec3(0.37, 0.365, 0.35), smoothstep(0.42, 0.86, w + 0.35 * (big - 0.5)));
  else if (ty < 0.82) a = vec3(0.60, 0.59, 0.565) * mix(vec3(1.0), wear, 0.55);
  else a = vec3(0.285, 0.258, 0.218) * scan(u / 7.3, 3.0) * mix(vec3(1.0), wear, 0.5);
  a *= 0.82 + 0.34 * big; /* where the rain stands it leaves a dark stain */ float pd = smoothstep(0.56, 0.74, big + 0.10 * (w - 1.0)); a = mix(a, a * vec3(0.76, 0.75, 0.74), pd);
  float patch_ = step(0.94, h2(floor(u * vec2(0.42, 0.24)) + s * 9.0)); return mix(a, vec3(0.062, 0.059, 0.057) * scan(u / 9.0, 0.0), patch_ * 0.8); }
vec3 tiles(vec3 P, vec3 n, vec3 tint){ vec2 t = normalize(vec2(-n.z, n.x) + 1e-5); return tint * scan(vec2(dot(P.xz, t) / 3.4, -P.y / 0.387 / 3.4), 4.0) * (0.80 + 0.36 * vn(P.xz * 0.33)); }
/* plaster of a whole building: the scan at two sizes, so that no stain comes back at the same place on two walls. st = metres along the wall, height */
vec3 plaster(vec2 st, float s, float amount){ vec2 o = vec2(h1(s * 17.0), h1(s * 29.0)) * 9.0; vec3 a = scan(st * vec2(1.0, -1.0) / 3.4 + o, 1.0), b = scan(st * vec2(1.0, -1.0) / 17.3 + o, 2.0); b = mix(vec3(dot(b, LUM)), b, 0.6); return mix(vec3(1.0), a, 0.75 * amount) * mix(vec3(1.0), b, 0.34 * amount); }
`;

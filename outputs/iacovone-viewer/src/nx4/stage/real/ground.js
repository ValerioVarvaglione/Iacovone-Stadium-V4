// NX-4.4C · Hex tiling: a picture of ground laid in hexagons, each turned and moved its own way, so that nothing repeats. After Morten S. Mikkelsen, «Practical Real-Time Hex-Tiling», JCGT 11-3 (2022); reference code github.com/mmikk/hextile-demo (MIT).
export const HEX = /* glsl */`
uniform sampler2D uMacro;
vec2 hexHash(vec2 p){ vec2 r = mat2(127.1, 311.7, 269.5, 183.3) * p; return fract(sin(r) * 43758.5453); }
vec3 hexTile(vec2 st){ vec2 sk = mat2(1.0, 0.0, -0.57735027, 1.15470054) * (st * 3.4641016), b = floor(sk); vec3 t = vec3(fract(sk), 0.0); t.z = 1.0 - t.x - t.y; float s = step(0.0, -t.z), s2 = 2.0 * s - 1.0; vec3 w = vec3(-t.z * s2, s - t.y * s2, s - t.x * s2); vec2 v[3]; v[0] = b + s; v[1] = b + vec2(s, 1.0 - s); v[2] = b + vec2(1.0 - s, s); vec2 dx = dFdx(st), dy = dFdy(st); vec3 c = vec3(0); w = pow(w, vec3(5.0)); w /= w.x + w.y + w.z;
  for (int i = 0; i < 3; i++) { float k = i == 0 ? w.x : i == 1 ? w.y : w.z; if (k < 0.01) continue; vec2 h = hexHash(v[i]), q = (mat2(1.0, 0.0, 0.5, 0.8660254) * v[i]) / 3.4641016; float a = (h.x - 0.5) * 6.2831853, co = cos(a), si = sin(a); mat2 m = mat2(co, si, -si, co); c += k * textureGrad(uMacro, m * (st - q) + q + h, m * dx, m * dy).rgb; }
  float l = length(w); return clamp((c - 0.5) / max(l, 0.577) + 0.5, 0.0, 1.0); /* mixing takes contrast away: given back */ }
`;
/** open land seen from the air: what photos 1 and 9 have and the page had not. Big stains (60 m) say what grows, small ones (15 m) give it a ragged edge */
export const OPEN = /* glsl */`
      { vec3 m15 = hexTile(p / 15.0), m60 = hexTile(p / 61.0 + 3.7); float big = m60.r * 0.55 + m1 * 0.30 + n1 * 0.15, rag = m15.r - 0.5; a *= mix(vec3(1.0), vec3(0.58 + 0.84 * m15.g), 0.9) * (0.80 + 0.40 * m60.g);
        float sand = smoothstep(0.50, 0.74, m15.b * 0.62 + m60.b * 0.38) * (1.0 - gg); a = mix(a, vec3(0.300, 0.248, 0.168) * (0.75 + 0.5 * m15.g), sand * 0.52);
        float scr = smoothstep(0.47, 0.62, big + rag * 0.75) * (1.0 - dust * 0.8); vec3 sc1 = mix(vec3(0.265, 0.128, 0.050), vec3(0.090, 0.082, 0.040), smoothstep(0.40, 0.60, m60.b + 0.4 * rag)); a = mix(a, sc1 * (0.55 + 0.9 * m15.g), scr * 0.66);   /* dead scrub, rust to olive brown */
        float bush = smoothstep(0.70, 0.84, m15.r + 0.30 * (big - 0.5)) * (1.0 - dust); a = mix(a, vec3(0.044, 0.050, 0.023) * (0.7 + 0.6 * m15.g), bush * 0.70); a = mix(a, vec3(dot(a, LUM)) * vec3(1.08, 1.0, 0.90), 0.45 * uT); /* few colours by night */ }
`;

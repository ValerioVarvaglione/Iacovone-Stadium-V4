// NX-3.4 · Shading shared by every material of variant E (from variant D). The "day" slot can hold another light (golden hour): its sky and haze colours are uniforms. One light model, one set of uniforms: uT goes from 0 (day) to 1 (night) and nothing is recompiled.
// diffuse  = light baked in Cycles (vertex, seat or ground image), day and night mixed by uT
// specular = live reflections of the filtered sky, dimmed where the bake says that little light arrives
import * as THREE from 'three';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const U = { uT: { value: 0 }, uEnvD: { value: null }, uEnvN: { value: null }, uGDay: { value: null }, uGNight: { value: null }, uGain: { value: new THREE.Vector2(1, 1) }, uSun: { value: V3(-0.38, 0.78, -0.51).normalize() }, uSunC: { value: V3(1.55, 1.42, 1.22) }, uDet: { value: null }, uDetN: { value: null }, uInt: { value: null }, uIns: { value: 0 }, uSkyA: { value: V3(0.30, 0.27, 0.23) }, uSkyB: { value: V3(0.46, 0.58, 0.80) }, uHazeA: { value: V3(0.60, 0.69, 0.80) }, uHazeB: { value: V3(0.86, 0.82, 0.74) }, uHazeK: { value: 0.00026 }, uCtx: { value: new THREE.Vector4(1290, 1400, 2400, 1) } };
export const envDefines = h => { const maxMip = Math.log2(h) - 2, tw = 1 / (3 * Math.max(2 ** maxMip, 7 * 16)); return { ENVMAP_TYPE_CUBE_UV: '', CUBEUV_TEXEL_WIDTH: tw, CUBEUV_TEXEL_HEIGHT: 1 / h, CUBEUV_MAX_MIP: `${maxMip}.0` }; };
export const LIGHT = /* glsl */`
uniform float uT; uniform sampler2D uEnvD, uEnvN, uGDay, uGNight; uniform vec2 uGain; uniform vec3 uSun, uSunC, uSkyA, uSkyB, uHazeA, uHazeB; uniform float uHazeK, uIns; /* uIns: 1 when the eye is in the bowl */ uniform vec4 uCtx; /* 3D ground: opaque up to x, gone at y · radius of the horizon picture · photographic projection on the ground */
#include <cube_uv_reflection_fragment>
const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec3 dn(vec3 d, vec3 n){ return mix(d * d * uGain.x, n * n * uGain.y, uT); }                                   // baked light, sqrt encoded
/* 1 inside the bowl, 0 outside: at night the floodlights are a separate group of lamps, set brighter than in the bake (light adds up, so no new bake) */
float bowl(vec3 p){ return step(max(abs(p.x) - 68.6, abs(p.z) - 42.4), max(p.y - 1.0, 0.0) * 1.6 + 1.0); }
vec3 lift(vec3 e){ float l = dot(e, LUM); e = mix(e, vec3(l), 0.55 * (1.0 - uT) * (1.0 - smoothstep(0.10, 0.60, l))); return e * (1.0 + mix(1.95, 1.7, uT) / (1.0 + 7.0 * l)); }                         // exposure of a real camera for the shade
/* what the eye does when it enters the bowl: the shade under the roof opens, as in the pitch-side video. Only by day, only in there */
vec3 indoor(vec3 e, vec3 p){ float l = dot(e, LUM); e *= 1.0 + 0.42 * uIns * uT * step(0.03, l); /* floodlit match: the lamps rule the exposure */ return e * (1.0 + uIns * (1.0 - uT) * smoothstep(-5.0, 1.0, max(p.y - 1.0, 0.0) * 1.6 + 3.0 - max(abs(p.x) - 68.6, abs(p.z) - 42.4)) * 1.15 * (1.0 - smoothstep(0.18, 1.0, l))) * mix(vec3(1.0), vec3(1.035, 1.0, 0.955), uIns * (1.0 - uT)); }
vec3 groundLight(vec2 p);
/* light that the pitch sends back up: what makes the trusses readable from below (photo 8 by night, video by day). Turf lit as in the bake, seen from p as one large pane */
vec3 rebound(vec3 p, vec3 n){ vec3 q = vec3(clamp(p.x, -44.0, 44.0), 0.0, clamp(p.z, -25.0, 25.0)) - p; float d2 = dot(q, q), f = max(0.0, dot(n, q) / sqrt(d2) * 0.82 + 0.18) * 1500.0 / (1500.0 + d2); return mix(vec3(0.088, 0.092, 0.081), vec3(0.097, 0.101, 0.092), uT) * groundLight(p.xz + q.xz) * f; }
vec3 groundLight(vec2 p){ vec2 q = clamp(p.yx / 512.0 + 0.5, 0.002, 0.998); return uT < 0.001 ? dn(texture2D(uGDay, q).rgb, vec3(0)) : uT > 0.999 ? dn(vec3(0), texture2D(uGNight, q).rgb) : dn(texture2D(uGDay, q).rgb, texture2D(uGNight, q).rgb); }
vec3 envAt(vec3 r, float rough){ return uT < 0.001 ? textureCubeUV(uEnvD, r, rough).rgb : uT > 0.999 ? textureCubeUV(uEnvN, r, rough).rgb : mix(textureCubeUV(uEnvD, r, rough).rgb, textureCubeUV(uEnvN, r, rough).rgb, uT); }
vec3 openLight(vec3 n, float sunVis){ vec3 d = mix(uSkyA, uSkyB, n.y * 0.5 + 0.5) + uSunC * max(dot(n, uSun), 0.0) * sunVis, k = mix(vec3(0.020, 0.018, 0.018), vec3(0.033, 0.044, 0.076), n.y * 0.5 + 0.5); return mix(d, k, uT); }   // where there is no bake
vec2 brdf(float r, float nv){ vec4 k = r * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a = min(k.x * k.x, exp2(-9.28 * nv)) * k.x + k.y; return vec2(-1.04, 1.04) * a + k.zw; }
vec3 spec(vec3 n, vec3 v, vec3 f0, float rough, float occ){ vec2 b = brdf(rough, max(dot(n, v), 0.0)); return envAt(reflect(-v, n), rough) * (f0 * b.x + b.y) * occ; }
float occOf(vec3 e){ return clamp(dot(e, LUM) * mix(1.6, 5.0, uT), 0.04, 1.0); }
vec3 sunSpec(vec3 n, vec3 v, vec3 f0, float rough){ vec3 h = normalize(v + uSun); float a = rough * rough, a2 = a * a, nh = max(dot(n, h), 0.0), nl = max(dot(n, uSun), 0.0), nv = max(dot(n, v), 0.05), d = nh * nh * (a2 - 1.0) + 1.0; return f0 * uSunC * nl * (1.0 - uT) * a2 / (d * d) * 0.25 / max(0.1, nl * nv) * nl; }
/* NX-4.3: same air as before near the stadium, thinner far away (a clear day by the sea: hills 24 km off are seen). Before, the far things were a picture and the formula never met 20 km */
vec3 haze(vec3 c, vec3 p){ float d = distance(p, cameraPosition), l = max(0.0, d - 90.0), f = 1.0 - exp(-l / (1.0 + l / 7500.0) * mix(uHazeK, 0.00060, uT)); vec3 dir = (p - cameraPosition) / d; vec3 hd = mix(uHazeA, uHazeB, 0.5 * pow(max(dot(dir, uSun), 0.0), 2.0)), hn = mix(vec3(0.030, 0.048, 0.10), vec3(0.16, 0.10, 0.085), 0.5 * pow(max(dir.z * -0.94 + dir.x * 0.34, 0.0), 3.0)); return mix(c, mix(hd, hn, uT), f); }
`;
/* horizon rendered in Blender (scripts/lab-e/horizon.py), haze already inside. Elevation +3.98° … −9.01°, u = 0.5 looks to azimuth 225°. Files: sqrt(colour), alpha = there is something in front of the sky.
   The picture is not at infinity: it stands on a cylinder (uCtx.z metres) around the point it was rendered from, so it moves with the right parallax while the camera orbits; below the horizon it is scaled with the height of the camera, so its ground meets the 3D ground */
export const PANO = /* glsl */`
uniform sampler2D uPanoD, uPanoN;
vec4 panoDir(vec3 d){ float el = degrees(asin(clamp(d.y, -1.0, 1.0))), az = degrees(atan(d.z, d.x)); vec2 q = vec2(0.5 - (az - 225.0) / 360.0, clamp((103.0 - el / 0.03867) / 336.0, 0.004, 0.996)); vec4 a = uT < 0.999 ? textureLod(uPanoD, q, 0.0) : vec4(0), b = uT > 0.001 ? textureLod(uPanoN, q, 0.0) : vec4(0); a.rgb *= a.rgb; b.rgb *= b.rgb; return mix(a, b, uT) * vec4(1.0, 1.0, 1.0, smoothstep(4.0, 3.7, el)); }
vec4 panoAt(vec3 d, vec3 eye){ vec2 o = eye.xz - vec2(-95.0, -160.0), h = normalize(d.xz + 1e-6); float b = dot(o, h), t = -b + sqrt(max(0.0, b * b - dot(o, o) + uCtx.z * uCtx.z)), s = d.y / max(1e-4, length(d.xz)); if (s < 0.0) s /= clamp(eye.y / 54.0, 0.6, 1.5); return panoDir(normalize(vec3((o + h * t) / uCtx.z, s).xzy)); }
`;
/** material with the shared uniforms */
export function shader(name, { vertexShader, fragmentShader, uniforms = {}, defines = {}, ...o }) { const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader: LIGHT + fragmentShader, uniforms: { ...U, ...uniforms }, defines: { ...shader.defines, ...defines }, ...o }); m.name = name; m.toneMapped = false; return m; }
shader.defines = {};
/** flat roofs of the district, seen from above (photos 1, 9): bitumen in strips, patches, aluminium paint on some, tiles on few. x, z on the roof, s = seed of the block */
export const ROOF = /* glsl */`
vec3 roofAt(vec2 p, float s, float fw){ float ty = h1(s * 41.0), an = floor(h1(s * 13.0) * 2.0) * 1.5708 + 0.17, c = cos(an), q = sin(an); vec2 u = vec2(c * p.x - q * p.y, q * p.x + c * p.y); float strip = floor(u.x), seam = (1.0 - smoothstep(0.02, 0.05 + fw, abs(fract(u.x) - 0.02))) * exp(-fw * 4.0), lap = (1.0 - smoothstep(0.02, 0.06 + fw, abs(fract(u.y / 9.0 + h1(strip + s)) - 0.5) * 9.0)) * exp(-fw * 4.0), big = vn(p * 0.16 + s * 90.0), mid = vn(p * 0.7 + s * 31.0), fine = vn(p * 4.0);
  vec3 bit = vec3(0.135, 0.128, 0.120) * (0.86 + 0.22 * h1(strip * 3.1 + s * 7.0)), alu = vec3(0.330, 0.325, 0.315), con = vec3(0.290, 0.262, 0.225), red = vec3(0.260, 0.120, 0.075), a = ty < 0.52 ? bit : ty < 0.72 ? alu : ty < 0.90 ? con : red; float puddle = smoothstep(0.60, 0.72, big) * 0.30; a = mix(a, vec3(0.23, 0.205, 0.17), smoothstep(0.52, 0.80, mid) * 0.40); a *= (0.76 + 0.40 * big) * (0.88 + 0.20 * fine) * (1.0 - puddle) * (1.0 - 0.38 * seam) * (1.0 - 0.30 * lap); float patch_ = step(0.93, h2(floor(u * vec2(0.5, 0.28)) + s * 9.0)); return mix(a, vec3(0.085, 0.082, 0.080), patch_ * 0.75); }
`;

import{S as H,B as O,V as G,C as w,a as R,M as h,b as Y,c as $,d as Z,P as X,e as J}from"./scene-3d-CmATRKIG.js";import"./index-C-xc4KyK.js";const x={low:{label:"sole basso caldo",sunEl:21,sunColor:"#ffd3a0",sunI:4.3,zenith:"#7d97bb",zenithGain:.85,mid:"#a9b7c9",midGain:1,horizon:"#d9d3c8",horizonGain:1.15,glowColor:"#ffb878",glow:.55,ground:"#b3aa96",groundGain:.5,skyline:.9,haze:"#d9d3c8",fogDensity:.00104,fogPower:3,hemi:{sky:"#b9c6d6",ground:"#a58b66",i:.1},envI:1,exposure:1.08,shadow:!0},noon:{label:"mezzogiorno",sunEl:63,sunColor:"#fff0dc",sunI:3.1,zenith:"#5a86c4",zenithGain:.62,mid:"#8fb0d6",midGain:.8,horizon:"#d9dde0",horizonGain:.88,glowColor:"#ffe6c4",glow:.25,ground:"#b0a58a",groundGain:.42,skyline:.7,haze:"#d5d9db",fogDensity:.00105,fogPower:3,hemi:{sky:"#c4d4e8",ground:"#b0a080",i:.1},envI:1,exposure:.96,shadow:!0},overcast:{label:"cielo velato",sunEl:45,sunColor:"#f2efe8",sunI:.35,zenith:"#a2adbb",zenithGain:.95,mid:"#b8bec6",midGain:1.1,horizon:"#cdd0d2",horizonGain:1.15,glowColor:"#f2eee6",glow:.1,ground:"#a09b90",groundGain:.42,skyline:.5,haze:"#c6c9cb",fogDensity:.00135,fogPower:2.4,hemi:{sky:"#cdd3da",ground:"#9a9488",i:.12},envI:1,exposure:1,shadow:!0}},K=`
  uniform vec3 uZen, uMid, uHor, uSunDir, uGlowCol, uGroundCol, uFogCol; uniform float uGlow, uSkyline, uBelowFog, uDisc, uOver;
  varying vec3 vD;
  float skH(float x){ return fract(sin(x * 91.3458 + 7.13) * 47453.5453); }
  float skN(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(skH(i), skH(i + 1.0), f); }
  vec3 skyRad(vec3 d){
    float h = d.y, t = clamp(h, 0.0, 1.0);
    vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.14, t));
    c = mix(c, uZen, smoothstep(0.10, 0.95, t));
    float cs = max(dot(d, uSunDir), 0.0);
    float low = 1.0 - smoothstep(0.0, 0.45, t);                                       // the aureole lives in the lower sky
    c += uGlowCol * uGlow * (pow(cs, 5.0) * 0.20 * low + pow(cs, 28.0) * 0.55 + pow(cs, 220.0) * 0.9);
    c += uDisc * smoothstep(0.99985, 0.99996, cs) * vec3(1.0, 0.9, 0.72) * 14.0;         // visible disc (dome only)
    float az = atan(d.z, d.x);
    if (uSkyline > 0.0) {                                                              // faint skyline / tree ring: horizontal structure for the metal to reflect
      float hh = 0.012 + 0.050 * (0.30 + 0.70 * pow(skN(az * 11.0) * 0.6 + skN(az * 37.0) * 0.4, 1.6)) * uSkyline;
      float ring = smoothstep(hh, hh - 0.012, h) * smoothstep(-0.06, 0.0, h);
      vec3 city = uGroundCol * (0.55 + 0.9 * pow(cs, 2.0)) * mix(vec3(1.0), vec3(1.05, 0.98, 0.9), cs);
      c = mix(c, city, ring * 0.85);
    }
    vec3 g = uGroundCol * (0.62 + 0.38 * smoothstep(-0.9, -0.02, h)) * (0.85 + 0.30 * pow(cs, 1.5));
    c = mix(c, mix(g, uFogCol, uBelowFog), smoothstep(0.0, -0.035, h));
    return c;
  }`,L="varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",Q=`${K}
 void main(){ gl_FragColor = vec4(skyRad(normalize(vD)), 1.0); }`,ee=`${K}
  uniform float uNight;
  void main(){
    vec3 d = normalize(vD); vec3 c = skyRad(d);
    if (uOver > 0.0) {                                                                // overcast: soft cloud mottling, darker toward the horizon bands
      float a = atan(d.z, d.x) * 3.0, e = d.y * 7.0; float n = skN(a * 2.0 + e * 1.3) * 0.5 + skN(a * 5.0 - e * 2.1 + 9.0) * 0.3 + skN(a * 11.0 + e * 4.0 + 3.0) * 0.2;
      c *= 1.0 + (n - 0.5) * 0.30 * smoothstep(0.0, 0.5, d.y);
    }
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;function P(e,l,{skyline:o=0,disc:i=0,fog:s=null}={}){const d=(u,t=1)=>new w(u).multiplyScalar(t);return{uZen:{value:d(e.zenith,e.zenithGain)},uMid:{value:d(e.mid,e.midGain)},uHor:{value:d(e.horizon,e.horizonGain)},uSunDir:{value:l.clone()},uGlowCol:{value:d(e.glowColor)},uGlow:{value:e.glow},uGroundCol:{value:d(e.ground,e.groundGain)},uFogCol:{value:s??d(e.haze,e.horizonGain)},uBelowFog:{value:o>0?0:1},uSkyline:{value:o},uDisc:{value:i},uOver:{value:e===x.overcast?1:0}}}function I(e=3){R.fog_fragment=`
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp( - pow( fogDensity * vFogDepth, ${e.toFixed(2)} ) );
    #else
      float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
  #endif`}function oe(){const e=R.shadowmap_pars_fragment,l=e.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )"),o=e.indexOf("#elif defined( SHADOWMAP_TYPE_VSM )");if(l<0||o<0)return!1;const i=`#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			{
				const int PCSS_N = 16;
				vec2 texel = 1.0 / shadowMapSize;
				float ign = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
				float rot = 6.2831853 * ign, cr = cos( rot ), sr = sin( rot );
				mat2 R = mat2( cr, sr, -sr, cr );
				float searchUv = max( shadowRadius * 0.12, 2.0 * texel.x ), blockerSum = 0.0, blockerN = 0.0;
				for ( int i = 0; i < PCSS_N; i ++ ) {
					float fi = float( i ) + 0.5, r = sqrt( fi / float( PCSS_N ) ), a = fi * 2.399963;
					vec2 o = R * ( vec2( cos( a ), sin( a ) ) * r ) * searchUv;
					float dep = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + o ) );
					if ( dep < shadowCoord.z - 0.0002 ) { blockerSum += dep; blockerN += 1.0; }
				}
				if ( blockerN < 0.5 ) shadow = 1.0;
				else {
					float avgB = blockerSum / blockerN;
					float pen = clamp( ( shadowCoord.z - avgB ) * shadowRadius, 1.2 * texel.x, 0.018 );
					float acc = 0.0;
					for ( int i = 0; i < PCSS_N; i ++ ) {
						float fi = float( i ) + 0.5, r = sqrt( fi / float( PCSS_N ) ), a = fi * 2.399963 + 1.7;
						vec2 o = R * ( vec2( cos( a ), sin( a ) ) * r ) * pen;
						acc += texture2DCompare( shadowMap, shadowCoord.xy + o, shadowCoord.z );
					}
					shadow = acc / float( PCSS_N );
				}
			}

		`;return R.shadowmap_pars_fragment=e.slice(0,l)+i+e.slice(o),!0}function te({scene:e,renderer:l,sun:o,hemi:i,sunOffset:s,refreshShadow:d}){const u=new URLSearchParams(location.search),t=x[u.get("lp")]?u.get("lp"):"low";let c=x[t],m=t;const E=u.get("pcss")!=="0"&&oe();I(c.fogPower);const r=e.getObjectByName("SKY_dome"),g=r?.material,f=new H({side:O,depthWrite:!1,fog:!1,uniforms:{...P(c,new G(0,1,0),{disc:1}),uNight:{value:0}},vertexShader:L,fragmentShader:ee}),z=new Map,_=new G(s.x,0,s.z).normalize(),M={offset:s.clone(),color:o.color.clone(),hemiSky:i.color.clone(),hemiGround:i.groundColor.clone(),radius:o.shadow.radius},D=new w;function N(n){const a=h.degToRad(n.sunEl);return new G(_.x*Math.cos(a),Math.sin(a),_.z*Math.cos(a))}function A(n){if(z.has(n))return z.get(n);const a=x[n],b=N(a),y=new H({side:O,depthWrite:!1,fog:!1,uniforms:P(a,b,{skyline:a.skyline}),vertexShader:L,fragmentShader:Q}),S=new Y;S.add(new $(new Z(500,64,32),y));const C=new X(l),k=C.fromScene(S,0,1,1e3);return C.dispose(),y.dispose(),z.set(n,k.texture),k.texture}function T(n){return x[n]?(m=n,c=x[n],I(c.fogPower),!0):!1}let B=0;function U(){const n=o.shadow.camera,a=Math.max(1,n.right-n.left),b=n.far-n.near;B=Math.tan(h.degToRad(.27*3))*b/a,o.shadow.radius=E?B:M.radius}const W=o.shadow.camera.updateProjectionMatrix.bind(o.shadow.camera);o.shadow.camera.updateProjectionMatrix=()=>{W(),U()};function V(n){const a=1-h.smoothstep(n,.05,.5),b=c,y=h.degToRad(b.sunEl),S=M.offset.length(),C=new G(_.x*Math.cos(y)*S,Math.sin(y)*S,_.z*Math.cos(y)*S);s.distanceToSquared(C)>1e-4&&(s.copy(C),d()),U();const k=N(b);f.uniforms.uSunDir.value.copy(k),r&&(r.material=a>.002?f:g);const v=x[m];if(a>0){for(const[F,q]of Object.entries(P(v,k,{disc:1})))f.uniforms[F]&&(f.uniforms[F].value.copy?.(q.value)??(f.uniforms[F].value=q.value));D.set(v.haze).multiplyScalar(v.horizonGain),f.uniforms.uFogCol.value.copy(D),e.fog.color.lerp(D,a),e.fog.density=h.lerp(e.fog.density,v.fogDensity,a),o.color.copy(M.color).lerp(new w(v.sunColor),a),o.intensity*=h.lerp(1,v.sunI/2.8,a),i.color.lerp(new w(v.hemi.sky),a),i.groundColor.lerp(new w(v.hemi.ground),a),i.intensity*=h.lerp(1,v.hemi.i/.3,a),l.toneMappingExposure*=h.lerp(1,v.exposure,a),n<=.5&&(e.environment=A(m),e.environmentIntensity=h.lerp(v.envI,.04,h.smoothstep(n,.1,.5)))}else o.color.copy(M.color);o.castShadow=o.castShadow&&(v.shadow||a<.5)}function j(){f.dispose();for(const n of z.values())n.dispose();r&&(r.material=g)}return{update:V,dispose:j,setPreset:T,presets:x,get preset(){return m},bakeEnv:A,report:{preset:t,pcss:E}}}const p={plaza:"#c5bfb2",road:"#86878a",walk:"#cbc6ba",parking:"#94959a",kerb:"#cdc8bd",sand:"#d3c392",terrain:{ochre:"#a38a62",straw:"#bba777",soil:"#8c7350",scrub:"#79744a"},tree:"#9db18f",sun:{color:16769204,intensity:3,elevationDeg:33},hemi:{sky:12440302,ground:11901808,intensity:.32},exposure:1},ne={"M_Asphalt.001":{kind:1,tint:p.plaza},URB_asphalt:{kind:2,tint:p.road},URB_walk:{kind:3,tint:p.walk},URB_parking:{kind:2,tint:p.parking},URB_curb:{kind:3,tint:p.kerb},URB_sand:{kind:3,tint:p.sand},URB_ground:{kind:4,tint:p.terrain.ochre}};function ae(e){const l=e?.image;if(!l)return 1;try{const o=document.createElement("canvas");o.width=o.height=8;const i=o.getContext("2d");i.drawImage(l,0,0,8,8);const s=i.getImageData(0,0,8,8).data;let d=0;const u=t=>(t/=255,t<=.04045?t/12.92:((t+.055)/1.055)**2.4);for(let t=0;t<s.length;t+=4)d+=.2126*u(s[t])+.7152*u(s[t+1])+.0722*u(s[t+2]);return Math.max(.02,d/64)}catch{return 1}}const re=`
  varying vec3 vEnvW; uniform float uEnvW, uEnvKind, uEnvMapL, uEnvC0; uniform vec3 uEnvA, uEnvB, uEnvC, uEnvD;
  float evH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }      // sin-free hash
  float evN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(evH(i), evH(i + vec2(1.0, 0.0)), f.x), mix(evH(i + vec2(0.0, 1.0)), evH(i + vec2(1.0, 1.0)), f.x), f.y); }
  float evF(vec2 p){ float a = 0.5, s = 0.0; mat2 r = mat2(0.8, -0.6, 0.6, 0.8); for (int i = 0; i < 4; i++) { s += a * evN(p); p = r * p * 2.03 + 11.7; a *= 0.5; } return s / 0.9375; }
  float evRR(vec2 p, vec2 c, float r){ vec2 q = abs(p) - (c - r); return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }      // signed distance to the stadium footprint (rounded rectangle)`,ie=`
  {
    vec2 w = vEnvW.xz; float fp = max(fwidth(w.x), fwidth(w.y));                           // metres per pixel
    float aFine = 1.0 - smoothstep(0.35, 1.1, fp), aMicro = 1.0 - smoothstep(0.08, 0.30, fp), aMed = 1.0 - smoothstep(2.0, 8.0, fp);
    float big = evF(w * 0.0017), mid = evF(w * 0.0085 + 5.0), med = 0.5, fine = 0.5, micro = 0.5, grain = 0.5;      // far pixels skip the octaves they cannot resolve (cost: the terrain covers most of the hero frame)
    if (aMed > 0.0) med = evF(w * 0.045 + 2.0);
    if (aFine > 0.0) { fine = evN(w * 1.7); grain = evN(w * 2.9 + 8.0); }
    if (aMicro > 0.0) micro = evN(w * 7.3 + 4.0);
    float luma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), dim = dot(diffuse, vec3(0.2126, 0.7152, 0.0722)) / uEnvC0;
    float rel = clamp(luma / max(dot(diffuse, vec3(0.2126, 0.7152, 0.0722)) * uEnvMapL, 1e-4), 0.55, 1.6);   // texture detail relative to the map mean
    vec3 tint;
    if (uEnvKind > 3.5) {                                                       // terrain: dry straw / ochre, soft drift, grass speckle, rare scrub
      tint = mix(uEnvA, uEnvB, smoothstep(0.25, 0.75, big) * 0.8);
      tint *= 0.93 + 0.14 * mid;
      tint = mix(tint, tint * vec3(1.06, 0.98, 0.88), smoothstep(0.45, 0.8, med) * 0.5 * aMed);
      tint *= 1.0 + ((fine - 0.5) * 0.20 * aFine + (micro - 0.5) * 0.18 * aMicro);
      tint = mix(tint, uEnvC, smoothstep(0.70, 0.86, mid * 0.6 + med * 0.4) * 0.30);   // dry scrub: sparse, low contrast
      tint = mix(tint, uEnvD, smoothstep(0.62, 0.80, mid * 0.5 + big * 0.5 + (med - 0.5) * 0.3) * 0.22);   // bare soil / tracks
    } else {                                                                      // paved / sand: slow drift, 0.5 m grain, soft stains
      tint = uEnvA * (0.96 + 0.08 * big) * (0.97 + 0.06 * mid);
      tint *= 1.0 + (grain - 0.5) * 0.06 * aFine + (micro - 0.5) * 0.05 * aMicro;
      tint = mix(tint, tint * vec3(0.90, 0.89, 0.87), smoothstep(0.55, 0.85, med) * 0.35 * aMed);
      if (uEnvKind < 1.5) {                                                       // plaza: very faint slab joints every 6 m, derivative-faded
        vec2 g = abs(fract(w / 6.0 + 0.5) - 0.5) * 6.0, fw = max(fwidth(w), vec2(1e-4)); vec2 jh = max(vec2(0.04), fw), jl = (1.0 - min(vec2(1.0), g / jh)) * 0.04 / jh;
        tint *= 1.0 - 0.10 * max(jl.x, jl.y);
      }
      float sd = evRR(w, vec2(96.3, 74.3), 23.7);
      tint *= 1.0 - 0.20 * exp(-max(sd, 0.0) / 3.5) - 0.10 * exp(-max(sd, 0.0) / 16.0);   // contact darkening against the skin / plinth (stand-in for ground AO)
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, tint * pow(rel, 0.9) * dim, uEnvW);
  }`;function se(e,l,o){const i=!!e.map,s=e.onBeforeCompile,d=e.customProgramCacheKey?.bind(e)??(()=>""),u=ae(e.map)*(e.vertexColors?.88:1);new w().copy(e.color).getLuminance?.();const t={uEnvW:{value:0},uEnvKind:{value:l.kind},uEnvMapL:{value:i?u:1},uEnvC0:{value:Math.max(.05,e.color.r*.2126+e.color.g*.7152+e.color.b*.0722)},uEnvA:{value:new w(l.tint)},uEnvB:{value:new w(p.terrain.straw)},uEnvC:{value:new w(p.terrain.scrub)},uEnvD:{value:new w(p.terrain.soil)}};o.push(t),e.onBeforeCompile=(c,m)=>{s?.call(e,c,m),Object.assign(c.uniforms,t),c.vertexShader=c.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vEnvW;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vEnvW = (modelMatrix * vec4(transformed, 1.0)).xyz;`),c.fragmentShader=c.fragmentShader.replace("#include <common>",`#include <common>${re}`).replace("#include <color_fragment>",`#include <color_fragment>${ie}`)},e.customProgramCacheKey=()=>`${d()}+env-v10`,e.needsUpdate=!0}function de({scene:e,renderer:l,sun:o,hemi:i,sunOffset:s,refreshShadow:d}){const u=[],t=new Set,c=new Set,m=te({scene:e,renderer:l,sun:o,hemi:i,sunOffset:s,refreshShadow:d});e.traverse(r=>{if(r.isMesh)for(const g of Array.isArray(r.material)?r.material:[r.material]){const f=ne[g?.name];f&&!t.has(g)&&(t.add(g),se(g,f,u)),g?.vertexColors&&!f&&/tree|crown/i.test(r.name)&&c.add(g)}});for(const r of c)r.color.set(p.tree),r.needsUpdate=!0;function E(r){const g=1-h.smoothstep(r,.05,.5);for(const f of u)f.uEnvW.value=g;J.uNight.value=h.smoothstep(r,.35,.9),m.update(r)}return window.__lightV10=m,{update:E,uniforms:u,lighting:m,dispose:()=>m.dispose(),report:{graded:[...t].map(r=>r.name),trees:c.size,lighting:m.report}}}export{p as ENV_V10,de as createEnvironmentV10};

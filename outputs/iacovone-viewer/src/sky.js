import * as THREE from 'three';

// Procedural sky dome. It is both the visible background and the source of the
// image-based lighting, so reflections on roof/facade always match the sky the
// viewer sees. No photographs or external HDRIs are involved.
const vertex = /* glsl */`
  varying vec3 vDir;
  void main(){
    vDir = normalize(position);
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * p;
  }`;
const fragment = /* glsl */`
  uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGround;
  uniform vec3 uGlow; uniform vec3 uGlowDir; uniform float uGlowPower; uniform float uGlowAmount;
  uniform vec3 uTint; uniform vec3 uTintDir; uniform float uTintAmount;
  varying vec3 vDir;
  void main(){
    float h = vDir.y;
    vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.02, 0.75, h), 0.62));
    col = mix(col, uGround, smoothstep(0.0, -0.35, h));
    float g = pow(max(dot(normalize(vDir), uGlowDir), 0.0), uGlowPower);
    col += uGlow * g * uGlowAmount;
    float t = pow(max(dot(normalize(vDir), uTintDir), 0.0), 2.2) * (1.0 - smoothstep(0.0, 0.55, max(h, 0.0)));
    col = mix(col, uTint, t * uTintAmount);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export const SKY_PRESETS = {
  day: {
    top: 0x4f86c8, horizon: 0xdbe7f1, ground: 0xa9b0a4,
    glow: 0xfff0d2, glowAmount: 0.9, glowPower: 24,
    tint: 0xf3d7bc, tintAmount: 0.28,
  },
  night: {
    top: 0x060d1c, horizon: 0x203556, ground: 0x0e1828,
    glow: 0x4a6fa5, glowAmount: 0.35, glowPower: 18,
    tint: 0x7a5238, tintAmount: 0.2,    // warm city glow on the horizon (the old crimson tint read as neon)
  },
};

export function createSky() {
  const uniforms = {
    uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGround: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() }, uGlowDir: { value: new THREE.Vector3(0.52, 0.5, 0.55).normalize() },
    uGlowPower: { value: 24 }, uGlowAmount: { value: 1 },
    uTint: { value: new THREE.Color() }, uTintDir: { value: new THREE.Vector3(-0.8, 0, -0.6).normalize() }, uTintAmount: { value: 0.3 },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment, side: THREE.BackSide, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 20), material);
  mesh.renderOrder = -10; mesh.frustumCulled = false; mesh.name = 'SKY_dome';

  const tmpA = new THREE.Color(), tmpB = new THREE.Color();
  function apply(t) {                       // t: 0 day … 1 night
    const a = SKY_PRESETS.day, b = SKY_PRESETS.night;
    for (const [uniform, key] of [['uTop', 'top'], ['uHorizon', 'horizon'], ['uGround', 'ground'], ['uGlow', 'glow'], ['uTint', 'tint']]) {
      uniforms[uniform].value.copy(tmpA.set(a[key])).lerp(tmpB.set(b[key]), t);
    }
    uniforms.uGlowAmount.value = THREE.MathUtils.lerp(a.glowAmount, b.glowAmount, t);
    uniforms.uGlowPower.value = THREE.MathUtils.lerp(a.glowPower, b.glowPower, t);
    uniforms.uTintAmount.value = THREE.MathUtils.lerp(a.tintAmount, b.tintAmount, t);
  }
  function horizonColor(target) { return target.copy(uniforms.uHorizon.value); }

  // Bake an environment map for the given time of day.
  function bakeEnvironment(renderer, t) {
    apply(t);
    const skyScene = new THREE.Scene();
    const probe = mesh.clone(); probe.material = material;
    skyScene.add(probe);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = pmrem.fromScene(skyScene, 0.02, 1, 2500);
    pmrem.dispose();
    return target.texture;
  }
  return { mesh, apply, horizonColor, bakeEnvironment, uniforms };
}

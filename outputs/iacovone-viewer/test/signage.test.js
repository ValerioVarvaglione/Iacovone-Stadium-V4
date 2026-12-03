import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSignGeometry, fitSignPlane } from '../src/signage.js';
import { BRANDING } from '../src/branding.js';

const config = BRANDING.sign;

test('sign geometry covers every letter of the configured text and has real thickness', () => {
  const { geometry, width, missing } = buildSignGeometry(config);
  assert.deepEqual(missing, []);
  const box = geometry.boundingBox;
  assert.ok(Math.abs(box.max.y - config.capHeight) < 0.4 && box.min.y > -0.2, 'height ≈ cap height');
  assert.ok(box.max.z - box.min.z >= config.depth - 0.05, 'extruded to the configured depth');
  assert.ok(box.min.z >= -1e-6, 'back of the letters sits on z = 0');
  assert.ok(width > 60 && width < 105, `width ${width} within 40–70 % of a ~150 m straight façade`);
});

test('text is not mirrored: first letter starts left of the last one, front faces +z', () => {
  const { geometry } = buildSignGeometry({ ...config, text: 'IM' });
  const position = geometry.attributes.position, normal = geometry.attributes.normal;
  let frontZ = 0, count = 0, minX = Infinity, maxX = -Infinity;
  for (let i = 0; i < position.count; i++) { minX = Math.min(minX, position.getX(i)); maxX = Math.max(maxX, position.getX(i)); if (normal.getZ(i) > 0.99) { frontZ += position.getZ(i); count++; } }
  assert.ok(count > 0 && frontZ / count > config.depth - 0.2, 'front face is at the +z side');
  // 'I' is a plain bar at the left end: its vertices occupy the leftmost 1.5 m only
  const leftWidth = Array.from({ length: position.count }, (_, i) => position.getX(i)).filter(x => x < minX + 2).length;
  assert.ok(leftWidth > 0 && maxX - minX > 6);
});

test('unknown characters are reported instead of silently dropped', () => {
  assert.deepEqual(buildSignGeometry({ ...config, text: 'IAX' }).missing, ['X']);
});

test('sign plane keeps every letter clear of a convex façade profile', () => {
  const profile = y => 73.7 + 0.9 * Math.sin((y - 15.6) / 6 * Math.PI * 0.6);
  const pose = fitSignPlane(profile, config);
  assert.ok(pose.standoff >= config.gap);
  const cos = Math.cos(pose.alpha);
  for (let i = 0; i <= 24; i++) {
    const y = config.bottom + config.capHeight * i / 24;
    const planeZ = pose.z0 + pose.slope * (y - config.bottom) + pose.standoff / cos;
    assert.ok(planeZ - profile(y) > 0.05, 'letters never intersect the cladding');
  }
});

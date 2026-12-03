(async () => {
  const I = window.__iacovone, THREE = I.THREE, cam = I.camera;
  const samples = []; let on = true, last = null;
  const q = new THREE.Quaternion();
  const tick = t => { if (!on) return; const p = cam.position.clone(); const qq = cam.quaternion.clone();
    if (last) { const dt = (t - last.t) / 1000; if (dt > 0) samples.push({ t: Math.round(t), dt, speed: p.distanceTo(last.p) / dt, ang: 2 * Math.acos(Math.min(1, Math.abs(qq.dot(last.q)))) * 57.2958 / dt, y: p.y }); }
    last = { t, p, q: qq }; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const seat = I.seats().seats.find(s => s.sector === 'east' && s.tier === 'L');
  const marks = [];
  I.go('explore', { instant: true }); await sleep(800);
  marks.push(['go sector east', samples.length]); I.go('sector', { sector: 'east' }); await sleep(1200);
  marks.push(['interrupt→seat preview', samples.length]); I.go('seat', { sector: 'east', seat }); await sleep(1300);
  marks.push(['interrupt→explore (reverse)', samples.length]); I.go('explore'); await sleep(1500);
  marks.push(['interrupt→sector west', samples.length]); I.go('sector', { sector: 'west' });
  while (I.state().travelling) await sleep(100);
  await sleep(500); on = false;
  const frames = samples.length;
  // jumps: relative change of speed between consecutive frames, and max angular speed
  let maxJump = 0, maxAng = 0, maxAngStep = 0;
  for (let i = 1; i < samples.length; i++) { maxJump = Math.max(maxJump, Math.abs(samples[i].speed - samples[i-1].speed)); maxAng = Math.max(maxAng, samples[i].ang); maxAngStep = Math.max(maxAngStep, samples[i].ang * samples[i].dt); }
  const around = marks.map(([n, i]) => ({ n, before: samples.slice(Math.max(0, i - 2), i).map(s => +s.speed.toFixed(1)), after: samples.slice(i, i + 3).map(s => +s.speed.toFixed(1)), angBefore: samples.slice(Math.max(0, i-2), i).map(s=>+s.ang.toFixed(0)), angAfter: samples.slice(i, i+3).map(s=>+s.ang.toFixed(0)) }));
  const fps = frames / ((samples.at(-1).t - samples[0].t) / 1000);
  const series = samples.filter((_, i) => i % 6 === 0).map(s => `${s.t - samples[0].t}:${s.speed.toFixed(0)}/${s.ang.toFixed(0)}`).join(' ');
  return { series, frames, fps: +fps.toFixed(1), maxSpeedJumpPerFrame: +maxJump.toFixed(1), maxAngularDegPerSec: +maxAng.toFixed(0), maxAngStepDeg: +maxAngStep.toFixed(1), maxSpeed: +Math.max(...samples.map(s=>s.speed)).toFixed(1), around, finalState: I.state() };
})()

// R3 LAN preview build for a phone on the same Wi-Fi: EXACTLY the release build that is published (same configuration, versioned GLB, clean address), checked with check-build.mjs.
// Usage: node scripts/v10/build-lan-preview.mjs [outDir=dist-lan-v10]   then   python3 scripts/v10/serve-lan.py dist-lan-v10 [--qr]
// (before R3 this built a "pilot" preview with VITE_PILOT_PREVIEW and a ?glb= switch: the approved features are now the default, experiments need ?debug=1). NEVER publish this folder: it is a test copy.
import { execFileSync } from 'node:child_process'; import { resolve, join } from 'node:path';
const root = resolve(new URL('../..', import.meta.url).pathname), out = process.argv[2] ?? 'dist-lan-v10';
execFileSync('node', [join(root, 'scripts/v9/build-pages.mjs'), out], { cwd: root, stdio: 'inherit' });
console.log(`LAN preview ready: ${resolve(root, out)}\nServe it with: python3 scripts/v10/serve-lan.py ${out} --qr`);

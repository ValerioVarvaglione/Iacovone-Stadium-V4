# NX-4.1 · The baked light, lighter to download and identical bit by bit. python3 scripts/nx4/pack_light.py → public/nx4/light-<day|golden|night>.z and site-mask.avif
# light: colours split in planes (G, R−G, B−G), each byte as the difference from the one before, then deflate. src/nx4/stage/light-pack.js puts them back. The .bin files stay for browsers without DecompressionStream.
# mask: AVIF 4:4:4, only where the browser reads AVIF; otherwise the lossless WebP of before.
import json, zlib, subprocess, tempfile, os, numpy as np
from PIL import Image
A = 'public/'; n = json.load(open(A + 'lab-e/light.json'))['vertices']; d = lambda x: np.diff(x, prepend=np.int16(0)).astype(np.uint8).tobytes()
for k in ('day', 'golden', 'night'):
    a = np.frombuffer(open(f'{A}lab-e/light-{k}.bin', 'rb').read(), np.uint8); v = a[:n * 3].reshape(-1, 3).astype(np.int16); z = zlib.compress(d(v[:, 1]) + d(v[:, 0] - v[:, 1]) + d(v[:, 2] - v[:, 1]) + d(a[n * 3:].astype(np.int16)), 9); open(f'{A}nx4/light-{k}.z', 'wb').write(z); print(k, len(a), '→', len(z))
with tempfile.TemporaryDirectory() as t:
    Image.open(A + 'lab-e/site-mask.webp').convert('RGB').save(t + '/m.png'); subprocess.run(['avifenc', '-q', '86', '-y', '444', '-s', '3', '-r', 'full', t + '/m.png', A + 'nx4/site-mask.avif'], check=True, stdout=subprocess.DEVNULL); print('site-mask', os.path.getsize(A + 'nx4/site-mask.avif'))

"""NX-4.5 · The shadows of the trees on the ground were ovals: the light had been baked with a ball for a crown. Here each one is broken into leaf and light, only where a tree throws it: buildings and walls keep their straight edges.
python3 ombre.py → public/nx4/ground-<day|golden>-2.webp and -2-m.webp (from public/lab-e, left as they are)"""
import json, sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
site = json.load(open('public/lab-e/site.json')); N = 2048; K = N / 512; R = np.random.default_rng(45)
def noise(s, seed): r = np.random.default_rng(seed).standard_normal((N, N)); g = gaussian_filter(r, s * K, mode='wrap'); return (g / g.std()).astype(np.float32)
SUN = {'day': (-.38, .78, -.51), 'golden': (.20, .20, -.96)}
W = [noise(.75, 1), noise(.75, 2), noise(.28, 3), noise(.28, 4)]; leaf, fine = noise(.42, 5), noise(.16, 6)
for name, sun in SUN.items():
    im = np.asarray(Image.open(f'public/lab-e/ground-{name}.webp').convert('RGB')).astype(np.float32); L = np.hypot(sun[0], sun[2]) / sun[1]; ux, uz = -sun[0] / np.hypot(sun[0], sun[2]), -sun[2] / np.hypot(sun[0], sun[2]); M = np.zeros((N, N), np.float32)
    for k, x, z, h, *_ in site['trees']:
        if h < 1.6 or max(abs(x), abs(z)) > 250: continue
        w = h * (.20 if k in (1, 3) else .42); far = min(h * L, 46); n = max(2, int(far / max(.5, w * .5)))
        for i in range(n + 1):
            f = i / n; cx, cz, r = x + ux * far * f, z + uz * far * f, w * 1.25; u0, v0, q = (cz / 512 + .5) * N, (cx / 512 + .5) * N, r * K; a, b, c, d = int(max(0, v0 - q * 1.5)), int(min(N, v0 + q * 1.5)), int(max(0, u0 - q * 1.5)), int(min(N, u0 + q * 1.5))
            if a >= b or c >= d: continue
            V, U = np.mgrid[a:b, c:d]; e = np.clip(1.5 - np.hypot(V - v0, U - u0) / q, 0, .5) * 2; M[a:b, c:d] = np.maximum(M[a:b, c:d], e)
    solid = gaussian_filter((im.max(2) < 46).astype(np.float32), .9 * K); M *= np.clip(1 - solid * 9, 0, 1)
    V, U = np.mgrid[0:N, 0:N].astype(np.float32); big = M * K * .34; small = M * K * .20; src = [V + W[0] * big + W[2] * small, U + W[1] * big + W[3] * small]
    o = np.dstack([map_coordinates(im[..., c], src, order=1, mode='nearest') for c in range(3)])
    lit = np.dstack([gaussian_filter(np.maximum(im[..., c], o[..., c]), 3.2 * K) for c in range(3)]); y = o.mean(2); ly = lit.mean(2); dark = np.clip((ly - y) / np.maximum(ly, 1) * 2.6, 0, 1) * M; hole = np.clip(leaf * .62 + fine * .45 - .42, 0, 1)
    o = o + (lit - o) * (dark * hole * .62)[..., None]; o = np.clip(o, 0, 255).round().astype(np.uint8); p = Image.fromarray(o); p.save(f'public/nx4/ground-{name}-2.webp', quality=int(sys.argv[1]) if len(sys.argv) > 1 else 74, method=6); p.resize((1024, 1024), Image.BOX).save(f'public/nx4/ground-{name}-2-m.webp', quality=72, method=6); print(name, round(float(M.mean()), 3))
    if name == 'day': c = (1000, 120, 1600, 620); Image.fromarray(np.vstack([im.astype(np.uint8)[c[1]:c[3], c[0]:c[2]], o[c[1]:c[3], c[0]:c[2]]])).resize((1200, 2000)).save(sys.argv[2] if len(sys.argv) > 2 else '/dev/null', 'JPEG')

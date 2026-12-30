"""NX-4 · horizon of the published page: python3 scripts/nx4/pack_horizon.py <work dir> → public/nx4/horizon-{day,golden,night}[-m].webp. Same haze as the 3D scene, a little lighter: far things stay readable. Stops if a measured tower is not in its real direction."""
import sys, os, json, math, numpy as np; from PIL import Image
W = sys.argv[1] + '/pano/'; H = os.path.dirname(os.path.abspath(__file__)); O = H + '/../../public/nx4/'; os.makedirs(O, exist_ok=True); SETS = json.load(open(H + '/../../src/lab/e/light-sets.json')); site = json.load(open(H + '/../../public/lab-e/site.json'))
GAIN = {'day': [1.12, 1.07, 1.0], 'golden': [1.34, 1.24, 1.12], 'night': [1.25, 1.35, 1.6]}
for t in ('day', 'golden', 'night'):
    f = f'{W}h-{t}.npz'
    if not os.path.exists(f): continue
    q = np.load(f); a, d = q['rgba'].astype(float)[:, ::-1], q['dist'].astype(float)[:, ::-1]; h, w = d.shape; al = np.clip(a[..., 3], 0, 1); rgb = a[..., :3] / np.maximum(al, .02)[..., None] * GAIN[t]; d = d / np.maximum(al, .02); night = t == 'night'; S = SETS['golden' if t == 'golden' else 'day']
    az = np.radians(225 - ((np.arange(w) + .5) / w - .5) * 360); el = np.radians((103 - (np.arange(h) + .5) * 336 / h) * .03867); X, Y, Z = np.cos(el)[:, None] * np.cos(az), np.repeat(np.sin(el)[:, None], w, 1), np.cos(el)[:, None] * np.sin(az); s = np.array(S['sun']); s = s / np.linalg.norm(s); k = (1 - np.exp(-np.minimum(np.maximum(d - 90, 0), 5200 + .12 * d) * (.00026 if night else S['hazeK'] * .50)))[..., None]
    c0 = np.array(S['hazeA']) + (np.array(S['hazeB']) - S['hazeA']) * (.5 * np.clip(X * s[0] + Y * s[1] + Z * s[2], 0, 1) ** 2)[..., None] if not night else np.full((h, w, 3), [.030, .046, .088]); rgb = rgb + (c0 - rgb) * k
    if t == 'day':
        A = (225 - ((np.arange(w) + .5) / w - .5) * 360) % 360
        for b in site['far']: x, z = np.mean(b['p'], 0); g = math.degrees(math.atan2(z + 160, x + 95)) % 360; i = np.abs(A - g).argmin(); r = int((103 - math.degrees(math.atan2(b['h'] * .6 - 54, math.hypot(x + 95, z + 160))) / .03867) * h / 336); near = d[r, max(0, i - 2):i + 3].min(); assert near < b['d'] * 1.25, f'torre fuori posto {g:.1f}° {near:.0f} m'
    im = Image.fromarray(np.dstack([np.sqrt(np.clip(rgb, 0, 1)) * 255, al * 255]).round().astype(np.uint8), 'RGBA'); n = f'{O}horizon-{t}'
    im.save(n + '.webp', quality=78, method=6, alpha_quality=70); im.resize((4096, 168), Image.LANCZOS).save(n + '-m.webp', quality=78, method=6, alpha_quality=70); print(t, im.size, os.path.getsize(n + '.webp') // 1024, os.path.getsize(n + '-m.webp') // 1024, 'KB')

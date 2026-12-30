"""NX-4.1 · horizon pictures of the two new surroundings: python3 scripts/nx4/pack_horizon2.py <work dir> <b|c> [out dir] → horizon-{b,c}-{day,golden,night}[-m].webp
Haze of the 3D scene, thinner than before (nothing is hidden behind it), then the response of a photograph: soft toe and shoulder, a little local contrast. Stops if a measured tower is not in its real direction."""
import sys, os, json, math, numpy as np; from PIL import Image, ImageFilter
W, VAR = sys.argv[1] + '/pano/', sys.argv[2]; H = os.path.dirname(os.path.abspath(__file__)); O = (sys.argv[3] if len(sys.argv) > 3 else H + '/../../public/nx4') + '/'; os.makedirs(O, exist_ok=True); SETS = json.load(open(H + '/../../src/lab/e/light-sets.json')); site = json.load(open(H + '/../../public/lab-e/site.json'))
GAIN = {'day': [1.06, 1.02, .98], 'golden': [1.30, 1.18, 1.06], 'night': [1.25, 1.35, 1.6]}; 
# per light: share of the haze of the 3D scene, photographic curve, colour kept (the near buildings of the scene are almost white: the far ones cannot be more coloured than those), sharpening
SETV = {'b': {'day': (.46, .20, .84, 35), 'golden': (.42, .22, .92, 35), 'night': (1, 0, 1, 30)}, 'c': {'day': (.52, .24, .78, 35), 'golden': (.44, .26, .86, 40), 'night': (1, 0, 1, 40)}}[VAR]
if VAR == 'c': GAIN['day'] = [1.02, 1.03, 1.05]
for t in ('day', 'golden', 'night'):
    HK, CURVE, SAT, SHARP = SETV[t]; f = f'{W}h-{t}.npz'
    if not os.path.exists(f): continue
    q = np.load(f); a, d = q['rgba'].astype(float)[:, ::-1], q['dist'].astype(float)[:, ::-1]; h, w = d.shape; al = np.clip(a[..., 3], 0, 1); rgb = a[..., :3] / np.maximum(al, .02)[..., None] * GAIN[t]; d = d / np.maximum(al, .02); night = t == 'night'; S = SETS['golden' if t == 'golden' else 'day']
    if not night:                                                                       # photographic response, on the picture without haze
        x = np.clip(rgb, 0, None) ** (1 / 2.2); y = np.clip(x, 0, 1.25); s_ = y * y * (3 - 2 * np.clip(y, 0, 1)); x = x * (1 - CURVE) + np.where(y < 1, s_, y) * CURVE; rgb = np.clip(x, 0, 1.2) ** 2.2
    if SAT < 1: L = (rgb * [.2126, .7152, .0722]).sum(-1, keepdims=True); rgb = np.clip(L + (rgb - L) * SAT, 0, None)
    az = np.radians(225 - ((np.arange(w) + .5) / w - .5) * 360); el = np.radians((103 - (np.arange(h) + .5) * 336 / h) * .03867); X, Y, Z = np.cos(el)[:, None] * np.cos(az), np.repeat(np.sin(el)[:, None], w, 1), np.cos(el)[:, None] * np.sin(az); s = np.array(S['sun']); s = s / np.linalg.norm(s); k = (1 - np.exp(-np.minimum(np.maximum(d - 90, 0), 5200 + .12 * d) * (.00026 if night else S['hazeK'] * HK)))[..., None]
    c0 = np.array(S['hazeA']) + (np.array(S['hazeB']) - S['hazeA']) * (.5 * np.clip(X * s[0] + Y * s[1] + Z * s[2], 0, 1) ** 2)[..., None] if not night else np.full((h, w, 3), [.030, .046, .088]); rgb = rgb + (c0 - rgb) * k
    if t == 'day':
        A = (225 - ((np.arange(w) + .5) / w - .5) * 360) % 360
        for b in site['far']: x, z = np.mean(b['p'], 0); g = math.degrees(math.atan2(z + 160, x + 95)) % 360; i = np.abs(A - g).argmin(); r = int((103 - math.degrees(math.atan2(b['h'] * .6 - 54, math.hypot(x + 95, z + 160))) / .03867) * h / 336); near = d[r, max(0, i - 2):i + 3].min(); assert near < b['d'] * 1.25, f'torre fuori posto {g:.1f}° {near:.0f} m'
    c = Image.fromarray((np.sqrt(np.clip(rgb, 0, 1)) * 255).round().astype(np.uint8)).filter(ImageFilter.UnsharpMask(1.2, SHARP, 2)); im = c.convert('RGBA'); im.putalpha(Image.fromarray((al * 255).round().astype(np.uint8))); n = f'{O}horizon-{VAR}-{t}'
    im.save(n + '.webp', quality=80, method=6, alpha_quality=70); im.resize((4096, 168), Image.LANCZOS).save(n + '-m.webp', quality=80, method=6, alpha_quality=70); print(t, im.size, os.path.getsize(n + '.webp') // 1024, os.path.getsize(n + '-m.webp') // 1024, 'KB')

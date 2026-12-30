"""Variant E, light step 3: python3 scripts/lab-e/pack_light.py <bake dir> [day night golden]. Float results → 8-bit sqrt-encoded files. light-<tod>.bin = RGB per vertex, then one byte per seat (luminance): one file per light, so the golden hour is downloaded only when asked for."""
import sys, os, json, numpy as np; from PIL import Image, ImageFilter
B = sys.argv[1]; O = os.path.dirname(os.path.abspath(__file__)) + '/../../public/lab-e/'; G = json.load(open(B + '/geo.json')); nv = sum(m['verts'] for m in G['meshes'] if m.get('bake')); buf = open(B + '/geo.bin', 'rb').read()
# corners that sit inside a neighbouring post or wall are baked black: they take a dim share of the other corners of their own face (faces have four corners)
BK = []; LOW = []; o = 0
for m in G['meshes']:
    if m.get('bake'):
        if m['name'].startswith(('E_', 'D_', 'LAB_', 'ARCH_', 'STRUCT_')) and m['verts'] % 4 == 0 and not m['tube']: BK.append((o, m['verts']))
        if m['name'] in ('E_precinct', 'E_metal'): LOW.append((o, m['verts'], m['pos']))
        o += m['verts']
# the wall behind the ground-floor columns and its doors: opened like a photographer would (day only, artistic choice, written in docs/nx3-4/INGRESSI.md)
OPEN = []; o = 0
for m in G['meshes']:
    if m.get('bake'):
        if m['name'] in ('STRUCT_rear_wall', 'E_doors', 'E_door_frames'): OPEN.append((o, m['verts']))
        o += m['verts']
def fill(v):
    v = v.copy(); k = 0
    for o, n in BK: q = v[o:o + n].reshape(-1, 4, 3); l = q.max(2); top = l.max(1, keepdims=True); bad = (l < .004) & (l < .05 * top); w = np.where(bad, 0, 1)[..., None]; mean = (q * w).sum(1, keepdims=True) / np.maximum(1, w.sum(1, keepdims=True)); q[:] = np.where(bad[..., None], mean * .45, q); k += int(bad.sum())
    # the bake lifts everything to 10 cm above the ground: what is lower (first tread, base of the booths) has no thickness there and stays black; it takes the light of the nearest corners of the same object
    for o, n, p in LOW:
        P = np.frombuffer(buf, np.float32, n * 3, p).reshape(-1, 3); q = v[o:o + n]; lo = np.where((P[:, 1] <= .1001) & (q.max(1) < .004))[0]; ok = np.where(q.max(1) >= .02)[0]
        for i in lo: near = ok[np.argsort(((P[ok] - P[i]) ** 2).sum(1))[:16]]; q[i] = q[near].mean(0) * .8
    print('angoli riempiti', k); return v
meta = {'vertices': nv, 'seats': G['seats'], 'half': 256}
if os.path.exists(O + 'light.json'): old = json.load(open(O + 'light.json')); meta = {**old, **meta} if old.get('vertices') == nv else meta
for t in sys.argv[2:] or ['day', 'night', 'golden']:
    v = np.load(f'{B}/light-{t}.npy'); g = np.load(f'{B}/ground-{t}.npy')[::-1].transpose(1, 0, 2); assert len(v) == nv + G['seats']; v = fill(v)
    if t == 'day':                                       # in the evening the low sun reaches the wall by itself
        for o, n in OPEN: v[o:o + n] *= 2.0
    gain = float(np.percentile(np.concatenate([v.max(1), g.reshape(-1, 3).max(1)]), 99.97 if t == 'golden' else 99.6)); meta[t] = round(gain, 4); e = lambda a: np.round(np.sqrt(np.clip(a / gain, 0, 1)) * 255).astype(np.uint8)
    open(f'{O}light-{t}.bin', 'wb').write(e(v[:nv]).tobytes() + e((v[nv:] @ [.21, .72, .07])[:, None])[:, 0].tobytes()); im = Image.fromarray(e(g)).filter(ImageFilter.MedianFilter(3))
    if t == 'night': im = im.filter(ImageFilter.GaussianBlur(1.6))
    im = im.filter(ImageFilter.GaussianBlur(.5)); im.save(f'{O}ground-{t}.webp', quality=86, method=6); im.resize((1024, 1024), Image.LANCZOS).save(f'{O}ground-{t}-m.webp', quality=84, method=6); print(t, 'gain', round(gain, 3), os.path.getsize(f'{O}ground-{t}.webp') // 1024, 'KB', os.path.getsize(f'{O}light-{t}.bin') // 1024, 'KB')
json.dump(meta, open(O + 'light.json', 'w')); print(meta)

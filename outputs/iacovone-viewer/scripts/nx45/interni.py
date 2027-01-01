"""NX-4.5 · the six materials of the bowl in one picture: 0 turf and 1 carpet pile (scripts/nx45/manto.py, ours), 2 cast wall, 3 cement floor, 4 wool of the benches (Poly Haven, CC0), 5 turf at the scale of the tuft (ciuffi.py, ours; its last column is how dry the grass is).
Four grey columns: normal x, normal y, light (mean = 128, so that from far only the colour stays), roughness. python3 interni.py <manto dir> <scans dir> <public/nx4>"""
import sys, numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G
M, P, OUT = sys.argv[1:4]; im = lambda f, n: np.asarray(Image.open(f).convert('RGB').resize((n, n), Image.LANCZOS), float) / 255; lum = lambda a: a @ np.array([.2126, .7152, .0722])
def flat(a, s): return a - G(a, s, mode='wrap') + a.mean()      # nothing large in the tile: large things repeat to the eye
K = [(f'{M}/turf_col.png', f'{M}/turf_nor.png', None, 1/9, 1.0), (f'{M}/pile_col.png', f'{M}/pile_nor.png', None, 1/9, .75), *[(f'{P}/{n}_diff.jpg', f'{P}/{n}_nor.jpg', f'{P}/{n}_rough.jpg', s, k) for n, s, k in (('concrete_wall_007', .5, 1.35), ('scuffed_cement', .5, 1.3), ('poly_wool_herringbone', .12, 1.0))], (f'{M}/field_col.png', f'{M}/field_nor.png', None, .10, 1.25)]
for n, suf, q in ((512, '', 74), (256, '-m', 70)):
    rows = []
    for c, nor, ro, s, k in K:
        L = flat(lum(im(c, n)), n * s); L = np.clip(.5 * (1 + (L / L.mean() - 1) * k), 0, 1); N = im(nor, n); x, y = (flat(N[..., i], n * s) for i in (0, 1)); x += .5 - x.mean(); y += .5 - y.mean(); R = lum(im(ro, n)) if ro else np.full((n, n), .8)
        if 'field' in c: q_ = im(c, n); q_ = G(q_[..., 0] / q_[..., 1].clip(.02), 1.2 * n / 512, mode='wrap'); R = np.clip((q_ - np.percentile(q_, 10)) / (np.percentile(q_, 99.5) - np.percentile(q_, 10)), 0, 1)
        rows.append(np.hstack([x, y, L, R]))
    a = Image.fromarray((np.clip(np.vstack(rows), 0, 1) * 255).round().astype('uint8')); f = f'{OUT}/interni{suf}.webp'; a.convert('RGB').save(f, quality=q, method=6); import os; print(f, a.size, os.path.getsize(f) // 1024, 'KB')

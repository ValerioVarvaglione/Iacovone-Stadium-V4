"""NX-4.5 · Shared photographic materials of the near buildings, from CC0 scans (Poly Haven: bitumen, white_plaster_02, concrete_wall_003, dirty_concrete, clay_roof_tiles_03).
python materials.py <scans> <out>   ->  materials.webp (5 square layers, one under the other), grime.png (repeats with the elevation, used by facades.py)
Every layer is brought to mean 0.5 in linear light: the shader multiplies, the colour belongs to the building. alpha is not used.
0 bitumen sheets (20 m) 1 plaster (3.4 m) 2 paint that peels (4 m) 3 concrete (4 m) 4 clay tiles (2.6 m)"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
src, out = sys.argv[1:3]; N = 512
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, 1) ** (1 / 2.4) - .055)
def load(n, r='1k'): return lin(np.asarray(Image.open(f'{src}/{n}_diff_{r}.jpg').convert('RGB')).astype(np.float32) / 255)
def relief(n, r='1k'):  # light from the relief of the scan, so that the picture keeps its grain under a flat light
    g = np.asarray(Image.open(f'{src}/{n}_nor_gl_{r}.jpg').convert('RGB')).astype(np.float32) / 127.5 - 1; return 1 + .55 * (g[..., 0] * -.5 + g[..., 1] * .6)
def small(a, n=N): return np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32)).resize((n, n), Image.BOX if a.shape[0] % n == 0 else Image.LANCZOS)) for c in range(3)], -1)
def level(a, k=1., flat=0., sat=1.):  # mean 0.5, contrast k, large blotches reduced by flat (they would show the repeat)
    if flat: a = a / (nd.gaussian_filter(a, (a.shape[0] / 7, a.shape[0] / 7, 0), mode='wrap') ** flat)
    a = a / a.mean((0, 1)); g = a.mean(-1, keepdims=True); a = g + (a - g) * sat; return np.clip(.5 * a ** k, 0, 1)
L = [level(small(load('bitumen', '2k') * relief('bitumen', '2k')[..., None]), 1.15, .15), level(small(load('white_plaster_02') * relief('white_plaster_02')[..., None]), 1.0, .5, .8), level(small(load('concrete_wall_003')), .9, .3), level(small(load('dirty_concrete') * relief('dirty_concrete')[..., None]), 1., .5), level(small(load('clay_roof_tiles_03') * relief('clay_roof_tiles_03')[..., None]), 1., .2)]
Image.fromarray((srgb(np.concatenate(L)) * 255 + .5).astype(np.uint8)).save(f'{out}/materials.png')
for n, s in (('', 512), ('-m', 256)): Image.open(f'{out}/materials.png').resize((s, s * 5), Image.LANCZOS).save(f'{out}/materials{n}.webp', quality=82, method=6)
# grime of an elevation, 20.4 x 12.4 m, repeats on both sides: real stains of the scan, pulled downwards by the rain, plus thin runs
W, H = 1536, 936; st = load('concrete_wall_003').mean(-1); st = np.clip((nd.gaussian_filter(st, 40, mode='wrap') * .5 + .28 - st) * 2.4, 0, 1); tile = np.asarray(Image.fromarray(st.astype(np.float32)).resize((W // 3, H // 2), Image.LANCZOS)); g = np.tile(tile, (2, 3)); rng = np.random.default_rng(7)
mask = nd.gaussian_filter(rng.standard_normal((H, W)), (70, 90), mode='wrap'); mask = np.clip((mask - mask.mean()) / mask.std() * .5 + .35, 0, 1)
runs = nd.gaussian_filter(rng.standard_normal((H, W)), (60, 1.6), mode='wrap'); runs = np.clip(runs / runs.std() * .5 - .35, 0, 1); drip = nd.uniform_filter1d(g, 90, axis=0, mode='wrap', origin=-44)
G = np.clip(g * mask * .8 + drip * mask * .9 + runs * .22, 0, 1); Image.fromarray((G * 255).astype(np.uint8)).save(f'{out}/grime.png'); print('grime', G.mean().round(3), [l.mean().round(3) for l in L])

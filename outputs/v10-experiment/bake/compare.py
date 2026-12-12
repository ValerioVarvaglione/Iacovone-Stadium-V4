"""R2 BAKING: image analysis of the captures (system python: numpy + Pillow).  python3 -I compare.py   ->  docs/v10/r2/baking/baking-analysis.json + board__*.jpg
 * Blender: PSNR / SSIM of (LP + baked maps) and (LP without normal map) against the HIGH-POLY render, same camera/light (fidelity of the bake itself).
 * Three.js: mean luminance and detail energy (mean |Laplacian|) inside the sample rectangle for every variant; double-counting ratios of the lightmap variants; far-view atlas vs separate textures diff."""
import json, os, numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')); D = ROOT + '/docs/v10/r2/baking/'; RN = ROOT + '/work/v10/exp/bake/render/'
M = json.load(open(D + 'baking-measure.json')); out = {'blender': {}, 'three': {}}
def load(p): return np.asarray(Image.open(p).convert('RGB')).astype(np.float64)
lum = lambda a: 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
def psnr(a, b): return 10 * np.log10(255 ** 2 / max(((a - b) ** 2).mean(), 1e-9))
def box(a, k=7):
    c = np.pad(a, ((1, 0), (1, 0))).cumsum(0).cumsum(1); return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)
def ssim(a, b):
    a, b = lum(a), lum(b); mu_a, mu_b = box(a), box(b); va, vb, cab = box(a * a) - mu_a ** 2, box(b * b) - mu_b ** 2, box(a * b) - mu_a * mu_b
    c1, c2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2; return float((((2 * mu_a * mu_b + c1) * (2 * cab + c2)) / ((mu_a ** 2 + mu_b ** 2 + c1) * (va + vb + c2))).mean())
def lap(a): g = lum(a); return float(np.abs(4 * g[1:-1, 1:-1] - g[:-2, 1:-1] - g[2:, 1:-1] - g[1:-1, :-2] - g[1:-1, 2:]).mean())
# ---- Blender
for v in ('skin', 'plate', 'stair'):
    try: hp, lp, fl = load(f'{RN}blender__hp__{v}.png'), load(f'{RN}blender__lp__{v}.png'), load(f'{RN}blender__lpflat__{v}.png')
    except FileNotFoundError: continue
    r = [s_ for s_ in M['shots'] if s_['view'] == v and s_['variant'] == 'nao' and s_['mode'] == 'lp' and not s_['tod']][0]['rect']; x0, y0, x1, y1 = [int(c * 960 / 1440) for c in r]; sl = (slice(y0, y1), slice(x0, x1))     # the sample's own pixels (rect from the Three.js capture, same camera, scaled 960/1440)
    out['blender'][v] = {'rect_px_960': [x0, y0, x1, y1], 'full_frame': {'lp_baked_vs_hp': {'psnr_db': round(psnr(lp, hp), 2), 'ssim': round(ssim(lp, hp), 4)}, 'lp_flat_vs_hp': {'psnr_db': round(psnr(fl, hp), 2), 'ssim': round(ssim(fl, hp), 4)}},
      'object_crop': {'lp_baked_vs_hp': {'psnr_db': round(psnr(lp[sl], hp[sl]), 2), 'ssim': round(ssim(lp[sl], hp[sl]), 4)}, 'lp_flat_vs_hp': {'psnr_db': round(psnr(fl[sl], hp[sl]), 2), 'ssim': round(ssim(fl[sl], hp[sl]), 4)}}}
    for k, im in (('hp', hp), ('lp', lp), ('lpflat', fl)): Image.fromarray(im.astype(np.uint8)).save(f'{D}blender__{k}__{v}.jpg', quality=90)
    s = Image.new('RGB', (2880, 600)); [s.paste(Image.fromarray(im.astype(np.uint8)), (i * 960, 0)) for i, im in enumerate((fl, lp, hp))]; s.resize((1920, 400)).save(f'{D}board__blender-lpflat-lp-hp__{v}.jpg', quality=88)
# ---- Three.js
shots = {(s['variant'] if s['mode'] == 'lp' else s['file'].split('__')[1], s['view'], s['tod']): s for s in M['shots']}
def crop(s):
    a = load(D + s['file']); x0, y0, x1, y1 = s['rect']; return a[max(y0, 0):max(y1, y0 + 8), max(x0, 0):max(x1, x0 + 8)]
for (variant, view, tod), s in shots.items():
    a = crop(s); out['three'].setdefault(view + ('-night' if tod else ''), {})[variant] = {'lum': round(float(lum(a).mean()), 2), 'rgb': [round(float(x), 1) for x in a.reshape(-1, 3).mean(0)], 'detail_lap': round(lap(a), 3), 'rect': s['rect'], 'dyn': s['dyn']}
def ratio(view, a, b): 
    t = out['three'].get(view, {}); return round(t[a]['lum'] / t[b]['lum'], 3) if a in t and b in t else None
out['double_count'] = {v: {'lm_dbl_over_nao': ratio(v, 'lm_dbl', 'nao'), 'lm_only_over_nao': ratio(v, 'lm_only', 'nao'), 'lmsky_ao_over_nao': ratio(v, 'lmsky_ao', 'nao')} for v in ('stair', 'plate')}
out['night'] = {v: {'nao_day_lum': out['three'][v]['nao']['lum'], 'nao_night_lum': out['three'][v + '-night']['nao']['lum'], 'lm_only_night_lum': out['three'][v + '-night']['lm_only']['lum'], 'lm_only_day_lum': out['three'][v].get('lm_only', {}).get('lum')} for v in ('stair', 'skin') if v + '-night' in out['three']}
# far: atlas vs separate (same pixels, mip chain differs at island borders)
try:
    a, b = crop(shots[('nao', 'far', 0)]), crop(shots[('sep', 'far', 0)]); d = np.abs(a - b).max(-1)
    out['far_atlas_vs_sep'] = {'mean_abs_diff_0_255': round(float(np.abs(a - b).mean()), 3), 'p99': round(float(np.percentile(d, 99)), 1), 'max': float(d.max()), 'pixels_gt8_pct': round(float((d > 8).mean() * 100), 3), 'rect': shots[('nao', 'far', 0)]['rect']}
except KeyError as e: out['far_atlas_vs_sep'] = str(e)
# ---- boards (Three.js): c0 | n | nao | geo, per view; and skin nao | probe; stair nao | lm_dbl | lmsky_ao | lm_only
def board(name, items, size=(720, 450)):
    s = Image.new('RGB', (size[0] * len(items), size[1])); 
    for i, (v, view) in enumerate(items):
        f = [x for x in M['shots'] if x['view'] == view and (x['variant'] == v if x['mode'] == 'lp' else x['file'].split('__')[1] == v) and not x['tod']]
        if f: s.paste(Image.open(D + f[0]['file']).resize(size, Image.LANCZOS), (i * size[0], 0))
    s.save(D + name, quality=88)
for view in ('skin', 'stair', 'plate', 'wide'): board(f'board__threejs-c0-n-nao-geo__{view}.jpg', [('c0', view), ('n', view), ('nao', view), ('geo', view)])
board('board__threejs-nao-probe__skin.jpg', [('nao', 'skin'), ('probe', 'skin')]); board('board__threejs-nao-probe__plate.jpg', [('nao', 'plate'), ('probe', 'plate')])
board('board__threejs-lightmap__stair.jpg', [('nao', 'stair'), ('lm_dbl', 'stair'), ('lmsky_ao', 'stair'), ('lm_only', 'stair')])
json.dump(out, open(D + 'baking-analysis.json', 'w'), indent=1); print(json.dumps({k: out[k] for k in ('blender', 'double_count', 'night', 'far_atlas_vs_sep')}, indent=1))

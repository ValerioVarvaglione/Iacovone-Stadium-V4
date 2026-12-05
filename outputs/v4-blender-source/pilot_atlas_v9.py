"""V9 building-pilot texture atlas (run with the build venv: work/venv-geo/bin/python pilot_atlas_v9.py).
ONE 1024 x 1024 atlas (4 x 4 cells of 256 px) generated procedurally (original work: no third-party image is used, nothing to license) for every architectural detail of the pilot
building, so the whole detail layer is a single draw call. Maps: pbr/pilot_atlas_{color,normal,orm}.jpg  (colour sRGB · normal OpenGL · ORM = R occlusion, G roughness, B metalness).
Cells (col,row): 0,0 window frame · 1,0 glass · 2,0 roller-shutter slats · 3,0 balcony railing metal · 0,1 stone plinth · 1,1 roof membrane · 2,1 concrete slab ·
                 3,1 garage/door metal · 0,2 window face (LOD1: frame + glass + sill) · 1,2 railing face (LOD1) · 2,2 service unit (AC grille) · 3,2 roller-shutter box"""
import os
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/pbr/'
N, C = 1024, 256
rng = np.random.default_rng(7)
col = np.zeros((N, N, 3), np.float32); nor = np.zeros((N, N, 3), np.float32); nor[..., 2] = 1; orm = np.zeros((N, N, 3), np.float32)
orm[..., 0] = 1.0
def cell(cx, cy): return slice(cy * C, (cy + 1) * C), slice(cx * C, (cx + 1) * C)
def noise(shape, amp):
    a = rng.normal(0, 1, shape).astype(np.float32)
    for _ in range(2): a = (a + np.roll(a, 1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 0) + np.roll(a, -1, 1)) / 5
    return a * amp
def setcell(cx, cy, rgb, rough, metal, grain=0.02):
    r, c = cell(cx, cy); h = C
    col[r, c] = np.array(rgb, np.float32) + noise((h, h, 1), grain)
    orm[r, c, 1] = rough; orm[r, c, 2] = metal
def groove(cx, cy, period, depth, axis=0):
    r, c = cell(cx, cy); idx = (np.arange(C) % period) / period
    prof = np.where(idx < 0.78, 0.0, -1.0) * depth          # small shadow groove at the bottom of every slat
    slope = np.gradient(prof) * 3.0
    if axis == 0: nor[r, c, 1] = slope[:, None]; col[r, c] *= (1 + 0.12 * prof)[:, None, None]
    else: nor[r, c, 0] = slope[None, :]; col[r, c] *= (1 + 0.12 * prof)[None, :, None]
# frame: warm white painted aluminium
setcell(0, 0, (0.86, 0.86, 0.84), 0.45, 0.15)
# glass: dark blue-grey with a soft sky gradient and a diagonal reflection
setcell(1, 0, (0.10, 0.14, 0.18), 0.06, 0.0, 0.004)
r, c = cell(1, 0); yy, xx = np.mgrid[0:C, 0:C] / C; g = 0.10 + 0.20 * (1 - yy); col[r, c, 0] = 0.06 + g * 0.35; col[r, c, 1] = 0.10 + g * 0.45; col[r, c, 2] = 0.15 + g * 0.55
diag = np.exp(-((xx + yy * 0.6 - 0.9) ** 2) / 0.004) * 0.10; col[r, c] += diag[..., None]
# roller-shutter slats: pale grey-beige, groove every 14 px
setcell(2, 0, (0.74, 0.70, 0.62), 0.58, 0.05, 0.02); groove(2, 0, 14, 1.0)
# railing metal: dark anthracite
setcell(3, 0, (0.10, 0.11, 0.12), 0.42, 0.65, 0.01)
# stone plinth: pale travertine with veining
setcell(0, 1, (0.66, 0.63, 0.57), 0.82, 0.0, 0.035); r, c = cell(0, 1); col[r, c] *= (1 + 0.15 * np.sin(np.arange(C) / 9.0)[:, None, None] * noise((C, C, 1), 4.0))
# roof membrane: light grey
setcell(1, 1, (0.58, 0.58, 0.57), 0.88, 0.0, 0.025)
# concrete slab (balcony, cornice)
setcell(2, 1, (0.55, 0.54, 0.52), 0.9, 0.0, 0.03)
# garage / door metal: mid grey with vertical ribs every 18 px
setcell(3, 1, (0.42, 0.44, 0.46), 0.5, 0.55, 0.012); groove(3, 1, 18, 0.9, axis=1)
# window face (LOD1): white frame border, glass, sill
r, c = cell(0, 2); col[r, c] = (0.86, 0.86, 0.84); orm[r, c, 1] = 0.45; orm[r, c, 2] = 0.1
fr, fc = slice(2 * C + 22, 3 * C - 22), slice(0 * C + 22, 1 * C - 22); col[fr, fc] = col[cell(1, 0)][:, :][22:-22, 22:-22]; orm[fr, fc, 1] = 0.08
col[2 * C + C // 2 - 3: 2 * C + C // 2 + 3, 22: C - 22] = (0.86, 0.86, 0.84)     # transom
col[2 * C + 22: 3 * C - 22, C // 2 - 3: C // 2 + 3] = (0.86, 0.86, 0.84)           # mullion
# railing face (LOD1): vertical dark bars on a pale back
r, c = cell(1, 2); col[r, c] = (0.55, 0.55, 0.54); orm[r, c, 1] = 0.6
for k in range(0, C, 12): col[r, c][:, k: k + 4] = (0.10, 0.11, 0.12)
col[r, c][:10] = (0.10, 0.11, 0.12); col[r, c][-10:] = (0.10, 0.11, 0.12)
# service unit (AC): light grey with a grille
setcell(2, 2, (0.80, 0.80, 0.78), 0.55, 0.1, 0.01); r, c = cell(2, 2)
for k in range(30, 220, 10): col[r, c][k: k + 4, 40:216] = (0.30, 0.31, 0.32)
# roller-shutter box
setcell(3, 2, (0.84, 0.83, 0.80), 0.7, 0.0, 0.015)
col = np.clip(col, 0, 1)
nn = nor / np.linalg.norm(nor, axis=2, keepdims=True); nmap = np.clip(nn * 0.5 + 0.5, 0, 1)
def save(a, name): Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(OUT + name, quality=93, subsampling=0)
save(col, 'pilot_atlas_color.jpg'); save(nmap, 'pilot_atlas_normal.jpg'); save(np.clip(orm, 0, 1), 'pilot_atlas_orm.jpg')
print('ATLAS ok', N)

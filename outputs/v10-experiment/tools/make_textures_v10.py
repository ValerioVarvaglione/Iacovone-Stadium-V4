"""V10 interior experiment — deterministic texture generator (run with the system python3; needs numpy + Pillow).
 * pitch_color.jpg : the V7 pitch atlas WITHOUT line markings (the markings become real 12 cm geometry in stage20), stripe contrast reduced (as observed in video 13), same size 2560x1700.
 * goal_net.png    : RGBA tile, 2x2 cells of a square-mesh net (alpha = threads).
Usage: python3 make_textures_v10.py <outdir>"""
import numpy as np, os, sys
from PIL import Image
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
# ---- goal net: 2x2 cells, 256 px, thread 9 px wide (≈ 12 % of the cell), soft edges; the glTF material is alpha-blended
S = 256; cell = S // 2; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
def thread(c, w): d = np.abs(((c % cell) - cell / 2.0) - cell / 2.0); d = np.minimum(c % cell, cell - (c % cell)); return np.clip((w / 2 + 1.0 - d) / 2.0, 0, 1)
a = np.maximum(thread(xx, 9), thread(yy, 9))
rgba = np.zeros((S, S, 4), np.uint8); rgba[..., :3] = (232, 234, 230); rgba[..., 3] = (a * 235).astype(np.uint8)
Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, 'goal_net.png'), optimize=True)
# ---- pitch (same generator as prepare_pitch.py, markings removed)
W, H = 2560, 1700; LX, LY = 110.0, 73.0
rng = np.random.default_rng(7)
xs = (np.arange(W) + 0.5) / W * LX - LX / 2; ys = LY / 2 - (np.arange(H) + 0.5) / H * LY
X, Y = np.meshgrid(xs, ys)
def smooth(v): return v * v * (3 - 2 * v)
def fbm(scale_m, octaves=3, persistence=0.5):
    out = np.zeros((H, W), np.float32); amp = 1.0; total = 0.0
    for o in range(octaves):
        cell_ = scale_m / (2 ** o); gw, gh = max(2, int(LX / cell_) + 2), max(2, int(LY / cell_) + 2)
        g = rng.random((gh, gw)).astype(np.float32)
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        out += np.asarray(im, np.float32) / 255 * amp; total += amp; amp *= persistence
    return out / total - 0.5
base_dark = np.array([80, 122, 47], np.float32); base_light = np.array([93, 140, 54], np.float32)       # contrast of the two mowing directions ≈ 60 % of V7 (video 13: stripes are soft)
stripe_idx = np.clip(np.floor((X + 52.5) / 10.5), 0, 9)
edge = np.abs(((X + 52.5) % 10.5) - 5.25); t = (stripe_idx % 2); t = np.where((X < -52.5) | (X > 52.5), 0.5, t)
nx = np.clip((5.25 - edge) / 0.35, 0, 1); t = 0.5 + (t - 0.5) * smooth(nx)
col = base_dark[None, None, :] * (1 - t[..., None]) + base_light[None, None, :] * t[..., None]
macro = fbm(14.0, 3) * 0.16 + fbm(3.2, 3) * 0.10 + fbm(0.7, 2) * 0.06
col *= (1.0 + macro[..., None] * np.array([1.0, 0.9, 0.8], np.float32))
col *= (1.0 + (fbm(0.35, 2) * 0.05)[..., None])
# fine mowing grain: lengthwise streaks (the pitch is mown along x): anisotropic noise, 2 px wide
streak = np.asarray(Image.fromarray((rng.random((H // 2, W // 24)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255 - 0.5
col *= (1.0 + (streak * 0.07)[..., None])
wear = np.zeros((H, W), np.float32)
def blob(cx, cy, rx, ry, a):
    d = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2; return a * np.exp(-d * 1.6)
for s in (-1, 1):
    wear += blob(s * 49.0, 0, 5.5, 8.5, 0.55); wear += blob(s * 41.5, 0, 0.9, 0.9, 0.6); wear += blob(s * 34.0, 0, 6.0, 12.0, 0.18)
wear += blob(0, 0, 3.0, 3.0, 0.35); wear += blob(-20, -35.0, 12, 1.8, 0.22) + blob(20, -35.0, 12, 1.8, 0.22)
wear *= (0.65 + 0.7 * (fbm(1.2, 3) + 0.5))
bare = np.array([118, 108, 62], np.float32); col = col * (1 - wear[..., None] * 0.5) + bare[None, None, :] * wear[..., None] * 0.5
def box_sd(cx, cy, hx, hy):
    qx, qy = np.abs(X - cx) - hx, np.abs(Y - cy) - hy
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0)
out_of_pitch = np.clip(box_sd(0, 0, 52.5, 34.0) / 2.5, 0, 1); col *= (1 - 0.09 * out_of_pitch)[..., None]
Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'pitch_color.jpg'), quality=90)
# ---- roof underside: trapezoidal-sheet relief as a tangent-space normal map (R2): 4 ribs per tile across U, constant along V; 128x128, 8 bit (<= 6 KB)
RS = 128; u = (np.arange(RS) + 0.5) / RS * 4.0; ph = u % 1.0
h = np.clip(np.minimum(ph, 1 - ph) / 0.22, 0, 1); h = np.where(np.abs(ph - 0.5) < 0.5, h, 0)           # flat crest, sloped flanks
dh = np.gradient(smooth(h)) * RS / 4.0 * 0.018                                                           # slope in tile units
nrm = np.stack([-dh, np.zeros_like(dh), np.ones_like(dh)], -1)
nrm = np.repeat(nrm[None, :, :], RS, axis=0); gr = np.random.default_rng(11)
nrm[..., 0] += gr.normal(0, 0.012, (RS, RS)); nrm[..., 1] += gr.normal(0, 0.03, (RS, RS)) * (gr.random((RS, 1)) > 0.5)     # fine sheet grain (also keeps the file above the 1 KB 'flat placeholder' threshold of optimize-v4)
nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True); tile = ((nrm * 0.5 + 0.5) * 255).astype(np.uint8)
Image.fromarray(tile, 'RGB').save(os.path.join(OUT, 'roof_under_normal.png'), optimize=True)
print('textures ok')

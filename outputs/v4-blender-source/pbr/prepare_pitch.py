"""V7 · pitch atlas. Generates the macro colour map of the playing surface (110 x 73 m: 105 x 68 m pitch + 2.5 m margin) as ONE texture:
  mowing stripes, natural tonal drift, wear at goal mouths / penalty spots / centre, and every FIFA marking (touchlines, goal lines, halfway line,
  centre circle and spot, penalty and goal areas, penalty spots and arcs, corner arcs; line width 0.12 m, analytic anti-aliasing).
The fine blade detail is NOT in this file: the viewer adds the tiled ambientCG Grass005 detail near the camera (grass_detail_*.jpg), so the pitch
never looks like one stretched bitmap. Output: pitch_color.jpg (sRGB) and pitch_rough.png (roughness, 8 bit); stage9_pitch_v7.py bakes the ambient occlusion
and packs the ORM map. Usage: python3 prepare_pitch.py   (deterministic: seed 7)"""
import numpy as np, os
from PIL import Image
OUT = os.path.dirname(os.path.abspath(__file__))
W, H = 2560, 1700
LX, LY = 110.0, 73.0                              # PITCH_base footprint (m); Blender x = length, y = width
rng = np.random.default_rng(7)
xs = (np.arange(W) + 0.5) / W * LX - LX / 2        # column -> x (u = 0 at x = -55)
ys = LY / 2 - (np.arange(H) + 0.5) / H * LY        # row -> y (image row 0 = v = 1 = y +36.5)
X, Y = np.meshgrid(xs, ys)
PX = LX / W                                         # metres per pixel

def smooth(v): return v * v * (3 - 2 * v)
def fbm(scale_m, octaves=3, persistence=0.5):
    """value noise, bicubic upsampled from a random grid with `scale_m` metres per cell"""
    out = np.zeros((H, W), np.float32); amp = 1.0; total = 0.0
    for o in range(octaves):
        cell = scale_m / (2 ** o); gw, gh = max(2, int(LX / cell) + 2), max(2, int(LY / cell) + 2)
        g = rng.random((gh, gw)).astype(np.float32)
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        out += np.asarray(im, np.float32) / 255 * amp; total += amp; amp *= persistence
    return out / total - 0.5

# ---- grass colour -------------------------------------------------------------------------------------------------------------------
base_dark = np.array([88, 134, 50], np.float32); base_light = np.array([104, 156, 60], np.float32)      # sRGB, two mowing directions
stripe_idx = np.clip(np.floor((X + 52.5) / 10.5), 0, 9)
edge = np.abs(((X + 52.5) % 10.5) - 5.25)                                                              # distance from the stripe centre
t = (stripe_idx % 2)                                                                                  # 0 dark, 1 light
t = np.where((X < -52.5) | (X > 52.5), 0.5, t)
# soft transition between stripes (grass leans over gradually) and a faint lightening along the stripe edges
nx = np.clip((5.25 - edge) / 0.35, 0, 1); t = 0.5 + (t - 0.5) * smooth(nx)
col = base_dark[None, None, :] * (1 - t[..., None]) + base_light[None, None, :] * t[..., None]
macro = fbm(14.0, 3) * 0.16 + fbm(3.2, 3) * 0.10 + fbm(0.7, 2) * 0.06                                # +-~8 %
col *= (1.0 + macro[..., None] * np.array([1.0, 0.9, 0.8], np.float32))
# mowing line wobble: a very faint lengthwise streak pattern
col *= (1.0 + (fbm(0.35, 2) * 0.05)[..., None])

# ---- wear: goal mouths, penalty spots, centre, touchline strips -----------------------------------------------------------------------
wear = np.zeros((H, W), np.float32)
def blob(cx, cy, rx, ry, a):
    d = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2
    return a * np.exp(-d * 1.6)
for s in (-1, 1):
    wear += blob(s * 49.0, 0, 5.5, 8.5, 0.55)                       # goal mouth
    wear += blob(s * 41.5, 0, 0.9, 0.9, 0.6)                        # penalty spot
    wear += blob(s * 34.0, 0, 6.0, 12.0, 0.18)                      # area
wear += blob(0, 0, 3.0, 3.0, 0.35)
wear += blob(-20, -35.0, 12, 1.8, 0.22) + blob(20, -35.0, 12, 1.8, 0.22)      # technical areas (benches on the south-west side: y < 0)
wear *= (0.65 + 0.7 * (fbm(1.2, 3) + 0.5))                          # ragged
bare = np.array([118, 108, 62], np.float32)                          # dry turf / soil mix
col = col * (1 - wear[..., None] * 0.55) + bare[None, None, :] * wear[..., None] * 0.55

# ---- markings -------------------------------------------------------------------------------------------------------------------------
def cov(d, width=0.12):                                              # analytic anti-aliased coverage of a stroke of `width` metres at distance d
    return np.clip(0.5 + (width / 2 - np.abs(d)) / PX, 0, 1)
def box_sd(cx, cy, hx, hy):
    qx, qy = np.abs(X - cx) - hx, np.abs(Y - cy) - hy
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0)
lines = np.maximum(cov(box_sd(0, 0, 52.5, 34.0)), cov(X))            # outline + halfway line
lines = np.maximum(lines, cov(np.hypot(X, Y) - 9.15))                # centre circle
lines = np.maximum(lines, np.clip(0.5 + (0.22 - np.hypot(X, Y)) / PX, 0, 1))
for s in (-1, 1):
    gx = s * 52.5
    lines = np.maximum(lines, cov(box_sd(gx - s * 8.25, 0, 8.25, 20.16)))       # penalty area 16.5 x 40.32
    lines = np.maximum(lines, cov(box_sd(gx - s * 2.75, 0, 2.75, 9.16)))        # goal area 5.5 x 18.32
    px_ = gx - s * 11.0
    lines = np.maximum(lines, np.clip(0.5 + (0.22 - np.hypot(X - px_, Y)) / PX, 0, 1))             # penalty spot
    outside = (s * (X - (gx - s * 16.5)) < 0)                                    # penalty arc only outside the penalty area
    lines = np.maximum(lines, cov(np.hypot(X - px_, Y) - 9.15) * outside)
    for sy in (-1, 1):                                                           # corner arcs r = 1 m
        cxx, cyy = gx, sy * 34.0
        inside = ((X - cxx) * -s > 0) & ((Y - cyy) * -sy > 0)
        lines = np.maximum(lines, cov(np.hypot(X - cxx, Y - cyy) - 1.0) * inside)
paint = np.array([233, 236, 226], np.float32)
paint_var = paint[None, None, :] * (0.93 + 0.07 * (fbm(0.5, 2) + 0.5)[..., None])
alpha = (lines * 0.93)[..., None]
col = col * (1 - alpha) + paint_var * alpha

# ---- soft shade near the touchline margin (outside the pitch: slightly darker, less groomed) --------------------------------------------
out_of_pitch = np.clip(box_sd(0, 0, 52.5, 34.0) / 2.5, 0, 1)
col *= (1 - 0.09 * out_of_pitch)[..., None]
Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'pitch_color.jpg'), quality=90)
rough = 0.92 - 0.17 * lines + 0.04 * (fbm(0.6, 2)) - 0.04 * wear
Image.fromarray(np.clip(rough * 255, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'pitch_rough.png'))
print('pitch atlas', W, H, 'px/m', round(W / LX, 2))

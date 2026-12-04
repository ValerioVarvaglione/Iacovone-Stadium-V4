"""V7 · H — prepares the Poly Haven HDRIs (CC0) for the viewer, headless in Blender:
 day  : kloofendal_43d_clear_puresky_1k  — the sun is located (brightest pixel), the panorama is rotated about the vertical axis so that the sun sits at the
        azimuth of the viewer's directional light (south-west, atan2(z, x) = atan2(-90, -120)), and the solar disc is clamped (the directional light carries the sun:
        the image-based light carries the sky only, so the sun is not counted twice).
 (night: Poly Haven dikhololo_night was evaluated and rejected — it shows trees and a dusk horizon; night keeps the procedural dome and environment.)
Usage: blender -b --python prepare_hdri.py -- <dir with the two .hdr> <output dir>"""
import bpy, sys, math, os
import numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = argv
def load(name):
    im = bpy.data.images.load(os.path.join(SRC, name)); im.colorspace_settings.name = 'Non-Color'
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4), w, h      # row 0 = bottom
def save(a, w, h, name):
    im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(a.ravel()); im.update()
    im.filepath_raw = os.path.join(OUT, name); im.file_format = 'HDR'; im.save()
a, w, h = load('kloofendal_43d_clear_puresky_1k.hdr')
lum = a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722
row, col = np.unravel_index(np.argmax(lum), lum.shape)
elev = (row + 0.5) / h * 180 - 90                                          # row 0 = bottom = -90 deg
target_phi = math.atan2(-90.0, -120.0)                                     # three.js: u = atan2(z, x) / 2pi + 0.5
target_col = int(((target_phi / (2 * math.pi)) + 0.5) * w)
a = np.roll(a, target_col - col, axis=1)
cap = 6.0                                                                  # radiance cap: the sun disc becomes a soft glow, the sky keeps its values
peak = float(lum.max()); big = lum > cap
big = np.roll(big, target_col - col, axis=1); lum = np.roll(lum, target_col - col, axis=1)
a[..., :3] = np.where(big[..., None], a[..., :3] * (cap / np.maximum(lum, 1e-6))[..., None], a[..., :3])
save(a, w, h, 'sky_day_1k.hdr')
def srgb(c): c = np.clip(c, 0, 1); return int(round(255 * (12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055)))
ring = lambda el: a[int((el + 90) / 180 * h) % h, :, :3].mean(axis=0)            # mean radiance of the row at elevation `el` (all azimuths): used to tune the dome shader
samples = {str(el): '#%02x%02x%02x' % tuple(srgb(c) for c in ring(el)) for el in (-10, 2, 10, 25, 45, 70, 88)}
print('SAMPLES', samples)
print('JSON', {'sun_elevation_deg': round(float(elev), 1), 'sun_col': int(col), 'rolled_to': target_col, 'peak_radiance': round(peak, 1), 'clamped_to': cap, 'size': [w, h]})

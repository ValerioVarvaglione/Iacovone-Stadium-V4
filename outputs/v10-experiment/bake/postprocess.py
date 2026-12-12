"""R2 BAKING SAMPLE - raw Cycles results (float .npy) -> the 8 bit atlas set.  System python (numpy + Pillow):  python3 -I postprocess.py
Outputs in work/v10/exp/bake/tex/ (derived from OUR procedural model; no photograph is reproduced):
  v10bk_color.png   sRGB albedo                       v10bk_normal.png  tangent-space, OpenGL (+Y up), linear
  v10bk_orm.png     R = baked AO, G = roughness, B = metalness (same packing as the V6 PBR maps: optimize-v4.mjs reuses ORM as the occlusion map)
  v10bk_lm_sky.png        sky-visibility lightmap 256 px (UV1)    v10bk_lm_sun.png  sun+sky daylight lightmap 256 px (UV1, value = radiance x 0.5)
  preview_*.png     contact sheets for the report"""
import numpy as np, os, json
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')); RAW = ROOT + '/work/v10/exp/bake/raw'; OUT = ROOT + '/work/v10/exp/bake/tex'; os.makedirs(OUT, exist_ok=True)
N = 1024; RN = (0, 0, 512, 256)          # neutral patch (bottom-left, origin bottom-left)
def load(k): return np.load(f'{RAW}/{k}.npy')[::-1]       # Blender origin is bottom-left: flip to image rows (top first)
def neutral(a, val):
    y0, x0, y1, x1 = N - RN[3], RN[0], N - RN[1], RN[2]; a[y0:y1, x0:x1] = val; return a
def srgb(l): l = np.clip(l, 0, 1); return np.where(l <= 0.0031308, l * 12.92, 1.055 * np.power(l, 1 / 2.4) - 0.055)
u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
def unused(a, val):                                  # texels above the unrolled stair profile (image rows 0..63 of region R2) were never baked: neutral values, so the mip levels do not bleed black
    a[0:64, 512:1024] = val; return a
normal = unused(neutral(load('normal')[..., :3].copy(), np.array([0.5, 0.5, 1.0])), np.array([0.5, 0.5, 1.0]))
ao = unused(neutral(load('ao')[..., 0].copy(), 1.0), 1.0)
rough = unused(neutral(load('rough')[..., 0].copy(), 0.8), 0.8); metal = unused(neutral(load('metal')[..., 0].copy(), 0.0), 0.0)
col = unused(neutral(load('col')[..., :3].copy(), np.array([0.25, 0.25, 0.25])), np.array([0.25, 0.25, 0.25]))
Image.fromarray(u8(normal)).save(f'{OUT}/v10bk_normal.png', optimize=True)
Image.fromarray(u8(srgb(col))).save(f'{OUT}/v10bk_color.png', optimize=True)
orm = np.stack([ao, rough, metal], -1); Image.fromarray(u8(orm)).save(f'{OUT}/v10bk_orm.png', optimize=True)
ls = np.load(f'{RAW}/lm_sky.npy')[::-1][..., :3]; lu = np.load(f'{RAW}/lm_sun.npy')[::-1][..., :3]
Image.fromarray(u8(ls)).save(f'{OUT}/v10bk_lm_sky.png', optimize=True)             # radiance of a white diffuse surface under a uniform white sky: 1.0 = unoccluded
Image.fromarray(u8(lu * 0.5)).save(f'{OUT}/v10bk_lm_sun.png', optimize=True)
stats = {'ao_mean': float(ao[:768].mean()), 'normal_flat_fraction_P1': float((np.abs(normal[:768 - 0, :512] - np.array([0.5, 0.5, 1.0])).max(-1) < 0.01).mean()),
         'lm_sky_mean': float(ls.mean()), 'lm_sun_mean_radiance': float(lu.mean()), 'lm_sun_max': float(lu.max())}
print(json.dumps(stats))
sheet = Image.new('RGB', (2048, 1024)); sheet.paste(Image.fromarray(u8(srgb(col))), (0, 0)); sheet.paste(Image.fromarray(u8(normal)), (1024, 0)); sheet.save(f'{OUT}/preview_color_normal.png')
sheet = Image.new('RGB', (1280, 1024)); sheet.paste(Image.fromarray(u8(ao)[..., None].repeat(3, 2)), (0, 0)); sheet.paste(Image.fromarray(u8(ls)).resize((256, 256), Image.NEAREST), (1024, 0)); sheet.paste(Image.fromarray(u8(lu * 0.5)).resize((256, 256), Image.NEAREST), (1024, 300)); sheet.save(f'{OUT}/preview_ao_lm.png')

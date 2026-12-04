"""Packs downloaded ambientCG CC0 maps into three web-ready 1K JPG files per material: <name>_color.jpg (sRGB), <name>_normal.jpg (OpenGL normal, tangent space),
<name>_orm.jpg (R = ambient occlusion, G = roughness, B = metalness; glTF convention). Usage: python3 prepare_pbr.py <downloads_dir> [<more downloads_dir> ...]  (each directory holds one folder per ambientCG id)
V7 additions: asphalt, paving, plaster (and grass_detail for the viewer, 512 px) — see docs/V7_ASSET_MANIFEST.md."""
import sys, os, json
from PIL import Image
SRCS = sys.argv[1:]; OUT = os.path.dirname(os.path.abspath(__file__))
# name -> (ambientCG id, role in the model)
MATS = {'concrete': 'Concrete034', 'galvanized_steel': 'Metal049A', 'roof_ribbed_steel': 'CorrugatedSteel009', 'seat_plastic': 'Plastic017A',
        'asphalt': 'Asphalt031', 'paving': 'PavingStones136', 'plaster': 'Plaster003', 'ground': 'Ground102', 'grass_field': 'Grass005'}
def square(im):                       # 2:1 tileable maps (2 m x 1 m) are stacked into a 2 m x 2 m square so one UV unit = 2 m in both directions
    if im.width == im.height: return im
    out = Image.new(im.mode, (im.width, im.width)); [out.paste(im, (0, k * im.height)) for k in range(im.width // im.height)]; return out
DESAT = {'ground': 0.42}           # keep 42 % of the saturation: Ground102 is a saturated ochre that reads as mustard paint once averaged by the mip chain
report = {}
for name, aid in MATS.items():
    d = next(os.path.join(S, aid) for S in SRCS if os.path.isdir(os.path.join(S, aid))); p = lambda s: os.path.join(d, f'{aid}_1K-JPG_{s}.jpg')
    color = Image.open(p('Color')).convert('RGB'); size = color.size
    if name in DESAT: color = Image.blend(color.convert('L').convert('RGB'), color, DESAT[name])
    rough = Image.open(p('Roughness')).convert('L').resize(size)
    metal = Image.open(p('Metalness')).convert('L').resize(size) if os.path.exists(p('Metalness')) else Image.new('L', size, 0)
    ao = Image.open(p('AmbientOcclusion')).convert('L').resize(size) if os.path.exists(p('AmbientOcclusion')) else Image.new('L', size, 255)
    square(Image.merge('RGB', (ao, rough, metal))).save(os.path.join(OUT, f'{name}_orm.jpg'), quality=88)
    square(color).save(os.path.join(OUT, f'{name}_color.jpg'), quality=90)
    square(Image.open(p('NormalGL')).convert('RGB')).save(os.path.join(OUT, f'{name}_normal.jpg'), quality=90)
    report[name] = {'ambientcg_id': aid, 'size': size, 'has_metalness': os.path.exists(p('Metalness')), 'has_ao': os.path.exists(p('AmbientOcclusion'))}
print(json.dumps(report))

# viewer-only detail layer for the pitch: tiled blade detail near the camera (1 tile = 1.7 m), 512 px colour + normal, written to public/textures
VIEWER = os.path.join(OUT, '..', '..', 'iacovone-viewer', 'public', 'textures'); d = next(os.path.join(S, 'Grass005') for S in SRCS if os.path.isdir(os.path.join(S, 'Grass005')))
Image.open(os.path.join(d, 'Grass005_1K-JPG_Color.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(VIEWER, 'grass_detail_color.jpg'), quality=86)
Image.open(os.path.join(d, 'Grass005_1K-JPG_NormalGL.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(VIEWER, 'grass_detail_normal.jpg'), quality=86)

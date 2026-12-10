"""V10 refinement comparison boards (PIL). Run from the repo root:  python3 outputs/iacovone-viewer/scripts/v10/compose-refine.py
Inputs  docs/v10/refine/cap/{v9,init,rev}-<pose>.jpg   (Three.js viewer, 1440x900, same camera/FOV for the three columns, no post-processing; the boards only add labels)
Outputs docs/v10/refine/boards/compare-<pose>.jpg        public: V9 | V10 initial sample | V10 revised sample
        private/references/iacovone/comparisons/refine/compare-<pose>-with-photo.jpg   private: real photograph first (NOT the same viewpoint, see the table), then the three renders
"""
from PIL import Image, ImageDraw, ImageFont
import os
R = os.path.abspath('.'); CAP = R + '/docs/v10/refine/cap/'; OUT = R + '/docs/v10/refine/boards/'; PRI = R + '/private/references/iacovone/'
os.makedirs(OUT, exist_ok=True); os.makedirs(PRI + 'comparisons/refine', exist_ok=True)
try: F = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 24)
except Exception: F = ImageFont.load_default()
POSES = [('hero-front', 'Hero frontale (camera hero predefinita)', 'images/reference-iacovone9.JPG', None),
         ('hero-34-sw', 'Hero a tre quarti (angolo sud-ovest)', 'images/reference-iacovone11.JPG', None),
         ('facade-close', 'Facciata ravvicinata', 'images/reference-iacovone5.JPG', None),
         ('roof-detail', 'Dettaglio copertura', 'images/reference-iacovone2.JPG', None),
         ('understructure', 'Dettaglio struttura inferiore', 'images/reference-iacovone5.JPG', None),
         ('bldg-close', 'Edificio ravvicinato', 'images/reference-iacovone4.JPG', None),
         ('bldg-mid', 'Edificio a media distanza', 'images/reference-iacovone1.JPG', (1040, 700, 1900, 1300)),
         ('stadium-and-bldg', 'Composizione stadio ed edificio', 'images/reference-iacovone1.JPG', None),
         ('photo1-pose', 'Composizione stadio ed edificio — posa della foto 1 (camera a NE, edificio non spostato)', 'images/reference-iacovone1.JPG', None),
         ('seat-view', 'Visuale dal posto', 'images/reference-iacovone8.JPG', None)]
COLS = [('v9', 'V9 (come pubblicato)'), ('init', 'V10 campione iniziale (ciclo 1)'), ('rev', 'V10 campione revisionato (ciclo 2)')]
def lab(img, text):
    im = img.copy(); d = ImageDraw.Draw(im); w = int(d.textlength(text, font=F)) + 22
    d.rectangle([0, 0, w, 40], fill=(10, 20, 40)); d.text((10, 7), text, fill=(255, 255, 255), font=F); return im
W = 720
def tile(path, text, crop=None):
    im = Image.open(path).convert('RGB')
    if crop: im = im.crop(crop)
    h = int(im.height * W / im.width); return lab(im.resize((W, h)), text)
for key, title, photo, crop in POSES:
    tiles = [(c, tile(CAP + f'{c}-{key}.jpg', t)) for c, t in COLS if os.path.exists(CAP + f'{c}-{key}.jpg')]
    if not tiles: continue
    h = max(t.height for _, t in tiles)
    board = Image.new('RGB', (W * len(tiles) + 6 * (len(tiles) - 1), h + 46), (255, 255, 255)); ImageDraw.Draw(board).text((8, 10), title, fill=(10, 20, 40), font=F)
    for i, (_, t) in enumerate(tiles): board.paste(t, (i * (W + 6), 46))
    board.save(OUT + f'compare-{key}.jpg', quality=88)
    if os.path.exists(PRI + photo):
        ph = tile(PRI + photo, 'Fotografia reale (altro punto di vista)', crop)
        pb = Image.new('RGB', (W * (len(tiles) + 1) + 6 * len(tiles), max(h, ph.height) + 46), (255, 255, 255)); ImageDraw.Draw(pb).text((8, 10), title + ' — PRIVATO', fill=(160, 0, 0), font=F)
        pb.paste(ph, (0, 46))
        for i, (_, t) in enumerate(tiles): pb.paste(t, ((i + 1) * (W + 6), 46))
        pb.save(PRI + f'comparisons/refine/compare-{key}-with-photo.jpg', quality=88)
print('boards', len(os.listdir(OUT)))

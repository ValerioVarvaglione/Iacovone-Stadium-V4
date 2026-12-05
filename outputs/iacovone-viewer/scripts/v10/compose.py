"""V10 comparison boards (PIL). Usage: work/venv-geo/bin/python scripts/v10/compose.py   (run from the repo root)"""
from PIL import Image, ImageDraw, ImageFont
import os
R = os.path.abspath('.'); D = R + '/docs/v10/pilot/'; PR = R + '/private/references/iacovone/'
try: F = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 26)
except Exception: F = ImageFont.load_default()
def label(img, text):
    im = img.copy(); d = ImageDraw.Draw(im); w = d.textlength(text, font=F) + 24
    d.rectangle([0, 0, w, 44], fill=(10, 20, 40)); d.text((12, 8), text, fill=(255, 255, 255), font=F); return im
def side(a, b, la, lb, out, h=700):
    A, B = (Image.open(x).convert('RGB') for x in (a, b)); A = A.resize((int(A.width * h / A.height), h)); B = B.resize((int(B.width * h / B.height), h))
    c = Image.new('RGB', (A.width + B.width + 8, h), (255, 255, 255)); c.paste(label(A, la), (0, 0)); c.paste(label(B, lb), (A.width + 8, 0)); c.save(out, quality=88)
for v in ('hero', 'heroPhoto', 'zoomHill', 'aerial', 'closeFront', 'closeRear'):
    side(D + f'urb-v9-{v}.jpg', D + f'urb-v10-{v}.jpg', 'V9: blocco estruso generico', 'V10: pilota fotografico', D + f'compare-V9-V10-{v}.jpg')
# mobile board: 5 views, V9 on the top row, V10 on the bottom (emulated 390x844 @2x, NOT a phone)
tiles = ('hero', 'heroPhoto', 'aerial', 'closeFront', 'closeRear'); w, h = 292, 633
board = Image.new('RGB', (w * 5 + 4 * 6, h * 2 + 6), (255, 255, 255))
for i, v in enumerate(tiles):
    for j, tag in enumerate(('v9', 'v10')):
        im = Image.open(D + f'urbm-{tag}-{v}.jpg').convert('RGB').resize((w, h)); board.paste(label(im, f'{"V9" if tag == "v9" else "V10"} · {v}'), (i * (w + 6), j * (h + 6)))
board.save(D + 'compare-mobile-emulated.jpg', quality=86)
# PRIVATE: real photographs next to the model (the photographs never leave private/)
p1 = Image.open(PR + 'images/reference-iacovone1.JPG').convert('RGB').crop((1040, 790, 1760, 1170)).resize((1080, 570))
m1 = Image.open(D + 'urb-v10-closeFront.jpg').convert('RGB').resize((1080, 675)).crop((0, 105, 1080, 675))
p3 = Image.open(PR + 'images/reference-iacovone3.JPG').convert('RGB'); p3 = p3.crop((int(p3.width * 0.38), int(p3.height * 0.72), p3.width, p3.height)).resize((1080, 570))
m2 = Image.open(D + 'blender-front.jpg').convert('RGB').resize((1080, 675)).crop((0, 105, 1080, 675))
c = Image.new('RGB', (2 * 1080 + 8, 2 * 570 + 8), (255, 255, 255))
for (im, t, xy) in ((p1, 'FOTO reale (privata)', (0, 0)), (m1, 'V10 pilota · Three.js', (1088, 0)), (p3, 'FOTO reale (privata)', (0, 578)), (m2, 'V10 pilota · Blender', (1088, 578))): c.paste(label(im, t), xy)
c.save(PR + 'comparisons/pilot-photo-vs-model.jpg', quality=88)
print('boards ok')

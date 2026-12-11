"""V10 reset: the four comparison boards. Run from the repo root. Public boards = our renders only (Three.js viewer, same camera, V9 | experimental). Board 2 also has the real photograph: PRIVATE.
Distinguishes threejs__ (viewer) from blender__ (offline Cycles, geometry only) renders: they are never mixed in one tile."""
from PIL import Image, ImageDraw, ImageFont
import os
R = os.path.abspath('.'); CAP = R + '/docs/v10/exp/compare/cap/'; OUT = R + '/docs/v10/exp/compare/'; PRI = R + '/private/references/iacovone/'
os.makedirs(PRI + 'comparisons/reset', exist_ok=True)
F = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 22)
W = 960
def tile(path, text, crop=None):
    im = Image.open(path).convert('RGB')
    if crop: im = im.crop(crop)
    im = im.resize((W, int(im.height * W / im.width)), Image.LANCZOS); d = ImageDraw.Draw(im); w = int(d.textlength(text, font=F)) + 20
    d.rectangle([0, 0, w, 34], fill=(10, 20, 40)); d.text((10, 5), text, fill=(255, 255, 255), font=F); return im
def board(rows, out, header):
    tiles = [[tile(*t) for t in r] for r in rows]; H = sum(max(t.height for t in r) for r in tiles) + 44
    cols = max(len(r) for r in tiles); im = Image.new('RGB', (W * cols, H), (14, 18, 28)); d = ImageDraw.Draw(im); d.text((10, 10), header, fill=(255, 255, 255), font=F)
    y = 44
    for r in tiles:
        for i, t in enumerate(r): im.paste(t, (i * W, y))
        y += max(t.height for t in r)
    im.save(out, quality=90); print(out)
V = lambda n: CAP + f'threejs__v9-{n}.jpg'; E = lambda n: CAP + f'threejs__exp-{n}.jpg'
T = 'Three.js (viewer)'
board([[(V('hero-front'), f'V9 pubblicata — {T}'), (E('hero-front'), f'Sperimentale (involucro+materiale P+luce) — {T}')],
       [(V('hero-34-sw'), f'V9 — {T}'), (E('hero-34-sw'), f'Sperimentale — {T}')]], OUT + 'confronto-1-hero.jpg', '1) Hero: V9 vs nuovo involucro — stessa camera. Concept visivo non ufficiale.')
board([[(V('corner-tele'), f'V9 — {T}'), (E('corner-tele'), f'Sperimentale — {T}')],
       [(V('facade-close'), f'V9 — {T}'), (E('facade-close'), f'Sperimentale — {T}')]], OUT + 'confronto-2-facciata-render.jpg', '2) Facciata (render, senza foto reale): V9 vs sperimentale')
ph = PRI + 'images/reference-iacovone5.JPG'
if os.path.exists(ph):
    board([[(ph, 'FOTO REALE (privata, non riproducibile qui)'), (E('corner-tele'), f'Sperimentale — {T}'), (V('corner-tele'), f'V9 — {T}')]], PRI + 'comparisons/reset/confronto-2-facciata-con-foto.jpg', '2) Facciata reale vs sperimentale (PRIVATO: contiene la foto). Le viste NON sono la stessa inquadratura.')
board([[(V('seat-view'), f'V9 — {T}'), (E('seat-view'), f'Sperimentale — {T}')],
       [(V('seat-upper'), f'V9 — {T}'), (E('seat-upper'), f'Sperimentale — {T}')]], OUT + 'confronto-3-interno.jpg', '3) Visuale dal posto: V9 vs nuovo campione interno (?int=v10)')
board([[(V('photo1-pose'), f'V9 — {T}'), (E('photo1-pose'), f'Sperimentale — {T}')],
       [(V('bldg-mid'), f'V9 — {T}'), (E('bldg-mid'), f'Sperimentale — {T}')]], OUT + 'confronto-4-ambiente.jpg', '4) Ambiente urbano: V9 vs campione (un edificio, marciapiede, terreno, vegetazione)')

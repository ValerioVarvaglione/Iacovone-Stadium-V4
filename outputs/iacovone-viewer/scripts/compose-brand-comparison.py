#!/usr/bin/env python3
"""Side-by-side brand comparison: official site capture | our UI (explore) | our UI (area step).

INTERNAL VERIFICATION ONLY. The composites embed a third-party capture of sstarantocalcio.it, so they are gitignored
(docs/premium/brand-comparison/compare-*). Only our own screenshots and the markdown table are committed.

Usage: python3 scripts/compose-brand-comparison.py <repo-root>
Inputs : docs/premium/brand-comparison/official/official-{mobile-390x844,desktop-1440x900}.jpg (capture-official-site.mjs)
         docs/premium/screens/after/{iphone-390x844,desktop-1440x900}-{01-esplora,04-scegli-area}.jpg (capture-premium.mjs)
Outputs: docs/premium/brand-comparison/compare-{mobile-390x844,desktop-1440x900}.jpg
         docs/premium/brand-comparison/ours-{mobile-390x844,desktop-1440x900}-{esplora,area}.jpg   (our own captures, committed)
"""
import sys
from datetime import date
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
bc = root / 'docs/premium/brand-comparison'
after = root / 'docs/premium/screens/after'
today = date.today().isoformat()

def font(size):
    for name in ('/System/Library/Fonts/Helvetica.ttc', '/System/Library/Fonts/SFNS.ttf', '/Library/Fonts/Arial.ttf'):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()

def compose(label, official, ours, captions, out, target_h):
    imgs = [Image.open(p).convert('RGB') for p in [official, *ours]]
    imgs = [im.resize((round(im.width * target_h / im.height), target_h), Image.LANCZOS) for im in imgs]
    pad, head, foot = 24, 64, 44
    width = sum(im.width for im in imgs) + pad * (len(imgs) + 1)
    sheet = Image.new('RGB', (width, target_h + head + foot), (245, 246, 248))
    draw = ImageDraw.Draw(sheet)
    x = pad
    for im, caption in zip(imgs, captions):
        draw.text((x, 20), caption, fill=(14, 38, 62), font=font(22))
        sheet.paste(im, (x, head))
        draw.rectangle([x - 1, head - 1, x + im.width, head + im.height], outline=(180, 188, 198))
        x += im.width + pad
    draw.text((pad, head + target_h + 12), f'{label} - capture date {today}. Official site capture = third-party, internal verification only (gitignored). Emulated viewport, headless Chrome.', fill=(68, 85, 106), font=font(15))
    sheet.save(out, quality=90)
    print('saved', out.relative_to(root))

for label, official, tag, h in (('390x844', 'official-mobile-390x844.jpg', 'iphone-390x844', 844), ('1440x900', 'official-desktop-1440x900.jpg', 'desktop-1440x900', 900)):
    a, b = after / f'{tag}-01-esplora.jpg', after / f'{tag}-04-scegli-area.jpg'
    kind = 'mobile' if label == '390x844' else 'desktop'
    for src, name in ((a, 'esplora'), (b, 'area')):
        Image.open(src).convert('RGB').save(bc / f'ours-{kind}-{label}-{name}.jpg', quality=88)
    compose(label, bc / 'official' / official, [a, b], ['Official: sstarantocalcio.it (home)', 'Ours: explore (step 1 of 4)', 'Ours: area choice (step 3 of 4)'], bc / f'compare-{kind}-{label}.jpg', min(h, 900))

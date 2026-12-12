#!/usr/bin/env python3
"""sheet.py out.jpg cols thumbW file[:label] ... -> contact sheet (labels drawn on the sheet only)"""
import sys
from PIL import Image, ImageDraw
out, cols, tw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
items = [a.split('::') for a in sys.argv[4:]]
imgs = []
for it in items:
    im = Image.open(it[0]).convert('RGB'); th = int(im.height * tw / im.width); imgs.append((im.resize((tw, th), Image.LANCZOS), it[1] if len(it) > 1 else it[0].split('/')[-1]))
th = imgs[0][0].height; rows = (len(imgs) + cols - 1) // cols
sheet = Image.new('RGB', (cols * tw, rows * (th + 18)), (20, 20, 20)); d = ImageDraw.Draw(sheet)
for i, (im, lab) in enumerate(imgs):
    x, y = (i % cols) * tw, (i // cols) * (th + 18); sheet.paste(im, (x, y + 18)); d.text((x + 4, y + 3), lab, fill=(255, 255, 0))
sheet.save(out, quality=88)

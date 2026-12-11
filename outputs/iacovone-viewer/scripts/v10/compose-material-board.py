#!/usr/bin/env python3
"""Label and tile Three.js captures into a board (no pixel is altered except downscaling). Usage:
   compose-material-board.py out.jpg cols tile_w "row label|prefix" ... -- pose1 pose2 ...   (files: <dir>/<prefix>__<pose>.jpg, dir via --dir)"""
import sys
from PIL import Image, ImageDraw, ImageFont
args = sys.argv[1:]
d = args[args.index('--dir') + 1]; i = args.index('--dir'); del args[i:i + 2]
out, tw = args[0], int(args[1]); sep = args.index('--'); rows = [r.split('|') for r in args[2:sep]]; poses = args[sep + 1:]
th = int(tw * 900 / 1440); lab = 26
try: font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 15)
except Exception: font = ImageFont.load_default()
W = tw * len(poses) + 150; H = (th + lab) * len(rows) + lab
sheet = Image.new('RGB', (W, H), (24, 24, 26)); g = ImageDraw.Draw(sheet)
for c, p in enumerate(poses): g.text((150 + c * tw + 6, 5), p, fill=(235, 235, 235), font=font)
for r, (label, prefix) in enumerate(rows):
    y = lab + r * (th + lab)
    g.text((6, y + th // 2), label, fill=(235, 235, 235), font=font)
    for c, p in enumerate(poses):
        try: im = Image.open(f'{d}/{prefix}__{p}.jpg').convert('RGB').resize((tw, th), Image.LANCZOS); sheet.paste(im, (150 + c * tw, y))
        except FileNotFoundError: g.text((150 + c * tw + 6, y + 6), 'missing', fill=(255, 120, 120), font=font)
sheet.save(out, quality=88); print(out, sheet.size)

"""NX-4.5 · elevations -> one file, layers one under the other. RGB = colour with the light of the open sky, alpha 1 … 0.5 = glass. python pack.py <renders> <out> [n]"""
import sys; from PIL import Image
r, o = sys.argv[1:3]; n = int(sys.argv[3]) if len(sys.argv) > 3 else 12
for suf, w, h, q in (('', 768, 528, 80), ('-m', 384, 264, 78)):
    S = Image.new('RGBA', (w, h * n))
    for i in range(n):
        c = Image.open(f'{r}/facade{i:02d}.png').convert('RGB').resize((w, h), Image.LANCZOS); g = Image.open(f'{r}/glass{i:02d}.png').convert('L').resize((w, h), Image.BOX).point(lambda v: 255 - v // 2); c.putalpha(g); S.paste(c, (0, i * h))
    S.save(f'{o}/facades2{suf}.webp', quality=q, alpha_quality=60, method=6); import os; print(suf or 'full', S.size, os.path.getsize(f'{o}/facades2{suf}.webp'))

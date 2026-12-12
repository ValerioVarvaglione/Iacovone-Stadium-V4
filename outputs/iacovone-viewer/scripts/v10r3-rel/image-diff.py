"""Mean / max absolute difference between pairs of images in a folder: python3 image-diff.py <dir> <prefixA> <prefixB>  (files <prefix>__<pose>.jpg). Reads only; prints numbers."""
import sys, pathlib
from PIL import Image, ImageChops
d = pathlib.Path(sys.argv[1]); a, b = sys.argv[2], sys.argv[3]
for fa in sorted(d.glob(f'{a}__*.jpg')):
    fb = d / fa.name.replace(a, b, 1)
    if not fb.exists(): continue
    x, y = Image.open(fa).convert('RGB'), Image.open(fb).convert('RGB'); diff = ImageChops.difference(x, y).convert('L')
    px = list(diff.getdata()); n = len(px)
    print(f'{fa.name.split("__")[1][:-4]:10s} mean {sum(px)/n:6.3f} /255  p99 {sorted(px)[int(n*0.99)]:3d}  max {max(px):3d}  >8: {100*sum(1 for v in px if v>8)/n:5.2f} %')

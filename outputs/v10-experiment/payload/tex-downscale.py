#!/usr/bin/env python3
"""Cost/benefit of halving the 1024 px tiled maps (colour + normal) to 512 px: bytes (JPEG q80 optimize) and PSNR/SSIM of the 512 version re-upsampled (bicubic) vs the shipped 1024 one.
This measures the DETAIL LOST at the shipped resolution; whether it is visible depends on the on-screen texel density (needs a Three.js close-up capture; not done: no Chrome in this phase).
Usage: python3 -I tex-downscale.py <texdir> <out.json>"""
import sys, os, io, json, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
def box(a, k=8):
    c = np.cumsum(np.cumsum(np.pad(a, ((1, 0), (1, 0))), 0), 1); return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)
def ssim(a, b):
    a, b = a.astype(np.float64), b.astype(np.float64); C1, C2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    ma, mb = box(a), box(b); va, vb, cab = box(a * a) - ma ** 2, box(b * b) - mb ** 2, box(a * b) - ma * mb
    return float((((2 * ma * mb + C1) * (2 * cab + C2)) / ((ma ** 2 + mb ** 2 + C1) * (va + vb + C2))).mean())
rows = []
for f in sorted(os.listdir(sys.argv[1])):
    n = os.path.splitext(f)[0]; p = os.path.join(sys.argv[1], f)
    if not (n.endswith('_color') or n.endswith('_normal')) or Image.open(p).size != (1024, 1024) or n.startswith(('galvanized', 'pilot')): continue
    im = Image.open(p).convert('RGB'); s = im.resize((512, 512), Image.LANCZOS); b = io.BytesIO(); s.save(b, 'JPEG', quality=80, optimize=True)
    up = np.asarray(Image.open(io.BytesIO(b.getvalue())).resize((1024, 1024), Image.BICUBIC)).astype(np.float64); ref = np.asarray(im).astype(np.float64)
    mse = ((ref - up) ** 2).mean(); rows.append({'name': n, 'bytes_1024': os.path.getsize(p), 'bytes_512_q80': len(b.getvalue()), 'psnr': round(10 * np.log10(255 ** 2 / mse), 2), 'ssim': round(float(np.mean([ssim(ref[..., c], up[..., c]) for c in range(3)])), 4), 'gpu_MiB_saved_rgba8_mips': round((1024 * 1024 - 512 * 512) * 4 * 4 / 3 / 1048576, 2)})
for r in rows: print(r)
print('sum bytes', sum(r['bytes_1024'] for r in rows), '->', sum(r['bytes_512_q80'] for r in rows))
json.dump(rows, open(sys.argv[2], 'w'), indent=1)

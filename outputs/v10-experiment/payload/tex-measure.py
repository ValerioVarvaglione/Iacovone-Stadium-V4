#!/usr/bin/env python3
"""PSNR/SSIM/normal-angle of recompressed images (dir B) against the shipped ones (dir A), matched by base name. Usage: python3 -I tex-measure.py <dirA> <dirB> [out.json]"""
import sys, os, json, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
def box(a, k=8):
    c = np.cumsum(np.cumsum(np.pad(a, ((1, 0), (1, 0))), 0), 1); return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)
def ssim(a, b):
    a, b = a.astype(np.float64), b.astype(np.float64); C1, C2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    ma, mb = box(a), box(b); va, vb, cab = box(a * a) - ma ** 2, box(b * b) - mb ** 2, box(a * b) - ma * mb
    return float((((2 * ma * mb + C1) * (2 * cab + C2)) / ((ma ** 2 + mb ** 2 + C1) * (va + vb + C2))).mean())
A, B = sys.argv[1:3]; rows = []
for f in sorted(os.listdir(B)):
    n = os.path.splitext(f)[0]; pa = [os.path.join(A, g) for g in os.listdir(A) if os.path.splitext(g)[0] == n]
    if not pa: continue
    a = np.asarray(Image.open(pa[0]).convert('RGB')).astype(np.float64); b = np.asarray(Image.open(os.path.join(B, f)).convert('RGB')).astype(np.float64)
    mse = ((a - b) ** 2).mean(); rows.append({'name': n, 'bytes_A': os.path.getsize(pa[0]), 'bytes_B': os.path.getsize(os.path.join(B, f)), 'psnr': round(10 * np.log10(255 ** 2 / mse), 2) if mse else 99.0, 'ssim': round(float(np.mean([ssim(a[..., c], b[..., c]) for c in range(3)])), 4), 'max_abs_diff': int(np.abs(a - b).max())})
for r in rows: print(r)
if len(sys.argv) > 3: json.dump(rows, open(sys.argv[3], 'w'), indent=1)

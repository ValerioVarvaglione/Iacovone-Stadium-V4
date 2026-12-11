#!/usr/bin/env python3
"""HDRI payload test on a COPY: decode public/hdri/sky_day_1k.hdr (RGBE RLE), resample to smaller sizes, re-encode as RGBE RLE (what three.js RGBELoader reads), measure bytes (raw/gzip-9) and
the error of the resampled image (tone-mapped PSNR/SSIM against the original upsampled back; mean-radiance ratio). Usage: python3 -I hdr-experiment.py <in.hdr> <outdir> <out.json>"""
import sys, os, gzip, json, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
src, out, js = sys.argv[1:4]; os.makedirs(out, exist_ok=True)
def read_hdr(p):
    d = open(p, 'rb').read(); i = d.index(b'\n\n') + 2; j = d.index(b'\n', i); h, w = [int(x) for x in d[i:j].split()[1::2]]; pos = j + 1
    img = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        assert d[pos] == 2 and d[pos + 1] == 2; pos += 4
        for c in range(4):
            x = 0
            while x < w:
                n = d[pos]; pos += 1
                if n > 128: n -= 128; img[y, x:x + n, c] = d[pos]; pos += 1
                else: img[y, x:x + n, c] = np.frombuffer(d[pos:pos + n], np.uint8); pos += n
                x += n
    return img
def to_float(r):
    e = r[..., 3].astype(np.int32); f = np.where(e > 0, 2.0 ** (e - 136), 0.0)[..., None]; return r[..., :3] * f
def to_rgbe(f):
    m = f.max(2); e = np.ceil(np.log2(np.maximum(m, 1e-32))); mant = f / (2.0 ** e)[..., None] * 256; ok = m > 1e-32
    r = np.zeros(f.shape[:2] + (4,), np.uint8); r[..., :3] = np.where(ok[..., None], np.clip(mant, 0, 255), 0); r[..., 3] = np.where(ok, e + 128, 0); return r
def write_hdr(r):
    h, w = r.shape[:2]; o = bytearray(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n' + f'-Y {h} +X {w}\n'.encode())
    for y in range(h):
        o += bytes([2, 2, w >> 8, w & 255])
        for c in range(4):
            row = r[y, :, c]; x = 0
            while x < w:
                run = 1
                while x + run < w and row[x + run] == row[x] and run < 127: run += 1
                if run >= 4: o += bytes([128 + run, row[x]]); x += run
                else:
                    s = x; x += 1
                    while x < w and x - s < 128 and not (x + 3 < w and row[x] == row[x + 1] == row[x + 2] == row[x + 3]): x += 1
                    o += bytes([x - s]) + bytes(row[s:x])
    return bytes(o)
def tone(f): t = f / (1 + f); return (np.clip(t, 0, 1) ** (1 / 2.2) * 255).astype(np.float64)
def psnr(a, b): m = ((a - b) ** 2).mean(); return round(10 * np.log10(255 ** 2 / m), 2)
orig = read_hdr(src); f0 = to_float(orig); rows = []
base = write_hdr(to_rgbe(f0))
rows.append({'variant': 'original_1024x512_file', 'bytes': os.path.getsize(src), 'gzip9': len(gzip.compress(open(src, 'rb').read(), 9))})
rows.append({'variant': 're-encoded_1024x512 (our RLE writer, control)', 'bytes': len(base), 'gzip9': len(gzip.compress(base, 9))})
H, W = f0.shape[:2]
for w in (768, 512, 384):
    h = w // 2; chans = [np.asarray(Image.fromarray(f0[..., c].astype(np.float32), mode='F').resize((w, h), Image.BOX)) for c in range(3)]; small = np.stack(chans, 2)
    up = np.stack([np.asarray(Image.fromarray(small[..., c].astype(np.float32), mode='F').resize((W, H), Image.BICUBIC)) for c in range(3)], 2).clip(0)
    data = write_hdr(to_rgbe(small)); open(os.path.join(out, f'sky_{w}x{h}.hdr'), 'wb').write(data)
    a, b = tone(f0), tone(up); rows.append({'variant': f'{w}x{h}', 'bytes': len(data), 'gzip9': len(gzip.compress(data, 9)), 'tonemapped_psnr_vs_orig': psnr(a, b), 'mean_radiance_ratio': [round(float(up[..., c].mean() / f0[..., c].mean()), 4) for c in range(3)], 'max_radiance_orig': float(f0.max())})
json.dump(rows, open(js, 'w'), indent=1)
for r in rows: print(r)

#!/usr/bin/env python3
"""Recompress the textures embedded in the production GLB (COPIES in work/v10/exp/payload/) and measure bytes, PSNR, SSIM (and for normal maps the angular error).
Usage: python3 -I tex-experiment.py <texdir> <outdir> <out.json>
Reference = the decoded texture as currently shipped (not the artist source): the numbers measure the loss of the NEW step only."""
import sys, os, io, json, subprocess, numpy as np
from PIL import Image
src, out, js = sys.argv[1:4]; os.makedirs(out, exist_ok=True)
def box(a, k=8):
    c = np.cumsum(np.cumsum(np.pad(a, ((1, 0), (1, 0))), 0), 1)
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)
def ssim(a, b):
    a, b = a.astype(np.float64), b.astype(np.float64); C1, C2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    ma, mb = box(a), box(b); va, vb, cab = box(a * a) - ma ** 2, box(b * b) - mb ** 2, box(a * b) - ma * mb
    return float((((2 * ma * mb + C1) * (2 * cab + C2)) / ((ma ** 2 + mb ** 2 + C1) * (va + vb + C2))).mean())
def metrics(ref, new):
    ref, new = ref.astype(np.float64), new.astype(np.float64); mse = ((ref - new) ** 2).mean()
    psnr = 99.0 if mse == 0 else 10 * np.log10(255 ** 2 / mse)
    s = np.mean([ssim(ref[..., c], new[..., c]) for c in range(ref.shape[2])])
    return round(psnr, 2), round(float(s), 4)
def normal_err(ref, new):
    d = lambda x: (lambda v: v / np.maximum(np.linalg.norm(v, axis=2, keepdims=True), 1e-6))(x[..., :3].astype(np.float64) / 127.5 - 1)
    dot = np.clip((d(ref) * d(new)).sum(2), -1, 1); ang = np.degrees(np.arccos(dot)); return round(float(ang.mean()), 2), round(float(np.percentile(ang, 99)), 2)
def enc(img, fmt, q):
    b = io.BytesIO()
    if fmt == 'jpg': img.save(b, 'JPEG', quality=q, optimize=True, progressive=False, subsampling=0 if q >= 90 else 2)
    elif fmt == 'webp': img.save(b, 'WEBP', quality=q, method=6)
    return b.getvalue()
def avif(path, q):
    o = path + f'.q{q}.avif'; subprocess.run(['avifenc', '-q', str(q), '-s', '4', '-j', '4', '-y', '444', path, o], capture_output=True, check=True)
    d = open(o, 'rb').read(); os.remove(o); return d
rows = []
for f in sorted(os.listdir(src)):
    p = os.path.join(src, f); name = os.path.splitext(f)[0]; orig = os.path.getsize(p)
    im = Image.open(p).convert('RGB'); ref = np.asarray(im)
    isn = 'normal' in name
    tmp = os.path.join(out, name + '.png'); im.save(tmp)           # lossless intermediate for avifenc
    variants = {}
    for q in (92, 85, 78): variants[f'jpeg_q{q}'] = enc(im, 'jpg', q)
    for q in (90, 80, 70): variants[f'webp_q{q}'] = enc(im, 'webp', q)
    for q in (60, 45): variants[f'avif_q{q}'] = avif(tmp, q)
    os.remove(tmp)
    r = {'name': name, 'orig_fmt': os.path.splitext(f)[1][1:], 'w': im.width, 'h': im.height, 'orig_bytes': orig, 'normal': isn, 'variants': {}}
    for k, data in variants.items():
        if k.startswith('avif'):
            t2 = os.path.join(out, name + '.tmp.avif'); open(t2, 'wb').write(data)
            subprocess.run(['avifdec', t2, os.path.join(out, name + '.tmp.png')], capture_output=True, check=True); dec = np.asarray(Image.open(os.path.join(out, name + '.tmp.png')).convert('RGB')); os.remove(t2); os.remove(os.path.join(out, name + '.tmp.png'))
        else: dec = np.asarray(Image.open(io.BytesIO(data)).convert('RGB'))
        ps, ss = metrics(ref, dec); v = {'bytes': len(data), 'psnr': ps, 'ssim': ss}
        if isn: v['ang_mean_deg'], v['ang_p99_deg'] = normal_err(ref, dec)
        r['variants'][k] = v
    rows.append(r); print(name, orig, {k: (v['bytes'], v['psnr'], v['ssim']) for k, v in r['variants'].items() if k in ('jpeg_q85', 'webp_q80', 'avif_q60')}, flush=True)
json.dump(rows, open(js, 'w'), indent=1)

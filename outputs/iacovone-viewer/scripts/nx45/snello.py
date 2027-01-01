"""NX-4.5 · the light copies of the ground pictures for phones. python3 snello.py <public> <out dir>"""
import sys, os; from PIL import Image
P, O = sys.argv[1:3]
for src, n, name, q in (('lab-d/ground-albedo.webp', 6, 'ground-albedo-m', 78), ('lab-d/ground-normal.webp', 6, 'ground-normal-m', 80), ('nx44/far-light-2.webp', 3, 'far-light-m', 50)):
    a = Image.open(f'{P}/{src}').convert('RGB'); w, h = a.width, a.height // n; o = Image.new('RGB', (w // 2, a.height // 2))
    for i in range(n): o.paste(a.crop((0, i * h, w, i * h + h)).resize((w // 2, h // 2), Image.BOX), (0, i * h // 2))      # layer by layer: nothing leaks from one to the next
    f = f'{O}/{name}.webp'; o.save(f, quality=q, method=6); print(name, o.size, os.path.getsize(f) // 1024, 'KB')
for src, name, q in (('lab-d/ground-albedo.webp', 'ground-albedo-5', 80), ('lab-d/ground-normal.webp', 'ground-normal-5', 80)):      # the full ones, lighter to send
    f = f'{O}/{name}.webp'; Image.open(f'{P}/{src}').convert('RGB').save(f, quality=q, method=6); print(name, os.path.getsize(f) // 1024, 'KB')

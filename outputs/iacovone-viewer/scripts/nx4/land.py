"""NX-4.3 · Everything round the stadium that used to be a photograph is now ground, houses and plants standing where they are.
step 1  python3 scripts/nx4/land.py data    → public/nx4/land.json      real buildings (OpenStreetMap) missing from the 3D of NX-4.2, and the roads
step 2  node scripts/nx4/land-dump.mjs      → <work>/land-dump.json     what src/nx4/stage/land/land-data.js grows from it: same code as the page
step 3  python3 scripts/nx4/land.py pictures → the land seen from above: public/nx4/far-albedo-2(-m).webp ±1400 m · far-light-2.webp its shadows · land(-m).webp ±6000 m
REAL: footprints, roads, shore and towers. ESTIMATED: heights without a tag, plots, single plants, the town beyond 1.2 km (direction and density from photos 9, 11, 12). No photograph is used: colours are ours."""
import json, math, os, sys, random, hashlib
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); PUB = H + '/../../public/'; WORK = os.environ.get('NX_WORK', '/tmp'); DIR = os.environ.get('NX_LAND', 'nx4'); TONE = .46 if DIR == 'nx4' else .86   # NX_LAND=nx44: the plots as different as in photo 9
a = math.radians(10)
T = lambda p: (-math.sin(a) * p[0] + math.cos(a) * p[1] - 7.4, math.cos(a) * p[0] + math.sin(a) * p[1] + 17.9)
site = json.load(open(PUB + 'lab-e/site.json')); W = dict(primary=8, secondary=6, tertiary=4.5, residential=3.8, unclassified=3.8, living_street=3.2, service=2.6)
area = lambda P: sum(u[0] * v[1] - v[0] * u[1] for u, v in zip(P, P[1:] + P[:1])) / 2
def simple(P, tol=.8):                                                                # corners that turn nothing, sides nobody can see
    P = list(P); go = True
    while go and len(P) > 4:
        go = False
        for i in range(len(P)):
            A, B, C = P[i - 1], P[i], P[(i + 1) % len(P)]; l = math.dist(A, C) or 1e-9
            if abs((C[0] - A[0]) * (B[1] - A[1]) - (B[0] - A[0]) * (C[1] - A[1])) / l < tol: P.pop(i); go = True; break
    return P
def data():
    osm = json.load(open(H + '/../../../v4-source/osm-2km-compact.json')); mid = lambda P: (sum(q[0] for q in P) / len(P), sum(q[1] for q in P) / len(P)); have = [mid(b['p']) for b in site['buildings'] + site['far']]; out, roads = [], []
    for w in osm:
        k = w['tags']; P = [T(p) for p in w['points']]
        if k.get('highway') in W and len(P) > 1: roads.append([round(W[k['highway']] * 10)] + [round(v * 2) for p in simple(P, .5) if True for v in p] if len(P) > 2 else [round(W[k['highway']] * 10)] + [round(v * 2) for p in P for v in p])
        if 'building' not in k: continue
        P = P[:-1] if P[0] == P[-1] else P; c = mid(P); d = min(math.hypot(*p) for p in P); A = abs(area(P))
        if d < 300 or A < 45 or min(math.dist(c, s) for s in have) < 6 or len(P) < 3: continue
        r = random.Random(int(hashlib.md5(str(w.get('id', c)).encode()).hexdigest()[:8], 16)); az = math.degrees(math.atan2(c[1], c[0])); town = -140 < az < -10
        h = float(k['building:levels']) * 3.1 + .6 if 'building:levels' in k else 4.5 if k['building'] in ('roof', 'industrial', 'garage', 'garages', 'school') else 3.6 if A < 80 else (r.choice([6.6, 9.7, 12.8]) if A < 190 else r.choice([12.8, 16, 19, 22, 25]) if town else r.choice([9.7, 12.8, 12.8, 16]))
        P = simple(P); P = P if area(P) > 0 else P[::-1]; e = r.uniform(.80, 1.02); tint = r.choice([(1.12, 1.06, .96), (1.15, 1.12, 1.05), (1.10, .98, .82), (1.06, .92, .78), (1.14, 1.10, 1.02), (1.02, .86, .72), (1.08, 1.02, .90)]); hip = int(h < 11 and len(P) == 4 and r.random() < .35)
        out.append([round(h * 10), r.choice([0, 1, 1, 2, 3, 4, 5, 5]), hip] + [round(t * e * 100) for t in tint] + [round(v * 5) for p in P for v in p])
    # wild scrub of the empty land (photo 1: rust-brown, in ragged patches; 9: thin along walls, none where people walk). [x, z, height, kind] kind 0 dead scrub 1 green shrub. Only where the ground mask says earth: never on asphalt, pavement, concrete, playing fields, houses
    from PIL import Image; M = np.asarray(Image.open(PUB + 'nx4/site-mask-2.webp').convert('RGB')).astype(float); r = random.Random(1961); scrub = []; near = [b for b in site['buildings'] if min(math.hypot(*q) for q in b['p']) < 460]
    def ground(x, z): i, j = int(x + 512), int(z + 512); return (M[i, j, 0] / 255 * 16 - 8, M[i, j, 1] / 255 * 16 - 8) if 0 <= i < 1024 and 0 <= j < 1024 else (-9, -9)
    def free(x, z): R, G = ground(x, z); return 112 < math.hypot(x, z) < 440 and R > 1.6 and G > 1.2 and not (abs(x + 38) < 56 and abs(z - 117) < 37) and not any(min(q[0] for q in b['p']) - 1.5 < x < max(q[0] for q in b['p']) + 1.5 and min(q[1] for q in b['p']) - 1.5 < z < max(q[1] for q in b['p']) + 1.5 for b in near)
    while len(scrub) < 1900:
        t = r.random() * 2 * math.pi; q = 115 + 325 * r.random() ** .8; cx, cz = math.cos(t) * q, math.sin(t) * q
        if not free(cx, cz): continue
        n, sp = r.choice(((2, 1.5), (5, 3.), (9, 5.), (16, 8.), (30, 12.))); e = r.uniform(.4, 1.); w = r.random() * math.pi
        for _ in range(n):
            u, v = r.gauss(0, sp), r.gauss(0, sp * .45); x, z = cx + u * math.cos(w) - v * math.sin(w), cz + u * math.sin(w) + v * math.cos(w)
            if free(x, z): scrub.append([round(x * 5), round(z * 5), round((.35 + .75 * r.random() ** 2) * (1.35 if r.random() < .06 else 1) * 50), int(r.random() < .07)])
    f = PUB + 'nx4/land.json'; json.dump(dict(credit='© OpenStreetMap contributors, ODbL', b=out, r=roads, s=[v for q in scrub for v in q]), open(f, 'w'), separators=(',', ':')); print('edifici reali aggiunti', len(out), '· strade', len(roads), '·', os.path.getsize(f) // 1024, 'KB')
def pictures():
    from PIL import Image, ImageDraw, ImageFilter, ImageChops
    D = json.load(open(WORK + '/land-dump.json')); rng = np.random.default_rng(43)
    def noise(n, cells, oct=4, seed=0):
        g = np.random.default_rng(seed); o = np.zeros((n, n), np.float32); amp = 1.; tot = 0
        for k in range(oct): c = min(n, cells * 2 ** k); q = Image.fromarray(g.random((c + 1, c + 1)).astype(np.float32)).resize((n, n), Image.BICUBIC); o += np.asarray(q) * amp; tot += amp; amp *= .55
        return o / tot
    for name, half, n, ss in (('far', 1400, 2048, 2), ('land', 6000, 2048, 4)):
        N = n * ss; k = N / (2 * half); X = lambda p: ((p[1] + half) * k, (p[0] + half) * k)                      # u = z, v = x, as every ground picture
        lin = lambda c: tuple(int(max(0, min(1, v)) ** .5 * 255 + .5) for v in c)
        im = Image.new('RGB', (N, N), lin((.176, .134, .078))); d = ImageDraw.Draw(im)
        soft_ = lambda c: [TONE * v + (1 - TONE) * b for v, b in zip(c, (.196, .146, .084))]                                       # burnt land in August: plots differ in tone, not in colour (photos 1, 9)
        for c, P, rows in D['plots']: d.polygon([X(p) for p in P], fill=lin(soft_(c)))
        for c, P, rows in D['plots']:
            if rows and name == 'far':
                A, B, C, E = P
                for t in np.arange(0, 1, 5.2 / max(8, math.dist(A, E))): d.line([X((A[0] + (E[0] - A[0]) * t, A[1] + (E[1] - A[1]) * t)), X((B[0] + (C[0] - B[0]) * t, B[1] + (C[1] - B[1]) * t))], fill=lin([v * .88 for v in soft_(c)]), width=max(1, int(1.4 * k)))
        for p, w in D['tracks']: d.line([X(q) for q in p], fill=lin((.300, .232, .150)), width=max(1, round(w * 2 * k)), joint='curve')
        dens = Image.new('L', (N // ss, N // ss), 0); dd = ImageDraw.Draw(dens); k2 = k / ss                      # town: pavements, yards, asphalt between the houses
        for P, h in D['blocks']: cx, cz = np.mean(P, 0); r = max(math.dist((cx, cz), q) for q in P) * 1.45 + 4; dd.ellipse([(cz - r + half) * k2, (cx - r + half) * k2, (cz + r + half) * k2, (cx + r + half) * k2], fill=255)
        dens = dens.filter(ImageFilter.GaussianBlur(9 * k2 + .6)); A = np.asarray(im.filter(ImageFilter.GaussianBlur(1.6 * k if name == 'far' else .8 * ss)).resize((n, n), Image.BOX)).astype(np.float32) / 255; A = A * A; t = np.asarray(dens).astype(np.float32)[..., None] / 255
        n1, n2, n3 = noise(n, 18, 5, 1)[..., None], noise(n, 90, 4, 2)[..., None], noise(n, 420, 3, 3)[..., None]; A *= (.62 + .76 * n1) * (.70 + .60 * n2) * (.76 + .48 * n3); yard = np.array([.205, .190, .168], np.float32) * (.70 + .60 * n2) * (.72 + .56 * n3); A = A * (1 - t * .82) + yard * t * .82
        rd = Image.new('L', (N, N), 0); q = ImageDraw.Draw(rd)
        for p, w in D['roads']: q.line([X(v) for v in p], fill=255, width=max(ss if name == 'land' else 1, round(w * 2 * k)), joint='curve')
        r = np.asarray(rd.resize((n, n), Image.BOX)).astype(np.float32)[..., None] / 255; A = A * (1 - r) + np.array([.128, .126, .124], np.float32) * (.80 + .40 * n2) * r
        def shade(sun, soft, keep):                                                                             # shadows on the flat ground: each solid and the same solid moved along the light, everything between
            s = Image.new('L', (N, N), 0); q = ImageDraw.Draw(s); L = math.hypot(sun[0], sun[2]) / sun[1]; ux, uz = -sun[0] / math.hypot(sun[0], sun[2]), -sun[2] / math.hypot(sun[0], sun[2])
            for P, h in D['blocks']:
                m = h * L; Q = [(x + ux * m, z + uz * m) for x, z in P]; q.polygon([X(p) for p in Q], fill=235); [q.polygon([X(P[i]), X(P[(i + 1) % len(P)]), X(Q[(i + 1) % len(P)]), X(Q[i])], fill=235) for i in range(len(P))]
            for x, z, h, w in D['trees']:
                m = h * .55 * L; r0 = w * .40
                for f_ in ((.25, .6, .9, 1.15) if L > 2 else (.45, .8, 1.1)): cx, cz = X((x + ux * m * f_, z + uz * m * f_)); r1 = r0 * k; q.ellipse([cx - r1, cz - r1, cx + r1, cz + r1], fill=210)
            for x, z, h, w in D['trees']: cx, cz = X((x, z)); r1 = max(.7, w * .26 * k); q.ellipse([cx - r1, cz - r1, cx + r1, cz + r1], fill=255)
            return 1 - keep * np.asarray(s.filter(ImageFilter.GaussianBlur(soft * k)).resize((n, n), Image.BOX)).astype(np.float32) / 255
        day, gold = shade((-.38, .78, -.51), .5, .70), shade((.20, .20, -.96), 1.2, .55)
        if name == 'far':
            old = np.asarray(Image.open(PUB + 'lab-e/far-light.webp').convert('L')).astype(np.float32); m = old.shape[1]; L = [Image.fromarray(o).resize((m, m), Image.BOX) for o in (day, None, gold) if o is not None]; g = old.copy(); g[:m] *= np.sqrt(np.asarray(L[0])); g[2 * m:3 * m] *= np.sqrt(np.asarray(L[1]))
            Image.fromarray(np.clip(g, 0, 255).round().astype(np.uint8)).convert('RGB').save(PUB + DIR + '/far-light-2.webp', quality=34, method=6); o = Image.fromarray((np.sqrt(np.clip(A, 0, 1)) * 255).round().astype(np.uint8)); o.save(PUB + DIR + '/far-albedo-2.webp', quality=58, method=6); o.resize((1024, 1024), Image.LANCZOS).save(PUB + DIR + '/far-albedo-2-m.webp', quality=52, method=6); np.save(WORK + '/far-lin.npy', A)
        else:
            A *= day[..., None]; g = np.arange(n) / n * 2 * half - half + half / n; Z_, X_ = np.meshgrid(g, g); sea = -.62 * X_ - .785 * Z_ - 1750 - 140 * np.sin((X_ - Z_) / 700); sd = sea.copy(); MP = [tuple(p) for p in D['MP']]; msk = Image.new('L', (n, n), 0); ImageDraw.Draw(msk).polygon([((z + half) * k / ss, (x + half) * k / ss) for x, z in MP], fill=255); inn = np.asarray(msk) > 0; dm = np.full((n, n), 1e9)
            for (x0, z0), (x1, z1) in zip(MP, MP[1:] + MP[:1]): dx, dz = x1 - x0, z1 - z0; u = np.clip(((X_ - x0) * dx + (Z_ - z0) * dz) / (dx * dx + dz * dz), 0, 1); dm = np.minimum(dm, np.hypot(X_ - x0 - u * dx, Z_ - z0 - u * dz))
            sd = np.maximum(sd, np.where(inn, dm, -dm)); beach = np.clip(1 - np.abs(sd + 14) / 16, 0, 1)[..., None]; A = A * (1 - beach * .7) + np.array([.34, .29, .21]) * beach * .7; alpha = np.where(sd > -24, .5 - np.clip(sd, -24, 60) / 120 - .2, .5 + .5 * np.asarray(dens).astype(np.float32) / 255)
            alpha = np.clip(np.where(sd > -24, .25 - .25 * np.clip(sd / 24, -1, 1), .5 + .5 * np.asarray(dens).astype(np.float32) / 255), 0, 1)   # 0 water … 0.25 shore … 0.5 open land … 1 town
            o = Image.fromarray(np.dstack([np.sqrt(np.clip(A, 0, 1)) * 255, alpha * 255]).round().astype(np.uint8), 'RGBA'); o.save(PUB + DIR + '/land.webp', quality=52, alpha_quality=60, method=6, exact=True); o.resize((1024, 1024), Image.LANCZOS).save(PUB + DIR + '/land-m.webp', quality=48, alpha_quality=50, method=6, exact=True)
    for f in ('far-albedo-2', 'far-albedo-2-m', 'far-light-2', 'land', 'land-m'): print(f, os.path.getsize(PUB + f'{DIR}/{f}.webp') // 1024, 'KB')
{'data': data, 'pictures': pictures}[sys.argv[1]]()

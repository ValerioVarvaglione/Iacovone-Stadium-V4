"""NX-4.5 · town-data.js: one bit for each seat, 1 = something of the town is seen from it. The seats beside a seat that sees it count as seeing it too. python3 posti-citta.py <out.js> <in...> (from posti-citta.mjs)"""
import json, sys, base64
L = [json.load(open(f)) for f in sys.argv[2:]]; n = max(o['to'] for o in L); see = {i for o in L for i in o['see']}; wide = {j for i in see for j in (i - 1, i, i + 1) if 0 <= j < n}; B = bytearray((n + 7) // 8)
for i in wide: B[i >> 3] |= 1 << (i & 7)
open(sys.argv[1], 'w').write('// written by scripts/nx45/posti-citta.py from the measures of posti-citta.mjs, seat by seat\nexport default ' + json.dumps({'count': n, 'measured': sum(o['seats'] for o in L), 'see': len(see), 'kept': len(wide), 'bits': base64.b64encode(bytes(B)).decode()}) + ';\n'); print(n, len(see), len(wide))

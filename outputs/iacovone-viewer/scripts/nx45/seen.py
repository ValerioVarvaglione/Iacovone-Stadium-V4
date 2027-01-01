"""NX-4.5 · seen.json from the measures of visibile.mjs: widened by 3 degrees and one ring. python3 seen.py <out> <in...>"""
import json, sys, base64
C = {(v // 336, v % 336 // 12) for f in sys.argv[2:] for v in json.load(open(f))['cells']}; n = sum(json.load(open(f))['seats'] for f in sys.argv[2:]); D = {((a + i) % 360, r + j) for a, r in C for i in range(-3, 4) for j in (-1, 0, 1) if 0 <= r + j < 28}; B = bytearray(1260)
for a, r in D: k = a * 28 + r; B[k >> 3] |= 1 << (k & 7)
open(sys.argv[1], 'w').write('// written by scripts/nx45/seen.py from the measures of visibile.mjs\nexport default ' + json.dumps({'seats': n, 'cells': len(D), 'bits': base64.b64encode(bytes(B)).decode()}) + ';\n'); print(n, 'seats', len(C), 'seen', len(D), 'kept of 10080')

"""LAN preview server for phone tests (same Wi-Fi). Read-only, no uploads, no internet, no external dependency.
Usage: python3 scripts/v10/serve-lan.py [folder=dist-lan-v10] [port=8780] [--qr] [--pages-cache]
  folder         a build made by  node scripts/v10/build-lan-preview.mjs  (or scripts/v9/build-pages.mjs): the RELEASE build, clean address, no parameters needed.
  --qr           also print a QR code of the address in the terminal (only if the optional python module `qrcode` is installed; otherwise a hint is printed)
  --pages-cache  send the same caching header GitHub Pages sends (Cache-Control: max-age=600) to test repeat visits; default is revalidate-always so a rebuilt folder is picked up at once
Prints every IPv4 address of this Mac, the Bonjour name (<name>.local, works on iPhone) and ONLY the failed requests (404/5xx): a missing resource is visible immediately.
Stop with Ctrl+C. macOS may ask to allow incoming connections for Python: allow it. Never expose this server beyond your own Wi-Fi."""
import json, socket, subprocess, sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

args = [a for a in sys.argv[1:] if not a.startswith('--')]
flags = {a for a in sys.argv[1:] if a.startswith('--')}
folder = Path(args[0] if args else 'dist-lan-v10').resolve(); port = int(args[1]) if len(args) > 1 else 8780
if not (folder / 'index.html').is_file():
    raise SystemExit(f'{folder}/index.html not found: run  node scripts/v10/build-lan-preview.mjs  first')
PAGES_CACHE = '--pages-cache' in flags

class H(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2'}
    def end_headers(self):
        self.send_header('Cache-Control', 'max-age=600' if PAGES_CACHE else 'no-cache')
        super().end_headers()
    def log_message(self, *a): pass
    def log_request(self, code='-', size='-'):
        if str(code)[:1] in '45': print(f'  {code} {self.path}', flush=True)       # only failures; the remote address is never printed

def addresses():
    found = []
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s.connect(('10.255.255.255', 1)); found.append(s.getsockname()[0])          # no packet is sent: only picks the outgoing interface
    except OSError: pass
    finally: s.close()
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if not ip.startswith('127.') and ip not in found: found.append(ip)
    except OSError: pass
    return found or ['127.0.0.1']

def bonjour():
    try: return subprocess.run(['scutil', '--get', 'LocalHostName'], capture_output=True, text=True, timeout=2).stdout.strip() + '.local'
    except Exception: return None

info = {}
try: info = json.loads((folder / 'build-info.json').read_text())
except Exception: print('WARNING: build-info.json missing: this folder is not a release build made by build-pages.mjs / build-lan-preview.mjs')
ips = addresses(); name = bonjour(); main = f'http://{ips[0]}:{port}/'
print(f'Serving {folder}' + (f'  (build {info.get("id")}, model {info.get("modelFile")})' if info else ''))
print(f'  on this Mac : http://127.0.0.1:{port}/?debug=1')
for ip in ips: print(f'  on the phone: http://{ip}:{port}/        (clean address = what visitors get)\n                http://{ip}:{port}/?debug=1   (diagnostics + "Copia report JSON")')
if name: print(f'  or by name  : http://{name}:{port}/?debug=1')
print(f'  caching     : {"max-age=600 (like GitHub Pages)" if PAGES_CACHE else "revalidate always (use --pages-cache to mimic Pages)"}')
if '--qr' in flags:
    try:
        import qrcode
        qr = qrcode.QRCode(border=1); qr.add_data(main + '?debug=1'); qr.make(fit=True); qr.print_ascii(invert=True)
    except ImportError:
        print('  (QR: optional python module `qrcode` not installed; type the address instead, or: pip3 install qrcode)')
print('Only failed requests are listed below. Ctrl+C to stop.', flush=True)
ThreadingHTTPServer(('0.0.0.0', port), partial(H, directory=str(folder))).serve_forever()

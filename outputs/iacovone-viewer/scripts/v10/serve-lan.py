"""V10 LAN preview: serve a built folder on the local network so the owner can open it on a phone (same Wi-Fi). Read-only, no uploads, no internet.
Usage: python3 scripts/v10/serve-lan.py [folder=dist-pages] [port=8780]
Serves the PUBLIC build (neutral crest, no private files) by default. Stop with Ctrl+C. The phone and the Mac must be on the same Wi-Fi; macOS may ask to allow incoming connections for Python."""
import socket, sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
folder = Path(sys.argv[1] if len(sys.argv) > 1 else 'dist-pages').resolve(); port = int(sys.argv[2]) if len(sys.argv) > 2 else 8780
if not (folder / 'index.html').is_file(): raise SystemExit(f'{folder}/index.html not found: run  node scripts/v9/build-pages.mjs dist-pages  first')
class H(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s.connect(('10.255.255.255', 1)); return s.getsockname()[0]      # no packet is sent: only picks the outgoing interface
    except OSError: return '127.0.0.1'
    finally: s.close()
ip = lan_ip(); print(f'Serving {folder}\n  on this Mac : http://127.0.0.1:{port}/?debug=1\n  on the phone: http://{ip}:{port}/?debug=1   (same Wi-Fi)\nCtrl+C to stop.')
ThreadingHTTPServer(('0.0.0.0', port), partial(H, directory=str(folder))).serve_forever()

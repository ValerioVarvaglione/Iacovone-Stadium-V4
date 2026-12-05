"""Serve the built Iacovone premium mobile brand viewer (dist-premium) locally, no npm and no internet needed."""
from __future__ import annotations

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

DIST = Path(__file__).resolve().parent / "dist-premium"
# PRIVATE preview assets (e.g. the club crest authorised by the user for local use only). Gitignored; served at /private/* only when the folder exists.
PRIVATE = Path(__file__).resolve().parent / "private"


class ViewerHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".glb": "model/gltf-binary", ".hdr": "application/octet-stream", ".js": "text/javascript", ".mjs": "text/javascript"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST), **kwargs)

    def translate_path(self, path):
        clean = path.split("?", 1)[0].split("#", 1)[0]
        if clean.startswith("/private/") and PRIVATE.is_dir():
            target = (PRIVATE / clean[len("/private/"):]).resolve()
            if PRIVATE.resolve() in target.parents:  # no path traversal outside the private folder
                return str(target)
        return super().translate_path(path)

    def log_message(self, *args):  # keep the terminal quiet
        pass


def main() -> None:
    parser = argparse.ArgumentParser(description="Avvia il viewer Iacovone premium mobile + brand (anteprima locale)")
    parser.add_argument("--no-browser", action="store_true", help="Non aprire il browser automaticamente")
    args = parser.parse_args()
    needed = [DIST / "index.html", DIST / "iacovone-v4-professional-web.glb", DIST / "hdri" / "sky_day_1k.hdr"]
    missing = [p.name for p in needed if not p.is_file()]
    if missing:
        raise SystemExit(f"Build incompleta ({', '.join(missing)}): esegui 'npm run build' in outputs/iacovone-viewer.")
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8768), ViewerHandler)
    except OSError:
        server = ThreadingHTTPServer(("127.0.0.1", 0), ViewerHandler)
    url = f"http://127.0.0.1:{server.server_port}/"
    print("Stemma ufficiale (anteprima privata):", "presente" if (PRIVATE / "taranto-crest.png").is_file() else "assente -> segnaposto neutro", flush=True)
    print(f"Viewer Iacovone premium mobile + brand (anteprima locale, nessuna pubblicazione): {url}", flush=True)
    print("Lascia aperta questa finestra; premi Ctrl+C per fermare il viewer.", flush=True)
    if not args.no_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

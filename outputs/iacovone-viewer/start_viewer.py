"""Serve the built Iacovone viewer locally without npm or internet access."""

from __future__ import annotations

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


DIST = Path(__file__).resolve().parent / "dist"


class ViewerHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST), **kwargs)


def main() -> None:
    parser = argparse.ArgumentParser(description="Avvia il viewer Iacovone V5.1")
    parser.add_argument("--no-browser", action="store_true", help="Non aprire il browser automaticamente")
    args = parser.parse_args()
    if not (DIST / "index.html").is_file() or not (DIST / "iacovone-v5-1-web.glb").is_file():
        raise SystemExit("Build incompleta: mancano dist/index.html o il modello GLB V5.1.")

    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8765), ViewerHandler)
    except OSError:
        server = ThreadingHTTPServer(("127.0.0.1", 0), ViewerHandler)

    url = f"http://127.0.0.1:{server.server_port}/"
    print(f"Viewer Iacovone V5.1: {url}", flush=True)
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

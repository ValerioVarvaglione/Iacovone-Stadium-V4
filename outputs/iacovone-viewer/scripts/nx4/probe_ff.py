# Probe only. 1: is it our page? A page of three lines with a slow picture. 2: does it happen to a person? The window is resized by the system, not by the test tool, while our page opens
import http.server, subprocess, sys, threading, time
class H(http.server.BaseHTTPRequestHandler):
    def log_message(s, *a): pass
    def do_GET(s):
        if s.path == '/': b = b'<!doctype html><title>x</title><p>ciao<img src=/lenta.png>'; s.send_response(200); s.send_header('content-type', 'text/html'); s.send_header('content-length', str(len(b))); s.end_headers(); s.wfile.write(b)
        else: time.sleep(4); s.send_response(404); s.end_headers()
if len(sys.argv) > 1:
    from playwright.sync_api import sync_playwright
    url, how, way = sys.argv[1:4]
    with sync_playwright() as p:
        b = p.firefox.launch(headless=False, firefox_user_prefs={'webgl.force-enabled': True, 'webgl.disabled': False}); c = b.new_context(viewport=None) if how == 'sistema' else b.new_context(viewport=dict(width=390, height=760)); g = c.new_page(); g.goto(url, wait_until=way)
        for w, h in ((760, 600), (600, 760), (900, 700)):
            t = time.time()
            if how == 'sistema': subprocess.run(f"for w in $(xdotool search --onlyvisible --class firefox); do xdotool windowsize $w {w} {h}; done", shell=True); time.sleep(0.35)
            else: g.set_viewport_size(dict(width=w, height=h))
            print('   ', w, h, f'{time.time() - t:.2f} s', g.evaluate('[innerWidth, innerHeight]'), flush=True)
        if 'nx4' in g.content()[:9000]: g.wait_for_function("()=>document.querySelector('#panel [data-do=event]')", timeout=60000); print('    il negozio risponde', flush=True)
        b.close()
    sys.exit(0)
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', 5499), H).serve_forever, daemon=True).start()
srv = subprocess.Popen(['node', 'scripts/nx4/serve.mjs', '5483'], stdout=subprocess.PIPE, text=True); U = srv.stdout.readline().strip(); T = []
for n, url, how, way in (('pagina di tre righe, strumento, commit', 'http://127.0.0.1:5499/', 'strumento', 'commit'), ('pagina di tre righe, strumento, load', 'http://127.0.0.1:5499/', 'strumento', 'load'), ('nostra, finestra ridimensionata dal sistema, commit', U + '?traffico=0&q=mobile', 'sistema', 'commit'), ('nostra senza 3D, dal sistema, commit', U + '?3d=0', 'sistema', 'commit')) * 3:
    print(n, flush=True)
    try: r = subprocess.run([sys.executable, __file__, url, how, way], timeout=75); e = 'ok' if r.returncode == 0 else f'uscita {r.returncode}'
    except subprocess.TimeoutExpired: e = 'BLOCCATO'; subprocess.run(['pkill', '-9', '-f', 'firefox'])
    T.append((n, e))
print('\nRIASSUNTO'); [print(f'{e:10} {n}') for n, e in T]; srv.kill()

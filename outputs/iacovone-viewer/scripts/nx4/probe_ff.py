# Probe only: does Playwright's Firefox answer to a change of size on an empty page, on the page without 3D, on the page with 3D? One process for each case, 60 s at most
import subprocess, sys, time
if len(sys.argv) > 1:
    from playwright.sync_api import sync_playwright
    url, wait = sys.argv[1], float(sys.argv[2])
    with sync_playwright() as p:
        b = p.firefox.launch(headless=False, firefox_user_prefs={'webgl.force-enabled': True, 'webgl.disabled': False}); g = b.new_page(viewport=dict(width=1280, height=800)); g.goto(url, wait_until='commit'); time.sleep(wait)
        for w, h in ((390, 760), (760, 390), (1280, 800), (500, 700), (450, 700), (440, 700)):
            t = time.time(); print(' ', w, h, end=' ', flush=True); g.set_viewport_size(dict(width=w, height=h)); print(f'{time.time() - t:.2f} s', g.evaluate('[innerWidth, innerHeight]'), flush=True)
        b.close()
    sys.exit(0)
srv = subprocess.Popen(['node', 'scripts/nx4/serve.mjs', '5483'], stdout=subprocess.PIPE, text=True); U = srv.stdout.readline().strip(); bad = 0
for name, url, wait in (('pagina vuota', 'about:blank', 1), ('pagina senza 3D', U + '?3d=0&intro=0', 3), ('pagina con 3D, durante il carico', U + '?intro=0', 0.5), ('pagina con 3D, dopo il carico', U + '?intro=0&q=light', 45)):
    print(name, flush=True)
    try: r = subprocess.run([sys.executable, __file__, url, str(wait)], timeout=60 + wait); print('  finito' if r.returncode == 0 else f'  uscita {r.returncode}', flush=True)
    except subprocess.TimeoutExpired: print('  BLOCCATO', flush=True)
srv.kill()

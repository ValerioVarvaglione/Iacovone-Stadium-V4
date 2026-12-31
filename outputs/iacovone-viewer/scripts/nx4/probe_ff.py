# Probe only: which ingredient stops Playwright's Firefox when the size changes right after opening? One process for each case, 40 s at most
import subprocess, sys, time
if len(sys.argv) > 1:
    from playwright.sync_api import sync_playwright
    url, dpr, touch, wait, way = sys.argv[1], int(sys.argv[2]), sys.argv[3] == '1', float(sys.argv[4]), sys.argv[5]
    with sync_playwright() as p:
        b = p.firefox.launch(headless=False, firefox_user_prefs={'webgl.force-enabled': True, 'webgl.disabled': False}); c = b.new_context(viewport=dict(width=390, height=760), device_scale_factor=dpr, has_touch=touch); g = c.new_page(); g.goto(url, wait_until=way); time.sleep(wait)
        for w, h in ((760, 390), (390, 760), (760, 390), (390, 760)):
            t = time.time(); print('   ', w, h, end=' ', flush=True); g.set_viewport_size(dict(width=w, height=h)); print(f'{time.time() - t:.2f} s', g.evaluate('[innerWidth, innerHeight]'), flush=True); time.sleep(0.35)
        b.close()
    sys.exit(0)
srv = subprocess.Popen(['node', 'scripts/nx4/serve.mjs', '5483'], stdout=subprocess.PIPE, text=True); U = srv.stdout.readline().strip(); T = []
for page, url in (('vuota', 'about:blank'), ('senza 3D', U + '?3d=0&intro=0'), ('con 3D', U + '?traffico=0&q=mobile')):
    for dpr, touch in ((1, 0), (2, 0), (1, 1), (2, 1)):
        for wait, way in ((0, 'commit'), (0, 'load')) if page != 'vuota' else ((0, 'load'),):
            n = f'{page} · densita {dpr} · tocco {touch} · {way}'; print(n, flush=True); t = time.time()
            try: r = subprocess.run([sys.executable, __file__, url, str(dpr), str(touch), str(wait), way], timeout=40); e = 'ok' if r.returncode == 0 else f'uscita {r.returncode}'
            except subprocess.TimeoutExpired: e = 'BLOCCATO'; subprocess.run(['pkill', '-9', '-f', 'firefox'])
            T.append((n, e)); print('   ', e, f'{time.time() - t:.0f} s', flush=True)
print('\nRIASSUNTO'); [print(f'{e:10} {n}') for n, e in T]; srv.kill()

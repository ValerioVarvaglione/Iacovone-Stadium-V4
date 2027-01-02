# NX-4.3.1 · The PUBLIC page in every engine, only from outside: no hooks, no options. python3 scripts/nx4/pubblica.py <chromium|firefox|webkit> [--url=https://…] [--out=folder] [--slow=3]
import json, os, pathlib, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; ENGINE = sys.argv[1]; OPT = dict((a[2:].split('=', 1) + ['1'])[:2] for a in sys.argv[2:] if a.startswith('--')); OUT = pathlib.Path(OPT.get('out', ROOT / 'work/pubblica')); OUT.mkdir(parents=True, exist_ok=True); W = float(OPT.get('slow', 6 if os.environ.get('CI') else 1)); results = []
def ok(name, good, detail=''): results.append(dict(name=name, ok=bool(good), detail=str(detail)[:500])); print(('  ok  ' if good else '  NO  ') + name + ('' if good or detail == '' else f' → {str(detail)[:500]}'), flush=True)
SHOW = "(s)=>[...document.querySelectorAll(s)].some(e=>{const c=getComputedStyle(e),r=e.getBoundingClientRect();let p=e,o=1;while(p&&p.nodeType===1){const k=getComputedStyle(p);o*=+k.opacity;if(k.display==='none'||k.visibility==='hidden')return false;p=p.parentElement}return r.width>1&&o>.02})"; EARLY = ['#panel', '#tools', '#top', '#pins .pin', '#flat svg', '#cap', 'progress']
class P:
    def __init__(s, b, phone=False, **kw):
        s.c = b.new_context(viewport=dict(width=390, height=760) if phone else dict(width=1280, height=800), locale='it-IT', **({'has_touch': True, 'device_scale_factor': 2} if phone else {}), **kw); s.p = s.c.new_page(); s.p.set_default_timeout(20000 * W); s.err = []; s.out = []
        s.p.on('pageerror', lambda e: s.err.append(f'errore {e}')); s.p.on('console', lambda m: s.err.append(m.text) if m.type == 'error' or 'Content Security' in m.text else None); s.p.on('request', lambda r: s.out.append(r.url) if not r.url.startswith((URL, 'data:', 'blob:')) or r.method != 'GET' else None)
    def show(s, x): return s.p.evaluate(SHOW, x)
    def data(s, k): return s.p.evaluate(f"document.documentElement.dataset.{k}??''")
    def tap(s, x): s.p.locator(x).locator('visible=true').first.click()
    def wait(s, js, sec=20):
        try: s.p.wait_for_function(js, timeout=sec * 1000 * W); return True
        except Exception: return False
def film(p, n):
    p.p.wait_for_selector('#open button'); bad = [x for x in EARLY if p.show(x)]; p.wait(f"()=>({SHOW})('#who')", 5)  # the name fades in half a second after the buttons
    ok(f'{n}: all’avvio solo fotografia, nome e due pulsanti', not bad and p.show('#open [data-do=buy]') and p.show('#open [data-do=skipIntro]') and p.show('#who'), bad)
    if not p.wait("()=>document.documentElement.dataset.film||document.documentElement.dataset.show==='ui'", 25): ok(f'{n}: la pagina va avanti', False); return
    if p.data('film'): bad = [x for x in EARLY if p.show(x)] if p.data('show') == 'film' else []; ok(f'{n}: durante il volo nessun comando', not bad, bad)
    else: ok(f'{n}: 3D troppo lento qui, il negozio arriva senza volo ({p.data("late") or p.data("stage")})', p.show('#open') is False or p.data('show') == 'ui')
    ok(f'{n}: alla fine il negozio', p.wait("()=>document.documentElement.dataset.show==='ui'&&document.querySelector('#panel [data-do=event]')", 30)); there = lambda: p.show('#panel [data-do=event]') and p.show('#top') and p.show('#tools') and not p.show('#open button') and not p.show('#who'); t = time.time()
    while not there() and time.time() - t < 15: time.sleep(0.2)
    ok(f'{n}: comandi presenti, pulsanti iniziali spariti (dopo {time.time() - t:.1f} s)', there())
srv = None; URL = OPT.get('url')
if not URL: srv = subprocess.Popen(['node', str(ROOT / 'scripts/nx4/serve.mjs'), str(5900 + os.getpid() % 90)], cwd=ROOT, env={**os.environ, 'NODE_OPTIONS': ''}, stdout=subprocess.PIPE, text=True); URL = srv.stdout.readline().strip()
try:
    with sync_playwright() as pw:
        args = {'chromium': dict(args=['--use-angle=metal'] if sys.platform == 'darwin' else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']), 'firefox': dict(headless=sys.platform == 'darwin', firefox_user_prefs={'webgl.force-enabled': True, 'webgl.disabled': False}), 'webkit': {}}[ENGINE]; b = getattr(pw, ENGINE).launch(**args); print(ENGINE, b.version, URL)
        for phone in (False, True):
            n = 'telefono' if phone else 'computer'; p = P(b, phone); p.p.goto(URL, wait_until='commit'); film(p, f'{n}, prima visita'); p.p.screenshot(path=str(OUT / f'{ENGINE}-{n}-negozio.png'))
            p.p.goto('about:blank'); p.p.goto(URL, wait_until='commit'); p.wait("()=>document.documentElement.dataset.show"); ok(f'{n}, seconda visita: riparte dal film', p.data('show') == 'film' or p.data('film') != ''); p.p.wait_for_selector('#open button'); p.tap('#open [data-do=buy]'); ok(f'{n}: «Scegli i biglietti» apre subito le partite', p.wait("()=>document.documentElement.dataset.show==='ui'"))
            p.tap('[data-do=event][data-a=campionato]'); p.wait("()=>!document.querySelector('[data-k=find]')?.disabled"); p.tap('[data-k=find]'); p.tap('[data-do=pickResult]'); ok(f'{n}: due posti nel riepilogo', p.wait("()=>document.querySelectorAll('.stub li').length===2")); p.p.screenshot(path=str(OUT / f'{ENGINE}-{n}-riepilogo.png'))
            p.p.goto('about:blank'); p.p.goto(URL, wait_until='commit'); p.wait("()=>document.querySelector('#panel [data-do=event]')"); ok(f'{n}: chi ha posti nel carrello ritrova l’acquisto, senza film', p.data('show') == 'ui' and p.data('film') == '' and 'nel riepilogo' in p.p.inner_text('#panel'))
            p.tap('[data-do=event][data-a=campionato]'); p.tap('[data-do=toCart]'); p.tap('[data-do=toPay]'); p.tap('[data-do=confirm]'); ok(f'{n}: conferma dimostrativa', p.wait("()=>/Non hai acquistato nulla/.test(document.querySelector('#view').innerText)"))
            ok(f'{n}: nessun errore, nessuna regola di sicurezza violata', not p.err, p.err); ok(f'{n}: nessuna richiesta fuori dal sito, nessun invio di dati', not p.out, p.out); p.c.close()
        p = P(b, True); p.p.goto(URL + '?intro=0&3d=0&diagnostic=1&ui=c2&type=t0', wait_until='commit'); p.wait("()=>document.documentElement.dataset.show"); ok('le opzioni di prova nell’indirizzo non fanno nulla', p.data('show') == 'film' and p.data('ui') == 'c1' and p.data('type') == 't1' and p.p.evaluate("typeof window.__nx4") == 'undefined'); p.c.close()
        p = P(b, True, reduced_motion='reduce'); p.p.goto(URL, wait_until='commit'); ok('movimento ridotto: subito il negozio, senza film', p.wait("()=>document.querySelector('#panel [data-do=event]')&&document.documentElement.dataset.show==='ui'") and not p.data('film')); p.c.close()
        p = P(b, True); p.p.goto(URL + '#/coppa', wait_until='commit'); p.wait("()=>document.documentElement.dataset.show"); s0 = p.data('show'); ok('indirizzo di una partita, carrello vuoto: prima il film, poi quella partita', s0 == 'film' and p.wait("()=>document.documentElement.dataset.show==='ui'&&document.querySelector('[data-k=find]')", 40), s0); p.c.close(); b.close()
except Exception as e: ok('interrotto', False, e)
finally:
    if srv: srv.kill()
(OUT / f'{ENGINE}.json').write_text(json.dumps(results, ensure_ascii=False, indent=1)); print(f'{sum(r["ok"] for r in results)}/{len(results)}'); sys.exit(0 if all(r['ok'] for r in results) else 1)

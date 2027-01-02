# NX-4.5 · The PUBLIC page, from outside: a proposal of 1, 2, 3 and 4 seats survives a reload at every step, back and forward; a shared link stays one seat; nothing odd kept in the browser is believed; the commands of a seat are in sight on small phones; a link to a seat meets no film.
# python3 scripts/nx4/proposta.py <chromium|firefox|webkit> [1 2 3 4 altro: only these parts, all otherwise] [--url=https://…] [--out=folder] [--slow=3]
import json, os, pathlib, re, subprocess, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; ENGINE = sys.argv[1]; OPT = dict((a[2:].split('=', 1) + ['1'])[:2] for a in sys.argv[2:] if a.startswith('--')); OUT = pathlib.Path(OPT.get('out', ROOT / 'work/proposta')); OUT.mkdir(parents=True, exist_ok=True); PART = [a for a in sys.argv[2:] if not a.startswith('--')] or ['1', '2', '3', '4', 'altro']; W = float(OPT.get('slow', 6 if os.environ.get('CI') else 1)); results = []
def ok(name, good, detail=''): results.append(dict(name=name, ok=bool(good), detail=str(detail)[:500])); print(('  ok  ' if good else '  NO  ') + name + ('' if good or detail == '' else f' → {str(detail)[:500]}'), flush=True)
D = 'document.documentElement.dataset'; STATE = "()=>({v:document.documentElement.dataset.v,hash:location.hash,h:document.querySelector('#view h2')?.textContent,eur:document.querySelector('.bar .big')?.textContent.replace(/\\s/g,' '),say:document.querySelector('.bar span')?.textContent,go:document.querySelector('.bar .main')?.textContent,where:document.querySelector('.res-t p')?.textContent,rows:document.querySelectorAll('.stub li').length,toast:document.querySelector('#toast').className.includes('on')?document.querySelector('#toast').textContent:'',nata:window.__born,ora:JSON.stringify(history.state),nav:performance.getEntriesByType('navigation')[0]?.type})"
eur = lambda t: round(float(re.sub(r'[^\d,]', '', t or '0').replace(',', '.') or 0), 2)
class P:
    """flat = without 3D, as where graphics are missing: the purchase is the same and much quicker to check"""
    def __init__(s, b, w=390, h=844, flat=True):
        s.c = b.new_context(viewport=dict(width=w, height=h), locale='it-IT', has_touch=True, device_scale_factor=2); s.err = []; s.p = s.page(flat)
    def page(s, flat=True):
        p = s.c.new_page(); p.add_init_script("window.__born=JSON.stringify(history.state)"); p.set_default_timeout(20000 * W); p.on('pageerror', lambda e: s.err.append(str(e)))
        if flat: p.add_init_script("const G=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:G.call(this,t,...a)}")
        return p
    def wait(s, js, sec=20):
        try: s.p.wait_for_function(js, timeout=sec * 1000 * W); return True
        except Exception: return False
    def tap(s, x): s.p.locator(x).locator('visible=true').first.click()
    def st(s): return s.p.evaluate(STATE)
    def at(s, v): return s.wait(f"()=>{D}.v==='{v}'&&{D}.show==='ui'")
    def settled(s): s.wait("()=>{const t=document.querySelector('.bar .big')?.textContent;return t&&t!=='…'}"); s.p.wait_for_timeout(250)
    def again(s): s.p.evaluate("()=>{window.__before=1;setTimeout(()=>location.reload(),0)}"); s.wait('()=>!window.__before')  # Playwright's own reload() opens the page anew in Firefox (type «navigate», one more entry): that is not what the button of the browser does
    def reload(s, v): s.again(); good = s.at(v); s.settled(); return good
    def start(s, n):
        s.p.goto(URL, wait_until='commit'); s.wait(f"()=>{D}.show==='ui'");  # no 3D here: the shop comes in by itself
        s.tap('[data-do=event][data-a=campionato]'); s.p.wait_for_selector('[data-k=find]:not([disabled])')
        for _ in range(abs(n - 2)): s.tap('[data-do=count][data-a="1"]' if n > 2 else '[data-do=count][data-a="-1"]')
        s.p.wait_for_timeout(200); s.tap('[data-k=find]'); s.at('results'); s.settled(); return s.st()
srv = None; URL = OPT.get('url')
if not URL: srv = subprocess.Popen(['node', str(ROOT / 'scripts/nx4/serve.mjs'), str(5700 + os.getpid() % 190)], cwd=ROOT, env={**os.environ, 'NODE_OPTIONS': ''}, stdout=subprocess.PIPE, text=True); URL = srv.stdout.readline().strip()
try:
    with sync_playwright() as pw:
        args = {'chromium': dict(args=['--use-angle=metal'] if sys.platform == 'darwin' else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']), 'firefox': dict(headless=sys.platform == 'darwin', firefox_user_prefs={'webgl.force-enabled': True, 'webgl.disabled': False}), 'webkit': {}}[ENGINE]; b = getattr(pw, ENGINE).launch(**args); print(ENGINE, b.version, URL)
        for n in [int(x) for x in PART if x.isdigit()]:
            T = f'{n} bigliett{"o" if n == 1 else "i"}'; p = P(b); r = p.start(n); all_ = r['eur']; same = lambda x: x['eur'] == all_ and (n == 1 or str(n) in x['go'])
            p.reload('results'); x = p.st(); ok(f'{T}: proposte dopo la ricarica', x['v'] == 'results' and same(x) and (x['where'], x['h']) == (r['where'], r['h']), (r, x))
            p.tap('.see'); p.at('seat'); p.settled(); s = p.st(); ok(f'{T}: dalla proposta al posto', same(s), s)
            for k in (1, 2): p.reload('seat'); x = p.st(); ok(f'{T}: posto dopo la ricarica {k}', same(x) and x['hash'] == s['hash'] and x['say'] == s['say'], (s, x))
            p.p.go_back(); p.at('results'); p.settled(); x = p.st(); ok(f'{T}: indietro alle proposte', same(x) and x['where'] == r['where'], x); p.p.go_forward(); p.at('seat'); p.settled(); x = p.st(); ok(f'{T}: avanti al posto', same(x), x)
            p.reload('seat'); p.tap('[data-k=back]'); p.at('results'); p.settled(); x = p.st(); ok(f'{T}: ricarica, poi «Proposte»', same(x) and x['where'] == r['where'], x); p.tap('.see'); p.at('seat'); p.settled()
            q = P(b); q.p.goto(URL + s['hash'], wait_until='commit'); q.at('seat'); q.settled(); one = q.st(); film = q.p.evaluate(f"{D}.film??''"); ok(f'{T}: lo stesso indirizzo, ricevuto da un altro, è un posto solo', one['go'] == 'Scegli il posto' and one['hash'] == s['hash'] and (one['eur'] == all_) == (n == 1) and film == '', one); q.c.close()
            p.tap('.bar .main')
            if n == 1: p.wait("()=>document.querySelector('.bar .main')?.textContent==='Riepilogo'"); p.tap('.bar .main')  # one seat is chosen where it is, a group goes to the summary
            p.at('cart'); p.settled(); x = p.st(); ok(f'{T}: nel riepilogo i posti e il totale della proposta', x['rows'] == n and x['eur'] == all_, x); p.reload('cart'); y = p.st(); ok(f'{T}: riepilogo dopo la ricarica', y['rows'] == n and y['eur'] == all_, y)
            lines = p.p.evaluate("()=>[[...document.querySelectorAll('.stub .pr')].map(e=>e.textContent),document.querySelector('.tot .sum td').textContent]"); ok(f'{T}: somma dei singoli prezzi = totale', round(sum(map(eur, lines[0])), 2) == eur(lines[1]) == eur(all_), lines)
            p.tap('[data-do=toPay]'); p.at('pay'); p.settled(); p.reload('pay'); x = p.st(); ok(f'{T}: conferma dopo la ricarica', x['v'] == 'pay' and x['eur'] == all_, x)
            p.p.go_back(); p.at('cart'); p.p.go_back(); p.at('seat'); p.settled(); x = p.st(); ok(f'{T}: tornando al posto già scelto nessuna seconda proposta', x['go'] == 'Riepilogo', x); ok(f'{T}: nessun errore', not p.err, p.err); p.c.close()
        if 'altro' in PART:
            # what comes back from the browser is never believed
            p = P(b); r = p.start(2); p.tap('.see'); p.at('seat'); p.settled(); s = p.st(); g = p.p.evaluate('()=>history.state.s.g'); ok('nel browser solo nomi di posti, niente prezzi', not re.search(r'€|pric|prezz|tot', p.p.evaluate('()=>JSON.stringify(history.state)'), re.I) and len(g) == 2, g)
            for name, js in (('posti inventati', "{v:1,g:['ZZ','YY']}"), ('un posto che non c’entra', "{v:1,g:[%s,'ZZ']}" % json.dumps(g[0])), ('prezzi scritti a mano', "{v:1,prezzo:1,g:%s.map(k=>({id:k,price:0}))}" % json.dumps(g)), ('dati rotti', "'{{{'")):
                p.p.evaluate('()=>history.replaceState({s:%s},"")' % js); p.reload('seat'); x = p.st(); ok(f'voce alterata ({name}): un posto al suo prezzo', x['go'] == 'Scegli il posto' and eur(x['eur']) * 2 == eur(s['eur']), x)
            other = next(k for k in g if k not in s['hash']); p.p.evaluate('g=>history.replaceState({s:{v:1,g}},"")', g); p.reload('seat'); ok('voce valida: la proposta torna', p.st()['eur'] == s['eur'], p.st())
            p.p.evaluate("k=>localStorage.setItem('iacovone-nx431-demo-sales',JSON.stringify({campionato:{[k]:1}}))", other); p.reload('seat'); x = p.st(); ok('il vicino è stato venduto intanto: si dice, e resta il prezzo di uno', x['go'] == 'Scegli il posto' and eur(x['eur']) * 2 == eur(s['eur']) and 'non è più libero' in x['toast'], x); ok('nessun posto preso da solo', not p.p.evaluate("()=>Object.keys(JSON.parse(localStorage.getItem('iacovone-nx431-cart')).carts).length")); p.c.close()
            # the comparison survives too
            p = P(b); p.start(2); p.tap('.see'); p.at('seat'); p.settled(); p.tap('[data-k=cmp]'); p.tap('[data-k=nr]'); p.p.wait_for_timeout(300); p.tap('[data-k=cmp]'); p.tap('[data-k=tocmp]'); p.at('compare'); a = p.p.inner_text('.cmp'); p.again(); p.at('compare'); p.wait("()=>document.querySelectorAll('.cmp li').length===2"); p.p.wait_for_timeout(300); c = p.p.inner_text('.cmp') if p.p.locator('.cmp').count() else ''; ok('confronto dopo la ricarica: gli stessi due posti', re.findall(r'posto \d+|[\d,]+\s€', a) == re.findall(r'posto \d+|[\d,]+\s€', c) != [], (a, c)); ok('confronto: nessun errore', not p.err, p.err); p.c.close()
            # small phones, with the stadium: every command of a seat in sight, whole and large enough
            SEE = "()=>{const bad=[],P=document.querySelector('#panel-s').getBoundingClientRect(),d=document.querySelector('#dock').getBoundingClientRect();for(const s of ['#view h2','.grade','[data-k=nl]','[data-k=cmp]','[data-k=nr]','.bar .big','.bar .main','[data-k=ci]']){const e=document.querySelector(s);if(!e){if(s!=='[data-k=ci]'||document.documentElement.dataset.stage==='ready')bad.push(s+' manca');continue}const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);if(!e.contains(h)&&!h?.contains(e))bad.push(s+' coperto');if(e.closest('#panel-s')&&(r.bottom>d.top-7||r.top<P.top))bad.push(s+' tagliato, '+Math.round(d.top-r.bottom)+' px');if(e.matches('button')&&(r.height<44||r.width<44))bad.push(s+' piccolo');if(e.matches('button')&&e.scrollWidth>e.clientWidth+1)bad.push(s+' testo fuori')}if(document.documentElement.scrollWidth>innerWidth)bad.push('scorre di lato');return bad}"
            for w, h in ((320, 568), (360, 640), (360, 800), (375, 667), (390, 664), (390, 844), (412, 915)):
                flat = (w, h) not in ((360, 800), (390, 844)); p = P(b, w, h, flat); p.p.goto(URL + s['hash'], wait_until='commit'); p.at('seat'); p.settled()
                if not flat: p.wait(f"()=>{D}.stage!=='loading'&&{D}.stage!=='idle'", 60); p.p.wait_for_timeout(600 * W)
                bad = p.p.evaluate(SEE); ok(f'{w}×{h}: informazioni, accanto, confronto, prezzo e pulsante in vista', not bad, bad); ok(f'{w}×{h}: collegamento a un posto, nessun film', p.p.evaluate(f"!{D}.film&&{D}.show==='ui'")); p.p.screenshot(path=str(OUT / f'{ENGINE}-{w}x{h}.png')); p.c.close()
            p = P(b); p.p.goto(URL, wait_until='commit'); ok('ingresso normale: il film c’è ancora', p.wait(f"()=>{D}.show==='film'", 5)); p.c.close()
        b.close()
except Exception as e: ok('interrotto', False, e)
finally:
    if srv: srv.kill()
(OUT / f'{ENGINE}-{"-".join(PART)}.json').write_text(json.dumps(results, ensure_ascii=False, indent=1)); print(f'{sum(r["ok"] for r in results)}/{len(results)}'); sys.exit(0 if all(r['ok'] for r in results) else 1)

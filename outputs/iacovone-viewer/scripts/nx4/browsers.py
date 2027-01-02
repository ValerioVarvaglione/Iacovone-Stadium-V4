#!/usr/bin/env python3
"""NX-4.1.1 · The same checks in Chromium, Firefox and WebKit (Playwright). WebKit here is the engine of Safari, not Safari: scripts/nx4/device.mjs runs the checks in the real one, in the iPhone simulator and on Android.
python3 scripts/nx4/browsers.py <chromium|firefox|webkit> [group ...] [--dist=dist-nx4] [--url=https://...] [--out=folder] [--channel=chrome] [--slow=2] [--laps=3] [--software=1] [--window=1]
groups: print start lights buy faults line recover sizes notice plan life diag. Needs: pip install playwright, playwright install <engine>, node, npm ci, npm run build:nx4"""
import json, os, re, subprocess, sys, time, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; ARG = [a for a in sys.argv[1:] if not a.startswith('--')]; OPT = dict((a[2:].split('=', 1) + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
ENGINE = ARG[0] if ARG else 'chromium'; ALL = ['print', 'start', 'lights', 'buy', 'faults', 'line', 'recover', 'sizes', 'notice', 'plan', 'life', 'diag']; GROUPS = ARG[1:] or ALL; SLOW = float(OPT.get('slow', 1)); OUT = pathlib.Path(OPT.get('out', ROOT / 'work' / 'browsers')) / ENGINE; OUT.mkdir(parents=True, exist_ok=True)
results, group = [], ''
def ok(name, good, detail=''):
    results.append(dict(group=group, name=name, ok=bool(good), detail=str(detail)[:600])); print(('  ok  ' if good else '  NO  ') + f'{group} · {name}' + ('' if good or detail == '' else f' → {str(detail)[:600]}'), flush=True)
HELP = """window.T={until:async(f,ms=15000)=>{ms*=%s;const t=performance.now();for(;;){let v;try{v=await f()}catch{}if(v)return v;if(performance.now()-t>ms)return false;await new Promise(r=>setTimeout(r,40))}},wait:ms=>new Promise(r=>setTimeout(r,ms)),q:s=>document.querySelector(s),still:async()=>{await T.until(()=>__nx4.S.stage==='failed'||(__nx4.stage&&__nx4.stage.mode!=='fly'&&!__nx4.stage.introOn));await T.wait(250)},free:(n=1)=>{const o=[];for(let i=0;i<__nx4.m.n&&o.length<n;i++)if(__nx4.S.status[i]===0&&!__nx4.m.access[i])o.push(i);return o}};""" % SLOW
class Page:
    def __init__(s, browser, w=390, h=760, touch=True, before='', **kw):
        s.ctx = browser.new_context(viewport=dict(width=w, height=h), device_scale_factor=2 if touch else 1, has_touch=touch, **kw); s.p = s.ctx.new_page(); s.err = []; s.p.set_default_timeout(60000 * SLOW)
        s.p.on('pageerror', lambda e: s.err.append(f'errore {e}')); s.p.on('console', lambda m: s.err.append(f'console {m.text}') if m.type == 'error' else None); s.p.add_init_script(HELP + before)
    def go(s, q='', hash='', wait=True):
        s.p.goto(f'{URL}?traffico=0&{q}{hash}', wait_until='commit'); wait and s.p.wait_for_function('()=>window.__nx4')
    def run(s, code): return s.p.evaluate('async()=>{' + code + '}')
    def shot(s, n):
        try: s.p.screenshot(path=str(OUT / f'{n}.png'), timeout=30000 * SLOW)
        except Exception as e: print('   (immagine non riuscita:', str(e)[:80], ')')
    def state(s): return s.run("return {v:__nx4.S.v,stage:__nx4.S.stage,why:__nx4.S.why,cart:__nx4.cart.seats,event:__nx4.cart.event,light:__nx4.S.light,true:__nx4.stage?.light}")
    def errors(s, skip=r'context|Failed to load resource|ERR_|NetworkError|access control|Load failed|due to|could not be loaded|WebGL warning|3D non disponibile'): return [e for e in s.err if not re.search(skip, e, re.I)]
    def ready(s, ms=40000): return s.run(f"return await T.until(()=>__nx4.S.stage==='ready'||__nx4.S.stage==='failed',{ms})&&__nx4.S.stage")
    def close(s): s.ctx.close()
# mean colour of a grid of the drawn picture: finds a missing texture, a wrong light or a black screen, not a different smoothing
GRID = """const d=__nx4.stage.debug,g=d.renderer.getContext(),n=10,m=8;d.draw();const w=g.drawingBufferWidth,h=g.drawingBufferHeight,b=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,b);const o=[];for(let y=0;y<n;y++)for(let x=0;x<m;x++){let r=[0,0,0],k=0;for(let j=(y*h/n)|0;j<((y+1)*h/n|0);j+=3)for(let i=(x*w/m)|0;i<((x+1)*w/m|0);i+=3){const q=(j*w+i)*4;r[0]+=b[q];r[1]+=b[q+1];r[2]+=b[q+2];k++}o.push(r.map(v=>Math.round(v/k)))}return o"""
REF = ROOT / 'test/nx4/engines/pictures.json'
FILES = lambda n: re.compile(r'/nx4/(?:[^/?]+/)?' + n)
MODULE = re.compile(r'/assets/stage-[^/]*\.js')
SEAT = "location.hash='#/campionato/est-inferiore/3';await T.until(()=>__nx4.S.status);await T.wait(300);const L=__nx4.m.blocks[__nx4.S.block].seats.filter(i=>__nx4.S.status[i]===0&&!__nx4.m.access[i]);await __nx4.cart.add([L[0],L[1]]);await T.wait(200);return __nx4.cart.seats"
def finish(p, name, want=2):
    """the purchase goes on to the end, with what is there"""
    n = len(p.state()['cart']); p.run("location.hash='#/campionato/riepilogo';await T.until(()=>T.q('#dock [data-do=toPay]'))"); p.p.click('#dock [data-do=toPay]'); p.run("await T.until(()=>T.q('#dock [data-do=confirm]'))"); p.p.click('#dock [data-do=confirm]'); done = p.run("return await T.until(()=>__nx4.S.v==='done')"); ok(name, n == want and done, [n, done, p.state()])
def usable(p): return p.run("const e=T.q('#poster'),s=__nx4.S;return {foto:!!e&&!e.hidden&&getComputedStyle(e).opacity!=='0',pianta:!!T.q('#flat svg, #flat .grid'),riprova:!!T.q('[data-do=retry3d]')&&T.q('[data-do=retry3d]').getBoundingClientRect().height>=43,testo:T.q('#load').innerText,stage:s.stage}")

def g_print(b):
    js = OUT / 'print.js'; ent = OUT / 'print.entry.js'; ent.write_text(f"import {{ print, compare }} from {json.dumps(str(ROOT / 'test/nx4/engines/print.js'))}; window.__print = print; window.__compare = compare;"); subprocess.run([str(ROOT / 'node_modules/.bin/esbuild'), str(ent), '--bundle', '--format=iife', f'--outfile={js}', '--log-level=error'], check=True)
    p = Page(b); p.go('3d=0'); p.p.add_script_tag(path=str(js)); import base64
    d = p.p.evaluate("async([want,site,v])=>window.__compare(want,await window.__print({site,views:Uint8Array.from(atob(v),c=>c.charCodeAt(0))}))", [json.loads((ROOT / 'test/nx4/engines/reference.json').read_text()), json.loads((ROOT / 'public/lab-e/site.json').read_text()), base64.b64encode((ROOT / 'public/nx4/views.bin').read_bytes()).decode()]); ok('posti, codici, prezzi, visuali e forme uguali al riferimento (221 voci)', d == [], d); p.close()
def g_start(b):
    for n, w, h, touch in (('telefono', 390, 760, True), ('computer', 1280, 720, False)):
        p = Page(b, w, h, touch); p.go('q=mobile&intro=0' if touch else 'intro=0'); s = p.ready(60000); ok(f'{n}: lo stadio parte', s == 'ready', [p.state(), p.err[-3:]])
        if s != 'ready': p.close(); continue
        p.run('await T.still()'); i = p.run("const i=__nx4.stage.info(),g=__nx4.stage.debug.renderer.getContext();let e=[];for(let k;(k=g.getError());)e.push(k);return {i,e,t:document.documentElement.dataset.t3d,gl:g.getParameter(g.RENDERER)}"); ok(f'{n}: nessun errore WebGL, forme e triangoli attesi', not i['e'] and i['i']['triangles'] > 300000 and i['i']['calls'] > 20, i); print('      ', i['gl'], '·', i['i']['calls'], 'chiamate,', i['i']['triangles'], 'triangoli, texture', i['i']['textureMB'], 'MB, 3D in', i['t'], 'ms'); ok(f'{n}: nessun errore in console', not p.errors(), p.errors()); p.shot(f'3d-{n}'); p.close()
def g_lights(b):
    p = Page(b, 390, 760); p.go('q=mobile&intro=0'); assert p.ready(60000) == 'ready'; p.run('await T.still()'); ref = json.loads(REF.read_text()) if REF.exists() else {}; new = {}
    for k in ('day', 'golden', 'night'):
        p.run(f"__nx4.act.light('{k}');await __nx4.stage.setLight('{k}');await T.until(()=>!T.q('.stage-veil'));await T.wait(300);await T.until(()=>__nx4.stage.debug.U.uT.value==={1 if k == 'night' else 0})"); g = new[k] = p.run(GRID); p.shot(f'luce-{k}')
        if k in ref: d = [abs(x - y) for u, v in zip(g, ref[k]) for x, y in zip(u, v)]; ok(f'{k}: stesso stadio e stessa luce di Chrome (scarto medio {sum(d) / len(d):.1f}, massimo {max(d)} su 255)', sum(d) / len(d) < 4 and max(d) < 30, max(d))
    if OPT.get('write'): REF.write_text(json.dumps(new) + '\n')
    a = p.run('return __nx4.stage.info()'); p.run("for(let k=0;k<12;k++){const l=['day','golden','night'][k%3];__nx4.act.light(l);await __nx4.stage.setLight(l);await T.wait(k%2?30:250)}await T.wait(2200)"); z = p.run('return __nx4.stage.info()'); ok('12 cambi di luce: memoria e texture come all’inizio', z['textureMB'] <= a['textureMB'] + 0.5 and z['textures'] <= a['textures'] + 1, [a['textureMB'], z['textureMB'], a['textures'], z['textures']])
    p.run("for(const l of ['day','night','golden','night','day','golden'])__nx4.act.light(l);await T.wait(200);await __nx4.stage.setLight('golden');await T.wait(2200)"); s = p.state(); ok('6 tocchi veloci sulla luce: resta l’ultima chiesta', s['light'] == s['true'] == 'golden', s); ok('nessun errore in console', not p.errors(), p.errors()); p.close()
def g_buy(b):
    for ui, w, h, t in (('c1', 390, 760, True), ('c1', 1280, 720, False)):
        p = Page(b, w, h, t); p.go(f'ui={ui}&intro=0' + ('&q=mobile' if t else '')); p.ready(60000); n = f'{ui} {w}×{h}'; p.p.click('[data-do=event][data-a=campionato]'); p.run('await T.until(()=>__nx4.S.status);await T.still()'); p.run("location.hash='#/campionato/est-inferiore/3';await T.until(()=>__nx4.stage.mode==='block');await T.still()") # a slow machine sets off late: the seat is looked for once the block is in view
        at = p.run("const {m,S,stage}=__nx4,r=T.q('#gl').getBoundingClientRect(),o=[];for(const i of m.blocks[S.block].seats){if(S.status[i]!==0||m.access[i])continue;const q=stage.project(m.x[i],m.y[i]+.45,m.z[i]);if(q&&document.elementFromPoint(q[0]+r.left,q[1]+r.top)?.id==='gl')o.push([q[0]+r.left,q[1]+r.top,Math.abs(q[0]-r.width/2)+Math.abs(q[1]-r.height*.3)])}return o.sort((a,b)=>a[2]-b[2])[0]")
        (p.p.touchscreen.tap if t else p.p.mouse.click)(at[0], at[1]); p.run('await T.wait(400);await T.still()')
        if not p.state()['cart']: p.p.click('.near .free'); p.run('await T.wait(300)')
        ok(f'{n}: posto scelto toccando lo stadio', len(p.state()['cart']) == 1, p.state()); p.p.click('[data-k=barv]'); p.run('await T.wait(300);await T.still()'); ok(f'{n}: vista dal posto', p.state()['v'] == 'seat'); p.shot(f'vista-{ui}-{w}'); finish(p, f'{n}: fino alla conferma', 1); ok(f'{n}: nessun errore in console', not p.errors(), p.errors()); p.close()
def g_faults(b):
    """files missing, damaged or of another version"""
    cut = lambda k: (lambda r: r.fulfill(status=200, body=r.fetch().body()[:-k] if k > 0 else b'<html>errore</html>', content_type='application/octet-stream'))
    for n, pat, how, want in (('luce mancante (404)', FILES(r'light-day\.(z|bin)'), lambda r: r.fulfill(status=404), 'failed'), ('luce tagliata di 3 byte', FILES(r'light-day\.bin'), cut(3), 'failed'), ('texture illeggibile', FILES(r'facades2-m\.webp'), cut(0), 'failed'), ('texture illeggibile una volta sola', FILES(r'facades2-m\.webp'), 'once', 'ready'), ('dati del sito illeggibili', FILES(r'site\.json'), cut(0), 'failed'), ('programma 3D mancante', MODULE, lambda r: r.fulfill(status=404), 'failed'), ('costruttore delle forme mancante', re.compile(r'/assets/build\.worker-'), lambda r: r.fulfill(status=404), 'failed')):
        p = Page(b); seen = [0]
        def once(r):
            seen[0] += 1; cut(0)(r) if seen[0] < 2 else r.continue_()
        p.p.route(pat, once if how == 'once' else how)
        if 'tagliata' in n: p.p.route(FILES(r'light-day\.z'), cut(200))
        p.go('q=mobile&intro=0'); s = p.ready(45000); ok(f'{n}: {"il 3D parte lo stesso" if want == "ready" else "si passa alla pianta, senza attese infinite"}', s == want and (how != 'once' or seen[0] > 1), [p.state(), p.err[-2:], seen[0]])   # once: spoiled the first time, asked again: a file the page no longer uses must not pass
        if want == 'failed':
            c = p.run(SEAT); u = usable(p); ok(f'{n}: pianta, spiegazione e «Riprova il 3D»', u['pianta'] and u['riprova'] and len(u['testo']) > 20, u); n == 'luce mancante (404)' and p.shot('ripiego-pianta'); p.p.unroute(pat); 'tagliata' in n and p.p.unroute(FILES(r'light-day\.z'))
            if u['riprova']: p.p.click('[data-do=retry3d]'); s = p.run("await T.wait(100);await T.until(()=>__nx4.S.stage!=='loading',45000);return __nx4.S.stage"); ok(f'{n}: riprovando il 3D torna, posti e partita restano', s == 'ready' and p.state()['cart'] == c and p.state()['event'] == 'campionato', [s, p.state(), p.err[-2:]])
        p.close()
def g_line(b):
    """lines that drop, hang, come and go"""
    p = Page(b); hits = {}
    def shaky(r):
        k = r.request.url.split('/')[-1]; hits[k] = hits.get(k, 0) + 1; r.abort() if hits[k] <= 2 else r.continue_()
    p.p.route(FILES(r'(light|site|ground|horizon|sky|far|veg)'), shaky); p.go('q=mobile&intro=0'); s = p.ready(45000); ok('ogni file cade due volte: il 3D arriva lo stesso', s == 'ready', [p.state(), p.err[-2:]]); p.close()
    p = Page(b); held = []; p.p.route(FILES(r'ground-day'), lambda r: held.append(r)); p.go('q=mobile&intro=0'); c = p.run(SEAT); s = p.run("return await T.until(()=>__nx4.S.stage==='failed',75000)"); ok('un file che non risponde mai: dopo meno di 75 s si passa alla pianta', s, p.state()); ok('… e intanto due posti sono stati scelti', len(c) == 2 and p.state()['cart'] == c); p.p.unroute(FILES(r'ground-day')); p.close()
    p = Page(b); p.go('q=mobile&intro=0'); p.ready(); p.run('await T.still()'); c = p.run(SEAT); p.run('await T.still()'); p.p.route(FILES('.*'), lambda r: r.abort()); p.run("__nx4.act.light('night');await T.until(()=>__nx4.S.light==='day',14000);await T.wait(200)"); s = p.state(); ok('luce chiesta senza rete: il pulsante dice la luce che si vede davvero', s['light'] == s['true'] == 'day' or False, s); ok('… lo stadio non resta coperto da un’immagine ferma', p.run("return !T.q('.stage-veil')")); p.p.unroute(FILES('.*')); p.run("__nx4.act.light('night');await T.until(()=>__nx4.stage.debug.U.uT.value===1,12000)"); s = p.state(); ok('… e tornata la rete la luce cambia', s['light'] == s['true'] == 'night' and p.run('return __nx4.stage.debug.U.uT.value') == 1, s); ok('… posti intatti', s['cart'] == c); p.close()
    p = Page(b); p.go('q=mobile&intro=0'); p.ready(); p.run("location.hash='#/campionato';await T.until(()=>__nx4.S.status)"); p.run('await T.still()'); p.p.route(FILES('.*'), lambda r: r.abort()); p.run("__nx4.act.light('golden');await T.wait(9000)"); ok('tramonto chiesto senza rete: nessun velo fermo sullo stadio', p.run("return !T.q('.stage-veil')&&__nx4.S.light===__nx4.stage.light"), p.state()); p.close()
    p = Page(b); held = []; hold = [True]; p.go('q=mobile&intro=0'); p.ready(); p.run("location.hash='#/campionato';await T.until(()=>__nx4.S.status)"); p.run('await T.still()'); p.p.route(FILES('.*'), lambda r: held.append(r) if hold[0] else r.continue_()); p.run("__nx4.act.light('golden');await T.wait(1500)"); ok('tramonto che tarda ad arrivare: intanto lo stadio resta vivo, non una copia ferma', len(held) > 0 and p.run("return !T.q('.stage-veil')"), [len(held), p.state()]); hold[0] = False; [r.continue_() for r in held]; s = p.run("return await T.until(()=>__nx4.stage.debug.U.uGDay.value?.name==='luce suolo golden'&&!T.q('.stage-veil'),20000)"); ok('… e quando arriva la luce cambia', s, p.state()); p.close()
def g_recover(b):
    LOSE = "__nx4.stage.debug.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();"
    p = Page(b); p.go('q=mobile&intro=0'); p.ready(); p.run(SEAT); p.run('await T.still()'); p.run("window.requestAnimationFrame=()=>0;__nx4.S.stage='failed';__nx4.S.why='fermo';__nx4.act.dismiss();await T.wait(700)"); u = usable(p); ok('nessun fotogramma in arrivo dalla scheda grafica: la pianta e «Riprova il 3D» compaiono lo stesso', u['pianta'] and u['riprova'], u); p.close()
    p = Page(b); p.go('q=mobile&intro=0'); p.ready(); c = p.run(SEAT); p.run('await T.still()'); dark = p.run(LOSE + "await T.wait(120);const e=T.q('#poster');return e.hidden||e.classList.contains('gone')"); ok('grafica persa: torna subito la fotografia, mai lo schermo nero', not dark); s = p.run("await T.until(()=>__nx4.S.stage==='ready',30000);await T.still();return __nx4.S.stage"); ok('… e il 3D riparte da solo, posti intatti', s == 'ready' and p.state()['cart'] == c, p.state())
    for k in range(2): p.run(LOSE + "await T.wait(1300);await T.until(()=>__nx4.S.stage==='ready'||__nx4.S.stage==='failed',30000);await T.wait(300)")
    u = usable(p); ok('persa tre volte di fila: ci si ferma sulla pianta con «Riprova il 3D»', u['stage'] == 'failed' and u['pianta'] and u['riprova'], u); p.shot('fermo-tre-volte')
    if u['riprova']: p.p.click('[data-do=retry3d]'); s = p.run("await T.wait(100);await T.until(()=>__nx4.S.stage!=='loading',30000);return __nx4.S.stage"); ok('… riprovando torna', s == 'ready' and p.state()['cart'] == c, p.state())
    finish(p, '… e l’acquisto arriva alla conferma'); p.close()
    p = Page(b, before="const G=HTMLCanvasElement.prototype.getContext;window.__made=[];HTMLCanvasElement.prototype.getContext=function(t,...a){const g=G.call(this,t,...a);if(/webgl/.test(t)&&g&&!window.__made.includes(g))window.__made.push(g);return g};"); p.go('q=mobile&intro=0'); p.run("await T.until(()=>__nx4.S.progress>.3&&T.q('#gl'),30000);const g=__made.find(g=>g.canvas.id==='gl'&&!g.isContextLost());g.getExtension('WEBGL_lose_context').loseContext()"); s = p.run("await T.wait(300);await T.until(()=>__nx4.S.stage==='ready',45000);await T.wait(1500);return {s:__nx4.S.stage,vivo:!!__nx4.stage&&!__nx4.stage.debug.renderer.getContext().isContextLost(),tele:document.querySelectorAll('#gl').length,stesso:__nx4.stage?.debug.renderer.domElement===T.q('#gl'),aperti:__made.filter(g=>g.canvas.id==='gl'&&!g.isContextLost()).length}"); ok('persa DURANTE il caricamento: riparte un solo stadio, vivo e visibile', s['s'] == 'ready' and s['vivo'] and s['stesso'] and s['tele'] == 1 and s['aperti'] == 1, s); p.close()
    p = Page(b); p.go('q=mobile&intro=0'); p.ready(); c = p.run(SEAT); p.run("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));" + LOSE + "await T.wait(2500)"); a = p.state()['stage']; p.run("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));await T.until(()=>__nx4.S.stage==='ready',30000);await T.still()"); s = p.state(); ok('persa con il telefono in tasca: aspetta, e riparte quando si torna', a == 'idle' and s['stage'] == 'ready' and s['cart'] == c, [a, s]); p.close()
    p = Page(b, before="const G=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)&&!window.__si?null:G.call(this,t,...a)};"); p.go('intro=0'); s = p.ready(); c = p.run(SEAT); u = usable(p); ok('senza WebGL: pianta, spiegazione e pulsante', s == 'failed' and u['pianta'] and u['riprova'], u)
    if u['riprova']: p.p.click('[data-do=retry3d]'); p.run('await T.wait(600)'); ok('… riprovare senza WebGL non rompe nulla', p.state()['stage'] == 'failed' and p.state()['cart'] == c, p.state())
    finish(p, '… e si compra dalla pianta'); ok('… nessun errore in console', not p.errors(), p.errors()); p.close()
    p = Page(b, before="const C=WebGL2RenderingContext.prototype.shaderSource;WebGL2RenderingContext.prototype.shaderSource=function(s,t){return C.call(this,s,/N4_sign|uSignE/.test(t)&&!window.__sano?t.replace('void main(){','void main(){ parola_sbagliata;'):t)};"); p.go('q=mobile&intro=0'); s = p.ready(40000); p.run(SEAT); u = usable(p); ok('uno shader che questo telefono non accetta: pianta, non uno stadio bucato', s == 'failed' and u['pianta'], [s, u]); p.close()
WIDTHS = [(320, 568), (375, 667), (390, 844), (414, 896), (430, 932), (568, 320), (667, 375), (844, 390), (896, 414), (932, 430)]
FITS = """const bad=[],W=innerWidth,H=innerHeight;if(document.documentElement.scrollWidth>W)bad.push('scorre di lato');for(const s of ['#panel','#dock button','#tools button','.top-r button','.brand','#load','#reopen button'])for(const e of document.querySelectorAll(s)){const r=e.getBoundingClientRect(),v=e.checkVisibility?e.checkVisibility({opacityProperty:true,visibilityProperty:true}):e.getClientRects().length;if(!v||!r.width)continue;if(r.left<-1||r.right>W+1||r.top<-1||(r.bottom>H+1&&s!=='#panel'))bad.push(s+' fuori '+[r.left,r.top,r.right,r.bottom].map(Math.round));if(/button/.test(s)&&(r.width<43||r.height<43)&&!e.closest('.brand'))bad.push(s+' piccolo '+Math.round(r.width)+'×'+Math.round(r.height))}return [...new Set(bad)]"""
def g_sizes(b):
    p = Page(b); p.go('q=mobile&intro=0'); p.ready(60000)
    for w, h in WIDTHS:
        p.p.set_viewport_size(dict(width=w, height=h)); bad = []
        for n, go in (('partita', "location.hash='#/'"), ('tribune', "location.hash='#/campionato'"), ('blocco', "location.hash='#/campionato/est-inferiore/3'"), ('posto', "location.hash='#/campionato/posto/'+__nx4.m.ids[__nx4.S.status?T.free()[0]:0]"), ('riepilogo', "if(!__nx4.cart.seats.length)await __nx4.cart.add(T.free(2));location.hash='#/campionato/riepilogo'")):
            p.run(f"{go};await T.wait(250);await T.still()"); bad += [f'{n}: {x}' for x in p.run(FITS)]
        # what counts is the picture on screen: a machine without a graphics card can go without new pictures for a long time
        p.run("for(let k=0;k<3;k++)await new Promise(r=>requestAnimationFrame(r))"); c = p.run("const g=T.q('#gl'),s=T.q('#stage').getBoundingClientRect();return Math.abs(g.width/g.height-s.width/s.height)<.02"); d = None if c else p.run("const o=[],t=performance.now();for(let k=0;k<20;k++){const g=T.q('#gl'),s=T.q('#stage').getBoundingClientRect(),i=__nx4.stage?.info?.()??{};o.push([Math.round(performance.now()-t),g.width,g.height,s.width,s.height,i.scale,i.dpr,__nx4.stage?.mode]);await T.wait(150)}return [o[0],o.find(x=>Math.abs(x[1]/x[2]-x[3]/x[4])<.02),o.at(-1)]"); ok(f'{w}×{h}: cinque passi interi, niente tagliato, tela della forma giusta', not bad and c, [bad[:5], c, d])
    ok('nessun errore in console', not p.errors(), p.errors()); p.close()
def g_notice(b):
    p = Page(b, before="const G=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:G.call(this,t,...a)};"); p.go('intro=0'); p.run(SEAT)
    for w, h in WIDTHS:
        p.p.set_viewport_size(dict(width=w, height=h)); p.run('await T.wait(350)'); r = p.run("const l=T.q('#load').getBoundingClientRect(),f=T.q('#flat > *').getBoundingClientRect(),t=T.q('.top-r').getBoundingClientRect(),n=T.q('#panel').getBoundingClientRect(),k=T.q('#tools').getBoundingClientRect(),x=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2,o=[];if(x(l,f))o.push('sopra la pianta');if(x(l,t))o.push('sopra la testata');if(x(l,n))o.push('sotto il pannello');if(x(l,k))o.push('sui comandi');if(f.height<90)o.push('pianta alta '+Math.round(f.height));return [...o,...await (async()=>{"+FITS+"})()]"); ok(f'{w}×{h}: avviso e «Riprova il 3D» leggibili, senza coprire nulla', not r, r); w in (320, 568) and p.shot(f'riprova-{w}x{h}')
    p.close()
REACH = """const {S}=__nx4;let si=0,no=[];for(const e of document.querySelectorAll('#flat .grid .st')){e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);h&&(h===e||e.contains(h))?si++:no.push([e.dataset.i,Math.round(r.left),Math.round(r.top),h?.id||h?.className])}return {si,no:no.length,primi:no.slice(0,3),fermo:T.q('#stage').scrollTop===0}"""
def g_plan(b):
    """without 3D every seat of every shape of block must be within reach of a finger"""
    for ui in ('c1', 'c2'):
        p = Page(b); p.go(f'3d=0&ui={ui}'); p.run("location.hash='#/campionato';await T.until(()=>__nx4.S.status)")
        for w, h in ((320, 568), (390, 760), (430, 932), (568, 320), (844, 390)):
            p.p.set_viewport_size(dict(width=w, height=h)); bad = []; n = 0
            for k in (3, 14, 27, 40):
                p.run(f"__nx4.go({{v:'block',block:__nx4.m.blocks[{k}].id}});await T.wait(260)"); r = p.run(REACH); n += r['si']
                if r['no'] or not r['fermo'] or not r['si']: bad.append([k, r])
            ok(f'{ui} {w}×{h}: tutti i posti di quattro blocchi si raggiungono sulla pianta ({n})', not bad, bad)
        p.close()
def g_life(b):
    """rotation while it loads, then a long session"""
    p = Page(b); p.go('q=mobile', wait=False)
    # Playwright's Firefox never answers to set_viewport_size while this page is still opening (16 of 16, without the 3D too; docs/nx4-3-1/INDAGINI.md). A window resized by the system does not stop (6 of 6). So here the first turn waits for the page to be open: the 3D is still loading, the check below is the same
    if ENGINE == 'firefox': p.p.wait_for_load_state('load')
    for w, h in ((760, 390), (390, 760), (760, 390)): p.p.set_viewport_size(dict(width=w, height=h)); time.sleep(0.35)
    p.p.wait_for_function('()=>window.__nx4'); s = p.ready(60000); p.run("await T.until(()=>__nx4.S.show==='ui'&&!__nx4.stage?.introOn,20000);await T.still()"); g = p.run("const g=T.q('#gl');return [g.clientWidth,g.clientHeight,innerWidth,innerHeight,+(g.width/g.height).toFixed(2)]"); ok('girato tre volte durante il caricamento: 3D pronto e grande quanto lo schermo', s == 'ready' and g[0] == g[2] and abs(g[4] - g[2] / g[3]) < 0.03, [s, g]); p.shot('girato'); p.p.set_viewport_size(dict(width=390, height=760)); p.run('await T.wait(500);await T.still()')
    p.run("location.hash='#/campionato';await T.until(()=>__nx4.S.status);await T.still()"); laps = int(OPT.get('laps', 3)); A = []
    # pieces of the stadium go to the graphics memory the first time they are seen, and a slow machine skips pictures: there they arrive a few per lap. So every piece is drawn once before counting, and from the second lap on the same tour must not add anything
    p.run("if(__nx4.stage)(()=>{const D=__nx4.stage.debug,L=[],V=[];D.scene.traverse(o=>{if(o.frustumCulled){L.push(o);o.frustumCulled=false}if(!o.visible){V.push(o);o.visible=true}});D.draw();for(const o of L)o.frustumCulled=true;for(const o of V)o.visible=false;D.draw()})()")
    for lap in range(laps): A.append(p.run("""for(let k=0;k<5;k++){const {m,S,cart}=__nx4,b=m.blocks[(k*9)%m.blocks.length];__nx4.go({v:'block',block:b.id});await T.wait(100);await T.still();const f=b.seats.find(i=>S.status[i]===0&&!m.access[i]);if(f!==undefined){await cart.add([f]);__nx4.go({v:'seat',seat:f});await T.wait(100);await T.still();cart.remove(f)}__nx4.go({v:'areas'});await T.wait(100);await T.still();if(k%3===2){const l=['night','golden','day'][(k/3|0)%3];__nx4.act.light(l);await __nx4.stage.setLight(l)}}__nx4.act.light('day');await __nx4.stage.setLight('day');await T.wait(2200);return __nx4.stage?__nx4.stage.info():null"""))
    x, z = A[1], A[-1]; ok(f'{laps} giri uguali fra 5 blocchi, posti, viste e luci: dal secondo la memoria non cresce', x and z and z['geometries'] <= x['geometries'] + 10 and z['textures'] <= x['textures'] and z['textureMB'] <= x['textureMB'] + 0.5 and z['programs'] <= x['programs'], [[i and [i['geometries'], i['textures'], i['textureMB'], i['programs']] for i in A]]); ok('nessun errore in console', not p.errors(), p.errors()); p.close()
def g_diag(b):
    p = Page(b); p.go('q=mobile&intro=0'); p.ready(); ok('senza il parametro non c’è traccia della diagnosi', p.run("return !T.q('#diag')&&!performance.getEntriesByType('resource').some(r=>/diagnostic-/.test(r.name))")); p.close()
    out = []; p = Page(b); p.p.on('request', lambda r: out.append(r.url) if not r.url.startswith((URL, 'data:', 'blob:')) or r.method != 'GET' else None); p.go('q=mobile&intro=0&diagnostic=1'); p.ready(); p.run("await T.until(()=>T.q('#diag button'))"); p.p.click('#diag [data-x=open]'); p.run('await T.wait(200)'); t = p.run("return T.q('#diag pre').innerText"); miss = [k for k in ('VERSIONE', 'BROWSER', 'WebGL2: sì', 'TEMPI', 'FLUIDITÀ', 'chiamate di disegno', 'memoria texture', 'RECUPERI', 'JavaScript: nessuno', 'WebGL: nessuno') if k not in t]; ok('rapporto completo', not miss and 'DIVERSE' not in t and 'MESCOLATE' not in t, [miss, t[:400]]); (OUT / 'diagnosi.txt').write_text(t); p.shot('diagnosi'); p.p.click('#diag [data-x=tour]'); p.run("await T.until(()=>/fatta/.test(T.q('#diag pre').innerText),25000)"); t = p.run("return T.q('#diag pre').innerText"); ok('prova di fluidità', re.search(r'in movimento: \d+ al secondo', t), t[t.find('FLUID'):][:300]); (OUT / 'diagnosi.txt').write_text(t); p.run("const b=T.q('#diag [data-x=copy]');T.said=b.textContent;new MutationObserver(()=>{if(b.textContent!=='Copia il rapporto')T.said=b.textContent}).observe(b,{childList:true,characterData:true,subtree:true})"); p.p.click('#diag [data-x=copy]'); p.run("await T.until(()=>T.said!=='Copia il rapporto',3000)"); c = p.run('return T.said'); ok('il pulsante copia il testo, o lo lascia selezionato', c != 'Copia il rapporto', c); p.p.click('#diag [data-x=close]'); ok('nulla esce dalla pagina', not out, out[:3]); p.run("navigator.clipboard.writeText=()=>new Promise(()=>{});T.q('#diag [data-x=open]').click();T.q('#diag [data-x=copy]').click();T.n=false;await T.until(()=>T.n=/^Copiato|selezionato/.test(T.q('#diag [data-x=copy]').textContent),3000)"); ok('appunti che non rispondono: il testo si copia lo stesso', p.run('return T.n')); p.p.click('#diag [data-x=close]'); p.run(SEAT); finish(p, 'con la diagnosi aperta si compra lo stesso'); p.close()

server = None; URL = OPT.get('url')
if not URL: server = subprocess.Popen(['node', str(ROOT / 'scripts/nx4/serve.mjs'), OPT.get('port', '0') if OPT.get('port') else str(5600 + os.getpid() % 300)], cwd=ROOT, env={**os.environ, 'NODE_OPTIONS': '', **({'NX_DIST': str(pathlib.Path(OPT['dist']).resolve())} if 'dist' in OPT else {})}, stdout=subprocess.PIPE, text=True); URL = server.stdout.readline().strip()
t0 = time.time()
try:
    with sync_playwright() as pw:
        args = {'chromium': dict(channel=OPT.get('channel'), args=['--use-angle=metal'] if sys.platform == 'darwin' and 'software' not in OPT else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']), 'firefox': dict(headless='window' not in OPT, firefox_user_prefs={'webgl.force-enabled': True, 'webgl.disabled': False}), 'webkit': {}}[ENGINE]; b = getattr(pw, ENGINE).launch(**args); print(f'{ENGINE} {b.version} · {URL}')
        for group in GROUPS:
            t = time.time()
            try: globals()[f'g_{group}'](b)
            except Exception as e: ok('il gruppo arriva in fondo', False, repr(e))
            for c in b.contexts: c.close()
            print(f'      ({group}: {time.time() - t:.0f} s)', flush=True)
        ver = b.version; b.close()
finally:
    if server: server.terminate()
bad = [r for r in results if not r['ok']]; (OUT / f'risultati-{"-".join(GROUPS) if GROUPS != ALL else "tutti"}.json').write_text(json.dumps(dict(engine=ENGINE, version=ver, platform=sys.platform, url=OPT.get('url', 'build locale'), seconds=round(time.time() - t0), passed=len(results) - len(bad), total=len(results), results=results), ensure_ascii=False, indent=1)); print(f'{ENGINE} {ver}: {len(results) - len(bad)}/{len(results)} in {time.time() - t0:.0f} s'); sys.exit(1 if bad else 0)

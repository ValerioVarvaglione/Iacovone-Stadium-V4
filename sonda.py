import http.server, threading, os
from playwright.sync_api import sync_playwright
PAGE = b"""<!doctype html><script>var L=window.L=[];function T(n){var e=performance.getEntriesByType('navigation')[0];L.push([n,JSON.stringify(history.state),e&&e.type,performance.navigation.type,sessionStorage.getItem('k'),location.hash,history.length])}T('testa')</script><body>x<script>T('corpo');addEventListener('DOMContentLoaded',()=>T('pronta'));addEventListener('load',()=>{T('caricata');setTimeout(()=>T('poi'),300)})</script>"""
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s): s.send_response(200); s.send_header('content-type', 'text/html'); s.send_header('cache-control', 'max-age=600'); s.end_headers(); s.wfile.write(PAGE)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8123), H); threading.Thread(target=srv.serve_forever, daemon=True).start(); U = 'http://127.0.0.1:8123/a/'
with sync_playwright() as pw:
    b = pw.firefox.launch(); print(b.version)
    for name, first, how in [('push stesso indirizzo, reload di Playwright', "location.hash='#/c';setTimeout(()=>{history.pushState({r:1},'','#/c');history.replaceState({r:2},'')},100)", 'pw'), ('push, location.reload()', "location.hash='#/c';setTimeout(()=>{history.pushState({r:1},'','#/c');history.replaceState({r:2},'')},100)", 'js'), ('solo replace, reload di Playwright', "location.hash='#/c';setTimeout(()=>history.replaceState({r:2},''),100)", 'pw'), ('solo replace, location.reload()', "location.hash='#/c';setTimeout(()=>history.replaceState({r:2},''),100)", 'js'), ('senza #, location.reload()', "history.replaceState({r:2},'')", 'js'), ('tasto F5', "location.hash='#/c';setTimeout(()=>{history.pushState({r:1},'','#/c');history.replaceState({r:2},'')},100)", 'f5')]:
        p = b.new_context().new_page(); p.goto(U); p.wait_for_timeout(600); p.evaluate("sessionStorage.setItem('k','v')"); p.evaluate(first); p.wait_for_timeout(500); print('==', name, '| prima:', p.evaluate("JSON.stringify(history.state)+' '+history.length"))
        if how == 'pw': p.reload()
        elif how == 'js': p.evaluate("setTimeout(()=>location.reload(),50)")
        else: p.keyboard.press('F5')
        p.wait_for_timeout(1500)
        for r in p.evaluate('L'): print('   ', r)
        p.close()

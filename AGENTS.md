# AGENTS.md — Stadio Iacovone (viewer 3D)

Per qualunque agente di programmazione (Claude Code, Codex, ecc.). Versione breve di `CLAUDE.md`, che resta la guida completa; leggere anche `HANDOVER.md` (stato e ripresa), `PROGRESS.md` (cronologia) e `ROADMAP.md` (V10).

## Progetto
Viewer web Three.js (0.181.2, Vite 7) dello stadio Iacovone di Taranto: scelta di settore, anello, area e posto, anteprima immersiva. Codice in `outputs/iacovone-viewer/`, sorgente Blender in `outputs/v4-blender-source/`, documenti e prove in `docs/`. UI in italiano. Pubblicato su GitHub Pages: https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/

## Prima di cambiare qualcosa
```bash
cd outputs/iacovone-viewer && npm install && npm test        # 153/153
python3 start_viewer_v9.py                                    # http://127.0.0.1:8767/
```
Leggere `docs/V9_ADVANCED_GRAPHICS_REPORT.md` e `docs/V9_INTEGRATION_AND_DEPLOY.md`.

## Vincoli
- V10 (in corso, non pubblicata): `docs/v10/`; reference reali solo in `private/` (mai in git, mai a servizi esterni, filigrane non rimosse, colori del video da drone NON affidabili); campioni in attesa di approvazione visiva: non estenderli al resto del modello.
- Non modificare GLB/Blender senza richiesta esplicita; un solo GLB in produzione (`iacovone-v4-professional-web.glb`, budget 9.437.184 B).
- Produzione solo WebGL2/Three: niente WebGPU, Babylon, KTX2 nel bundle; il laboratorio (`lab/`) è isolato.
- Stemma ufficiale: file in `private/` (gitignored) e nel solo ramo `gh-pages`. Online è pubblicato per decisione esplicita del proprietario (2026-12-05, nessuna autorizzazione scritta del club); build predefinita = scudo neutro, `--with-crest` = stemma. Non cambiare senza richiesta esplicita.
- Orientamento nord = +x, est = +z; non invertire lo stadio. Id dei posti e picking intatti.
- Render a richiesta (0 frame a camera ferma), nessuna rotazione automatica dopo l'intro.
- Numeri sempre VERIFICATI (script + JSON in `docs/`) o dichiarati STIMATI. «Mobile» = emulazione su GPU M1; nessuna misura su telefono reale.
- Non indebolire i test; non committare `.DS_Store`, `private/`, catture di terzi; mai stash/reset/cambio ramo nella cartella condivisa; deploy `gh-pages` solo con worktree separato e richiesta esplicita.
- Commit in inglese; con Claude: trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Verifiche standard prima di consegnare
`npm test` · `npm run build` · `node scripts/v9/build-pages.mjs dist-pages && node scripts/v9/audit-dist.mjs dist-pages ../../docs/v9/dist-audit.json` (`ok: true`) · prova nel browser (hero, intro, selezione settore → area → posti → anteprima, notte) con gli script `scripts/v9/*` (richiedono `node --experimental-websocket` e Google Chrome).

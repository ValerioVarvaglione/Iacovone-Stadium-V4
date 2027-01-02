# NX-4.5 · Rilascio ufficiale: pronto, non eseguito

La pagina ufficiale resta la NX-4.3.1 finché il rilascio non viene approvato.

## Prima
- Sorgente: ramo `release/nx4-5` (in locale `experiment/nx4-5-commercial`), tag `nx4-5-rc2`. `nx4-5-rc1` è la candidata prima delle ultime correzioni (`CORREZIONI-FINALI.md`).
- Versione stabile da ritrovare: ramo `gh-pages`, tag `site-prima-di-nx4-5`, già creato e caricato il 2 gennaio 2027. Comprende la pagina ufficiale NX-4.3.1, commit sorgente `5132475`.
- Build: `node scripts/nx45/rilascio.mjs <cartella>` da `outputs/iacovone-viewer`, con la copia di lavoro pulita. Costruisce due volte, confronta le due copie e si ferma se trova codice di laboratorio, file non previsti o dati riservati. Scrive anche le impronte di tutti i file.
- Il sito con la rc.2 al posto della pagina ufficiale è già pronto nel ramo `pages/nx4-5` (2496d46), caricato e non online: GitHub Pages pubblica solo `gh-pages`.

## Rilascio
1. Nella cartella del ramo `gh-pages`, aggiornata: controllare che la radice sia ancora quella del tag, con `git diff --stat site-prima-di-nx4-5 -- . ':!laboratorio-nx4-5'` (non deve uscire nulla). In `src/nx4/version.js` togliere `-rc.2`, commit, e solo dopo costruire.
2. Copiare la build nella radice. Le cartelle `nx4/<impronta>/` e i file `assets/` della 4.3.1 restano online ancora per il primo periodo: chi ha la pagina vecchia aperta continua a trovare i suoi file.
3. `git add`, commit con il numero della versione, push normale.
4. Controllo online: `scripts/nx4/pubblica.py` su Chromium, Firefox e WebKit con `--url=` della pagina ufficiale.

## Ritorno alla versione stabile
Nella cartella del ramo `gh-pages`:

```bash
git rm -rq --cached . && git checkout site-prima-di-nx4-5 -- . && git commit -m "Ritorno alla NX-4.3.1" && git push origin HEAD:gh-pages
```

È un commit in più, non una riscrittura della storia. Le pagine tornano online in uno o due minuti, il tempo di GitHub Pages.

## Carrelli già aperti
La 4.5 legge lo stesso deposito della 4.3.1 (`iacovone-nx431-cart`): un carrello iniziato prima del rilascio, o prima di un ritorno, resta valido in tutti e due i versi.

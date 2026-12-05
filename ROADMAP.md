# ROADMAP.md — V10 e oltre

**Aggiornamento 2026-12-05:** la V10 è **avviata** (ramo `milestone/v10-photographic-commercial-showcase`) e ferma ai campioni (rivestimento + edificio) in attesa di approvazione; vedi `HANDOVER.md` e `docs/v10/`. Il testo che segue è la lista V9 originale. Questo file raccoglie, in ordine di priorità, il lavoro che la V9 ha lasciato aperto, con il motivo e il criterio di chiusura. Regola: ogni voce parte con una misura prima/dopo (script in `outputs/iacovone-viewer/scripts/v9/`), con numeri VERIFICATI o dichiarati STIMATI.

## P0 — da decidere con il proprietario
1. **Stemma ufficiale online.** È pubblicato per scelta esplicita del proprietario (2026-12-05) **senza autorizzazione scritta del club**. Da fare: ottenere l'autorizzazione scritta (o tornare allo scudo neutro con `build-pages.mjs` senza `--with-crest`; vedi `docs/V9_INTEGRATION_AND_DEPLOY.md` §2 e `docs/CLUB_BRAND_AUDIT.md`).
2. **Orientamento / ingresso reale** (audit aperto da V6): confermare con una fonte primaria dove sono gli ingressi e le tribune; finché non è fatto lo stadio non va invertito.
3. **Misure su telefono reale** (iOS Safari e Android Chrome): FPS, termica, memoria, tempo di avvio su rete mobile. Strumento già pronto: aprire la build pubblica con `?debug=1` e usare «Copia report JSON». Senza questi dati nessuna affermazione «veloce su telefono».

## P1 — qualità visiva (richiedono intervento strutturale)
4. **Cielo notturno**: oggi procedurale, senza stelle né luna, e a metà transizione HDRI-giorno vs procedurale-notte danno un grigio medio poco naturale. Proposta: HDRI/cubemap notturna (CC0, licenza documentata) o cielo procedurale con stelle/luna + crossfade fra due ambienti PMREM invece dello scambio con `ENV_SWAP`. Chiusura: scalino di luminanza ≤ 4 mantenuto, nessun nuovo programma shader durante la transizione, confronto prima/dopo a camera identica.
5. **Finestre illuminate di notte** (edifici pilota e stadio): serve una maschera di emissività per finestra nel GLB (lavoro in `v4-blender-source`, nuovo `stage17`), con controllo del budget del GLB (margine ~30 KB: probabile ricompressione/riduzione altrove).
6. **Telefono in orizzontale (844×390)**: la hero è piccola perché il pannello occupa il viewport; ripensare il layout (pannello compatto o a lato ridotto) e il solver `fitHero` per quel caso. Chiusura: stadio ≥ 70 % della larghezza utile.
7. **Intro**: la larghezza iniziale desktop (75 %) è al limite basso dell'intervallo desiderato (70–85 %): valutare un pannello UI collassato nei primi secondi; verificare su 1920×1080 e 1280×720 con `intro-validate.mjs`.

## P2 — contenuti e ambiente
8. Estendere i 8 edifici professionali al resto del contesto urbano **solo** se la misura del beneficio visivo da distanza hero lo giustifica (finora il salto è netto da vicino, moderato dall'alto).
9. Altezze e facciate degli edifici: oggi **STIMATE**; sostituirle con rilievo/fonti verificabili se disponibili.
10. Favicon (404 preesistente) e piccole rifiniture UI.

## P3 — prestazioni
11. Payload: +17 % gzip rispetto alla build pre-V9. Opzioni valutate in `docs/V9_ASSET_PIPELINE.md` (KTX2 ETC1S: −0,6 MB file ma +0,6 MB decoder e perdita qualità → scartato). Riaprire solo con dati da telefono reale.
12. Profilo LOW: in vista esterna le draw call raddoppiano (217 vs 113) perché la scena urbana non è fusa in batch grandi; rivedere il batching per i telefoni.
13. Un frame da 45 ms osservato una volta nella transizione giorno→notte in immersiva (desktop), non riprodotto: monitorare con `tod-probe.mjs`.
14. WebGPU: riaprire solo se dati da dispositivo mostrano un vantaggio e se la copertura dei browser lo consente; il laboratorio (`lab/`) è pronto per i confronti.

## Come avviare la V10 (quando il proprietario lo chiede)
1. Leggere `HANDOVER.md`; verificare `git status`, `npm test` (153), `git describe --tags`.
2. Creare il ramo `milestone/v10-<nome>` da `v9-stable` (soltanto su richiesta).
3. Eseguire una baseline con gli script `scripts/v9/*` prima di toccare codice o modello.

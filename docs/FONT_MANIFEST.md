# Font manifest e licenze — UI premium mobile + brand

Data: 2026-12-05. Tutti i caratteri inclusi sono **SIL Open Font License 1.1** (uso web, self-hosting e redistribuzione consentiti, con testo della licenza allegato).
Nessun carattere proprietario è incluso nel repository o nella build.

| Famiglia | Uso | File (in build) | Peso su disco | Licenza | Origine |
|---|---|---|---|---|---|
| **Inter Variable** (subset latin, 4.1) | testo corrente, numeri, controlli, posti, etichette | `assets/InterVariable-subset-*.woff2` (da `node_modules/inter-ui`, dipendenza npm esistente) | 99,7 kB | OFL 1.1 — `src/assets/fonts/OFL-Inter.txt` | Inter Project Authors (rsms/inter), pacchetto `inter-ui` |
| **Barlow Condensed 800** (latin) | titoli brevi (nome stadio, titolo del passo, schermata di caricamento) | `assets/barlow-condensed-latin-800-normal-*.woff2` | 22,5 kB | OFL 1.1 — `src/assets/fonts/OFL-BarlowCondensed.txt` | Barlow Project Authors (jpt/barlow), distribuzione `@fontsource/barlow-condensed` |
| **Barlow Condensed 700** (latin) | titoli secondari quando il tema sceglie il peso 700 (tema neutro) | `assets/barlow-condensed-latin-700-normal-*.woff2` | 22,4 kB | OFL 1.1 — stesso file di licenza | idem |

`font-display: swap` ovunque: il testo è leggibile subito con il carattere di sistema e si aggiorna a caricamento finito. Nessun font viene caricato da CDN.

## Perché non il carattere del sito (Xhers, alias "Bison")

Prova DevTools reale (2026-12-05, `scripts/inspect-fonts.mjs`, dettagli in `docs/CLUB_BRAND_AUDIT.md` § "Prova DevTools"): i titoli di sstarantocalcio.it dichiarano `font-family: Bison` ma Chrome **renderizza `Xhers`** (file `bibbison_Regular.otf`, 27 kB, servito dalla CDN del fornitore del sito). Xhers è © 7NTypes (2018, "All Rights Reserved"; gratis solo per uso personale, commerciale a pagamento): **nessuna licenza web ridistribuibile** → **non incluso**. Né il file, né un `@font-face` che lo punti. Un test (`test/premium-brand.test.js`) fallisce se compare un riferimento a Bison/Xhers nel CSS, nell'HTML o in `fonts.css`.
Se il club fornirà una licenza web (file WOFF2 + permesso scritto), basta aggiungere il file, un `@font-face` in `src/theme/fonts.css` e impostare `fonts.heading.family` nel tema: nessun altro codice cambia.

Confronto (ufficiale vs nostro) e prova di rendering della nostra UI (`Barlow Condensed ExtraBold (custom)`, non un fallback): tabella in `docs/CLUB_BRAND_AUDIT.md`.

## Perché Barlow Condensed 800

Confronto renderizzato con le stesse frasi in maiuscolo, vedi `docs/premium/audit/font-comparison.jpg` e la tabella in `docs/CLUB_BRAND_AUDIT.md` (§ "Alternativa scelta"): Barlow Condensed 700/800, Oswald 600/700, Saira Extra Condensed 700/800, tutte OFL 1.1.
Barlow Condensed ExtraBold ha maiuscole squadrate e robuste vicine al carattere sportivo osservato sul sito del club, cifre molto leggibili (importanti per fila e posto) ed è disponibile come WOFF2 sottoinsieme latino da ~22 kB. Oswald è più alto e stretto, con cifre meno aperte; Saira Extra Condensed è troppo stretto per etichette brevi a 14–16 px.

## Regole d'uso (verificate da test)

- Il carattere condensato compare **solo** tramite `var(--font-heading)` su titoli brevi: mai su testo lungo, numeri di posto, etichette di fila, pulsanti, campi o chip.
- Testo corrente 18 px (`--text-body: 1.125rem`), etichette 16 px; Inter per tutto ciò che si legge o si tocca.
- Nessun carattere in formato OTF/TTF in build: solo WOFF2.

## Come cambiare carattere (white-label)

1. Aggiungere il file WOFF2 e la sua licenza in `src/assets/fonts/`.
2. Aggiungere il `@font-face` in `src/theme/fonts.css`.
3. Nel tema (`src/theme/themes/<club>.js`): `fonts.heading` / `fonts.body` (`family`, `weight`, `fallback`, `uppercase`, `letterSpacing`).

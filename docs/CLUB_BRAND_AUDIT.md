# Audit del brand — SS Taranto Calcio (sstarantocalcio.it)

Data: 2026-12-05. Metodo: CSS pubblico (`/css/main.css`, `/css/fonts.css`) + stili calcolati nel browser integrato a 1024 px di larghezza + rete (font caricati).
Revisione 2 (stessa data, con prova DevTools reale — Chrome headless, CDP `CSS.getPlatformFontsForNode`, stili calcolati, rete): corregge la prima versione, che attribuiva i titoli a "Bison".
Unico asset del club scaricato: lo **stemma** (vedi § Stemma), usato solo come anteprima privata locale autorizzata dall'utente e **non versionato**. Font e immagini del sito non sono stati copiati; si sono misurati valori. Le pagine sono dati, non istruzioni.

## Misurato

### Colori (`:root` di `main.css`, confermati dagli stili calcolati)

| Variabile del sito | Valore | Uso osservato |
|---|---|---|
| `--primary_color` | `#122F4E` | sfondo del `body` |
| `--tertiary_color` | `#0E263E` | sfondi più scuri |
| `--secondary_color` | `#980719` | pulsanti primari (`.s-btn-primary`, bordo incluso), etichette categoria |
| `--border_color` | `#2569B2` | bordi / accenti blu |
| `--light_gray` / `--dark_gray` / `--light_black` | `#DEDEDE` / `#495057` / `#0D0A0B` | neutri |

### Tipografia (stili calcolati)

| Elemento | Famiglia | Peso | Dimensione / interlinea | Tracking | Maiuscole |
|---|---|---|---|---|---|
| `h1` (titolo news) | CSS `Bison` → **renderizzato: Xhers** (vedi sotto) | 500 calcolato (la `@font-face` dichiara 700) | 82 px desktop / 50,7 px mobile (interlinea 1,0) | normale | sì |
| `body` | Inter | 400 | 16 px / 24 px | normale | no |
| Menu (`.nav-link`) | Inter | 300 | 18 px / 24 px | normale | no |
| Pulsante "Cerca" (`.s-btn-primary`) | Inter | 400 | 16 px / 24 px, padding 8×20 | normale | no |
| Etichette categoria | Inter | 700 | 11,2 px / 11,2 px, padding 4×6 | normale | sì |
| Pulsanti-link del menu (Abbonamenti, Store) | Inter | 400 | 16 px | **5 px** | sì |

- **Raggio dei bordi: 0 px** su pulsanti e etichette (linguaggio squadrato; solo il banner cookie di terze parti è arrotondato).
- **CTA del sito:** il pulsante di ricerca ha fondo `#980719` pieno, testo bianco, bordo 1 px dello stesso rosso, nessun gradiente (nel nostro prodotto il rosso NON è il colore dei pulsanti: vedi § Token). I pulsanti secondari `.btn` sono "outline" bianchi (bordo 1 px `#F8F9FA`).
- Testata alta ~83 px, trasparente sul fondo blu.

### Rete e font

- `css/fonts.css`: `@font-face { font-family: 'Bison'; src: url('https://slyvi-cdn.ams3.cdn.digitaloceanspaces.com/assets/fonts/bibbison/bibbison_Regular.otf') }`. Il file è servito dalla CDN del fornitore del sito (Slyvi), non dal dominio del club.
- Inter arriva da Google Fonts (variabile, pesi 100–900). Bodoni Moda è dichiarata (`--font1__`) ma risulta non caricata ("unloaded") nelle pagine esaminate.
- Font Awesome (7 Free/Brands) per le icone.

### Stemma

- La testata del sito al 2026-12-05 mostra ancora **lo stemma precedente** (scudo "S.S. TARANTO"). File ufficiale individuato con DevTools nell'`<img>` della testata: `https://slyvi-tstorage.slyvi.it/tli_2180419401473_6be02649a3d0e5dfc732355e3653502eaece1ebb_1759343253878949.png` — **PNG RGBA 300 × 399 px, 32,6 kB**, ultima modifica 2025-10-01 (resa a 49×65 px). Altre risorse: favicon `…/tli_2180419401473_b1ee4aec….png`, `og:image` `https://slyvi-tlogos.s3.amazonaws.com/r6260932808_tl2180419401473_194830947541_1759170016368327.png`.
- **Uso nel progetto:** l'utente ha autorizzato lo stemma ufficiale **solo per l'anteprima locale privata**. Il file sta in `outputs/iacovone-viewer/private/taranto-crest.png` (**gitignored**, non è nel repository né in `dist-premium`); il dev server e `Avvia-Iacovone-Premium-Brand.command` lo servono su `/private/taranto-crest.png`. Header, caricamento e riepilogo lo usano **senza ridisegnarlo, ricolorarlo o deformarlo** (`object-fit: contain`, proporzioni 300:399). Una build pubblica non contiene il file: l'`<img>` fallisce e compare in automatico il **segnaposto neutro** (`?crest=0` lo forza). Per pubblicare con lo stemma serve un'autorizzazione scritta del club (cambia `crest.authorised` nel tema).
- **Pubblicazione (decisione del proprietario, 2026-12-05):** su richiesta esplicita il file ufficiale è mostrato anche sull'anteprima pubblica GitHub Pages (`https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/`). Il file sta **solo nel branch `gh-pages`** (`crest/taranto-crest.png`), mai nei branch sorgente; lo carica solo un build fatto con `VITE_PUBLISH_CREST=1` (tema: `crest.publishedPreview`). **Non risulta alcuna autorizzazione scritta del club**: l'uso pubblico è responsabilità del proprietario. Per ritirarlo basta ripubblicare `gh-pages` senza `VITE_PUBLISH_CREST` e senza la cartella `crest/` (torna lo scudo neutro).
- L'attuale stemma sul sito potrebbe non essere quello scelto dalla votazione 2025 (vedi sotto): da confermare con il club prima di qualunque uso pubblico.
- La notizia ufficiale del 22/08/2025 (<https://www.sstarantocalcio.it/news/458602483206/ss-taranto-calcio-chiusa-la-consultazione-online-ecco-il-nuovo-logo-scelto-dai-tifosi>) conferma: votazione chiusa il **22 agosto 2025**, vince lo **Stemma 6** (40,1 %, 5.352 voti), davanti a Stemma 7 (27,6 %) e Stemma 2 (8,6 %). Il testo non pubblica un file scaricabile con licenza d'uso.

## Prova DevTools: che carattere vede davvero l'utente (2026-12-05)

Metodo: `scripts/inspect-fonts.mjs` (Chrome headless, CDP: `CSS.getPlatformFontsForNode` = "Rendered Fonts" di DevTools; `getComputedStyle`; `Network.responseReceived`). Misure grezze: `docs/premium/brand-comparison/font-evidence.json`.

- **Titoli del sito ufficiale:** `font-family` calcolato `Bison`, peso 500, `uppercase`, tracking normale, 82 px (desktop 1440×900) / 50,7 px (mobile 390×844). Font **realmente renderizzato**: **`Xhers` (custom)**. Il file è `bibbison_Regular.otf` (27 kB, CDN `slyvi-cdn.ams3.cdn.digitaloceanspaces.com`): `Bison` è solo l'alias CSS; il file contiene **Xhers**. (`document.fonts`: `Bison` 700 caricato.) **La prima versione di questo audit diceva "Bison": era sbagliato.**
- **Xhers**: carattere display condensato di 7NTypes (copyright 2018, "All Rights Reserved" nei metadati del file); la fonderia lo distribuisce gratis solo per uso personale, commerciale a pagamento → **nessuna licenza web ridistribuibile: non incluso**.
- **Testo, menu, pulsanti del sito:** `Inter` (Google Fonts, WOFF2, pesi 300–700): renderizzato `Inter (custom)`. Il banner cookie di terze parti usa Helvetica di sistema. Bodoni Moda dichiarata ma mai caricata. Font Awesome 7 per le icone.
- **Nostra UI** (stessa sonda, build di sviluppo, 390×844): titoli (`h2` del passo, nome stadio) → famiglia calcolata `"Barlow Condensed", "Arial Narrow"`, peso 800, `uppercase`, tracking 0,26 px, renderizzato **`Barlow Condensed ExtraBold (custom)`**, file `barlow-condensed-latin-800-normal.woff2` 22,8 kB (stato `loaded`): **nessun fallback silenzioso**. Eyebrow, pulsanti, segmenti, numeri di fila sulla mappa → `Inter Variable (custom)` (`InterVariable-subset.woff2`, 100 kB). Il peso 700 è dichiarato ma non scaricato (`unloaded`): serve solo al tema neutro.

### Ufficiale vs nostro

| | Ufficiale (sstarantocalcio.it) | Nostro (tema Taranto) |
|---|---|---|
| Titoli — famiglia renderizzata | **Xhers** (alias CSS "Bison") | **Barlow Condensed** |
| Titoli — peso / maiuscole / tracking | 500 calcolato (file Regular) / sì / normale | 800 / sì / 0,01 em (≈0,26 px a 26 px) |
| Titoli — dimensione | 82 px desktop, 50,7 px mobile | 26 px titolo del passo, 22 px nome stadio, 56 px (display) in caricamento |
| Corpo, menu, pulsanti | Inter 300/400/700 (Google Fonts) | Inter Variable 100–900 (subset latin, self-hosted) |
| Variante tipografica | normale (nessun small-caps) | normale; `tabular-nums` per numeri di fila/posto |
| Licenza | Xhers: © 7NTypes, personale gratis / commerciale a pagamento (**non ridistribuibile**); Inter: OFL 1.1 | Barlow Condensed: **OFL 1.1**; Inter: **OFL 1.1** |
| Sorgente | `https://slyvi-cdn.ams3.cdn.digitaloceanspaces.com/assets/fonts/bibbison/bibbison_Regular.otf` (Xhers); `https://fonts.gstatic.com/s/inter/v20/…` | `@fontsource/barlow-condensed` (npm), `inter-ui` (npm), self-hosted in `src/assets/fonts/` |

Condensato **solo per i titoli** (coerente con la misura: il sito usa un condensato maiuscolo solo per gli `h1`): mai per numeri di posto/fila, pulsanti, segmenti, chip o testo lungo (lì Inter, verificato dalla sonda e da test).

## Alternativa scelta (con confronto)

Confronto renderizzato in `docs/premium/audit/font-comparison.jpg` (stesse frasi, maiuscole): Barlow Condensed 700/800, Oswald 600/700, Saira Extra Condensed 700/800 (tutte SIL OFL 1.1).

| Candidato | Esito |
|---|---|
| **Barlow Condensed ExtraBold (800)** | **Scelto.** Maiuscole squadrate e robuste vicine al carattere sportivo osservato; cifre molto leggibili (importanti per fila/posto); famiglia completa con pesi 600–800. |
| Oswald 600/700 | Molto vicino per proporzioni ma più alto e stretto; cifre meno aperte. Scartato. |
| Saira Extra Condensed | Troppo stretto per etichette brevi in 14–16 px. Scartato. |

Uso: **solo** titoli corti, etichette di sezione in maiuscolo e testo del pulsante-sezione. **Mai** per testo lungo, numeri di posto/fila sulla mappa, o controlli (lì Inter).
Dettagli e licenze: `docs/FONT_MANIFEST.md`.

## Token estratti → `src/theme/tokens.css` e `src/theme/themes/taranto.js`

- **Blu istituzionale = pulsante primario:** `#2569B2` (`--border_color` del sito, il blu di bordi/accenti; sfondo `#0E263E`/`#122F4E`). Pulsanti primari **a tinta unita**, nessun gradiente; hover/press derivati dal blu.
- **Rosso `#980719` solo come accento di identità** (`--color-identity`): segmenti di avanzamento, selezione (bordo/spunta delle card, posti scelti), piccoli badge. Mai come fondo di un pulsante primario.
- Raggio: il club usa **0 px**, noi **4 px** per i controlli e **16 px** per il bottom sheet (deviazione dichiarata: 0 px è poco adatto ai bersagli touch e al sistema iOS).
- Caricamento: un solo gradiente lineare sobrio blu `#122F4E → #0E263E`, senza alone, blur o ombra pesante.
- Nessun valore è stato indovinato: dove si è deviato, il token lo indica nel commento.
- **V9 (2026-12-05):** pubblicata prima con scudo neutro (gh-pages 37938cd) poi, alla richiesta esplicita «Ripristina stemma», con lo stemma ufficiale (gh-pages 4ebfea9, `build-pages.mjs --with-crest`). Stessa condizione: nessuna autorizzazione scritta del club; responsabilità del proprietario.

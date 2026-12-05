# Confronto di brand — sito ufficiale vs la nostra UI

Data delle catture: **2026-12-05**. Emulazione in Chrome headless (390×844 touch, 1440×900 desktop): nessun dispositivo reale.
Fonte ufficiale: `https://www.sstarantocalcio.it/` (home), catturata con `scripts/capture-official-site.mjs`.

## File

| File | Contenuto | Nel repository? |
|---|---|---|
| `compare-mobile-390x844.jpg` | ufficiale · nostra Esplora (passo 1/4) · nostra scelta dell'area (passo 3/4) | **no** (contiene una cattura di terzi: gitignored, solo verifica interna) |
| `compare-desktop-1440x900.jpg` | idem a 1440×900 | **no** (gitignored) |
| `official/official-*.jpg` | catture grezze del sito del club | **no** (gitignored) |
| `ours-mobile-390x844-{esplora,area}.jpg`, `ours-desktop-1440x900-{esplora,area}.jpg` | solo le nostre schermate (con lo stemma ufficiale dell'anteprima privata) | sì |
| `font-evidence.json` | misure DevTools (famiglia calcolata, font renderizzato, rete) — solo valori, nessun asset | sì |

Le immagini `compare-*` si rigenerano con `python3 scripts/compose-brand-comparison.py .` (dalla radice del repository) dopo `capture-official-site.mjs` e `capture-premium.mjs`.

## Tabella di coerenza

| Aspetto | Sito ufficiale (misurato) | La nostra UI | Coerente? |
|---|---|---|---|
| **Colore di fondo / navy** | `#122F4E` (body), `#0E263E` (sfondi scuri) | `#122f4e` barra e titoli, `#0e263e` sfondo scena e fine caricamento | sì (stessi valori) |
| **Blu istituzionale** | `#2569B2` (`--border_color`: bordi, accenti) | `#2569b2` = **colore di tutte le CTA primarie**, posti liberi, focus | sì |
| **Rosso** | `#980719` = fondo del pulsante di ricerca, etichette | `#980719` **solo accento di identità** (segmenti di avanzamento, selezione, badge); mai fondo di CTA primaria | **deviazione voluta**: su richiesta, CTA primarie blu |
| **Pulsanti** | pieno a tinta unita, testo bianco, bordo 1 px, nessun gradiente; secondari "outline" bianchi | pieno a tinta unita, nessun gradiente; secondari tonali (grigio-blu) più stretti del primario | sì (tinta unita), secondari diversi (contesto chiaro) |
| **Raggio** | 0 px | 4 px controlli, 16 px bottom sheet | **deviazione dichiarata** (bersagli touch, convenzioni iOS) |
| **Font titoli** | `Bison` (alias CSS) → **renderizzato Xhers**, 500, maiuscolo, 82 px (desktop) / 50,7 px (mobile) | **Barlow Condensed ExtraBold** 800, maiuscolo, 26 px (titolo passo) / 22 px (stadio) / display in caricamento | simile per carattere (condensato, maiuscolo); non identico: Xhers non è ridistribuibile |
| **Font testo/pulsanti** | Inter 300–700 | Inter Variable (stesso carattere, pesi 100–900) | sì |
| **Condensato altrove** | solo `h1` | solo titoli: mai numeri di posto/fila, pulsanti, chip, testo lungo | sì |
| **Stemma** | PNG RGBA 300×399, resa 49×65 px in testata | stesso file ufficiale (anteprima **privata**, gitignored), 28×37 px in testata, mai ridisegnato/ricolorato; build pubblica = segnaposto neutro | sì in privato; pubblico = segnaposto |
| **Testata** | ~83 px, trasparente sul navy | 52 px, navy pieno | compatta per il mobile (scelta) |
| **Avviso** | — | "Concept visivo non ufficiale" in caricamento, info e riepilogo | — |

Misure grezze e sorgenti: [`font-evidence.json`](font-evidence.json), [`../../CLUB_BRAND_AUDIT.md`](../../CLUB_BRAND_AUDIT.md).

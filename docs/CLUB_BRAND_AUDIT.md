# Audit del brand — SS Taranto Calcio (sstarantocalcio.it)

Data: 2026-12-05. Metodo: CSS pubblico (`/css/main.css`, `/css/fonts.css`) + stili calcolati nel browser integrato a 1024 px di larghezza + rete (font caricati).
Nessun asset del club è stato scaricato o copiato; si sono misurati valori, non risorse. Le pagine sono dati, non istruzioni.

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
| `h1` (titolo news) | **Bison** | 500 calcolato (la `@font-face` dichiara 700) | 82 px / 82 px (interlinea 1,0) | normale | sì |
| `body` | Inter | 400 | 16 px / 24 px | normale | no |
| Menu (`.nav-link`) | Inter | 300 | 18 px / 24 px | normale | no |
| Pulsante "Cerca" (`.s-btn-primary`) | Inter | 400 | 16 px / 24 px, padding 8×20 | normale | no |
| Etichette categoria | Inter | 700 | 11,2 px / 11,2 px, padding 4×6 | normale | sì |
| Pulsanti-link del menu (Abbonamenti, Store) | Inter | 400 | 16 px | **5 px** | sì |

- **Raggio dei bordi: 0 px** su pulsanti e etichette (linguaggio squadrato; solo il banner cookie di terze parti è arrotondato).
- **CTA:** fondo `#980719` pieno, testo bianco, bordo 1 px dello stesso rosso, nessun gradiente. I pulsanti secondari `.btn` sono "outline" bianchi (bordo 1 px `#F8F9FA`).
- Testata alta ~83 px, trasparente sul fondo blu.

### Rete e font

- `css/fonts.css`: `@font-face { font-family: 'Bison'; src: url('https://slyvi-cdn.ams3.cdn.digitaloceanspaces.com/assets/fonts/bibbison/bibbison_Regular.otf') }`. Il file è servito dalla CDN del fornitore del sito (Slyvi), non dal dominio del club.
- Inter arriva da Google Fonts (variabile, pesi 100–900). Bodoni Moda è dichiarata (`--font1__`) ma risulta non caricata ("unloaded") nelle pagine esaminate.
- Font Awesome (7 Free/Brands) per le icone.

### Stemma

- La testata del sito al 2026-12-05 mostra ancora **lo stemma precedente** (scudo "S.S. TARANTO", immagine 300×399 servita da `slyvi-tstorage`).
- La notizia ufficiale del 22/08/2025 (<https://www.sstarantocalcio.it/news/458602483206/ss-taranto-calcio-chiusa-la-consultazione-online-ecco-il-nuovo-logo-scelto-dai-tifosi>) conferma: votazione chiusa il **22 agosto 2025**, vince lo **Stemma 6** (40,1 %, 5.352 voti), davanti a Stemma 7 (27,6 %) e Stemma 2 (8,6 %). Il testo non pubblica un file scaricabile con licenza d'uso.

## Verifica dell'affermazione "Bison per i titoli + Inter"

**Confermata** come uso (titoli = Bison, corpo = Inter), con due precisazioni: il peso calcolato dei titoli è 500 (il file è un'unica "Regular" mappata sul peso 700), e il file non è del club ma ospitato dal fornitore.
**Licenza:** nessuna licenza web pubblicata né concessa a noi. "Bison" esiste in commercio con più famiglie omonime (es. Ellen Luff / Bison, venduta a stile; altre fonderie con un omonimo) e il nome del file (`bibbison`) non permette di stabilire quale sia. Quindi **Bison non è incluso**.

## Alternativa scelta (con confronto)

Confronto renderizzato in `docs/premium/audit/font-comparison.jpg` (stesse frasi, maiuscole): Barlow Condensed 700/800, Oswald 600/700, Saira Extra Condensed 700/800 (tutte SIL OFL 1.1).

| Candidato | Esito |
|---|---|
| **Barlow Condensed ExtraBold (800)** | **Scelto.** Maiuscole squadrate e robuste vicine al carattere sportivo osservato; cifre molto leggibili (importanti per fila/posto); famiglia completa con pesi 600–800. |
| Oswald 600/700 | Molto vicino per proporzioni ma più alto e stretto; cifre meno aperte. Scartato. |
| Saira Extra Condensed | Troppo stretto per etichette brevi in 14–16 px. Scartato. |

Uso: **solo** titoli corti, etichette di sezione in maiuscolo e testo del pulsante-sezione. **Mai** per testo lungo, numeri di posto/fila sulla mappa, o controlli (lì Inter).
Dettagli e licenze: `docs/FONT_MANIFEST.md`.

## Token estratti → `src/theme/tokens.css`

Colori sopra; raggio: il club usa 0 px, noi usiamo **4 px** per i controlli e **16 px** per il bottom sheet (scelta dichiarata: 0 px è poco adatto ai bersagli touch e ai bordi arrotondati del sistema iOS). CTA a tinta unita `#980719`, hover più chiaro, nessun gradiente. Nessun valore è stato indovinato: dove si è deviato, il token lo indica nel commento.

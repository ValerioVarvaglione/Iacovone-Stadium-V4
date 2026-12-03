# Ricerca di brand — Taranto FC / sstarantocalcio.it

Fonte: CSS computato di https://www.sstarantocalcio.it/ (`css/main.css`, `:root`), letto il 2026-12-03.
Nessun asset del club è stato copiato: sono stati misurati solo valori di colore e famiglia tipografica.

## Palette misurata

| Token del sito        | Valore    | Token nel progetto     |
|-----------------------|-----------|------------------------|
| `--primary_color`     | `#122F4E` | `--brand-navy`         |
| `--tertiary_color`    | `#0E263E` | `--brand-navy-deep`    |
| `--secondary_color`   | `#980719` | `--brand-crimson`      |
| `--border_color`      | `#2569B2` | `--brand-blue`         |
| `--light_gray`        | `#DEDEDE` | `--brand-gray-100`     |
| `--dark_gray`         | `#495057` | `--brand-gray-700`     |
| `--light_black`       | `#0D0A0B` | `--brand-ink`          |

## Tipografia e licenze

- **Corpo testo del sito: Inter** — licenza SIL OFL 1.1, uso e incorporazione liberi. Adottato come unico font dell'interfaccia,
  servito in locale dal pacchetto npm `inter-ui` (sottoinsieme latino ufficiale di Inter 4.1, variabile). Si usano le feature
  OpenType `cv08` / `cv05` per distinguere la «I» maiuscola dalla «l».
- **Titoli del sito: Bison** — ospitato su una CDN di terze parti, senza licenza pubblicata né file concesso. **Non è stato scaricato
  né incluso.** Se il club ne fornirà la licenza web, basta aggiungere un `@font-face` in `src/tokens.css` e anteporlo a `--font-sans`.
- Nessun altro font condensato è stato introdotto.

## Come i token sono usati

`src/tokens.css` contiene colori, scala tipografica (corpo 18 px, paragrafi lunghi 20 px), spaziature, raggi e curve di easing.
I pulsanti sono a tinta unita (cremisi per l'azione primaria, superficie traslucida per le secondarie); i gradienti compaiono
solo negli sfondi atmosferici (alone rosso/blu) e mai su pulsanti o bordi.

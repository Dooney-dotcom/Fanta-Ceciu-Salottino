# Il Salottino 3D

Le puntate di commento al fantacalcio messe in scena in un salotto 3D in stile cartone con three.js.

**Guardalo:** <https://dooney-dotcom.github.io/Fanta-Ceciu-Salottino/>

La pagina iniziale (`index.html`) è il login; chi ha già una sessione aperta passa dritto al salotto
(`salottino.html`). Senza login si vede una puntata demo inventata. Le puntate vere sono riservate alla lega: stanno su
Supabase e servono un account, creato da chi gestisce il sito.

## In locale

```sh
python3 -m http.server 8000   # poi apri http://localhost:8000/
node test/parser.test.mjs     # test del parser
```

Comandi: Spazio / Invio / → / click = avanti (completa la frase se sta ancora scrivendo),
← / Backspace = indietro. Il menu "Tema" salta a una sezione. `#giornata_1_demo.md` nell'URL apre quella puntata.

## Moduli in `js/`

`parser` (md → battute), `cast` (personaggi, alias, colori), `toon` (materiali, contorni, texture),
`characters` (personaggi chibi), `studio` (il salotto), `scene` (luci, camera, tilt-shift), `dialog` (box testo),
`player` (avanti/indietro), `episodes` (elenco e caricamento puntate), `auth` (login Supabase), `login` (pagina iniziale), `main` (collega tutto il salotto).

## Formato di una puntata

Titolo `# ...`, sezioni `## ...`, battute `NOME: testo` o `**NOME:** testo`. Esempio in `demo/`.

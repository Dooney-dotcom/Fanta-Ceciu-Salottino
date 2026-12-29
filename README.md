# Il Salottino 3D

Le puntate di commento al fantacalcio messe in scena in un salotto-studio TV 3D in stile cartone con three.js:
il presentatore in piedi, gli ospiti in poltrona attorno al tavolino, lo stadio sul maxischermo.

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

`parser` (md → battute), `cast` (personaggi, alias, colori), `toon` (materiali, texture), `sculpt` (superfici scolpite: capelli, vestiti, mani), `faces` (volti dipinti),
`characters` (personaggi chibi), `studio` (scenografia: maxischermo, poltrone, arredo), `pitchside` (bordo campo, dentro la TV), `scene` (luci, camera), `dialog` (box testo), `board` (grafiche),
`intro` (sigla), `logo` (il logo che si compone), `jingle` (la musica, generata dal codice), `player` (avanti/indietro), `episodes` (elenco e caricamento puntate), `auth` (login Supabase), `login` (pagina iniziale), `main` (collega tutto il salotto).

## La lavagna

Cliccando la lavagna tattica nella libreria a destra si vedono top 11 e flop 11 della giornata: con il login dalla tabella `gioco`
(`id` = `top11_N`), altrimenti da `demo/top11.json`. Formato: `[{ title, rows: [{ label, chips: [{ name, detail }] }], caption }]`.

## Il cantiere (`cantiere.html`)

Un piccolo RPG con gli stessi personaggi: si gira per il cantiere, si parla con la squadra, si fa una missione e si apre la sala trofei.
Comandi: frecce o WASD, oppure tocco dove andare; Spazio / Invio / E per parlare. La partita ricomincia a ogni visita. Ci si arriva dal cono arancione sulla mensola del salottino.

`js/cantiere` (movimento, camera, dialoghi), `js/yard` (scenografia), `js/quest` (condizioni e obiettivi). Personaggi, battute e missioni
stanno in un JSON: con il login quello vero, dalla tabella `gioco` di Supabase, altrimenti la demo inventata `demo/cantiere.json`.
In locale vince `data/cantiere.json`, se c'è (non versionato).
`node test/cantiere.test.mjs [file.json]` controlla che la storia si possa finire.

## Formato di una puntata

Titolo `# ...`, sezioni `## ...`, battute `NOME: testo` o `**NOME:** testo`. Esempio in `demo/`.
Una sezione che inizia con `## Bordo campo` è l'intervista: la camera entra nella TV e in campo ci sono i due di `PITCHSIDE`
(in `js/cast.js`). Finita la sezione si torna in studio.

Le righe `> ` in una sezione sono una grafica, visibile dalla battuta dopo fino a fine sezione: `> S: Nome (dettaglio) | Nome` è una riga
con etichetta (1–4 lettere maiuscole), senza etichetta è la didascalia. Con l'etichetta `POR` diventa un campo (`ATT`, `CEN`, `DIF`, `POR`).

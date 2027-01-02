# Il Salottino 3D

Le puntate di commento al fantacalcio messe in scena in un salotto-studio TV 3D in stile cartone con three.js:
il presentatore in piedi, gli ospiti in poltrona attorno al tavolino, lo stadio sul maxischermo.

**Guardalo:** <https://dooney-dotcom.github.io/Fanta-Ceciu-Salottino/>

La pagina iniziale (`index.html`) è il login; chi ha già una sessione aperta passa dritto alla mappa
(`mappa.html`), o al salotto (`salottino.html`) se il link è di una puntata. Senza login si vede una puntata demo inventata. Le puntate vere sono riservate alla lega: stanno su
Supabase e servono un account, creato da chi gestisce il sito.

## In locale

```sh
python3 -m http.server 8000   # poi apri http://localhost:8000/
node test/parser.test.mjs     # test del parser
node test/tunes.test.mjs      # test dei motivetti
node test/plan.test.mjs       # test della mappa: niente si sovrappone
node test/chess.test.mjs      # test degli scacchi: non si vince mai
```

## La mappa (`mappa.html`)

Il centro del gioco: Bologna in miniatura, nord in alto, con i luoghi da cliccare (salottino, bar, borgo, Gazzetta, sede, cantiere, tana, casa, stadio; per la baia c'è l'aeroporto, per la vetta la funivia). Da ognuno si torna con "Mappa".
Bordo campo si raggiunge solo dal salottino, le fogne solo dal bar. Un luogo senza testi in `studio` è chiuso: niente cartello né pulsante. Ci si sposta trascinando e si ingrandisce con rotella, due dita o i pulsanti + e −; da lontano al posto dei nomi dei monumenti ci sono quelli dei quartieri, e le minuzie (gente, lampioni, macchine in sosta) si spengono.
`js/mappa` (luoghi e dove portano), `js/plan` (la pianta: luoghi in `PLACES`, monumenti in `SIGHTS`, strade, colli, isolati e cosa c'è in ognuno; `SPREAD` è la grandezza della città), `js/chart` (il disegno del terreno), `js/quarters` (case, alberi, ponti, autostrada), `js/traffic` (treni, macchine, passanti), `js/city` (modelli di monumenti e luoghi, cartelli, ombre), `js/room`.
Per spostare o aggiungere un luogo si cambia `js/plan` e si lancia il test: dice se tocca una strada, il fiume o un altro luogo. Le case si spostano da sole.

## Il salotto a riposo

All'inizio, e quando finisce una puntata, si clicca in giro (o si usano i pulsanti in basso):

- **tasto play sullo schermo:** elenco delle puntate. `#giornata_1_demo.md` nell'URL apre l'elenco già su quella;
- **lavagna:** top e flop 11 di una giornata a scelta;
- **coppa grande a sinistra:** classifica attuale o dopo una giornata a scelta;
- **maglia:** rosa, risultati e posizioni di ogni squadra;
- **cornetti sul tavolino:** li offre chi è ultimo in classifica;
- **chi fa i pronostici** (vicino all'albero): le partite della prossima giornata, con i precedenti e i segni, e i suoi 11 leoni, i giocatori consigliati;
- **altri personaggi:** una frase ciascuno, che cambia a ogni click;
- **freccia "Vai a Bordo Campo":** si entra nella TV e si trova Pietro che zappa l'orto. Si parla con lui e con la coppia Ciccio&Joker, che sullo sfondo chiacchiera per conto suo, si colgono le cipolle, si tira in porta, dal tabellone si aprono i risultati.

Se nessuno clicca, ogni tanto due personaggi battibeccano da soli. Dall'8 dicembre al 6 gennaio ci sono albero e lucine; se il primo in classifica è cambiato, all'ingresso piovono coriandoli.

Durante la puntata: Spazio / Invio / → / click = avanti (completa la frase se sta ancora scrivendo), ← / Backspace = indietro.
Il menu "Tema" salta a una sezione, "Salottino" torna al salotto.

## Moduli in `js/`

`parser` (md → battute), `cast` (personaggi, alias, colori), `toon` (materiali, texture), `sculpt` (superfici scolpite: capelli, vestiti, mani), `faces` (volti dipinti),
`characters` (personaggi chibi), `studio` (scenografia: maxischermo, poltrone, arredo), `pitchside` (bordo campo, dentro la TV), `scene` (luci, camera), `dialog` (box testo), `board` (grafiche), `panels` (schermate che si aprono dagli oggetti), `banter` (battibecchi), `decor` (Natale, cornetti, freccia), `garden` (l'orto a bordo campo),
`intro` (sigla), `logo` (il logo che si compone), `jingle` (la musica della sigla, generata dal codice), `music` e `tunes` (sottofondo: ogni stanza vuole un motivetto in `tunes`, con il nome della sua voce di `studio`), `player` (avanti/indietro), `episodes` (elenco e caricamento puntate), `auth` (login Supabase), `login` (pagina iniziale), `main` (collega tutto il salotto).

## Grafica

`css/style.css` ha colori e componenti comuni (variabili in `:root`); `gazzetta.css`, `sede.css`, `borgo.css`, `baia.css`, `casa.css`, `vetta.css` e `stadio.css` (sopra `borgo.css`) e `cantiere.css` cambiano solo quello che è diverso. Il carattere è Archivo
(`asset/fonts`), variabile in peso e larghezza; "Archivo Scena" è lo stesso file, stretto, per le scritte dentro le scene 3D. Le icone stanno in `asset/icons.svg`.

## Dati di lavagna, coppe e personaggi

Con il login dalla tabella `gioco`, altrimenti da `demo/`:

- `top11_N` (`demo/top11.json`), uno per giornata: `[{ title, rows: [{ label, chips: [{ name, detail }] }], caption }]`;
- `studio` (`demo/studio.json`): `{ classifiche: [{ giornata, righe: [{ squadra, chi, punti, giocate, V, N, P, gf, gs, fantapunti }] }], frasi: { personaggio: [testo] }, scambi: [[{ chi, testo }]],
  campo: { pietro, ciccio, spaventapasseri, cipolle: [testo], duetti: [[{ chi: 'ciccio' o 'joker', testo }]] },
  leoni: { title, rows, caption } (una grafica come in `top11_N`),
  squadre: [{ squadra, crediti, rosa: [{ nome, ruolo, squadra, costo }], risultati: [{ giornata, avversario, casa, gf, gs, fantapunti, posizione }] }],
  prossima: { giornata, partite: [{ casa, trasferta, precedenti: [{ giornata, casa, trasferta, risultato }], pronostico: { segno, testo } }] } }`, dove `pronostico` è facoltativo,
  dalla giornata più recente. In locale vince `data/studio.json`, se c'è (non versionato).

## La sede (`sede.html`)

La sede della lega: gli agenti dei servizi segreti, il librone del regolamento e i podi di tutte le stagioni.
`js/sede` (agenti e cosa si clicca), `js/hq` (scenografia), `js/puma` (il puma nero che cammina qui e nella sala trofei del cantiere), `js/room` (camera, click e dialoghi, in comune con la Gazzetta). I testi stanno in `studio`, alla voce
`sede`: `{ motto, regolamento: [{ titolo, articoli: [testo] }], albo: [{ stagione, torneo, podio: [{ squadra, chi }], nota }], agenti: { a66, a65, sv, a500: [testo] }, presidente: { nome, frasi: [testo], ritratto } }`,
con l'albo dalla stagione più recente e il podio vuoto se il torneo è in corso.

## La Gazzetta (`gazzetta.html`)

La redazione del giornale della lega, una vecchia tipografia in noce, ottone e verde bottiglia dove il rosa è solo della carta: si parla con chi ci lavora e, dalle prime pagine appese o dalla rotativa, si sfogliano le edizioni. La camera segue un po' il mouse; sugli schermi stretti ci si sposta trascinando. Titoli in Bodoni Moda e testi in Newsreader (`asset/fonts`, caricati solo qui). In vetrina ci sono gli Allenatori del Mese.
`js/gazzetta` (ruoli e aspetto), `js/newsroom` (scenografia), `js/room`. I testi stanno in `studio`, alla voce `gazzetta`:
`{ testata, edizioni: [{ giornata, data, titolo }], premi: [{ mese, mister, squadra, chi, giornata, nota }], redazione: { direttore, vice, tuttofare, illustratore, inviata: { nome, ruolo, frasi: [testo], ritratto } } }`, con edizioni e premi (allenatore del mese) dal più recente;
`ritratto` è facoltativo ed è l'immagine stessa (`data:image/...`).
Le pagine stanno nella tabella `gioco`, una riga `gazzetta_N` per edizione (`demo/gazzetta.json`): `{ pagine: [indirizzo dell'immagine] }`. In locale vince `data/gazzetta_N.json`.

## Il bar (`bar.html`) e le fogne (`fogne.html`)

Il bar della lega: il gestore al bancone, un mister che tratta, i calciatori fra i tavoli, il menù, il conto (una birra per ogni gol subito) e il registro degli scambi.
Dal tombino, da cui ogni tanto esce un braccio, si scende nelle fogne; dalla scaletta si risale.
`js/bar` e `js/fogne` (chi c'è e cosa si clicca), `js/barroom` e `js/sewer` (scenografia), `js/room`. I testi stanno in `studio`:

- `bar`: `{ insegna, menu: [{ nome, prezzo, nota }], conto: { giornata, nota, righe: [{ chi, squadra, birre }] }, scambi: [{ data, titolo, parti: [{ squadra, prende: [nome] }], nota }], gente: { barista, mister, stella, mezzala, terzino, vice, partente: { nome, ruolo, frasi: [testo], ritratto } } }`;
- `fogne`: `{ cartello, scheda: { titolo, capitoli: [{ titolo, articoli: [testo] }] }, gente: { arancio, rosso, blu, viola, maestro: { nome, ruolo, frasi } } }`.

Chi manca in `gente` non compare in scena; `ritratto` è facoltativo.

## Il borgo (`borgo.html`)

La sede di una squadra, la sera della festa patronale. Due luoghi nella stessa scena, come nel castello: la piazza (si entra dal portico sotto le luminarie; scalinata, palazzo col presidente al balcone, pasticceria, panchina, Ape del comizio, maxischermo sulla cassarmonica)
e, giù dal pozzo, il frantoio degli stregoni. "Festa" e "Taranta" fanno partire la pizzica: luci in corsa, tutti ballano, fuochi d'artificio e tamburello; "Macina" estrae un incantesimo.
`js/borgo` (chi c'è, dove e cosa si clicca), `js/village` (piazza), `js/luminarie` (lampadine, fuochi, pizzica), `js/cave` (frantoio), `js/room`. I testi stanno in `studio`, alla voce
`borgo`: `{ nome, insegna, motto, tv, bar, zerbino, esonero, candidato: { nome, slogan }, vetrina: { nota, pupilli, bidoni, forno: [{ nome, costo, nota }] },
bilancio: { crediti, valore, cari: [{ nome, costo }] }, comunicati: [{ data, titolo, testo }], manifesti: [{ titolo, testo }], incantesimi: [{ titolo, testo, esito }],
risultati (come in squadre), gente: { presidente, mister, candidato, fantasista, ala, lungo, strega, paziente: { nome, ruolo, frasi: [testo], ritratto } } }`.
`nome` è anche il cartello sulla mappa; `esonero` è una data: il cartello conta i giorni da solo.

## La baia (`baia.html`)

La sede di una squadra rimasta in ritiro al mare: albergo col presidente al balconcino, reception, set del mister, banco del bar, computer col Wi-Fi in un'altra lingua.
`js/baia` (chi c'è e cosa si clicca), `js/seaside` (scenografia), `js/room`. I testi stanno in `studio`, alla voce
`baia`: `{ nome, insegna, motto, tv, bar, striscione, ciak: { titolo, regia, scena, ripresa }, manifesto: { nome, slogan }, vetrina, bilancio, comunicati, manifesti, risultati (come nel borgo),
copione: [{ titolo, testo, esito }], wifi: { titolo, avviso, aiuto, conferma, annulla, esiti: [testo] },
gente: { presidente, mister, cortigiana, capitano, ammonito, panchina, bagnante: { nome, ruolo, frasi: [testo], ritratto } } }`. `panchina` sono due persone con una voce sola.

## Il castello (`castello.html`)

La sede di una squadra che si è fatta impero, accanto a San Luca, sulla Via degli Dei. Due luoghi nella stessa scena: la campagna all'alba (aia del contadino, cantina, foglietto delle prove, strada coi cipressi)
e la corte dentro le mura (trono, editti, segrete, arazzo della stagione). Dal portone si va dall'una all'altra in volo: sono i `places` di `js/room`.
`js/castello` (chi c'è, dove e cosa si clicca), `js/castle` (paesaggio e castello), `js/room`. I testi stanno in `studio`, alla voce
`castello`: `{ nome, insegna, motto, tv, bar, cartello, vetrina, bilancio, comunicati, risultati (come nel borgo), segrete, foglietto: [{ titolo, testo, esito }],
gente: { contadino, cuccioli, imperatore, direttore, capitano, fantasma, incedibile: { nome, ruolo, frasi: [testo], ritratto } } }`. `cuccioli` sono due persone con una voce sola.

## La tana (`tana.html`)

La sede di una squadra dentro il muro di una casa: una città di topi fatta con le cose perse dagli umani, in scala, con la cucina e il gatto oltre il buco nel battiscopa. Due luoghi nella stessa scena, come nel castello:
la città e, giù dal tombino, la cantina dei giochi truccati. Il dado fa saltellare chi è in castigo, che torna sempre al via; la ruota estrae un castigo. La sveglia segna l'ora vera. Personaggi originali: il topo è `sweeper`, l'anatra in castigo `mallard` (`js/characters`).
`js/tana` (chi c'è, dove e cosa si clicca), `js/burrow` (scenografia, dado e ruota), `js/room`. I testi stanno in `studio`, alla voce
`tana`: `{ nome, insegna, motto, tv, bar, cartello, cantina, vetrina, bilancio, comunicati, risultati (come nel borgo), gatto, giochi, castighi: [{ titolo, testo, esito }],
gente: { mister, vice, capitano, vicecapitano, bomber, castigato, guardia, dimenticato: { nome, ruolo, frasi: [testo], ritratto } } }`.

## La casa (`casa.html`)

La sede di una squadra in silenzio stampa: una casetta in sezione, di sera e sotto la neve, con la finestra sullo stadio. Il
portavoce è il lupo che dorme sul tappeto. "Silenzio" avvicina la camera alla finestra, abbassa le luci e fa passare una frase alla volta.

`js/casa` (chi c'è e cosa si clicca), `js/den` (scenografia), `js/wolf` (il lupo), `js/room`. I testi stanno in `studio`, alla voce
`casa`: `{ nome, insegna, zerbino, chiamata, tv, vetrina, bilancio, comunicati, risultati (come nel borgo),
dispensa, asta: [{ titolo, testo, esito }], coinquilino: [{ titolo, testo }] (una risposta ogni volta che si bussa),
silenzio: [{ titolo, testo }] (massimo 7: i tempi sono in css/casa.css), gente: { padrone, lupo, bomber, portieri, panchinaro, veterano, autogol } }`.

## La vetta (`vetta.html`)

La sede di una squadra che non ha ancora scelto il nome: un rifugio in montagna dove quello che manca è un cubo a scacchi con scritto
cosa dovrebbe esserci ("Consegna la fase 2" lo fa arrivare). Cinque luoghi nella stessa scena, dal menu in alto: i consulenti al PC
sulla terrazza, il rifugio, la scacchiera gigante, la pista e, in funivia, la cima sopra le nuvole, con le altre squadre in classifica
come vette più basse. Ogni click finisce in parcella. I gatti girano per conto loro.

A scacchi si gioca davvero, ma il presidente non perde mai: se si mette male un pezzo dell'avversario sparisce, e ha sempre una scusa.

`js/vetta` (chi c'è e cosa si clicca), `js/alps` (scenografia a valle), `js/summit` (montagne, cielo, cabina e cima), `js/cat` (i gatti), `js/chess` (regole e
risposte), `js/chessboard` (la scacchiera su cui si gioca), `js/slides` (le slide), `js/room`. I testi stanno in `studio`, alla voce `vetta`:
`{ squadra, nome, insegna, tv, vetrina, bilancio, comunicati, risultati (come nel borgo), slide: [{ tipo, titolo, fonte, ... }] (i tipi sono in js/slides),
parcella: { ogni_secondo, voci, chiusura }, nomi, topo, dritte, libro: [{ titolo o nome, testo, esito }] (uno a ogni click, tranne il libro),
scacchi (le frasi, vedi js/chessboard), panorama: [{ chi, squadra, punti, distacco, nota }], chatter,
gente: { presidente, analista, senior, manager, partner, digiuno, re, impantanato, stakanov, guru, rigoristi, arrocco, pedone, alfiere, regina, stallo } }`.

## Lo stadio (`stadio.html`)

La vigilia della prossima giornata, di notte. Sei luoghi nella stessa scena, dal menu in alto: il piazzale coi portici, il tunnel con i due spogliatoi, la sala stampa
(le domande le fa chi gioca), il campo, la curva coi cartoncini che si girano e la torre sopra la città. Gli allenatori di ogni sfida hanno il loro angolo e si parlano.
In campo le probabili formazioni sono miniature da calcio a dito: si sceglie la sfida e scivolano al loro posto; un click apre la figurina. "Tira" è il gioco: si trascina indietro la pedina e si lascia
(da tastiera frecce e Spazio). Dalla torre si prova a far finire le partite e i fasci di luce, uno per squadra, salgono e scendono con la classifica.

`js/stadio` (chi c'è, cosa si clicca, il tiro), `js/forecourt` (piazzale, tunnel, sala stampa), `js/arena` (campo, gradinate, curva), `js/torre` (la cima, la città, `whatIf`), `js/pedina` (le miniature),
`js/flick` (la fisica del tiro), `js/room`. I testi stanno in `studio`, alla voce `stadio`:
`{ nome, insegna, nota, giornata, maglie: { club: [colore, colore] }, menu, muro: [{ titolo, testo, esito }], gente: { id: { nome, ruolo, squadra, color, look, frasi, ritratto } },
partite: [{ casa, trasferta: { squadra, chi, colori, cori: [testo] (tre righe, a tempo col tamburo), modulo, undici, panchina, fermi }, precedenti, pronostico, cartoncini: [[testo, "casa" | "trasferta", striscione]] (una coreografia alla volta; lo striscione è facoltativo), dialoghi, nuvolette: [[{ chi, testo }]],
domande: [{ domanda, risposta }] }], classifica }`. L'ordine delle partite decide il luogo: piazzale, tunnel, sala stampa, curva (con due sole, piazzale e sala stampa). Un esempio è in `demo/studio.json`.

## Il cantiere (`cantiere.html`)

Una torre in costruzione su un'isola sospesa, aperta davanti come una casa di bambola: sei piani uniti da un montacarichi, e più si sale più è tardi.
All'ingresso si sceglie: **turno di lavoro** (una storia con missioni, salvata nel browser e da riprendere) o **visita libera** (tutto aperto, nessun compito).
`#gioca` e `#visita` nell'indirizzo saltano la scelta. In tutti e due i modi si contano le curiosità trovate.
Comandi: frecce o WASD, oppure tocco dove andare; Spazio / Invio / E per parlare; "Piani" chiama il montacarichi da dovunque.

- `js/cantiere`: movimento, camera, montacarichi, dialoghi, modalità. `js/quest`: condizioni e obiettivi.
- `js/tower`: `AREAS` (quota, confini e camera di ogni piano), isola, scheletro, gru, calendario, cielo che cambia con l'altezza.
- `js/yard` (piazzale) e `js/floors` (fondamenta, sogni, progetto, consiglio): le scenografie. `js/curios`: le curiosità, una funzione per `kind`.
- `js/games`: la gru e i rigori.
- `js/archive`: la stanza nascosta (`archivio`), le sue curiosità e la talpa.

Tutti i testi stanno in un JSON: con il login quello vero, dalla tabella `gioco` di Supabase, altrimenti la demo inventata `demo/cantiere.json`,
che fa da esempio del formato. In locale vince `data/cantiere.json`, se c'è (non versionato).

- `npcs`, `items` e `secrets` hanno `floor` (senza, `piazzale`) e `x`, `z` rispetto al piano. `floors[].if` = segni che servono per entrarci.
- Segni: parlare (`set`), raccogliere o usare qualcosa (il suo `id`), arrivare a un piano (`piano:<id>`), `visita`. Gli obiettivi (`at`) puntano a uno di questi `id`.
- `chatter`: le nuvolette che escono da sole quando nessuno parla col giocatore (con `js/banter`): `{ if?, lines: [[id, testo], ...] }`, tutti dello stesso piano.
- Un piano con `hidden` in `AREAS` non è nel montacarichi e non si vede da fuori: ci porta solo la curiosità con `to: "<id>"` (`enter` = l'etichetta quando il passaggio è
  aperto, `after: "piano:<id>"` lo tiene aperto). Le curiosità di là entrano nel conto solo dopo averla scoperta. Il suo motivetto, in `js/tunes`, si chiama come il piano.
- `seat: true` = il personaggio sta seduto in poltrona; `scale` ne cambia la taglia.
- `game` in una risposta o in una curiosità fa partire un gioco: `gru` o `rigori`. `front`, nel codice, è per le cose grandi da guardare di fronte.

`node test/cantiere.test.mjs [file.json]` gioca la storia fino in fondo e controlla che non si blocchi.

## Formato di una puntata

Titolo `# ...`, sezioni `## ...`, battute `NOME: testo` o `**NOME:** testo`. Esempio in `demo/`.
Una sezione che inizia con `## Bordo campo` è l'intervista: la camera entra nella TV e in campo ci sono l'ospite e l'inviato di `PITCHSIDE`
(in `js/cast.js`): `PIETRO` o `CICCIO&JOKER`, secondo chi parla nella sezione. Finita la sezione si torna in studio.

Le righe `> ` in una sezione sono una grafica, visibile dalla battuta dopo fino a fine sezione: `> S: Nome (dettaglio) | Nome` è una riga
con etichetta (1–4 lettere maiuscole, o i segni `1` e `2` dei pronostici), senza etichetta è la didascalia. Con l'etichetta `POR` diventa un campo (`ATT`, `CEN`, `DIF`, `POR`).

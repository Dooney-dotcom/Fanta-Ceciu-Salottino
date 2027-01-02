import { renderGraphic, fitGraphic } from './board.js';
import { episodeLabel } from './episodes.js';

export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

/** Icona di asset/icons.svg. */
const icon = (name) => {
  const box = document.createElement('template');
  box.innerHTML = `<svg class="icon" aria-hidden="true"><use href="asset/icons.svg#${name}"/></svg>`;
  return box.content.firstChild;
};

const COLUMNS = [['punti', 'Pt', 'Punti'], ['giocate', 'G', 'Giocate'], ['V', 'V', 'Vinte'], ['N', 'N', 'Pareggiate'], ['P', 'P', 'Perse'],
  ['gf', 'GF', 'Gol fatti'], ['gs', 'GS', 'Gol subiti'], ['fantapunti', 'FP', 'Fantapunti']];

const ROLES = [['P', 'Portieri'], ['D', 'Difensori'], ['C', 'Centrocampisti'], ['A', 'Attaccanti']];
const roleTitle = (role, textContent) => {
  const h = el('h4', { textContent });
  h.dataset.role = role;
  return h;
};
const num = (x) => x.toLocaleString('it-IT');

/** Schermate che si aprono dagli oggetti del salotto, tutte nello stesso <dialog>: puntate, top e flop, classifica, pronostici, squadre, regolamento, albo d'oro, edizioni della Gazzetta, allenatore del mese. */
export function createPanels(root) {
  const heading = root.querySelector('h2');
  const body = root.querySelector('.panel-body');
  // il contenuto copre tutto il <dialog>: se il click arriva proprio a lui, era fuori
  root.addEventListener('click', (e) => { if (e.target === root || e.target.closest('.panel-close')) root.close(); });

  function open(title, kind, ...nodes) {
    heading.textContent = title;
    root.dataset.kind = kind;
    body.replaceChildren(...nodes);
    if (!root.open) root.showModal();
  }

  const picker = (options, onChange, label = 'Giornata') => {
    const select = el('select', {}, ...options);
    select.addEventListener('change', () => onChange(select.value));
    return el('label', { className: 'pill' }, el('span', { textContent: label }), select);
  };

  function episodes(files, onPick, wanted) {
    const buttons = files.map((file) => {
      const b = el('button', { type: 'button', className: 'panel-episode' }, icon('play'), episodeLabel(file));
      b.addEventListener('click', () => { root.close(); onPick(file); });
      return b;
    });
    open('Scegli la puntata', 'episodes', ...buttons);
    buttons[Math.max(0, files.indexOf(wanted))]?.focus();
  }

  /** giornate: dalla più recente. load(giornata) → [{ title, rows, caption }]. */
  function elevens(giornate, load) {
    const tabs = el('div', { className: 'panel-tabs' });
    const board = el('div', { className: 'board' });
    let shown = 0; // top o flop: resta quella scelta anche cambiando giornata
    let asked;

    function show(list) {
      const draw = (i) => {
        shown = i;
        [...tabs.children].forEach((b, n) => b.setAttribute('aria-pressed', n === i));
        renderGraphic(board, list[i], list[i].title);
        fitGraphic(board);
      };
      tabs.replaceChildren(...list.map((g, i) => {
        const b = el('button', { type: 'button', textContent: g.title.split(' – ')[0] });
        b.addEventListener('click', () => draw(i));
        return b;
      }));
      if (list.length) draw(Math.min(shown, list.length - 1));
      else board.replaceChildren(el('p', { className: 'panel-empty', textContent: 'Per questa giornata non ci sono top e flop.' }));
    }
    async function pick(giornata) {
      asked = giornata;
      try {
        const list = await load(giornata);
        if (asked === giornata) show(list); // intanto se ne può essere scelta un'altra
      } catch (err) {
        console.error(err);
        if (asked !== giornata) return;
        tabs.replaceChildren();
        board.replaceChildren(el('p', { className: 'panel-empty', textContent: 'Top e flop non raggiungibili, riprova tra poco.' }));
      }
    }
    const options = giornate.map((n) => new Option(n, n));
    open('Top e flop', 'elevens', el('div', { className: 'panel-bar' }, picker(options, pick), tabs), board);
    pick(String(giornate[0]));
  }

  /** classifiche: [{ giornata, righe }] dalla più recente; la prima è quella attuale. */
  function table(classifiche) {
    const rows = el('tbody');
    const show = (i) => rows.replaceChildren(...classifiche[i].righe.map((r, n) => el('tr', {},
      el('td', { textContent: n + 1 }),
      el('th', { scope: 'row', textContent: r.squadra }, el('small', { textContent: r.chi ?? '' })),
      ...COLUMNS.map(([key]) => el('td', { textContent: num(r[key]) })))));
    const head = el('tr', {}, el('th', { scope: 'col', textContent: '#' }), el('th', { scope: 'col', textContent: 'Squadra' }),
      ...COLUMNS.map(([, short, title]) => el('th', { scope: 'col', title, textContent: short })));
    const options = classifiche.map(({ giornata }, i) => new Option(i ? giornata : `Attuale (dopo la ${giornata}ª)`, i));
    open('Classifica', 'table', el('div', { className: 'panel-bar' }, picker(options, show)),
      el('div', { className: 'panel-scroll' }, el('table', {}, el('thead', {}, head), rows)));
    show(0);
  }

  /** Il pronostico come sulla schedina: le tre caselle, con quella giocata piena ("1X" ne riempie due). */
  const schedina = (segno) => {
    const box = el('span', { className: 'schedina' }, ...['1', 'X', '2'].map((s) => el('b', { textContent: s, className: segno.toUpperCase().includes(s) ? 'on' : '' })));
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', `Segno ${segno}`);
    return box;
  };

  /** partite: [{ casa, trasferta, precedenti: [{ giornata, casa, trasferta, risultato }], pronostico: { segno, testo } }] */
  const matches = (partite) => partite.map(({ casa, trasferta, precedenti, pronostico }) => el('article', { className: 'panel-match' },
      el('h3', {}, el('span', { textContent: casa }), el('i', { textContent: 'vs' }), el('span', { textContent: trasferta })),
      ...(precedenti.length ? precedenti.map((p) => el('p', { textContent: `Giornata ${p.giornata}: ${p.casa} – ${p.trasferta} ${p.risultato}` }))
        : [el('p', { textContent: 'Nessun precedente in questa stagione' })]),
      ...(pronostico ? [el('p', { className: 'panel-tip' }, schedina(String(pronostico.segno)), pronostico.testo)] : [])));

  /** I consigli di chi fa i pronostici: who = personaggio, says = cosa dice, prossima = { giornata, partite }, leoni = grafica con gli undici consigliati. */
  function oracle({ who, says, prossima, leoni }) {
    const content = el('div', { className: 'oracle-content' });
    const views = [
      prossima && [`Pronostici, giornata ${prossima.giornata}`, () => content.replaceChildren(el('div', { className: 'panel-scroll panel-list' }, ...matches(prossima.partite)))],
      leoni && ['I miei 11 leoni', () => {
        const board = el('div', { className: 'board' });
        content.replaceChildren(board);
        renderGraphic(board, leoni, leoni.title);
        fitGraphic(board);
      }],
    ].filter(Boolean);
    const tabs = el('div', { className: 'panel-tabs' }, ...views.map(([textContent, draw], i) => {
      const b = el('button', { type: 'button', textContent });
      b.addEventListener('click', () => {
        [...tabs.children].forEach((t, n) => t.setAttribute('aria-pressed', n === i));
        draw();
      });
      return b;
    }));
    open(who.name, 'oracle', el('div', { className: 'oracle-says' }, el('img', { src: who.portrait, alt: '' }), el('p', { textContent: says })), tabs, content);
    tabs.firstChild?.click();
  }

  /** Tutte le partite di una giornata a scelta, ricavate dai risultati delle squadre. */
  function results(squadre) {
    const list = el('div', { className: 'panel-scroll panel-list' });
    const of = (name, n) => squadre.find((s) => s.squadra === name).risultati.find((r) => r.giornata === n);
    const show = (n) => list.replaceChildren(...squadre.map((s) => [s.squadra, of(s.squadra, Number(n))]).filter(([, r]) => r?.casa).map(([casa, r]) => el('article', { className: 'panel-match' },
      el('h3', {}, el('span', { textContent: casa }), el('b', { textContent: `${r.gf}-${r.gs}` }), el('span', { textContent: r.avversario })),
      el('p', { textContent: `Fantapunti: ${num(r.fantapunti)} a ${num(of(r.avversario, Number(n)).fantapunti)}` }))));
    const giornate = squadre[0].risultati.map((r) => r.giornata);
    open('Risultati', 'results', el('div', { className: 'panel-bar' }, picker(giornate.map((n) => new Option(n, n)), show)), list);
    show(giornate[0]);
  }

  /** Le partite di una squadra, dalla più recente, con la posizione dopo ognuna. */
  function resultsTable(risultati) {
    const head = el('tr', {}, ...[['G', 'Giornata'], ['Avversario', ''], ['Ris.', 'Risultato'], ['FP', 'Fantapunti'], ['Pos.', 'Posizione in classifica dopo la giornata']]
      .map(([textContent, title]) => el('th', { scope: 'col', title, textContent })));
    const rows = risultati.map((r) => {
      const row = el('tr', {}, el('td', { textContent: r.giornata }), el('th', { scope: 'row', textContent: r.avversario }, el('small', { textContent: r.casa ? 'in casa' : 'in trasferta' })),
        el('td', {}, el('b', { textContent: `${r.gf}-${r.gs}` })), el('td', { textContent: num(r.fantapunti) }), el('td', { textContent: `${r.posizione}°` }));
      row.dataset.esito = r.gf > r.gs ? 'V' : r.gf < r.gs ? 'P' : 'N';
      return row;
    });
    return el('table', {}, el('thead', {}, head), el('tbody', {}, ...rows));
  }

  /** squadre: [{ squadra, crediti, rosa, risultati }], nell'ordine della classifica. */
  function squads(squadre) {
    const card = el('div', { className: 'panel-scroll' });
    const show = (i) => {
      const { crediti, rosa, risultati } = squadre[i];
      const spent = rosa.reduce((sum, g) => sum + g.costo, 0);
      card.replaceChildren(
        el('h3', { textContent: 'Rosa' }), el('p', { textContent: `${num(spent)} crediti spesi, ${num(crediti)} rimasti` }),
        ...ROLES.map(([role, title]) => el('section', { className: 'panel-role' }, roleTitle(role, title),
          el('ul', {}, ...rosa.filter((g) => g.ruolo === role).sort((a, b) => b.costo - a.costo).map((g) => el('li', {}, `${g.nome} `, el('small', { textContent: g.squadra }), el('b', { textContent: g.costo })))))),
        el('h3', { textContent: 'Risultati' }), resultsTable(risultati),
      );
      card.scrollTop = 0;
    };
    open('Le squadre', 'squads', el('div', { className: 'panel-bar' }, picker(squadre.map((s, i) => new Option(`${i + 1}. ${s.squadra}`, i)), show, 'Squadra')), card);
    show(0);
  }

  /** Il librone. capitoli: [{ titolo, articoli: [testo] }]; gli articoli si numerano di seguito. */
  function rules(capitoli, title = 'Regolamento') {
    let n = 0;
    open(title, 'rules', el('div', { className: 'panel-pages' }, ...capitoli.map(({ titolo, articoli }) => {
      const list = el('ol', { start: n + 1 }, ...articoli.map((textContent) => el('li', { textContent })));
      n += articoli.length;
      return el('section', {}, el('h3', { textContent: titolo }), list);
    })));
    body.scrollTop = 0;
  }

  /** albo: [{ stagione, torneo, podio: [{ squadra, chi }], nota }] dalla più recente; podio vuoto = ancora in corso. */
  function honours(albo) {
    open("Albo d'oro", 'honours', ...albo.map(({ stagione, torneo, podio, nota }) => el('article', { className: 'panel-match' },
      el('h3', { textContent: `${torneo} ${stagione}` }),
      ...(podio.length ? [el('ol', {}, ...podio.map(({ squadra, chi }) => el('li', {}, `${squadra} `, el('small', { textContent: chi ?? '' }))))] : []),
      ...(nota ? [el('p', { textContent: nota })] : []))));
    body.scrollTop = 0;
  }

  /** testata = il nome del giornale. edizioni: [{ giornata, data, titolo }] dalla più recente. load(giornata) → indirizzi delle immagini delle pagine. first = da quale si parte. */
  function editions(testata, edizioni, load, first = 0) {
    const paper = el('div', { className: 'panel-scroll panel-paper', tabIndex: 0 });
    const title = el('h3', { className: 'panel-title' });
    const date = el('span', { className: 'panel-date' });
    const pages = el('div', { className: 'panel-sheets' });
    paper.append(title, pages);
    const say = (textContent) => pages.replaceChildren(el('p', { className: 'panel-empty', textContent }));
    let asked;
    async function show(i) {
      asked = i;
      const { giornata, data, titolo } = edizioni[i];
      date.textContent = new Date(data).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      title.textContent = titolo;
      say('In stampa…');
      try {
        const images = await load(giornata);
        if (asked !== i) return; // intanto se ne può essere scelta un'altra
        if (!images.length) return say('Questa edizione non è ancora in archivio.');
        pages.replaceChildren(...images.map((src, n) => el('img', { src, alt: `Pagina ${n + 1} di ${images.length}`, decoding: 'async' })));
        paper.scrollTop = 0;
      } catch (err) {
        console.error(err);
        if (asked === i) say('Edizione non raggiungibile, riprova tra poco.');
      }
    }
    const select = picker(edizioni.map((e, i) => new Option(e.giornata, i, i === first, i === first)), (i) => show(Number(i)));
    open(testata, 'editions', el('div', { className: 'panel-bar' }, select, date), paper);
    show(first);
  }

  /** premi: [{ mese, mister, squadra, chi, giornata, nota }] dal più recente. read(giornata) → apre quell'edizione della Gazzetta, o null se non c'è. */
  function awards(premi, read) {
    open('Allenatore del Mese', 'awards', ...premi.map(({ mese, mister, squadra, chi, giornata, nota }) => {
      const go = read(giornata);
      const button = go && el('button', { type: 'button', textContent: 'Leggi la Gazzetta' });
      button?.addEventListener('click', go);
      return el('article', { className: 'panel-match' }, el('p', { className: 'panel-month', textContent: mese }),
        el('div', {}, el('h3', {}, mister, el('small', { textContent: `${squadra} · ${chi}` })), el('p', { textContent: nota }), ...(button ? [button] : [])));
    }));
    body.scrollTop = 0;
  }

  /** La lavagna del bar. voci: [{ nome, prezzo, nota }]. */
  function menu(voci) {
    open('Il menù', 'menu', el('ul', {}, ...voci.map(({ nome, prezzo, nota }) => el('li', {}, el('b', { textContent: nome }), el('span', { textContent: prezzo }), el('small', { textContent: nota })))));
    body.scrollTop = 0;
  }

  /** Il quaderno dei debiti: una birra per ogni gol subito. righe: [{ chi, squadra, birre }] da chi ne deve di più. */
  function tab({ giornata, nota, righe }) {
    open('Il conto', 'tab', el('p', { className: 'tab-note', textContent: `${nota} Aggiornato alla giornata ${giornata}.` }),
      el('ol', {}, ...righe.map(({ chi, squadra, birre }) => {
        const marks = el('span', { className: 'tally', role: 'img', ariaLabel: `${birre} birre` });
        for (let n = birre; n > 0; n -= 5) marks.append(el('i', { className: n >= 5 ? 'five' : '', style: `--n:${Math.min(4, n)}` }));
        return el('li', {}, el('h3', {}, chi, el('small', { textContent: squadra })), marks, el('b', { textContent: birre }));
      })));
    body.scrollTop = 0;
  }

  /** Il registro degli scambi chiusi al bar, dal più recente: [{ data, titolo, parti: [{ squadra, prende: [nome] }], nota }]. */
  function trades(scambi) {
    open('Il registro degli scambi', 'trades', ...scambi.map(({ data, titolo, parti, nota }) => el('article', { className: 'panel-match' },
      el('p', { className: 'panel-month', textContent: new Date(data).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) }),
      el('h3', { textContent: titolo }),
      el('div', { className: 'trade' }, ...parti.map(({ squadra, prende }) => el('section', {}, el('h4', { textContent: `${squadra} prende` }), el('ul', {}, ...prende.map((textContent) => el('li', { textContent })))))),
      el('p', { textContent: nota }))));
    body.scrollTop = 0;
  }

  /** Schede in fila: comunicati, manifesti, incantesimi. voci: [{ titolo, testo, data, esito }], data ed esito facoltativi; extra = altro da mettere in cima. */
  function cards(title, kind, voci, ...extra) {
    open(title, kind, ...extra, ...voci.map(({ titolo, testo, data, esito }) => el('article', { className: 'panel-card' },
      ...(data ? [el('p', { className: 'panel-month', textContent: new Date(data).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) })] : []),
      el('h3', { textContent: titolo }), el('p', { textContent: testo }), ...(esito ? [el('p', { className: 'panel-outcome', textContent: esito })] : []))));
    body.scrollTop = 0;
  }

  /** Le carte del palazzo: bilancio { crediti, valore, cari: [{ nome, costo }] } e comunicati. */
  function palace(comunicati, { crediti, valore, cari }) {
    cards('La direzione comunica', 'palace', comunicati, el('section', { className: 'palace-sums' },
      el('p', {}, el('b', { textContent: num(valore) }), 'valore della rosa'), el('p', {}, el('b', { textContent: num(crediti) }), 'crediti in cassa'),
      el('p', { className: 'palace-top', textContent: `I più cari: ${cari.map(({ nome, costo }) => `${nome} (${costo})`).join(', ')}` })));
  }

  /** La vetrina: la rosa come pasticcini (o altro da mangiare: title e trays cambiano i titoli). { nota, pupilli, bidoni, forno }, ognuno [{ nome, costo, nota }]. */
  function pastries({ nota, pupilli, bidoni, forno }, title = 'La vetrina', trays = ['Pupilli', 'Bidoni', 'Ancora in forno']) {
    const tray = (title, className, voci) => el('section', { className: `tray ${className}` }, el('h3', { textContent: title }),
      el('ul', {}, ...voci.map((g) => el('li', {}, el('b', { textContent: g.nome }), el('span', { textContent: num(g.costo) }), ...(g.nota ? [el('small', { textContent: g.nota })] : [])))));
    open(title, 'pastries', el('p', { className: 'tab-note', textContent: nota }), tray(trays[0], 'full', pupilli), tray(trays[1], 'empty', bidoni), tray(trays[2], 'oven', forno));
    body.scrollTop = 0;
  }

  /** La formazione da confermare in una lingua che non si capisce: ogni tasto prenota altri 25 ingressi al museo. { titolo, avviso, aiuto, conferma, annulla, esiti: [testo] } */
  function wifi({ titolo, avviso, aiuto, conferma, annulla, esiti }) {
    let clicks = 0;
    const tickets = el('b', { textContent: 0 });
    const says = el('p', { className: 'wifi-says', role: 'status', textContent: aiuto });
    const press = () => {
      says.textContent = esiti[clicks % esiti.length];
      tickets.textContent = num(++clicks * 25);
    };
    const buttons = [annulla, conferma].map((textContent) => {
      const b = el('button', { type: 'button', textContent });
      b.addEventListener('click', press);
      return b;
    });
    open(titolo, 'wifi', el('div', { className: 'wifi-window' }, el('p', { lang: 'eu', textContent: avviso }), el('div', { lang: 'eu' }, ...buttons)), says,
      el('p', { className: 'wifi-count' }, tickets, 'ingressi al museo prenotati'));
  }

  /** I risultati di una squadra sola. */
  function season(title, risultati) {
    open(title, 'season', el('div', { className: 'panel-scroll' }, resultsTable(risultati)));
  }

  addEventListener('resize', () => { if (root.open && root.dataset.kind === 'elevens') fitGraphic(body.querySelector('.board')); });
  return { show: open, episodes, elevens, table, results, squads, rules, honours, editions, awards, menu, tab, trades, oracle, cards, palace, pastries, wifi, season, close: () => root.close(), get isOpen() { return root.open; } };
}

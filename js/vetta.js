import { Vector3 } from 'three';
import { STUCK, TABLE, THRONE, ZONES, buildAlps } from './alps.js';
import { makeCat } from './cat.js';
import { chessBoard, wins } from './chessboard.js';
import { hushMusic } from './music.js';
import { el } from './panels.js';
import { openRoom } from './room.js';
import { slideCanvas } from './slides.js';
import { PEAK, ROCK } from './summit.js';

// La vetta: la sede di una squadra, in cinque luoghi della stessa scena: 0 = il rifugio, 1 = la terrazza dei consulenti, 2 = la scacchiera, 3 = la pista, 4 = la cima sopra le nuvole, dove si sale in funivia.
// Nomi, frasi, slide, tariffe, partite e classifica stanno in "studio", alla voce "vetta"; qui solo i ruoli e l'aspetto.
const KIT = { outfit: 'player', standing: true, shirt: 0xf3f4f6, trim: 0xe4572e, socks: 0xe4572e, shoes: 0x2b2a2c, brows: -0.1, mood: 0.7 };
const player = (skin, look) => ({ ...KIT, skin, pants: skin, ...look }); // pantaloncini anche sulla neve: sotto si vede la pelle
const PLACES = ['rifugio', 'terrazza', 'scacchi', 'pista'];
const zone = (name, x, z, y = 0) => ({ place: PLACES.indexOf(name), x: ZONES[name] + x, y, z });
const consultant = (i, badge, look) => ({ ...zone('terrazza', TABLE.seats[i], TABLE.z - 0.95, 0.12), color: '#26303d', look: { outfit: 'analyst', badge, shirt: 0xf2f5f9, pants: 0x38404e, shoes: 0x3a2a22, brows: 0.1, mood: 0.3, ...look } });
const cat = (look, size = 1) => ({ make: makeCat, tall: 0.95 * size, color: '#7a5a3a', look: { size, ...look } });
const peak = (x, y, z) => ({ place: 4, x: PEAK.x + x, y: PEAK.y + y, z: PEAK.z + z });
const PEOPLE = {
  presidente: { ...zone('scacchi', -5.3, 0.9), turn: 0.45, color: '#4f5b34', look: { outfit: 'biker', standing: true, skin: 0xf6cfae, hair: 0x3a2821, iris: 0x6a6f74, stubble: 0.3, shirt: 0x25221f, tee: 0x66713f, trim: 0xd9802f, pants: 0x3b3e43, shoes: 0x1f1d1e, brows: -0.1, mood: 0.5 } },
  analista: consultant(0, 0xf2c21a, { skin: 0xf3cda6, hair: 0x6a4630, glasses: true, vest: 0x46536a, mood: -0.2, brows: 0.3 }),
  senior: consultant(1, 0x6fae2f, { skin: 0xe8b88f, hair: 0x33231c, cut: 'long', vest: 0x7d8a6a }),
  manager: consultant(2, 0xe8762c, { skin: 0xf0c39c, hair: 0x2b2220, beard: true, vest: 0x8a3f34, mood: 0.6 }),
  partner: consultant(3, 0x2b5cb8, { skin: 0xf4cda8, hair: 0xb9b5ae, cut: 'fade', vest: 0x26344f, mood: 0.9 }),
  digiuno: { ...zone('rifugio', 10.9, -0.8), turn: 0.3, look: player(0xf0c8a4, { cut: 'quiff', hair: 0x6a4a30, stubble: 0.4, number: 99, shirt: 0xf2c21a, trim: 0x2a2f38, mood: -0.8, brows: -0.5 }) },
  re: { ...zone('pista', THRONE.x + 0.08, THRONE.z + 0.35, THRONE.y), turn: THRONE.turn, color: '#8a6a12', look: player(0xf0c39c, { standing: false, pants: 0x3a3f4a, cut: 'fade', hair: 0x2b2220, beard: 0x2b2220, number: 90, crown: 0xf0bd3a, brows: 0.3, mood: 0.9 }) },
  impantanato: { ...zone('pista', STUCK.x, STUCK.z, -0.58), turn: -0.3, look: player(0xf0c39c, { cut: 'quiff', hair: 0x3a2a22, number: 94, mood: -0.3, brows: -0.5 }) },
  stakanov: { ...zone('pista', 4.9, -3.6), turn: 0.1, patrol: 0.4, look: player(0xf0c8a4, { cut: 'fade', hair: 0x4a3223, stubble: 0.5, number: 14, mood: 0.9 }) },
  arrocco: { ...zone('scacchi', -5, 4), ...cat({ fur: 0xe0893a, belly: 0xfbeedb, stripes: 0xb9602a, eyes: 0x8fb94a }, 1.18) },
  pedone: { ...zone('rifugio', -2.4, 2.9), ...cat({ fur: 0x2c2a30, belly: 0xf7f5f0, eyes: 0xf0c04a }) },
  alfiere: { ...zone('pista', -0.4, 3.2), ...cat({ fur: 0xf3e3c8, belly: 0xffffff, stripes: 0xd9b98a, eyes: 0x5fa8d8 }, 1.05) },
  regina: { ...zone('terrazza', 2.9, TABLE.z + 0.05, TABLE.y), ...cat({ fur: 0xf6efe4, belly: 0xd98a4a, sleepy: true }, 0.95), tall: 0.55 },
  guru: { ...peak(ROCK.x, ROCK.y, ROCK.z), turn: 0.3, color: '#263a86', look: { outfit: 'guru', standing: true, skin: 0xf0c8a4, hair: 0x6a4630, shirt: 0xfaf6ec, tie: 0xe4572e, pants: 0xfaf6ec, shoes: 0x8a6a4a, brows: -0.2, mood: 0.8 } },
  rigoristi: { ...peak(12, 0, -1.2), turn: -0.25, look: player(0xf0c8a4, { pair: [{ cut: 'quiff', hair: 0x7a5232, number: 30, mood: -0.4 }, { cut: 'fade', hair: 0xb5774a, stubble: 0.3, number: 8, brows: 0.2 }] }) },
  stallo: { ...peak(1.4, 0, 3.3), ...cat({ fur: 0x8d95a3, belly: 0xe8ebf0, stripes: 0x6a7280, eyes: 0x6fb6e0 }) },
};
const v = (x, y, z) => new Vector3(x, y, z);
const top = (x, y, z) => v(PEAK.x + x, PEAK.y + y, PEAK.z + z);
const CAR = ZONES.pista + 7.8; // dove parte la funivia
const UP = innerWidth < innerHeight ? 2 : 0; // in verticale si guarda più in su, sennò metà schermo è neve vuota
const euro = (n) => `€ ${n.toLocaleString('it-IT', { useGrouping: 'always' })}`;

// --- la parcella: ogni cosa che si fa è una voce ---
let alps;
let rates;
const bill = {}; // voce → quante volte
const since = performance.now();
const waiting = () => Math.floor((performance.now() - since) / 1000) * rates.ogni_secondo;
const charge = (voce) => { bill[voce] = (bill[voce] ?? 0) + 1; };
const total = () => waiting() + Object.entries(bill).reduce((s, [voce, n]) => s + n * rates.voci[voce][1], 0);
function billCard() {
  const row = (name, n, sum) => el('tr', {}, el('th', { scope: 'row', textContent: name }), el('td', { textContent: n }), el('td', { textContent: euro(sum) }));
  return [el('table', { className: 'bill' }, el('tbody', {}, row(rates.voci.presenza[0], `${Math.floor((performance.now() - since) / 1000)} s`, waiting()),
    ...Object.entries(bill).map(([voce, n]) => row(rates.voci[voce][0], `× ${n}`, n * rates.voci[voce][1]))),
  el('tfoot', {}, row('Totale', '', total()))), el('p', { className: 'tab-note', textContent: rates.chiusura })];
}

/** Il corno delle Alpi: cinque note lunghe, e l'eco che le ripete da lontano. */
function blow() {
  if (localStorage.getItem('musica') === 'off') return;
  hushMusic(true);
  const ctx = new AudioContext();
  const out = ctx.createGain();
  const [echo, back, far] = [ctx.createDelay(2), ctx.createGain(), ctx.createBiquadFilter()];
  echo.delayTime.value = 0.95;
  back.gain.value = 0.5;
  far.type = 'lowpass';
  far.frequency.value = 900;
  out.connect(ctx.destination);
  out.connect(echo).connect(far).connect(back).connect(echo);
  back.connect(ctx.destination);
  [[43, 0, 1.1], [50, 1, 0.7], [55, 1.6, 0.7], [59, 2.2, 1.3], [55, 3.4, 2]].forEach(([midi, at, len]) => {
    const [o, f, g] = [ctx.createOscillator(), ctx.createBiquadFilter(), ctx.createGain()];
    const t = ctx.currentTime + 0.05 + at;
    o.type = 'sawtooth';
    o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(260, t);
    f.frequency.linearRampToValueAtTime(900, t + 0.25);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.12);
    g.gain.setValueAtTime(0.16, t + len * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(f).connect(g).connect(out);
    o.start(t);
    o.stop(t + len);
  });
  setTimeout(() => { hushMusic(false); ctx.close(); }, 9500);
}

const turn = {}; // a che scheda è arrivato ogni mazzo
const next = (id, list) => list[(turn[id] = ((turn[id] ?? -1) + 1) % list.length)];

openRoom({
  key: 'vetta', closed: 'La funivia oggi è ferma', background: 0xd6e8f7, sun: 0xfff1dc, light: 0.95,
  build(scene, data, sun) {
    rates = data.parcella;
    alps = buildAlps(scene, data, sun);
    alps.score(wins());
    alps.setBoard([...'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR']);
    const ring = () => alps.meter(total());
    ring();
    setInterval(ring, 1000);
    return alps;
  },
  view: { fov: 42, drift: 1.6, far: 760,
    places: [
      { pos: v(0, 5.7, 20), look: v(0, 4.3 + UP, -4), reach: 15, from: { pos: v(-26, 22, 34), look: v(24, 24, -70) } },
      { pos: v(ZONES.terrazza, 5.4, 18.5), look: v(ZONES.terrazza, 3.9 + UP, -4), reach: 13 },
      { pos: v(ZONES.scacchi, 7, 19), look: v(ZONES.scacchi, 3.5 + UP * 0.8, -4), reach: 12.5 },
      { pos: v(ZONES.pista, 5.6, 19.5), look: v(ZONES.pista, 4.2 + UP, -4), reach: 15 },
      { pos: top(0, 5.4, 18.5), look: top(0, 3.1 + UP * 0.7, -4), reach: 18.5, drift: 1.2,
        route: {
          pos: [v(CAR + 1, 6.4, 6), v(CAR + 4, 13, -12), v(CAR + 14, 34, -44), v(CAR + 28, 66, -84), top(7, -24, 44), top(6, 1, 34)],
          look: [v(CAR, 5, -12), v(CAR + 12, 26, -50), v(CAR + 32, 54, -90), top(0, -60, 0), top(4, 2, 0), top(1, 4, -8)],
        } },
    ] },
  people: ({ gente }) => Object.entries(PEOPLE).filter(([id]) => gente[id]).map(([id, a]) => {
    const { nome, ruolo, frasi, ritratto } = gente[id];
    return { id, color: '#b3401f', lines: frasi, name: `${nome} · ${ruolo}`, ...a, portrait: ritratto };
  }),
  chatter: (data) => data.chatter,
  heard({ id }) { charge(PEOPLE[id].make ? 'gatto' : ['analista', 'senior', 'manager', 'partner'].includes(id) ? 'parola' : 'presenza'); },
  objects: (data, { panels, look, go }) => {
    const { vetrina, comunicati, bilancio, risultati, tv, slide, nomi, topo, scacchi, dritte, libro, panorama, gente, squadra } = data;
    const paid = (voce, id, show) => look(id, () => { charge(voce); show(); });
    const close = (fn) => document.querySelector('#panel').addEventListener('close', fn, { once: true });
    let page = 0;
    const showSlide = () => {
      const more = el('button', { type: 'button', className: 'deck-next', textContent: page + 1 < slide.length ? 'Avanti' : 'Ricomincia da capo' });
      more.addEventListener('click', () => { page = (page + 1) % slide.length; charge(page ? 'slide' : 'slide_giro'); showSlide(); });
      panels.show('Allineamento strategico', 'deck', slideCanvas(data, page), el('div', { className: 'deck-bar' }, el('span', { textContent: `Finora: ${euro(total())}` }), more));
      more.focus();
    };
    const ranking = () => panels.cards('Il panorama', 'view', panorama.filter((p) => !p.io).map((p) => ({ titolo: `${p.chi}, ${p.squadra}`, testo: p.nota, esito: `${p.punti} punti, ${p.distacco} sotto di noi` })));
    return {
      scacchi: { place: 2, label: 'Sfida il presidente a scacchi', ready: !!scacchi, open: () => paid('scacchi', 'scacchi', () => panels.show('Scacchi', 'chess', ...chessBoard(scacchi, { nome: gente.presidente.nome, ritratto: gente.presidente.ritratto }, (board) => { alps.setBoard(board); alps.score(wins()); }))) },
      slides: { place: 1, label: 'Le slide dei consulenti', ready: slide?.length, open: () => paid('slide', 'slides', showSlide) },
      nome: { place: 0, label: 'Proponi un nome', ready: nomi?.length, open: () => {
        const { nome, testo, esito } = next('nome', nomi);
        alps.name(nome);
        paid('nome', 'nome', () => setTimeout(() => {
          panels.cards('Ufficio nomi', 'names', [{ titolo: nome, testo, esito }]);
          close(() => alps.name(squadra));
        }, 2100));
      } },
      sci: { place: 0, label: 'Il noleggio sci', ready: !!vetrina, open: () => paid('sci', 'sci', () => panels.pastries(vetrina, 'Il noleggio sci', ['Appena sciolinati', 'Lamine da rifare', 'In deposito'])) },
      bacheca: { place: 0, label: 'La bacheca', ready: comunicati?.length, open: () => paid('bacheca', 'bacheca', () => panels.palace(comunicati, bilancio)) },
      stagione: { place: 3, label: tv, ready: risultati?.length, open: () => look('stagione', () => panels.season(tv, risultati)) },
      parcella: { place: 1, label: 'La parcella', ready: true, open: () => paid('conto', 'parcella', () => panels.show('La parcella', 'bill', ...billCard())) },
      funivia: { place: 3, label: 'Sali in vetta', ready: true, open: () => { charge('funivia'); go(4); } },
      vai: { place: 0, label: (i) => ['', 'Vai dai consulenti', 'Vai alla scacchiera', 'Vai alla pista', 'Vai in vetta'][i], ready: true, open: (i) => go(i) },
      consegna: { place: 0, label: 'Consegna la fase 2', ready: true, open: () => charge(alps.deliver() ? 'consegna' : 'ritiro') },
      porta: { place: 3, label: 'Tira una palla di neve', ready: true, open: () => { charge('porta'); alps.shoot(); } },
      topo: { place: 0, label: 'Due orecchie', ready: topo?.length, open: () => paid('topo', 'topo', () => panels.cards('Denuncia contro topo', 'mouse', [next('topo', topo)])) },
      dritta: { place: 4, label: 'Chiedi una dritta', ready: dritte?.length, open: () => look('dritta', () => { alps.dip(); setTimeout(() => panels.cards('La sfera', 'tip', [next('dritta', dritte)]), 1300); }) },
      cannocchiale: { place: 4, label: 'Il cannocchiale', ready: !!panorama, open: () => look('cannocchiale', ranking) },
      libro: { place: 4, label: 'Il libro di vetta', ready: libro?.length, open: () => look('libro', () => panels.cards('Il libro di vetta', 'book', libro)) },
      corno: { place: 4, label: 'Suona il corno', ready: true, open: () => { alps.horn(); blow(); } },
      classifica: { place: 4, label: 'La cima', ready: true, open: () => look('classifica', () => panels.season(tv, risultati)) },
      giu: { place: 4, label: 'Scendi in funivia', ready: true, open: () => go(3) },
    };
  },
});

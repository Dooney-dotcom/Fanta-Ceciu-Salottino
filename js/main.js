import { createScene } from './scene.js';
import { createDialog } from './dialog.js';
import { createBoard } from './board.js';
import { createPlayer } from './player.js';
import { confetti, createIntro } from './intro.js';
import { createPanels } from './panels.js';
import { createBanter } from './banter.js';
import { parseEpisode, isPitchside } from './parser.js';
import { CAST, HOST, ORACLE, PITCHSIDE, SEATS, seatsFor, reporterFor } from './cast.js';
import { listEpisodes, loadEpisode, listElevens, loadElevens, loadStudio, episodeLabel } from './episodes.js';
import { signedClient, logout } from './auth.js';

const $ = (s) => document.querySelector(s);
// le scritte sugli schermi si disegnano su canvas: il font deve essere già pronto
await document.fonts.load('800 20px "Archivo Scena"').catch(console.error);

const mode = document.body.classList; // lounge = salotto a riposo, talking = a riposo e un personaggio sta parlando
const dialog = createDialog(document.body);
const board = createBoard($('#board'), $('.dialog'));
const stage = createScene($('#stage'), { isSpeaking: () => dialog.typing });
const intro = createIntro($('#intro'), stage);
const panels = createPanels($('#panel'));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sectionSelect = $('#section');
const authButton = $('#auth');
const notice = $('#notice');
let db = null; // client Supabase se si guardano le puntate vere, null per la demo
let files = [];
let elevens = []; // giornate con top e flop
let studio = null; // classifiche e frasi
let player = null; // null = salotto a riposo
let screenTitle = '';
let screenSection = null;

// --- salotto a riposo: oggetti e personaggi da cliccare ---

const SPOTS = {
  play: { label: 'Scegli la puntata', ready: () => files.length, open: () => pickEpisode() },
  tactics: { label: 'Top e flop 11', ready: () => elevens.length, open: () => panels.elevens(elevens, (n) => loadElevens(db, n)) },
  trophy: { label: 'La classifica', ready: () => studio?.classifiche?.length, open: () => panels.table(studio.classifiche) },
  jersey: { label: 'Le squadre', ready: () => studio?.squadre?.length, open: () => panels.squads(studio.squadre) },
  breakfast: { label: 'La colazione', ready: () => studio?.classifiche?.length, open: () => panels.table(studio.classifiche) }, // il cartellino vero lo scrive dressStudio
  pitch: { label: 'Vai a Bordo Campo', ready: () => studio?.campo, open: () => goToPitch(true) },
  // a bordo campo: parla quasi sempre Pietro, anche per le sue cipolle e il suo spaventapasseri
  campo_pietro: { label: CAST.pietro.name, talks: true, ready: () => studio?.campo?.pietro?.length, open: () => talkTo('pietro', studio.campo.pietro) },
  campo_ciccio: { label: CAST.ciccio.name, talks: true, ready: () => studio?.campo?.ciccio?.length, open: () => talkTo('ciccio', studio.campo.ciccio) },
  scarecrow: { label: 'Lo spaventapasseri', talks: true, ready: () => studio?.campo?.spaventapasseri?.length, open: () => talkTo('pietro', studio.campo.spaventapasseri) },
  onion: { label: 'Cogli la cipolla', ready: () => true, open: (index) => pullOnion(index) },
  ball: { label: 'Tira in porta', ready: () => true, open: () => shoot() },
  board: { label: 'I risultati', ready: () => studio?.squadre?.length, open: () => panels.results(studio.squadre) },
  sede: { label: 'Linea diretta con la Sede', leaves: true, ready: () => studio?.sede, open: () => { location.href = 'sede.html'; } },
  gazzetta: { label: 'La redazione della Gazzetta', leaves: true, ready: () => studio?.gazzetta, open: () => { location.href = 'gazzetta.html'; } },
  bar: { label: 'Ci vediamo al bar', leaves: true, ready: () => studio?.bar, open: () => { location.href = 'bar.html'; } },
  cone: { label: 'Visita il Cantiere di Mapello', leaves: true, ready: () => true, open: () => { location.href = 'cantiere.html'; } },
  ...Object.fromEntries([HOST, ...SEATS, PITCHSIDE.reporter].map((id) => [id, {
    label: CAST[id].name, talks: true, ready: () => studio?.frasi?.[id]?.length, open: () => talkTo(id, studio.frasi[id]),
  }])),
  [ORACLE]: { label: CAST[ORACLE].name, ready: () => studio?.frasi?.[ORACLE]?.length, open: () => {
    stage.setSpeaker(ORACLE);
    panels.oracle({ who: CAST[ORACLE], says: nextOf(studio.frasi[ORACLE]), prossima: studio.prossima, leoni: studio.leoni });
  } },
};
$('#panel').addEventListener('close', () => { if (!player && !mode.contains('talking')) stage.setSpeaker(null); });

function pickEpisode(wanted) {
  panels.episodes(files, (file) => open(file).catch(showError), wanted);
  if (!reducedMotion) intro.prepare();
}

const phrase = new Map(); // a che frase è arrivato ogni elenco
function nextOf(lines) {
  const n = ((phrase.get(lines) ?? Math.floor(Math.random() * lines.length)) + 1) % lines.length;
  phrase.set(lines, n);
  return lines[n];
}
function talkTo(speaker, lines) {
  mode.add('talking');
  dialog.show({ kind: 'line', speaker, text: nextOf(lines) }, 0, 1);
  stage.setSpeaker(speaker);
}

/** Dal salotto al bordo campo, passando dalla TV, e ritorno. */
function goToPitch(on) {
  hush();
  mode.toggle('pitch', on);
  stage.setVisit(on);
  goals = shots = 0;
}

let shoutTimer = 0;
function shout(text) {
  const box = $('#shout');
  box.textContent = text;
  box.classList.remove('on');
  void box.offsetWidth; // fa ripartire l'animazione
  box.classList.add('on');
  clearTimeout(shoutTimer);
  shoutTimer = setTimeout(() => box.classList.remove('on'), 1500);
}

let goals = 0;
let shots = 0;
async function shoot() {
  const result = await stage.kick();
  if (!result || !mode.contains('pitch')) return;
  shots++;
  if (result === 'gol') goals++;
  shout(`${{ gol: 'GOOOL!', palo: 'Palo!', fuori: 'Alle stelle!' }[result]} ${goals} su ${shots}`);
}

function pullOnion(index) {
  const left = stage.pull(index);
  if (left === null) return;
  if (left) shout(left === 1 ? 'Ne resta una!' : `Ne restano ${left}`);
  else if (studio?.campo?.cipolle?.length) talkTo('pietro', studio.campo.cipolle);
}

function hush() {
  if (dialog.typing) dialog.finish();
  mode.remove('talking');
  stage.setSpeaker(null);
}

function enterLounge() {
  player = null;
  mode.add('lounge');
  mode.remove('pitch');
  hush();
  board.show(null);
  $('#live').hidden = true;
  stage.setPitchside(false);
  stage.setSeats(SEATS, true);
  stage.setScreen();
  document.title = 'Il Salottino';
}

function leaveEpisode() {
  history.replaceState(null, '', location.pathname);
  enterLounge();
}

const PITCH_SPOTS = ['campo_pietro', 'campo_ciccio', 'scarecrow', 'onion', 'ball', 'board'];
for (const [id, spot] of Object.entries(SPOTS)) {
  const nav = $(PITCH_SPOTS.includes(id) ? '.pitch-nav' : '.home-nav');
  if (spot.talks) nav.append(Object.assign(document.createElement('button'), { type: 'button', className: 'on-focus', textContent: spot.label }));
  const button = spot.talks ? nav.lastChild : $(`[data-spot="${id}"]`);
  button?.addEventListener('click', () => {
    if (!spot.talks) hush();
    spot.open();
  });
  spot.button = button;
}

const banter = createBanter($('#bubble'), stage, () => !player && !mode.contains('talking') && !mode.contains('pitch') && !panels.isOpen && !intro.active);

const pitchBanter = createBanter($('#bubble'), stage.pitch, () => mode.contains('pitch') && !mode.contains('talking') && !panels.isOpen, { first: 4000, pause: 5000 });

/** Lo studio segue la classifica: i cornetti di chi è ultimo, coriandoli se è cambiato il primo. */
function dressStudio() {
  banter.lines = studio?.scambi ?? [];
  pitchBanter.lines = studio?.campo?.duetti ?? [];
  const [now, before] = studio?.classifiche ?? [];
  if (!now) return;
  const last = now.righe.at(-1).chi ?? now.righe.at(-1).squadra;
  stage.setBreakfast(last);
  SPOTS.breakfast.label = `La colazione la offre ${last}`;
  if (!before || now.righe[0].squadra === before.righe[0].squadra || reducedMotion) return;
  const party = confetti();
  party.id = 'party';
  document.body.append(party);
  setTimeout(() => party.remove(), 4500);
}

// col mouse il cartellino compare passandoci sopra; al tatto gli oggetti che cambiano pagina (leaves) vogliono un secondo tocco
let shownTag = null;
let shownIndex; // quale, se ce n'è più d'uno (le cipolle)
function showTag(e) {
  const spot = $('#board').hidden ? stage.hotspot(e.clientX, e.clientY) : null;
  shownTag = spot && SPOTS[spot.id]?.ready() ? spot.id : null;
  shownIndex = spot?.index;
  const tag = $('#tag');
  tag.classList.toggle('on', !!shownTag);
  $('#stage').style.cursor = shownTag || player ? 'pointer' : 'default';
  if (!shownTag) return;
  tag.textContent = SPOTS[shownTag].label;
  const half = tag.offsetWidth / 2 + 8; // il cartellino non esce dai bordi
  tag.style.left = `${Math.min(innerWidth - half, Math.max(half, spot.x))}px`;
  tag.style.top = `${Math.max(110, spot.top)}px`;
}
$('#stage').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') showTag(e); });
$('#stage').addEventListener('pointerleave', () => $('#tag').classList.remove('on'));
$('#stage').addEventListener('click', (e) => {
  const before = shownTag;
  showTag(e);
  if (!shownTag) return advance();
  if (SPOTS[shownTag].leaves && before !== shownTag) return;
  $('#tag').classList.remove('on');
  if (!player && !SPOTS[shownTag].talks) hush();
  SPOTS[shownTag].open(shownIndex);
});

// --- puntata ---

function onChange(item, index, direction) {
  // tornando indietro la battuta si vede subito intera
  dialog.show(item, index, player.total, { instant: direction < 0 });
  const current = player.sections.findLast((s) => s.index <= index);
  if (current) sectionSelect.value = current.index;
  board.show(item.graphic ?? null, current?.text);
  const onPitch = isPitchside(current?.text);
  $('#live').hidden = !onPitch;
  stage.setPitchside(onPitch);
  stage.setSpeaker(item.kind === 'line' ? item.speaker : null);
  if (current?.text !== screenSection) {
    screenSection = current?.text;
    stage.setScreen(screenTitle, screenSection ?? '');
  }
}

async function open(file) {
  const { title, items } = parseEpisode(await loadEpisode(db, file));
  if (!items.length) throw new Error(`Nessuna battuta in ${file}`);
  hush();
  mode.remove('lounge');
  document.title = title || 'Il Salottino';
  screenTitle = episodeLabel(file).split(' · ')[0].toUpperCase();
  screenSection = null;
  player = createPlayer(items, onChange);
  sectionSelect.replaceChildren(
    ...player.sections.map((s) => new Option(s.text, s.index)),
  );
  history.replaceState(null, '', `#${encodeURIComponent(file)}`);
  stage.setSeats(seatsFor(items.filter((i) => !isPitchside(i.section)).map((i) => i.speaker)));
  stage.setReporter(reporterFor(items.filter((i) => isPitchside(i.section)).map((i) => i.speaker)));
  stage.setScreen(screenTitle, 'Si comincia!');
  if (!reducedMotion) await intro.play(episodeLabel(file));
  player.start();
}

function advance() {
  if (intro.active) return intro.tap();
  if (dialog.typing) return dialog.finish();
  if (!player) return hush();
  if (player.index < player.total - 1) player.next();
  else if (reducedMotion) leaveEpisode();
  else intro.outro('Alla prossima!').then(leaveEpisode).catch(showError);
}

function showError(err) {
  console.error(err);
  if (!player) mode.add('talking');
  dialog.show({ kind: 'line', name: 'REGIA', text: `${err.message}. Ricarica la pagina.` }, 0, 1, { instant: true });
}

document.addEventListener('keydown', (e) => {
  if (panels.isOpen || e.target.closest?.('select, button, a')) return;
  if ([' ', 'Enter', 'ArrowRight'].includes(e.key)) advance();
  else if (['ArrowLeft', 'Backspace'].includes(e.key)) { if (!intro.active) player?.prev(); }
  else return;
  e.preventDefault();
});
$('.dialog').addEventListener('click', advance);
$('#next').addEventListener('click', advance);
$('#prev').addEventListener('click', () => player?.prev());
$('#back').addEventListener('click', () => (player ? leaveEpisode() : goToPitch(false)));
sectionSelect.addEventListener('change', () => player?.go(Number(sectionSelect.value)));

/** Carica puntate, top e flop, classifiche e frasi: quelle vere con il login, altrimenti la demo. */
async function start() {
  enterLounge();
  let message = '';
  try {
    db = await signedClient();
    authButton.textContent = db ? 'Esci' : 'Accedi';
    files = await listEpisodes(db);
    if (!files.length) message = 'Nessuna puntata pubblicata: ecco la demo.';
  } catch (err) {
    console.error(err);
    message = 'Puntate non raggiungibili, riprova più tardi: ecco la demo.';
  }
  if (!files.length) {
    db = null;
    files = await listEpisodes(null);
  }
  notice.textContent = message;
  notice.hidden = !message;
  // se una delle due manca, i suoi oggetti restano arredo
  [elevens, studio] = await Promise.all([
    listElevens(db).catch((err) => { console.error(err); return []; }),
    loadStudio(db).catch((err) => { console.error(err); return null; }),
  ]);
  for (const { button, ready } of Object.values(SPOTS)) if (button) button.hidden = !ready();
  dressStudio();
  // un link a una puntata apre l'elenco già su quella: serve comunque un tocco per far suonare la sigla
  const fromHash = decodeURIComponent(location.hash.slice(1));
  if (files.includes(fromHash)) pickEpisode(fromHash);
}

// l'accesso si fa nella pagina iniziale; chi esce ci torna
authButton.addEventListener('click', async () => {
  const signedIn = authButton.textContent === 'Esci';
  if (signedIn) await logout().catch(console.error);
  location.href = signedIn ? './' : `./${location.hash}`;
});

start().catch(showError);

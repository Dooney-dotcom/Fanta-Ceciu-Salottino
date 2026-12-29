import { createScene } from './scene.js';
import { createDialog } from './dialog.js';
import { createBoard } from './board.js';
import { createPlayer } from './player.js';
import { createIntro } from './intro.js';
import { createPanels } from './panels.js';
import { parseEpisode, isPitchside } from './parser.js';
import { CAST, HOST, PITCHSIDE, SEATS, seatsFor } from './cast.js';
import { listEpisodes, loadEpisode, listElevens, loadElevens, loadStudio, episodeLabel } from './episodes.js';
import { signedClient, logout } from './auth.js';

const $ = (s) => document.querySelector(s);
// le scritte sugli schermi si disegnano su canvas: il font deve essere già pronto
await document.fonts.load('italic 800 20px "Barlow Condensed"').catch(console.error);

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
  cone: { label: 'Visita il Cantiere di Mapello', ready: () => true, open: () => { location.href = 'cantiere.html'; } },
  ...Object.fromEntries([HOST, ...SEATS, PITCHSIDE.reporter].map((id) => [id, {
    label: CAST[id].name, talks: true, ready: () => studio?.frasi?.[id]?.length, open: () => talkTo(id),
  }])),
};

function pickEpisode(wanted) {
  panels.episodes(files, (file) => open(file).catch(showError), wanted);
  if (!reducedMotion) intro.prepare();
}

const phrase = {}; // a che frase è arrivato ognuno
function talkTo(id) {
  const lines = studio.frasi[id];
  phrase[id] = ((phrase[id] ?? Math.floor(Math.random() * lines.length)) + 1) % lines.length;
  mode.add('talking');
  dialog.show({ kind: 'line', speaker: id, text: lines[phrase[id]] }, 0, 1);
  stage.setSpeaker(id);
}

function hush() {
  if (dialog.typing) dialog.finish();
  mode.remove('talking');
  stage.setSpeaker(null);
}

function enterLounge() {
  player = null;
  mode.add('lounge');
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

for (const [id, spot] of Object.entries(SPOTS)) {
  if (spot.talks) $('.lounge-nav').append(Object.assign(document.createElement('button'), { type: 'button', className: 'on-focus', textContent: spot.label }));
  const button = spot.talks ? $('.lounge-nav').lastChild : $(`[data-spot="${id}"]`);
  button.addEventListener('click', () => {
    if (!spot.talks) hush();
    spot.open();
  });
  spot.button = button;
}

// col mouse il cartellino compare passandoci sopra; al tatto il cono, che cambia pagina, vuole un secondo tocco
let shownTag = null;
function showTag(e) {
  const spot = $('#board').hidden ? stage.hotspot(e.clientX, e.clientY) : null;
  shownTag = spot && SPOTS[spot.id]?.ready() ? spot.id : null;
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
  if (shownTag === 'cone' && before !== 'cone') return;
  $('#tag').classList.remove('on');
  if (!player && !SPOTS[shownTag].talks) hush();
  SPOTS[shownTag].open();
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
$('#back').addEventListener('click', leaveEpisode);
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
  for (const spot of Object.values(SPOTS)) spot.button.hidden = !spot.ready();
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

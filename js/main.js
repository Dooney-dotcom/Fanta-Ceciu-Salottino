import { createScene } from './scene.js';
import { createDialog } from './dialog.js';
import { createBoard } from './board.js';
import { createPlayer } from './player.js';
import { createIntro } from './intro.js';
import { parseEpisode, isPitchside } from './parser.js';
import { listEpisodes, loadEpisode, loadElevens, episodeLabel } from './episodes.js';
import { signedClient, logout } from './auth.js';

const $ = (s) => document.querySelector(s);
// le scritte sugli schermi si disegnano su canvas: il font deve essere già pronto
await document.fonts.load('italic 800 20px "Barlow Condensed"').catch(console.error);

const dialog = createDialog(document.body);
const board = createBoard($('#board'), $('.dialog'));
const stage = createScene($('#stage'), { isSpeaking: () => dialog.typing });
const intro = createIntro($('#intro'), stage);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const episodeSelect = $('#episode');
const sectionSelect = $('#section');
const authButton = $('#auth');
const notice = $('#notice');
let db = null; // client Supabase se si guardano le puntate vere, null per la demo
let player = null;
let screenTitle = '';
let screenSection = null;
let elevens = []; // top e flop 11 della giornata, per la lavagna
let eleven = -1; // quale si sta guardando, -1 = nessuna
let episodeGraphic = [null]; // la grafica della battuta in corso, da rimettere quando si chiude la lavagna

/** Dalla lavagna: top 11, poi flop 11, poi si torna alla puntata. */
function nextEleven() {
  eleven = eleven + 1 < elevens.length ? eleven + 1 : -1;
  for (const tag of Object.values(tags)) tag.classList.remove('on');
  if (eleven < 0) return board.show(...episodeGraphic);
  const { title, rows, caption } = elevens[eleven];
  const next = elevens[eleven + 1] ? 'tocca per la flop 11' : 'tocca per chiudere';
  board.show({ rows, caption: `${caption} · ${next}` }, title);
}

function onChange(item, index, direction) {
  // tornando indietro la battuta si vede subito intera
  dialog.show(item, index, player.total, { instant: direction < 0 });
  const current = player.sections.findLast((s) => s.index <= index);
  if (current) sectionSelect.value = current.index;
  eleven = -1;
  episodeGraphic = [item.graphic ?? null, current?.text];
  board.show(...episodeGraphic);
  const onPitch = isPitchside(current?.text);
  $('#live').hidden = !onPitch;
  stage.setPitchside(onPitch);
  stage.setSpeaker(item.kind === 'line' ? item.speaker : null);
  if (current?.text !== screenSection) {
    screenSection = current?.text;
    stage.setScreen(screenTitle, screenSection ?? '');
  }
}

async function open(file, { fromMenu = false } = {}) {
  const { title, items } = parseEpisode(await loadEpisode(db, file));
  if (!items.length) throw new Error(`Nessuna battuta in ${file}`);
  document.title = title || 'Il Salottino';
  elevens = await loadElevens(db, file).catch((err) => { console.error(err); return []; }); // senza, la lavagna resta arredo
  tags.tactics.hidden = !elevens.length;
  eleven = -1;
  screenTitle = episodeLabel(file).split(' · ')[0].toUpperCase();
  screenSection = null;
  player = createPlayer(items, onChange);
  sectionSelect.replaceChildren(
    ...player.sections.map((s) => new Option(s.text, s.index)),
  );
  history.replaceState(null, '', `#${encodeURIComponent(file)}`);
  // la sigla: dopo un tocco può suonare subito, al primo caricamento serve il pulsante
  board.show(null);
  $('#live').hidden = true;
  stage.setPitchside(false);
  stage.setSpeaker(null);
  stage.setScreen(screenTitle, 'Si comincia!');
  if (!reducedMotion) {
    const opening = player;
    await (fromMenu ? intro.play : intro.wait)(episodeLabel(file));
    if (player !== opening) return; // intanto si è scelta un'altra puntata
  }
  player.start();
}

function advance() {
  if (intro.active) return intro.tap();
  if (eleven >= 0) return nextEleven();
  if (!player) return;
  if (dialog.typing) dialog.finish();
  else if (player.index < player.total - 1) player.next();
  else if (!reducedMotion) intro.outro('Alla prossima!').catch(showError); // poi si resta sull'ultima battuta
}

function showError(err) {
  console.error(err);
  dialog.show({ kind: 'line', name: 'REGIA', text: `${err.message}. Ricarica la pagina.` }, 0, 1, { instant: true });
}

document.addEventListener('keydown', (e) => {
  if (e.target.closest?.('select, button, a')) return;
  if ([' ', 'Enter', 'ArrowRight'].includes(e.key)) advance();
  else if (['ArrowLeft', 'Backspace'].includes(e.key)) { if (!intro.active) player?.prev(); }
  else return;
  e.preventDefault();
});
// oggetti dello studio: il cono sulla mensola porta al cantiere, la lavagna mostra top e flop 11.
// Col mouse compare il cartellino; al tatto il cono vuole un secondo tocco, la lavagna si apre subito
const tags = { cone: $('#cone'), tactics: $('#tactics') };
let shownTag = null;
function showTag(e) {
  const spot = $('#board').hidden ? stage.hotspot(e.clientX, e.clientY) : null;
  shownTag = spot && !tags[spot.id].hidden ? spot.id : null;
  for (const [id, tag] of Object.entries(tags)) tag.classList.toggle('on', id === shownTag);
  $('#stage').style.cursor = shownTag ? 'pointer' : '';
  if (!shownTag) return;
  const tag = tags[shownTag];
  const half = tag.offsetWidth / 2 + 8; // il cartellino non esce dai bordi
  tag.style.left = `${Math.min(innerWidth - half, Math.max(half, spot.x))}px`;
  tag.style.top = `${Math.max(110, spot.top)}px`;
}
$('#stage').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') showTag(e); });
$('#stage').addEventListener('click', (e) => {
  const before = shownTag;
  showTag(e);
  if (shownTag === 'tactics') nextEleven();
  else if (shownTag !== 'cone') advance();
  else if (before === 'cone') location.href = tags.cone.href;
});
tags.tactics.addEventListener('click', nextEleven);
$('.dialog').addEventListener('click', advance);
$('#next').addEventListener('click', advance);
$('#prev').addEventListener('click', () => player?.prev());
sectionSelect.addEventListener('change', () => player?.go(Number(sectionSelect.value)));
episodeSelect.addEventListener('change', () => open(episodeSelect.value, { fromMenu: true }).catch(showError));

/** Riempie il menu e apre la puntata: quelle vere con il login, altrimenti la demo. */
async function start() {
  let files = [];
  let message = '';
  db = null;
  try {
    db = await signedClient();
    authButton.textContent = db ? 'Esci' : 'Accedi';
    files = await listEpisodes(db);
    if (!files.length) message = 'Nessuna puntata pubblicata: ecco la demo.';
  } catch (err) {
    console.error(err);
    message = 'Puntate non raggiungibili, riprova più tardi: ecco la demo.';
  }
  const source = files.length ? db : null;
  if (!files.length) files = await listEpisodes(null);
  notice.textContent = message;
  notice.hidden = !message;
  db = source;
  episodeSelect.replaceChildren(...files.map((f) => new Option(episodeLabel(f), f)));
  const fromHash = decodeURIComponent(location.hash.slice(1));
  episodeSelect.value = files.includes(fromHash) ? fromHash : files[0];
  await open(episodeSelect.value);
}

// l'accesso si fa nella pagina iniziale; chi esce ci torna
authButton.addEventListener('click', async () => {
  const signedIn = authButton.textContent === 'Esci';
  if (signedIn) await logout().catch(console.error);
  location.href = signedIn ? './' : `./${location.hash}`;
});

start().catch(showError);

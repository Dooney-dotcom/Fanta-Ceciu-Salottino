import { createScene } from './scene.js';
import { createDialog } from './dialog.js';
import { createBoard } from './board.js';
import { createPlayer } from './player.js';
import { parseEpisode, isPitchside } from './parser.js';
import { listEpisodes, loadEpisode, episodeLabel } from './episodes.js';
import { signedClient, logout } from './auth.js';

const $ = (s) => document.querySelector(s);
// le scritte sugli schermi si disegnano su canvas: il font deve essere già pronto
await document.fonts.load('italic 800 20px "Barlow Condensed"').catch(console.error);

const dialog = createDialog(document.body);
const board = createBoard($('#board'), $('.dialog'));
const stage = createScene($('#stage'), { isSpeaking: () => dialog.typing });
const episodeSelect = $('#episode');
const sectionSelect = $('#section');
const authButton = $('#auth');
const notice = $('#notice');
let db = null; // client Supabase se si guardano le puntate vere, null per la demo
let player = null;
let screenTitle = '';
let screenSection = null;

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
  document.title = title || 'Il Salottino';
  screenTitle = episodeLabel(file).split(' · ')[0].toUpperCase();
  screenSection = null;
  player = createPlayer(items, onChange);
  sectionSelect.replaceChildren(
    ...player.sections.map((s) => new Option(s.text, s.index)),
  );
  history.replaceState(null, '', `#${encodeURIComponent(file)}`);
  player.start();
}

function advance() {
  if (!player) return;
  if (dialog.typing) dialog.finish();
  else player.next();
}

function showError(err) {
  console.error(err);
  dialog.show({ kind: 'line', name: 'REGIA', text: `${err.message}. Ricarica la pagina.` }, 0, 1, { instant: true });
}

document.addEventListener('keydown', (e) => {
  if (e.target.closest?.('select, button')) return;
  if ([' ', 'Enter', 'ArrowRight'].includes(e.key)) advance();
  else if (['ArrowLeft', 'Backspace'].includes(e.key)) player?.prev();
  else return;
  e.preventDefault();
});
$('#stage').addEventListener('click', advance);
$('.dialog').addEventListener('click', advance);
$('#next').addEventListener('click', advance);
$('#prev').addEventListener('click', () => player?.prev());
sectionSelect.addEventListener('change', () => player?.go(Number(sectionSelect.value)));
episodeSelect.addEventListener('change', () => open(episodeSelect.value).catch(showError));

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

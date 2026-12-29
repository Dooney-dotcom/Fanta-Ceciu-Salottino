// Con il login le puntate vere arrivano da Supabase; senza, c'è la puntata demo inventata.
const DEMO = 'giornata_1_demo.md';
// puntate con un nome proprio al posto di "Giornata N"
const SPECIALS = { 'giornata_11_speciale_fine_anno.md': 'Speciale di Capodanno' };

const giornata = (f) => Number(f.match(/giornata_(\d+)/)?.[1] ?? 0);

/** Nomi delle puntate, dalla giornata più recente. db: client con sessione aperta, o null per la demo. */
export async function listEpisodes(db) {
  if (!db) return [DEMO];
  const { data, error } = await db.from('puntate').select('file');
  if (error) throw error;
  return data.map((r) => r.file).sort((a, b) => giornata(b) - giornata(a) || a.localeCompare(b));
}

export async function loadEpisode(db, file) {
  if (db) {
    const { data, error } = await db.from('puntate').select('testo').eq('file', file).single();
    if (error) throw new Error(`Puntata ${file} non trovata`);
    return data.testo;
  }
  const res = await fetch(`demo/${encodeURIComponent(file)}`);
  if (!res.ok) throw new Error(`Puntata ${file} non trovata (${res.status})`);
  return res.text();
}

/** Giornate che hanno top e flop 11, dalla più recente. */
export async function listElevens(db) {
  if (!db) return [1];
  const { data, error } = await db.from('gioco').select('id').like('id', 'top11%');
  if (error) throw error;
  return data.map((r) => Number(r.id.split('_')[1])).sort((a, b) => b - a);
}

/** Top e flop 11 di una giornata: [{ title, rows, caption }], vuoto se non ci sono. */
export const loadElevens = async (db, n) => (await gameData(db, `top11_${n}`, 'demo/top11.json')) ?? [];

/**
 * Classifiche e frasi dei personaggi: { classifiche: [{ giornata, righe }], frasi: { personaggio: [testo] } }, o null se non ci sono.
 * In locale vince data/studio.json (non versionato), per provare quelle vere.
 */
export async function loadStudio(db) {
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    const local = await fetch('data/studio.json');
    if (local.ok) return local.json();
  }
  return gameData(db, 'studio', 'demo/studio.json');
}

/** Pagine di un'edizione della Gazzetta, come immagini; vuoto se non c'è. In locale vince data/gazzetta_N.json (non versionato). */
export async function loadEdition(db, n) {
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    const local = await fetch(`data/gazzetta_${n}.json`);
    if (local.ok) return (await local.json()).pagine;
  }
  return (await gameData(db, `gazzetta_${n}`, 'demo/gazzetta.json'))?.pagine ?? [];
}

async function gameData(db, id, demo) {
  if (db) {
    const { data, error } = await db.from('gioco').select('dati').eq('id', id).maybeSingle();
    if (error) throw error;
    return data?.dati ?? null;
  }
  const res = await fetch(demo);
  if (!res.ok) throw new Error(`${demo} non trovato (${res.status})`);
  return res.json();
}

/** Etichetta leggibile per il menu: "Giornata 11 · chat". */
export function episodeLabel(file) {
  if (SPECIALS[file]) return SPECIALS[file];
  const extra = file.replace(/\.md$/, '').replace(/^giornata_\d+_?/, '').replace(/_/g, ' ');
  return `Giornata ${giornata(file)}${extra ? ` · ${extra}` : ''}`;
}

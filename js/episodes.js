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

/** Top e flop 11 della giornata, per la lavagna: [{ title, rows, caption }], vuoto se non ci sono. */
export async function loadElevens(db, file) {
  if (db) {
    const { data, error } = await db.from('gioco').select('dati').eq('id', `top11_${giornata(file)}`).maybeSingle();
    if (error) throw error;
    return data?.dati ?? [];
  }
  const res = await fetch('demo/top11.json');
  return res.ok ? res.json() : [];
}

/** Etichetta leggibile per il menu: "Giornata 11 · chat". */
export function episodeLabel(file) {
  if (SPECIALS[file]) return SPECIALS[file];
  const extra = file.replace(/\.md$/, '').replace(/^giornata_\d+_?/, '').replace(/_/g, ' ');
  return `Giornata ${giornata(file)}${extra ? ` · ${extra}` : ''}`;
}

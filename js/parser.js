import { castFor } from './cast.js';

// "**NOME:** testo" oppure "NOME: testo" (nome tutto maiuscolo, per non prendere frasi qualsiasi).
const LINE = /^(?:\*\*([^*]+?):\*\*|([A-ZÀ-Ý][A-ZÀ-Ý .'&]*?):)\s+(.+)$/;
const HEADING = /^(#{1,3})\s+(.+)$/;
// riga di una grafica: "> S: Nome (dettaglio) | Nome" (o i segni 1 e 2 dei pronostici); senza etichetta è la didascalia
const BOARD_ROW = /^([A-Z]{1,4}|[12]):\s+(.+)$/;
const stripMd = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').trim();

/** Le sezioni "Bordo campo ..." sono l'intervista: la camera entra nella TV. */
export const isPitchside = (section) => /^bordo\s*campo\b/i.test(section ?? '');

function addToGraphic(graphic, text) {
  const row = text.match(BOARD_ROW);
  if (!row) graphic.caption = text;
  else graphic.rows.push({
    label: row[1],
    chips: row[2].split('|').map((c) => {
      const [, name, detail] = c.trim().match(/^(.+?)(?:\s*\((.+)\))?$/);
      return { name, detail: detail ?? '' };
    }),
  });
}

/**
 * Markdown di una puntata → { title, items }.
 * items: { kind: 'section', text } | { kind: 'line', speaker, name, text, section, graphic }
 * graphic: { rows: [{ label, chips: [{ name, detail }] }], caption } dalle righe "> " che precedono la battuta nella sezione, o null
 */
export function parseEpisode(md) {
  let title = '';
  let section = '';
  let graphic = null;
  const items = [];
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    const h = line.match(HEADING);
    if (h) {
      graphic = null;
      if (h[1] === '#') title = stripMd(h[2]);
      else items.push({ kind: 'section', text: (section = stripMd(h[2])) });
      continue;
    }
    if (line.startsWith('> ')) {
      graphic ??= { rows: [], caption: '' };
      addToGraphic(graphic, stripMd(line.slice(2)));
      continue;
    }
    const m = line.match(LINE);
    if (!m) continue;
    const name = (m[1] ?? m[2]).trim();
    const speaker = castFor(name);
    items.push({ kind: 'line', speaker, name: speaker ? null : name, text: stripMd(m[3]), section, graphic });
  }
  return { title, items };
}

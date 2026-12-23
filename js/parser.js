import { castFor } from './cast.js';

// "**NOME:** testo" oppure "NOME: testo" (nome tutto maiuscolo, per non prendere frasi qualsiasi).
const LINE = /^(?:\*\*([^*]+?):\*\*|([A-ZÀ-Ý][A-ZÀ-Ý .'&]*?):)\s+(.+)$/;
const HEADING = /^(#{1,3})\s+(.+)$/;
const stripMd = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').trim();

/** Le sezioni "Bordo campo ..." sono l'intervista: la camera entra nella TV. */
export const isPitchside = (section) => /^bordo\s*campo\b/i.test(section ?? '');

/**
 * Markdown di una puntata → { title, items }.
 * items: { kind: 'section', text } | { kind: 'line', speaker, name, text, section }
 */
export function parseEpisode(md) {
  let title = '';
  let section = '';
  const items = [];
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    const h = line.match(HEADING);
    if (h) {
      if (h[1] === '#') title = stripMd(h[2]);
      else items.push({ kind: 'section', text: (section = stripMd(h[2])) });
      continue;
    }
    const m = line.match(LINE);
    if (!m) continue;
    const name = (m[1] ?? m[2]).trim();
    const speaker = castFor(name);
    items.push({ kind: 'line', speaker, name: speaker ? null : name, text: stripMd(m[3]), section });
  }
  return { title, items };
}

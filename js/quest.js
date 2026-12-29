// La logica del cantiere, senza grafica: condizioni, dialoghi e obiettivi letti dal file dei contenuti.

/** cond: elenco di segni che servono; con "!" davanti, che non devono esserci. */
export const met = (cond = [], flags) => cond.every((c) => (c[0] === '!' ? !flags.has(c.slice(1)) : flags.has(c)));

/** Il dialogo giusto per questo momento: il primo con le condizioni a posto. */
export const pickTalk = (talk, flags) => talk.find((t) => met(t.if, flags));

/** Primo obiettivo non ancora raggiunto → { text, at }, o null se è finita. at = id di dove andare. */
export function objective(list, flags) {
  const o = list.find((x) => !flags.has(x.until));
  if (!o) return null;
  if (!o.count) return { text: o.text, at: o.at };
  const left = o.count.filter((id) => !flags.has(id));
  return { text: `${o.text} (${o.count.length - left.length}/${o.count.length})`, at: left[0] ?? o.at };
}

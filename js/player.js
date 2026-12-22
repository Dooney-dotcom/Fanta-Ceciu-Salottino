/** Posizione nella puntata. onChange(item, index, direction) a ogni spostamento. */
export function createPlayer(items, onChange) {
  let index = 0;
  const go = (i, direction = 0) => {
    if (i < 0 || i >= items.length) return;
    index = i;
    onChange(items[index], index, direction);
  };
  return {
    get index() { return index; },
    total: items.length,
    sections: items.map((it, i) => ({ ...it, index: i })).filter((it) => it.kind === 'section'),
    start: () => go(0, 1),
    next: () => go(index + 1, 1),
    prev: () => go(index - 1, -1),
    go: (i) => go(i, 1),
  };
}

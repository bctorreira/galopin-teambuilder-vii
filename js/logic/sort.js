// Order of the tables whose column headings sort the rows (Pokédex, TM and tutor lists).

/**
 * Sort state after a click on column `col`: first the column's natural direction (`first`), then
 * the other one, then no sort (null: the table's own order).
 */
export function nextSort(current, col, first = 'asc') {
  const second = first === 'asc' ? 'desc' : 'asc';
  if (!current || current.col !== col) return { col, dir: first };
  if (current.dir === first) return { col, dir: second };
  return null;
}

const blank = (k) => k === null || k === undefined || k === '';

/**
 * Rows sorted by key(row): numbers by value, text in the language's alphabetical order (accents
 * and case ignored, "2" before "10"). Rows without a value stay at the end in both directions,
 * and ties keep their original order.
 */
export function sortRows(rows, key, dir, lang) {
  const collator = new Intl.Collator(lang, { numeric: true, sensitivity: 'base' });
  const sign = dir === 'desc' ? -1 : 1;
  return rows.map((r, i) => ({ r, i, k: key(r) }))
    .sort((a, b) => {
      const ab = blank(a.k);
      const bb = blank(b.k);
      if (ab || bb) return ab === bb ? a.i - b.i : ab ? 1 : -1;
      const c = typeof a.k === 'number' && typeof b.k === 'number' ? a.k - b.k : collator.compare(String(a.k), String(b.k));
      return c * sign || a.i - b.i;
    })
    .map((x) => x.r);
}

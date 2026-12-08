// Tables whose column headings sort the rows (order rules in logic/sort.js). Each table keeps its
// choice in app.ui.sort for the session. A click redraws only that table, so the rest of the page
// (scroll position, the Pokédex list) stays as it is. The table sits in a box that scrolls sideways
// when it is wider than the screen.
import { h } from './dom.js';
import { nextSort, sortRows } from '../logic/sort.js';

/**
 * columns: [{ label, title?, cls?, cell(row), key?(row), desc?, tdClass?(row) }]
 * - key: the value to sort by (number or text; null for none). Columns without one can't be sorted.
 * - desc: the first click sorts from high to low (power, accuracy).
 * - cls goes on the heading and the cells (e.g. 'num'); tdClass(row) on the cells only.
 * rows are shown in the given order until a heading is clicked. filter(row), if given, picks the rows
 * to show; call refresh() on the returned element after changing what it accepts. empty is the text
 * shown when no row passes.
 */
export function sortableTable(app, id, { columns, rows, cls = '', rowAttrs, filter, empty }) {
  const sorts = (app.ui.sort ||= {});

  const build = () => {
    const s = sorts[id];
    const col = s ? columns[s.col] : null;
    const kept = filter ? rows.filter(filter) : rows;
    const shown = col && col.key ? sortRows(kept, col.key, s.dir, app.lang) : kept;
    const head = columns.map((c, i) => {
      if (!c.key) return h('th', { class: c.cls }, c.label);
      const on = col === c;
      return h('th', { class: c.cls, 'aria-sort': on ? (s.dir === 'asc' ? 'ascending' : 'descending') : null },
        h('button', { type: 'button', class: on ? 'sort-head on' : 'sort-head', title: c.title, onClick: () => sortBy(i) },
          c.label, h('span', { class: 'sort-arrow', 'aria-hidden': 'true' }, on ? (s.dir === 'asc' ? '▲' : '▼') : '')));
    });
    return h('table', { class: `${cls} sortable`.trim() },
      h('thead', null, h('tr', null, head)),
      h('tbody', null, shown.map((r) => h('tr', rowAttrs ? rowAttrs(r) : null,
        columns.map((c) => h('td', { class: [c.cls, c.tdClass && c.tdClass(r)].filter(Boolean).join(' ') || null }, c.cell(r))))),
      !shown.length && empty ? h('tr', null, h('td', { class: 'muted small', colspan: columns.length }, empty)) : null));
  };

  const box = h('div', { class: 'table-scroll' }, build());
  const sortBy = (i) => {
    const s = nextSort(sorts[id], i, columns[i].desc ? 'desc' : 'asc');
    if (s) sorts[id] = s;
    else delete sorts[id];
    const next = build();
    box.replaceChildren(next);
    next.querySelectorAll('thead th')[i].querySelector('button').focus();
  };
  box.refresh = () => box.replaceChildren(build());
  return box;
}

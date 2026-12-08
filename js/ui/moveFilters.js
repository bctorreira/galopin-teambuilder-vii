// Category and type filter buttons shown above move lists (Team tab move picker, Pokédex tables).
import { h } from './dom.js';
import { typeIconUrl, categoryIconUrl, CATEGORIES } from './icons.js';
import { nm } from '../logic/data.js';
import { toggleValue } from '../logic/moves.js';
import { TYPE_COUNT } from '../logic/typechart.js';

/** Category and type filter buttons shown above a move list. Several of each can be on at once. */
export function moveFilterBar(app, filters, refresh) {
  const { data, t, lang } = app;
  const buttons = [];
  const sync = () => {
    for (const { el, list, value } of buttons) {
      const on = list.includes(value);
      el.classList.toggle('on', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    cats.classList.toggle('active', filters.categories.length > 0);
    types.classList.toggle('active', filters.types.length > 0);
    // aria-disabled rather than disabled, so a focused button keeps the focus (and the list stays open).
    clearBtn.setAttribute('aria-disabled', !filters.types.length && !filters.categories.length ? 'true' : 'false');
  };
  const button = (list, value, label, img) => {
    const el = h('button', {
      type: 'button', class: 'filter-btn', title: label, 'aria-label': label,
      onClick: () => {
        toggleValue(list, value);
        sync();
        refresh();
      },
    }, img);
    buttons.push({ el, list, value });
    return el;
  };
  const cats = h('div', { class: 'filter-group filter-cats', role: 'group', 'aria-label': t('filterCategory') },
    CATEGORIES.map((c) => button(filters.categories, c, t(`cat${c}`),
      h('img', { src: categoryIconUrl(c), alt: '', width: 28, height: 16, draggable: 'false' }))));
  const types = h('div', { class: 'filter-group filter-types', role: 'group', 'aria-label': t('filterType') },
    data.types.slice(0, TYPE_COUNT).map((tp, i) => button(filters.types, i, nm(tp, lang),
      h('img', { src: typeIconUrl(i), alt: '', width: 20, height: 20, draggable: 'false' }))));
  const clearBtn = h('button', {
    type: 'button', class: 'filter-clear', title: t('clearFilters'), 'aria-label': t('clearFilters'),
    onClick: () => {
      if (!filters.types.length && !filters.categories.length) return;
      filters.types.length = 0;
      filters.categories.length = 0;
      sync();
      refresh();
    },
  }, '✕');
  sync();
  const bar = h('div', { class: 'move-filters', role: 'toolbar', 'aria-label': t('moveFilters') }, cats, types, clearBtn);
  // One Tab stop for the whole bar; the arrow keys, Home and End move between its buttons.
  const all = [...buttons.map((b) => b.el), clearBtn];
  const rove = (i) => all.forEach((el, j) => { el.tabIndex = j === i ? 0 : -1; });
  rove(0);
  bar.addEventListener('focusin', (e) => { if (all.includes(e.target)) rove(all.indexOf(e.target)); });
  bar.addEventListener('keydown', (e) => {
    const i = all.indexOf(document.activeElement);
    if (i < 0) return;
    const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const n = (next + all.length) % all.length;
    rove(n);
    all[n].focus();
  });
  return bar;
}

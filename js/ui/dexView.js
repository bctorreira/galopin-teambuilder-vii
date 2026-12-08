// Pokédex (ROM) tab: every form in the randomized ROM, plus the TM and tutor lists.
import { h, typeBadge, formName, itemName, moveName, fold } from './dom.js';
import { typeIcons, categoryIcon } from './icons.js';
import { pokemonSprite } from './sprites.js';
import { statBar } from './common.js';
import { nm, beachName } from '../logic/data.js';
import { sortRows } from '../logic/sort.js';
import { emptyMoveFilters, matchesMoveFilters } from '../logic/moves.js';
import { sortableTable } from './sortable.js';
import { moveFilterBar } from './moveFilters.js';

export function dexView(app) {
  const { t } = app;
  const ui = app.ui;
  ui.dexSection = ui.dexSection || 'forms';
  const sections = [['forms', t('tabDex')], ['tms', t('tmList')], ['tutors', t('tutorList')]];
  const nav = h('div', { class: 'segmented', role: 'tablist' }, sections.map(([id, label]) =>
    h('button', {
      type: 'button', role: 'tab', 'aria-selected': String(ui.dexSection === id), class: ui.dexSection === id ? 'on' : '',
      onClick: () => { ui.dexSection = id; app.render(); },
    }, label)));
  let body;
  if (ui.dexSection === 'tms') body = tmTable(app);
  else if (ui.dexSection === 'tutors') body = tutorTable(app);
  else body = formsBrowser(app);
  return h('div', { class: 'dex-tab' }, nav, body);
}

function formsBrowser(app) {
  const { data, t, lang } = app;
  const ui = app.ui;
  if (ui.dexBattle === undefined) ui.dexBattle = false;
  if (ui.dexType === undefined) ui.dexType = -1;
  const list = h('div', { class: 'dex-list', role: 'listbox', 'aria-label': t('tabDex') });
  const count = h('p', { class: 'muted small' });
  const detail = h('div', { class: 'dex-detail' });

  const select = (key) => {
    ui.dexSelected = key;
    for (const el of list.querySelectorAll('.dex-item')) el.classList.toggle('on', el.dataset.key === key);
    detail.replaceChildren(formDetail(app, key, select));
  };

  const fill = () => {
    const q = fold((ui.dexQuery || '').trim());
    list.replaceChildren();
    let n = 0;
    for (const f of data.raw.forms) {
      if (!ui.dexBattle && f.kind === 'battle') continue;
      if (ui.dexType >= 0 && !f.types.includes(ui.dexType)) continue;
      if (q && !fold(`${f.name.en} ${f.name.es} ${f.showdown} ${f.logName || ''} #${f.species}`).includes(q)) continue;
      n++;
      list.append(h('button', {
        type: 'button', class: `dex-item${ui.dexSelected === f.key ? ' on' : ''}`, role: 'option', dataset: { key: f.key },
        onClick: () => select(f.key),
      },
      pokemonSprite(data, f.key, 'list-sprite'),
      h('span', { class: 'dex-num muted' }, `#${String(f.species).padStart(3, '0')}`),
      h('span', { class: 'dex-name' }, nm(f.name, lang)),
      typeIcons(data, f.types, lang),
      f.kind === 'battle' ? h('span', { class: 'tag battle' }, '⚔') : null));
    }
    count.textContent = t('dexCount', { n });
  };

  const search = h('input', {
    type: 'search', placeholder: t('dexSearch'), 'aria-label': t('dexSearch'), value: ui.dexQuery || '', dataset: { fk: 'dex-search' },
    onInput: (e) => { ui.dexQuery = e.target.value; fill(); },
  });
  const typeSelect = h('select', {
    'aria-label': t('types'), dataset: { fk: 'dex-type' },
    onChange: (e) => { ui.dexType = Number(e.target.value); fill(); },
  }, h('option', { value: -1, selected: ui.dexType < 0 }, t('anyType')),
  data.types.map((ty) => h('option', { value: ty.id, selected: ui.dexType === ty.id }, nm(ty, lang))));
  const battleToggle = h('label', { class: 'toggle small' },
    h('input', { type: 'checkbox', checked: ui.dexBattle, onChange: (e) => { ui.dexBattle = e.target.checked; fill(); } }),
    t('showBattleForms'));

  fill();
  detail.append(ui.dexSelected && data.form(ui.dexSelected) ? formDetail(app, ui.dexSelected, select) : h('p', { class: 'muted' }, t('selectForm')));
  return h('div', { class: 'dex' },
    h('div', { class: 'dex-side' }, search, h('div', { class: 'row' }, typeSelect, battleToggle), count, list),
    detail);
}

const CATEGORY_ORDER = { Physical: 0, Special: 1, Status: 2 };

/** Columns every move table has: move, type, category, power, accuracy. moveOf(row) gives the move ID. */
function moveColumns(app, moveOf) {
  const { data, t, lang } = app;
  const mv = (r) => data.move(moveOf(r));
  const name = (r) => moveName(data, moveOf(r), lang);
  return [
    { label: t('move'), key: name, cell: name },
    {
      label: t('moveType'), key: (r) => (mv(r) ? nm(data.types[mv(r).type], lang) : null),
      cell: (r) => (mv(r) ? typeBadge(data, mv(r).type, lang, 'small') : ''),
    },
    {
      label: t('categoryShort'), title: t('category'), key: (r) => (mv(r) ? CATEGORY_ORDER[mv(r).category] : null),
      cell: (r) => (mv(r) ? categoryIcon(mv(r).category, t) : ''),
    },
    {
      label: t('power'), cls: 'num', desc: true, key: (r) => (mv(r) && mv(r).power > 1 ? mv(r).power : null),
      cell: (r) => (mv(r) && mv(r).power > 1 ? mv(r).power : '—'),
    },
    {
      // No accuracy (—) means it never misses: sorted as the most accurate.
      label: t('accuracy'), cls: 'num', desc: true, key: (r) => (mv(r) ? mv(r).accuracy ?? 101 : null),
      cell: (r) => (mv(r) ? (mv(r).accuracy == null ? '—' : `${mv(r).accuracy}%`) : ''),
    },
  ];
}

/** "TM05" */
const tmLabel = (t, n) => t('srcTm', { n: String(n).padStart(2, '0') });

/** Where a tutor slot is: the tutor's place; null for post-game slots. */
function tutorPlace(app, slot) {
  const { data, t, lang } = app;
  if (!slot.reachable) return null;
  const loc = slot.place == null ? null : data.location(slot.place);
  return loc ? beachName(nm(loc, lang)) : t('reachable');
}

function placeColumn(app) {
  const { t } = app;
  return {
    label: t('tutorPlace'), key: (x) => tutorPlace(app, x),
    cell: (x) => tutorPlace(app, x) ?? t('excluded'), tdClass: () => 'muted',
  };
}

function ownedColumn(app) {
  const { t } = app;
  return {
    label: t('ownedHead'), key: (x) => (x.owned ? 0 : 1),
    cell: (x) => (x.owned ? t('owned') : t('notOwned')), tdClass: (x) => (x.owned ? 'ok small' : 'muted small'),
  };
}

/** The type and category filters of one Pokédex section, kept while the page is open. */
function dexFilters(app, section) {
  const all = (app.ui.dexFilters ||= {});
  return all[section] || (all[section] = emptyMoveFilters());
}

/** Row filter for a move table: the move's own type and category (no filter on: every row). */
function moveFilter(app, filters, moveOf) {
  return (row) => {
    if (!filters.types.length && !filters.categories.length) return true;
    const mv = app.data.move(moveOf(row));
    return !!mv && matchesMoveFilters(filters, mv.type, mv.category);
  };
}

/** The filter bar above one or more move tables: a change redraws them all. */
function filterBar(app, filters, tables) {
  return h('div', { class: 'dex-filters' }, moveFilterBar(app, filters, () => tables.forEach((tb) => tb && tb.refresh())));
}

/** Tutor slots grouped by place (post-game last), in log order within each place. */
const byPlace = (app, slots) => sortRows(slots, (x) => tutorPlace(app, x), 'asc', app.lang);

function formDetail(app, key, select) {
  const { data, t, lang } = app;
  const f = data.form(key);
  if (!f) return h('p', { class: 'muted' }, key);
  const link = (k) => h('button', { type: 'button', class: 'link', onClick: () => select(k) }, formName(data, k, lang));
  const names = t('statLong');
  const total = f.stats.reduce((a, b) => a + b, 0);
  const slotNames = [t('slot1'), t('slot2'), t('slotH')];
  const group = [...data.groups.values()].find((g) => g.forms.includes(key));
  const tmSet = new Map(data.raw.tms.map((x) => [x.number, x]));
  const tutorSet = new Map(data.raw.tutors.map((x) => [x.slot, x]));
  const evo = t('srcEvolution');
  const filters = dexFilters(app, 'entry');
  const only = (moveOf) => ({ filter: moveFilter(app, filters, moveOf), empty: t('noResults') });
  const levelTable = sortableTable(app, 'dex-level', {
    cls: 'moves',
    columns: [
      { label: t('levelShort'), key: ([lvl]) => lvl, cell: ([lvl]) => lvl, tdClass: () => 'muted' },
      ...moveColumns(app, ([, id]) => id),
    ],
    rows: f.levelUp,
    ...only(([, id]) => id),
  });
  const evoTable = f.evolutionMoves && f.evolutionMoves.length ? sortableTable(app, 'dex-evo', {
    cls: 'moves',
    columns: [{ label: '', cell: () => evo, tdClass: () => 'muted' }, ...moveColumns(app, (id) => id)],
    rows: f.evolutionMoves,
    ...only((id) => id),
  }) : null;
  const tmTableEl = sortableTable(app, 'dex-tm', {
    cls: 'moves',
    columns: [
      { label: t('tmNumber'), key: (x) => x.number, cell: (x) => tmLabel(t, x.number), tdClass: () => 'muted' },
      ...moveColumns(app, (x) => x.move),
    ],
    rows: f.tms.map((n) => tmSet.get(n)).filter(Boolean),
    ...only((x) => x.move),
  });
  const tutorTableEl = sortableTable(app, 'dex-tutor', {
    cls: 'moves',
    columns: [placeColumn(app), ...moveColumns(app, (x) => x.move)],
    // Post-game tutors are left out here (the tutor list can still show them).
    rows: byPlace(app, f.tutors.map((s) => tutorSet.get(s)).filter((x) => x && x.reachable)),
    ...only((x) => x.move),
  });

  const trigger = f.trigger
    ? f.trigger.kind === 'item' ? f.trigger.items.map((i) => itemName(data, i, lang)).join(', ')
      : f.trigger.kind === 'move' ? moveName(data, f.trigger.move, lang)
        : nm(data.ability(f.trigger.ability), lang)
    : null;

  return h('article', { class: 'dex-card' },
    h('header', null,
      pokemonSprite(data, key, 'head-sprite'),
      h('h2', null, nm(f.name, lang), h('span', { class: 'muted' }, ` #${String(f.species).padStart(3, '0')}`)),
      typeIcons(data, f.types, lang),
      f.kind === 'battle' ? h('span', { class: 'tag battle' }, t('battleOnly')) : null),
    f.dataFrom ? h('p', { class: 'muted small' }, t('dataFrom', { form: formName(data, f.dataFrom, lang) })) : null,
    h('div', { class: 'dex-cols' },
      h('section', null,
        h('h3', null, t('baseStats')),
        h('table', { class: 'stats' }, h('tbody', null,
          f.stats.map((v, i) => h('tr', null, h('th', { scope: 'row' }, names[i]), h('td', { class: 'num' }, v),
            statBar(v))),
          h('tr', null, h('th', { scope: 'row' }, t('total')), h('td', { class: 'num' }, total), h('td', null))))),
      h('section', null,
        h('h3', null, t('abilities')),
        h('ul', { class: 'plain' }, f.abilities.map((a, i) => h('li', null, h('span', { class: 'muted' }, `${slotNames[i]}: `), a ? nm(data.ability(a), lang) : '—'))),
        f.evolvesTo && f.evolvesTo.length ? [h('h3', null, t('evolvesTo')), h('p', null, f.evolvesTo.map((k, i) => [i ? ', ' : '', link(k)]))] : null,
        f.battleForms && f.battleForms.length ? [h('h3', null, t('battleForms')), h('p', null, f.battleForms.map((k, i) => [i ? ', ' : '', link(k)]))] : null,
        f.baseForms && f.baseForms.length ? [h('h3', null, t('form')), h('p', null, f.baseForms.map((k, i) => [i ? ', ' : '', link(k)]))] : null,
        trigger ? [h('h3', null, t('trigger')), h('p', null, trigger)] : null,
        group ? [h('h3', null, t('interchangeable')), h('p', null, group.forms.filter((k) => k !== key).map((k, i) => [i ? ', ' : '', link(k)]))] : null)),
    filterBar(app, filters, [levelTable, evoTable, tmTableEl, tutorTableEl]),
    h('h3', null, t('levelUpMoves')),
    levelTable,
    evoTable ? [h('h3', null, t('evolutionMoves')), evoTable] : null,
    h('h3', null, t('tmMoves')),
    tmTableEl,
    h('h3', null, t('tutorMoves')),
    tutorTableEl);
}

/** Checkbox above the TM and tutor lists ("show the ones you can't use too"). */
function listToggle(app, key, label) {
  return h('label', { class: 'toggle small list-toggle' },
    h('input', { type: 'checkbox', checked: !!app.ui[key], dataset: { fk: key }, onChange: (e) => { app.ui[key] = e.target.checked; app.render(); } }),
    label);
}

function tmTable(app) {
  const { data, t } = app;
  // Only the TMs the player owns, unless the box is ticked.
  const missing = data.raw.tms.filter((x) => !x.owned).length;
  const shown = app.ui.dexAllTms ? data.raw.tms : data.raw.tms.filter((x) => x.owned);
  const filters = dexFilters(app, 'tms');
  const table = shown.length ? sortableTable(app, 'tms', {
    cls: 'moves wide',
    columns: [
      { label: t('tmNumber'), key: (x) => x.number, cell: (x) => tmLabel(t, x.number) },
      ...moveColumns(app, (x) => x.move),
      ownedColumn(app),
    ],
    rows: shown,
    rowAttrs: (x) => ({ class: x.owned ? null : 'dim' }),
    filter: moveFilter(app, filters, (x) => x.move),
    empty: t('noResults'),
  }) : null;
  return h('div', null,
    table ? filterBar(app, filters, [table]) : null,
    listToggle(app, 'dexAllTms', t('showUnownedTms', { n: missing })),
    table || h('p', { class: 'muted' }, t('noTmsOwned')));
}

function tutorTable(app) {
  const { data, t } = app;
  // Post-game tutors (excluded by the organizers) only when the box is ticked.
  const postgame = data.raw.tutors.filter((x) => !x.reachable).length;
  const shown = app.ui.dexPostgameTutors ? data.raw.tutors : data.raw.tutors.filter((x) => x.reachable);
  const filters = dexFilters(app, 'tutors');
  const table = sortableTable(app, 'tutors', {
    cls: 'moves wide',
    columns: [placeColumn(app), ...moveColumns(app, (x) => x.move)],
    rows: byPlace(app, shown),
    rowAttrs: (x) => ({ class: x.reachable ? null : 'dim' }),
    filter: moveFilter(app, filters, (x) => x.move),
    empty: t('noResults'),
  });
  return h('div', null,
    filterBar(app, filters, [table]),
    postgame ? listToggle(app, 'dexPostgameTutors', t('showPostgameTutors', { n: postgame })) : null,
    table);
}

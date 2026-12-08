// Team tab: the six members, their builds, battle forms, Z-Moves and the team's type coverage.
import { h, typeBadge, formName, itemName, moveName, openDialog, download, chooseFile, toast, fold } from './dom.js';
import { combobox } from './combobox.js';
import { locationLabel, monName, natureLabel, zEffectText, statBar } from './common.js';
import { typeIcons, categoryIcon } from './icons.js';
import { moveFilterBar } from './moveFilters.js';
import { pokemonSprite, itemSprite } from './sprites.js';
import { nm } from '../logic/data.js';
import { TEAM_SIZE, createMember, memberOption, memberView, memberIssues, availableMoveIds, teamToJson, teamFromJson, emptyTeam } from '../logic/team.js';
import { battleTransformations, itemGroups, zMoves, teamBattleNotes } from '../logic/battle.js';
import { moveType, offensiveProfile, defensiveProfile, defensiveSummary, offensiveSummary, formatMult } from '../logic/coverage.js';
import { clampIv, setEv, evTotal, MAX_EV_TOTAL, hiddenPowerType, baseEquivalent } from '../logic/stats.js';
import { showdownTeam, readableTeam, teamJsonText, fileSlug } from '../logic/export.js';
import { MOVE, ITEM } from '../logic/ids.js';
import { emptyMoveFilters, matchesMoveFilters } from '../logic/moves.js';
import { TYPE_COUNT } from '../logic/typechart.js';

export function teamView(app) {
  const { t, team } = app;
  const cards = team.members.map((m, i) => (m ? memberCard(app, i, m) : emptyCard(app, i)));
  return h('div', { class: 'team-tab' },
    teamStrip(app),
    toolbar(app),
    teamNotes(app),
    foldButtons(app),
    h('div', { class: 'cards' }, cards),
    coverageSection(app),
    h('p', { class: 'hint' }, t('autosaved')));
}

/**
 * The six slots in one row that stays at the top of the window: clicking a Pokémon unfolds its
 * card and scrolls to it, clicking an empty slot opens the picker. The slots are in team order,
 * so they carry no number.
 */
function teamStrip(app) {
  const { data, t, lang } = app;
  const slots = app.team.members.map((m, i) => {
    if (!m) {
      return h('button', {
        type: 'button', class: 'strip-slot empty', title: t('addPokemon'), 'aria-label': `${i + 1}: ${t('addPokemon')}`,
        onClick: () => openPicker(app, i),
      }, h('span', { class: 'slot-num' }, i + 1), h('span', { class: 'strip-add' }, '+'));
    }
    const p = data.mon(m.uid);
    const view = p ? memberView(data, m) : null;
    const name = p ? (p.isNicknamed ? p.nickname : formName(data, m.form, lang)) : m.uid;
    const item = m.item ? itemSprite(data, m.item, { keepSpace: false, title: itemName(data, m.item, lang) }) : null;
    return h('button', {
      type: 'button', class: 'strip-slot', title: t('goToMember', { name }), 'aria-label': `${i + 1}: ${name}`,
      onClick: () => goToCard(app, i, m),
    },
    p ? pokemonSprite(data, view.battleForm || m.form, 'list-sprite') : null,
    h('span', { class: 'strip-text' },
      h('span', { class: 'strip-line' }, h('span', { class: 'strip-name' }, name)),
      // Second line: the types, then the held item.
      view || item ? h('span', { class: 'strip-info' },
        view ? typeIcons(data, view.types, lang) : null,
        item) : null));
  });
  return h('nav', { class: 'team-strip', 'aria-label': t('teamOverview') }, slots);
}

/** "Fold all" and "Unfold all", above the cards (when the team has someone). */
function foldButtons(app) {
  const { t } = app;
  const uids = app.team.members.filter(Boolean).map((m) => m.uid);
  if (!uids.length) return null;
  const closed = cardsClosed(app);
  const folded = uids.filter((u) => closed[u]).length;
  return h('div', { class: 'fold-buttons' },
    h('button', {
      type: 'button', class: 'small', disabled: folded === uids.length, dataset: { fk: 'fold-all' },
      onClick: () => { for (const u of uids) closed[u] = true; app.render(); },
    }, t('foldAll')),
    h('button', {
      type: 'button', class: 'small', disabled: folded === 0, dataset: { fk: 'unfold-all' },
      onClick: () => { for (const u of uids) delete closed[u]; app.render(); },
    }, t('unfoldAll')));
}

/** Unfolds a member's card if it is folded, then scrolls to it. */
function goToCard(app, index, member) {
  const closed = cardsClosed(app);
  if (closed[member.uid]) {
    delete closed[member.uid];
    app.render();
    requestAnimationFrame(() => requestAnimationFrame(() => scrollToCard(index))); // after the re-render
    return;
  }
  scrollToCard(index);
}

/** Folded cards, by Pokémon (kept until the page is reloaded). */
function cardsClosed(app) {
  return app.ui.cardsClosed || (app.ui.cardsClosed = {});
}

/** Scrolls to a member's card, below the sticky team strip, and moves the focus there. */
function scrollToCard(index) {
  const card = document.getElementById(`member-${index + 1}`);
  if (!card) return;
  const strip = document.querySelector('.team-strip');
  const offset = (strip ? strip.getBoundingClientRect().height : 0) + 10;
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: card.getBoundingClientRect().top + window.scrollY - offset, behavior: smooth ? 'smooth' : 'auto' });
  card.focus({ preventScroll: true });
  card.classList.remove('flash');
  void card.offsetWidth; // restart the highlight if it is still running
  card.classList.add('flash');
}

function toolbar(app) {
  const { t, team } = app;
  return h('div', { class: 'toolbar' },
    h('label', { class: 'team-name' }, h('span', null, t('teamName')),
      h('input', {
        type: 'text', value: team.name, placeholder: t('untitled'), maxlength: 60, dataset: { fk: 'team-name' },
        onChange: (e) => app.change((tm) => { tm.name = e.target.value.trim(); }),
      })),
    h('div', { class: 'buttons' },
      h('button', { type: 'button', class: 'primary', onClick: () => saveDraft(app) }, t('saveDraft')),
      h('button', { type: 'button', onClick: () => openExport(app) }, t('export')),
      h('button', { type: 'button', onClick: () => importTeam(app) }, t('importTeam')),
      h('button', { type: 'button', class: 'danger', onClick: () => { if (confirm(t('confirmClear'))) app.setTeam(emptyTeam()); } }, t('clearTeam'))));
}

function teamNotes(app) {
  const notes = teamBattleNotes(app.data, app.team.members);
  if (!notes.length) return null;
  const key = { manyMegas: 'noteManyMegas', manyZ: 'noteManyZ' };
  return h('ul', { class: 'notes' }, notes.map((n) => h('li', null, app.t(key[n.code], { n: n.count }))));
}

export function saveDraft(app) {
  const name = app.team.name || app.t('untitled');
  app.store.save(name, teamToJson(app.data, app.team));
  toast(app.t('draftSaved'));
  app.render();
}

async function importTeam(app) {
  const { t, data } = app;
  const file = await chooseFile();
  if (!file) return;
  let obj;
  try {
    obj = JSON.parse(file.text);
  } catch {
    toast(t('errJson'), 'error');
    return;
  }
  let res;
  try {
    res = teamFromJson(data, obj);
  } catch {
    toast(t('errNotTeam'), 'error');
    return;
  }
  if (app.team.members.some(Boolean) && !confirm(t('confirmReplace'))) return;
  app.setTeam(res.team);
  const parts = [t('imported')];
  if (res.otherPlayer) parts.push(t('importOtherPlayer', { player: obj.player }));
  if (res.dropped.length) parts.push(t('importDropped', { list: res.dropped.join(', ') }));
  toast(parts.join(' '), res.dropped.length ? 'warn' : 'info');
}

function emptyCard(app, index) {
  const { t } = app;
  // One row, as tall as a folded card.
  return h('section', { class: 'card empty', id: `member-${index + 1}`, tabindex: -1 },
    h('div', { class: 'card-head' },
      h('span', { class: 'slot-num' }, index + 1),
      h('span', { class: 'muted' }, t('emptySlot')),
      h('button', { type: 'button', class: 'add', dataset: { fk: `add${index}` }, onClick: () => openPicker(app, index) }, `+ ${t('addPokemon')}`)));
}

/** Dialog to choose an eligible Pokémon for a slot. */
export function openPicker(app, index) {
  const { data, t, lang } = app;
  const used = new Set(app.team.members.filter(Boolean).map((m) => m.uid));
  const listEl = h('div', { class: 'picker-list' });
  const search = h('input', { type: 'search', placeholder: t('search'), class: 'picker-search', 'aria-label': t('search') });
  let dlg;
  const fill = () => {
    const q = fold(search.value.trim());
    listEl.replaceChildren();
    for (const p of data.raw.pokemon) {
      const names = p.options.map((o) => formName(data, o.form, lang)).join(' ');
      if (q && !fold(`${p.nickname} ${names}`).includes(q)) continue;
      const form = data.form(p.formKey);
      const inTeam = used.has(p.uid);
      listEl.append(h('button', {
        type: 'button', class: 'picker-item', disabled: inTeam,
        onClick: () => {
          dlg.close();
          app.change((tm) => { tm.members[index] = createMember(data, p.uid); });
        },
      },
      pokemonSprite(data, p.formKey, 'list-sprite'),
      h('span', { class: 'name' }, monName(app, p)),
      p.isNicknamed ? h('span', { class: 'muted' }, formName(data, p.formKey, lang)) : null,
      form ? typeIcons(data, form.types, lang) : null,
      h('span', { class: 'muted' }, `${t('level', { n: p.level })} · ${locationLabel(app, p)}`),
      inTeam ? h('span', { class: 'tag' }, t('inTeam')) : null));
    }
    if (!listEl.children.length) listEl.append(h('p', { class: 'muted' }, t('noResults')));
  };
  search.addEventListener('input', fill);
  fill();
  dlg = openDialog(t('choosePokemon'), [search, listEl], { closeLabel: t('close'), wide: true });
  search.focus();
}

function memberCard(app, index, member) {
  const { data, t, lang } = app;
  const p = data.mon(member.uid);
  if (!p) {
    return h('section', { class: 'card', id: `member-${index + 1}`, tabindex: -1 },
      h('div', { class: 'card-head' }, h('span', { class: 'slot-num' }, index + 1), h('strong', null, member.uid),
        h('button', { type: 'button', class: 'icon', title: t('remove'), onClick: () => app.change((tm) => { tm.members[index] = null; }) }, '✕')),
      h('p', { class: 'issue' }, t('issueUnknownPokemon')));
  }
  const option = memberOption(data, member);
  const view = memberView(data, member);
  const base = view.baseForm;
  const upd = (fn) => app.change((tm) => fn(tm.members[index]));
  const fk = (s) => `m${index}-${s}`;

  // Folded, the card shows only its header: the Pokémon and its types.
  const closed = cardsClosed(app);
  const folded = !!closed[member.uid];
  const toggle = () => {
    if (folded) delete closed[member.uid];
    else closed[member.uid] = true;
    app.render();
  };
  const name = p.isNicknamed ? p.nickname : formName(data, member.form, lang);
  const head = h('div', { class: 'card-head' },
    h('button', {
      type: 'button', class: 'icon card-toggle', 'aria-expanded': String(!folded), 'aria-controls': `member-${index + 1}-body`,
      title: t(folded ? 'expand' : 'collapse'), 'aria-label': `${t(folded ? 'expand' : 'collapse')}: ${name}`,
      dataset: { fk: fk('toggle') }, onClick: toggle,
    }, h('span', { class: 'chevron', 'aria-hidden': 'true' }, '▸')),
    h('span', { class: 'slot-num' }, index + 1),
    // The sprite and the name also fold the card (the button above is the accessible control).
    h('div', { class: 'card-main', onClick: toggle },
      pokemonSprite(data, view.battleForm || member.form, 'head-sprite'),
      h('div', { class: 'card-title' },
        h('strong', null, name),
        p.isNicknamed ? h('span', { class: 'muted' }, formName(data, member.form, lang)) : null,
        typeIcons(data, view.types, lang),
        view.typesChangedBy ? h('span', { class: 'mark', title: nm(data.ability(view.typesChangedBy), lang) }, '*') : null)),
    h('div', { class: 'card-actions' },
      h('button', { type: 'button', class: 'icon move-slot', title: t('moveEarlier'), 'aria-label': t('moveEarlier'), disabled: index === 0, onClick: () => swap(app, index, index - 1) }, '◀'),
      h('button', { type: 'button', class: 'icon move-slot', title: t('moveLater'), 'aria-label': t('moveLater'), disabled: index === TEAM_SIZE - 1, onClick: () => swap(app, index, index + 1) }, '▶'),
      h('button', { type: 'button', class: 'icon', title: t('remove'), 'aria-label': t('remove'), onClick: () => app.change((tm) => { tm.members[index] = null; }) }, '✕')));

  const saved = h('div', { class: 'saved muted' },
    t('savedAs', { form: formName(data, p.formKey, lang), level: p.level }), ' · ', locationLabel(app, p));

  // Form
  const stages = new Map();
  for (const o of p.options) {
    if (!stages.has(o.stage)) stages.set(o.stage, []);
    stages.get(o.stage).push(o);
  }
  const formSelect = h('select', {
    dataset: { fk: fk('form') },
    onChange: (e) => upd((m) => { m.form = e.target.value; }),
  }, [...stages.entries()].sort((a, b) => a[0] - b[0]).map(([stage, opts]) =>
    h('optgroup', { label: t('stage', { n: stage + 1 }) },
      opts.map((o) => h('option', { value: o.form, selected: o.form === member.form }, formName(data, o.form, lang))))));
  if (!option || option.form !== member.form) {
    formSelect.prepend(h('option', { value: member.form, selected: true }, formName(data, member.form, lang)));
  }

  // Ability
  const slotNames = [t('slot1'), t('slot2'), t('slotH')];
  const abilitySelect = h('select', {
    dataset: { fk: fk('ability') },
    onChange: (e) => upd((m) => { m.ability = Number(e.target.value); }),
  }, [0, 1, 2].map((s) => h('option', { value: s, selected: member.ability === s },
    `${slotNames[s]}: ${base && base.abilities[s] ? nm(data.ability(base.abilities[s]), lang) : t('noAbility')}`)));

  // Item
  const groupLabel = { owned: t('groupOwned'), forForm: t('groupForForm'), zCrystals: t('groupZCrystals'), all: t('groupAll') };
  const itemOption = (id) => ({
    value: id,
    label: itemName(data, id, lang),
    search: data.item(id)?.en,
    render: () => h('span', { class: 'opt' }, itemSprite(data, id), h('span', null, itemName(data, id, lang)),
      data.ownedCount.get(id) ? h('span', { class: 'tag' }, t('countOwned', { n: data.ownedCount.get(id) })) : null),
  });
  const itemBox = combobox({
    value: member.item,
    fk: fk('item'),
    ariaLabel: t('item'),
    placeholder: t('noItem'),
    noResults: t('noResults'),
    icon: member.item ? itemSprite(data, member.item) : null,
    labelFor: (v) => (v ? itemName(data, v, lang) : ''),
    groups: () => [
      { options: [{ value: 0, label: t('noItem') }] },
      ...itemGroups(data, member).filter((g) => g.items.length).map((g) => ({ label: groupLabel[g.id], options: g.items.map(itemOption) })),
    ],
    onChange: (v) => upd((m) => { m.item = v; }),
  });

  // Nature
  const natureSelect = h('select', {
    dataset: { fk: fk('nature') },
    onChange: (e) => upd((m) => { m.nature = Number(e.target.value); }),
  }, data.natures.map((n) => h('option', { value: n.id, selected: n.id === member.nature }, natureLabel(app, n.id))));

  const fields = h('div', { class: 'fields' },
    field(t('form'), formSelect),
    field(t('ability'), abilitySelect),
    field(t('item'), itemBox),
    field(t('nature'), natureSelect));

  return h('section', { class: `card${folded ? ' folded' : ''}`, id: `member-${index + 1}`, tabindex: -1, 'aria-label': `${index + 1}. ${name}` },
    head,
    folded ? null : h('div', { class: 'card-body', id: `member-${index + 1}-body` },
      saved, fields,
      movesBlock(app, index, member, option, view),
      statsBlock(app, index, member, view),
      battleBlock(app, index, member, option, view),
      issuesBlock(app, member)));
}

function field(label, control) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control);
}

function swap(app, a, b) {
  app.change((tm) => {
    const x = tm.members[a];
    tm.members[a] = tm.members[b];
    tm.members[b] = x;
  });
}

function movesBlock(app, index, member, option, view) {
  const { data, t, lang } = app;
  const available = availableMoveIds(option);
  const sorted = option ? option.moves.slice().sort((a, b) => moveName(data, a.id, lang).localeCompare(moveName(data, b.id, lang), lang)) : [];
  const moveOption = (entry, invalid = false) => {
    const mv = data.move(entry.id);
    const type = moveType(data, view, entry.id).type;
    return {
      value: entry.id,
      label: moveName(data, entry.id, lang),
      search: mv?.en,
      type,
      category: mv?.category,
      render: () => h('span', { class: `opt move-opt${invalid ? ' invalid' : ''}` },
        h('span', { class: 'move-name' }, moveName(data, entry.id, lang)),
        typeBadge(data, type, lang, 'small'),
        mv ? categoryIcon(mv.category, t) : h('span'),
        h('span', { class: 'num', title: t('power') }, mv && mv.power > 1 ? mv.power : '—'),
        h('span', { class: 'num', title: t('accuracy') }, mv ? (mv.accuracy == null ? '—' : `${mv.accuracy}%`) : '')),
    };
  };
  if (!app.ui.moveFilters) app.ui.moveFilters = {};
  const rows = [0, 1, 2, 3].map((slot) => {
    const current = member.moves[slot];
    const invalid = !!current && !available.has(current);
    // Filters are kept per Pokémon and move slot while the page is open (they are not saved).
    const filterKey = `${member.uid}:${slot}`;
    const filters = app.ui.moveFilters[filterKey] || (app.ui.moveFilters[filterKey] = emptyMoveFilters());
    const box = combobox({
      value: current,
      fk: fk2(index, `move${slot}`),
      ariaLabel: `${t('moves')} ${slot + 1}`,
      placeholder: t('noMove'),
      noResults: t('noResults'),
      invalid,
      popClass: 'move-pop',
      labelFor: (v) => (v ? moveName(data, v, lang) : ''),
      groups: () => [
        { options: [{ value: 0, label: t('noMove') }] },
        ...(invalid ? [{ options: [moveOption({ id: current, sources: [] }, true)] }] : []),
        { options: sorted.map((e) => moveOption(e)) },
      ],
      filter: (x) => x.value === 0 || matchesMoveFilters(filters, x.type, x.category),
      toolbar: (refresh) => moveFilterBar(app, filters, refresh),
      onChange: (v) => app.change((tm) => { tm.members[index].moves[slot] = v; }),
    });
    const mv = current ? data.move(current) : null;
    const info = mv ? h('span', { class: 'move-info' },
      typeBadge(data, moveType(data, view, current).type, lang, 'small'),
      categoryIcon(mv.category, t),
      h('span', { class: 'num', title: t('power') }, mv.power > 1 ? mv.power : '—'),
      h('span', { class: 'num', title: t('accuracy') }, mv.accuracy == null ? '—' : `${mv.accuracy}%`),
      h('span', { class: 'num muted', title: t('pp') }, `${mv.pp} ${t('pp')}`)) : null;
    return h('div', { class: 'move-row' }, box, info);
  });
  const hp = member.moves.includes(MOVE.HiddenPower)
    ? h('div', { class: 'muted small' }, t('hiddenPowerType', { type: nm(data.types[hiddenPowerType(member.ivs)], lang) }))
    : null;
  return h('div', { class: 'block' }, h('h3', null, t('moves')), rows, hp);
}

const fk2 = (index, s) => `m${index}-${s}`;

function statsBlock(app, index, member, view) {
  const { data, t } = app;
  const names = t('statNames');
  const nature = data.nature(member.nature);
  const form = view.form;
  const total = evTotal(member.evs);
  const rows = names.map((name, i) => {
    const cls = nature && nature.plus !== nature.minus ? (nature.plus === i ? 'plus' : nature.minus === i ? 'minus' : '') : '';
    const value = view.stats[i];
    return h('tr', null,
      h('th', { class: cls, scope: 'row' }, name),
      h('td', { class: 'num' }, form ? form.stats[i] : ''),
      h('td', null, h('input', {
        type: 'number', min: 0, max: 31, value: member.ivs[i], class: 'iv', 'aria-label': `${t('iv')} ${name}`,
        dataset: { fk: fk2(index, `iv${i}`) },
        onChange: (e) => app.change((tm) => { tm.members[index].ivs[i] = clampIv(e.target.value); }),
      })),
      h('td', null, h('input', {
        type: 'number', min: 0, max: 252, step: 4, value: member.evs[i], class: 'ev', 'aria-label': `${t('ev')} ${name}`,
        dataset: { fk: fk2(index, `ev${i}`) },
        onChange: (e) => app.change((tm) => { const m = tm.members[index]; m.evs = setEv(m.evs, i, e.target.value); }),
      })),
      h('td', { class: 'num stat' }, value),
      statBar(baseEquivalent(value, i)));
  });
  // Open unless the player closed it; remembered per Pokémon until the page is reloaded.
  const closed = app.ui.statsClosed || (app.ui.statsClosed = {});
  const brief = h('span', { class: 'stats-brief muted' }, names.map((name, i) => `${name} ${view.stats[i]}`).join(' · '));
  return h('details', {
    class: 'block stats-block', open: !closed[member.uid],
    onToggle: (e) => { closed[member.uid] = !e.currentTarget.open; },
  },
    h('summary', { dataset: { fk: fk2(index, 'stats') } },
      h('h3', null, t('statsTitle'), view.battleForm ? h('span', { class: 'tag battle' }, formName(data, view.battleForm, app.lang)) : null),
      brief),
    h('table', { class: 'stats' },
      h('thead', null, h('tr', null, h('th', null, ''), h('th', null, t('base')), h('th', null, t('iv')), h('th', null, t('ev')), h('th', null, t('stat')), h('th', null, ''))),
      h('tbody', null, rows),
      h('tfoot', null, h('tr', null,
        h('th', null, t('total')),
        h('td', { class: 'num' }, form ? form.stats.reduce((a, b) => a + b, 0) : ''),
        h('td', null),
        h('td', { class: `num${total > MAX_EV_TOTAL ? ' issue' : ''}` }, total),
        h('td', { colspan: 2, class: 'muted small' }, t('evsLeft', { n: MAX_EV_TOTAL - total }))))),
    h('div', { class: 'row-buttons' },
      h('button', { type: 'button', class: 'small', onClick: () => app.change((tm) => { tm.members[index].ivs = [31, 31, 31, 31, 31, 31]; }) }, t('ivsMax')),
      h('button', { type: 'button', class: 'small', onClick: () => app.change((tm) => { tm.members[index].evs = [0, 0, 0, 0, 0, 0]; }) }, t('evsReset'))));
}

function battleBlock(app, index, member, option, view) {
  const { data, t, lang } = app;
  const trans = battleTransformations(data, member);
  const z = zMoves(data, member, option, (id) => moveType(data, view, id).type);
  if (!trans.length && !z) return null;
  const items = [];
  const fname = (k) => formName(data, k, lang);
  for (const tr of trans) {
    const item = tr.items ? itemName(data, tr.items.find((x) => x === member.item) || tr.items[0], lang) : '';
    let text;
    let extra = null;
    if (tr.kind === 'mega' && tr.move) {
      text = t(tr.active ? 'rayquazaActive' : 'rayquazaInactive', { form: fname(tr.form), move: moveName(data, tr.move, lang) });
      if (tr.blockedByZ) extra = t('rayquazaZ');
    } else if (tr.kind === 'mega' || tr.kind === 'primal' || tr.kind === 'ultra') {
      text = t(`${tr.kind}${tr.active ? 'Active' : 'Inactive'}`, { form: fname(tr.form), item });
    } else if (tr.kind === 'move') {
      text = t('refMove', { form: fname(tr.form), move: moveName(data, tr.move, lang) });
      if (tr.knows) extra = t('refKnows');
    } else {
      text = t('refAbility', { form: fname(tr.form), ability: nm(data.ability(tr.ability), lang) });
      extra = t(tr.hasAbility ? 'refHasAbility' : 'refNoAbility');
    }
    items.push(h('li', { class: tr.active ? 'active' : tr.kind === 'move' || tr.kind === 'ability' ? 'ref' : '' }, text, extra ? h('span', { class: 'muted' }, ` ${extra}`) : null));
  }
  const activeTr = trans.find((x) => x.active);
  const toggle = activeTr ? h('label', { class: 'toggle' },
    h('input', {
      type: 'checkbox', checked: !!member.battle, dataset: { fk: fk2(index, 'battle') },
      onChange: (e) => app.change((tm) => { tm.members[index].battle = e.target.checked; }),
    }),
    t('useBattleForm', { form: fname(activeTr.form) })) : null;
  const abilityNote = view.battleForm
    ? h('p', { class: 'small' }, t('battleAbility', { ability: nm(data.ability(view.ability), lang) || t('noAbility') }))
    : null;

  let zBlock = null;
  if (z) {
    const zItems = z.entries.map((e) => {
      const mv = data.move(e.base);
      if (e.status) return h('li', { class: 'active' }, t('zStatus', { move: moveName(data, e.base, lang), effect: zEffectText(app, mv) }));
      return h('li', { class: e.active ? 'active' : '' }, t(e.power ? 'zEntry' : 'zEntryNoPower', { z: moveName(data, e.zMove, lang), power: e.power, move: moveName(data, e.base, lang) }));
    });
    const notes = [];
    if (z.note === 'noMoveOfType') notes.push(t('zNoMoveOfType', { type: nm(data.types[z.type], lang) }));
    if (z.note === 'wrongUser') notes.push(t('zWrongUser'), t('zUsers', { forms: z.users.map(fname).join(', ') }));
    if (z.note === 'needsMoveLearnable') notes.push(t('zNeedsLearnable', { move: moveName(data, z.requires.move, lang) }));
    if (z.note === 'needsMoveNotLearnable') notes.push(t('zNeedsNotLearnable', { move: moveName(data, z.requires.move, lang) }));
    zBlock = h('div', null, h('h4', null, `${t('zMoves')} · ${itemName(data, z.crystal, lang)}`),
      zItems.length ? h('ul', { class: 'battle-list' }, zItems) : null,
      notes.map((n) => h('p', { class: 'small issue-soft' }, n)));
  }
  return h('div', { class: 'block battle' },
    trans.length ? h('h3', null, t('battleForms')) : null,
    trans.length ? h('ul', { class: 'battle-list' }, items) : null,
    toggle, abilityNote, zBlock);
}

function issuesBlock(app, member) {
  const { data, t, lang } = app;
  const issues = memberIssues(data, member);
  if (!issues.length) return null;
  const text = (i) => {
    switch (i.code) {
      case 'moveNotAvailable': return t('issueMoveNotAvailable', { move: moveName(data, i.move, lang) });
      case 'itemNotForForm': return t('issueItemNotForForm', { item: itemName(data, i.item, lang) });
      case 'needsGriseousOrb': return t('issueNeedsGriseousOrb', { item: itemName(data, ITEM.GriseousOrb, lang) });
      default: return t(`issue${i.code[0].toUpperCase()}${i.code.slice(1)}`);
    }
  };
  return h('ul', { class: 'issues' }, issues.map((i) => h('li', null, text(i))));
}

// ---- Coverage ---------------------------------------------------------------------------------

function multClass(m) {
  if (m === null || m === undefined) return 'xn';
  if (m === 0) return 'x0';
  if (m < 0.5) return 'x025';
  if (m < 1) return 'x05';
  if (m === 1) return 'x1';
  if (m < 4) return 'x2';
  return 'x4';
}

function coverageSection(app) {
  const { data, t, lang } = app;
  const members = app.team.members.map((m, i) => [m, i]).filter(([m]) => m && data.mon(m.uid));
  if (!members.length) return h('section', { class: 'coverage' }, h('h2', null, t('coverage')), h('p', { class: 'muted' }, t('noTeam')));
  const views = members.map(([m]) => memberView(data, m));
  // Column headers: the nickname or the species name only (the full form name is the tooltip).
  const headers = members.map(([m], k) => {
    const p = data.mon(m.uid);
    const v = views[k];
    const formKey = v.form ? v.form.key : m.form;
    const species = data.form(formKey)?.species ?? p.species;
    const label = p.isNicknamed ? p.nickname : nm(data.species.get(species), lang) || formName(data, formKey, lang);
    return h('th', { scope: 'col', class: 'member-col', title: formName(data, formKey, lang) }, h('span', null, label));
  });
  const abilityTitle = (v) => nm(data.ability(v.ability), lang);

  const defs = views.map((v) => defensiveProfile(v));
  const defSum = defensiveSummary(defs);
  const defRows = [];
  for (let a = 0; a < TYPE_COUNT; a++) {
    defRows.push(h('tr', null,
      h('th', { scope: 'row' }, typeBadge(data, a, lang)),
      defs.map((d, k) => h('td', { class: `mult ${multClass(d[a].mult)}`, title: d[a].marked ? abilityTitle(views[k]) : undefined }, formatMult(d[a].mult), d[a].marked ? '*' : '')),
      h('td', { class: `sum${defSum[a].weak >= 3 ? ' bad' : ''}` }, defSum[a].weak || ''),
      h('td', { class: 'sum' }, defSum[a].resist || '')));
  }

  const offs = views.map((v) => offensiveProfile(data, v));
  const offSum = offensiveSummary(offs);
  const offRows = [];
  for (let d = 0; d < TYPE_COUNT; d++) {
    offRows.push(h('tr', null,
      h('th', { scope: 'row' }, typeBadge(data, d, lang)),
      offs.map((o, k) => h('td', {
        class: `mult ${multClass(o[d].mult)}`,
        title: o[d].moves.map((id) => moveName(data, id, lang)).join(', ') + (o[d].marked ? ` (${abilityTitle(views[k])})` : ''),
      }, formatMult(o[d].mult), o[d].marked ? '*' : '')),
      h('td', { class: `sum${offSum[d].superEffective === 0 ? ' bad' : ''}` }, offSum[d].superEffective || '—')));
  }

  return h('section', { class: 'coverage' },
    h('h2', null, t('coverage')),
    h('div', { class: 'coverage-grid' },
      h('div', null,
        h('h3', null, t('defensive')), h('p', { class: 'muted small' }, t('defensiveHelp')),
        h('div', { class: 'table-wrap' }, h('table', { class: 'cov def' },
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, t('attacking')), headers.map((x) => x.cloneNode(true)), h('th', { scope: 'col', class: 'sum-col sum-head' }, t('weak')), h('th', { scope: 'col', class: 'sum-col sum-head' }, t('resist')))),
          h('tbody', null, defRows)))),
      h('div', null,
        h('h3', null, t('offensive')), h('p', { class: 'muted small' }, t('offensiveHelp')),
        h('div', { class: 'table-wrap' }, h('table', { class: 'cov off' },
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, t('defending')), headers, h('th', { scope: 'col', class: 'sum-head' }, t('superEffective')))),
          h('tbody', null, offRows))))),
    h('p', { class: 'muted small' }, t('markedNote')),
    h('p', { class: 'muted small' }, t('offensiveNote')));
}

// ---- Export -----------------------------------------------------------------------------------

export function openExport(app, team = app.team) {
  const { data, t, lang } = app;
  const formats = [
    { id: 'showdown', label: t('formatShowdown'), text: () => showdownTeam(data, team), ext: 'txt', type: 'text/plain' },
    { id: 'text', label: t('formatText'), text: () => readableTeam(data, team, t, lang), ext: `${lang}.txt`, type: 'text/plain' },
    { id: 'json', label: t('formatJson'), text: () => teamJsonText(data, team), ext: 'json', type: 'application/json' },
  ];
  let current = formats[0];
  const area = h('textarea', { class: 'export-text', readonly: true, rows: 18, spellcheck: 'false', 'aria-label': t('exportTitle') });
  const radios = h('div', { class: 'segmented', role: 'radiogroup' }, formats.map((f) => h('label', null,
    h('input', { type: 'radio', name: 'fmt', value: f.id, checked: f === current, onChange: () => { current = f; area.value = f.text(); } }),
    h('span', null, f.label))));
  area.value = current.text();
  const copyBtn = h('button', {
    type: 'button', class: 'primary',
    onClick: async () => {
      try {
        await navigator.clipboard.writeText(area.value);
      } catch {
        area.select();
        document.execCommand('copy');
      }
      toast(t('copied'));
    },
  }, t('copy'));
  const dlBtn = h('button', {
    type: 'button',
    onClick: () => download(`${fileSlug(team.name, 'team')}.${current.ext}`, area.value, current.type),
  }, t('download'));
  openDialog(t('exportTitle'), [radios, area, h('div', { class: 'buttons' }, copyBtn, dlBtn)], { closeLabel: t('close'), wide: true });
}

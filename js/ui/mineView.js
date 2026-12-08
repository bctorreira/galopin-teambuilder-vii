// "My Pokémon" tab: eligible Pokémon from the save (where they are, where they were met…), bag and TMs.
import { h, formName, itemName, moveName, fold } from './dom.js';
import { locationLabel, metLabel, monName, natureLabel } from './common.js';
import { typeIcons } from './icons.js';
import { pokemonSprite, itemSprite } from './sprites.js';
import { nm } from '../logic/data.js';
import { createMember } from '../logic/team.js';

export function mineView(app) {
  const { data, t, lang } = app;
  const raw = data.raw;
  const list = h('div', { class: 'mine-list' });
  const search = h('input', {
    type: 'search', placeholder: t('search'), 'aria-label': t('search'), value: app.ui.mineQuery || '', dataset: { fk: 'mine-search' },
    onInput: (e) => { app.ui.mineQuery = e.target.value; fill(); },
  });
  const used = new Set(app.team.members.filter(Boolean).map((m) => m.uid));
  const full = app.team.members.every(Boolean);

  function fill() {
    const q = fold((app.ui.mineQuery || '').trim());
    list.replaceChildren();
    for (const p of raw.pokemon) {
      const forms = p.options.map((o) => o.form);
      if (q && !fold(`${p.nickname} ${forms.map((f) => formName(data, f, lang)).join(' ')}`).includes(q)) continue;
      list.append(mineCard(app, p, used.has(p.uid), full));
    }
    if (!list.children.length) list.append(h('p', { class: 'muted' }, t('noResults')));
  }
  fill();

  const ripBoxes = raw.source.config.ripBoxName ? `“${raw.source.config.ripBoxName}”` : '—';
  return h('div', { class: 'mine-tab' },
    h('div', { class: 'toolbar' }, h('h2', null, t('eligible')), search),
    h('p', { class: 'muted' }, t('eligibleCount', { n: raw.pokemon.length, boxes: ripBoxes })),
    list,
    inventoryBlock(app));
}

function mineCard(app, p, inTeam, full) {
  const { data, t, lang } = app;
  const form = data.form(p.formKey);
  const add = () => {
    app.change((tm) => {
      const free = tm.members.findIndex((m) => !m);
      if (free >= 0) tm.members[free] = createMember(data, p.uid);
    });
    app.setTab('team');
  };
  return h('article', { class: 'card mon' },
    h('div', { class: 'card-head' },
      pokemonSprite(data, p.formKey, 'head-sprite'),
      h('div', { class: 'card-title' },
        h('strong', null, monName(app, p)),
        p.isNicknamed ? h('span', { class: 'muted' }, formName(data, p.formKey, lang)) : null,
        form ? typeIcons(data, form.types, lang) : null,
        p.shiny ? h('span', { class: 'tag', title: 'Shiny' }, '★') : null),
      h('button', {
        type: 'button', class: 'small primary', disabled: inTeam || full,
        title: inTeam ? t('inTeam') : full ? t('teamFull') : undefined, onClick: add,
      }, inTeam ? t('inTeam') : t('addToTeam'))),
    h('dl', { class: 'facts' },
      h('dt', null, t('location')), h('dd', null, locationLabel(app, p)),
      h('dt', null, t('metLocation')), h('dd', null, metLabel(app, p)),
      h('dt', null, t('txtLevel')), h('dd', null, p.level),
      h('dt', null, t('ability')), h('dd', null, nm(data.ability(p.ability), lang)),
      h('dt', null, t('nature')), h('dd', null, natureLabel(app, p.nature)),
      h('dt', null, t('item')), h('dd', null, p.heldItem ? h('span', { class: 'with-sprite' }, itemSprite(data, p.heldItem), itemName(data, p.heldItem, lang)) : '—')));
}

function inventoryBlock(app) {
  const { data, t, lang } = app;
  const inv = data.raw.inventory;
  const owned = data.raw.tms.filter((x) => x.owned);
  const holders = new Map(inv.held.map((x) => [x.item, x.holder]));
  const items = [];
  for (const pocket of inv.pockets) {
    for (const it of pocket.items) {
      items.push(h('li', { class: 'with-sprite' }, itemSprite(data, it.id), `${itemName(data, it.id, lang)} ×${it.count}`));
    }
  }
  for (const [item, holder] of holders) {
    const p = data.mon(holder);
    items.push(h('li', { class: 'with-sprite' }, itemSprite(data, item), `${itemName(data, item, lang)} (${t('heldBy', { name: p ? monName(app, p) : holder })})`));
  }
  return h('section', { class: 'inventory' },
    h('h2', null, t('bag')),
    items.length ? h('ul', { class: 'columns' }, items) : h('p', { class: 'muted' }, t('noneOwned')),
    h('h2', null, t('ownedTms')),
    owned.length
      ? h('ul', { class: 'columns' }, owned.map((x) => h('li', { class: 'with-sprite' }, itemSprite(data, x.item), `${t('srcTm', { n: String(x.number).padStart(2, '0') })} ${moveName(data, x.move, lang)}`)))
      : h('p', { class: 'muted' }, t('noneOwned')));
}


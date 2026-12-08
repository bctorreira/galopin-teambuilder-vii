// Drafts tab: teams saved in this browser for the loaded player file.
import { h, formName, toast } from './dom.js';
import { teamFromJson, memberView } from '../logic/team.js';
import { openExport } from './teamView.js';
import { pokemonSprite } from './sprites.js';

export function draftsView(app) {
  const { t, store, lang } = app;
  const drafts = store.list();
  const fmt = new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });

  const load = (d) => {
    if (app.team.members.some(Boolean) && !confirm(t('confirmReplace'))) return;
    const res = teamFromJson(app.data, d.team);
    app.setTeam(res.team);
    if (res.dropped.length) toast(t('importDropped', { list: res.dropped.join(', ') }), 'warn');
    app.setTab('team');
  };

  // Each member as its sprite (Mega form if the draft uses it, as on the Team tab); the name is
  // only its alternative text and tooltip.
  const members = (d) => {
    let list = [];
    try {
      list = teamFromJson(app.data, d.team).team.members.filter(Boolean);
    } catch { /* unreadable draft */ }
    return h('ul', { class: 'draft-team' }, list.map((m) => {
      const p = app.data.mon(m.uid);
      const view = memberView(app.data, m);
      const sprite = pokemonSprite(app.data, view.battleForm || m.form, 'list-sprite');
      sprite.alt = p && p.isNicknamed ? `${p.nickname} (${formName(app.data, m.form, lang)})` : formName(app.data, view.battleForm || m.form, lang);
      return h('li', { title: sprite.alt }, sprite);
    }));
  };

  const rows = drafts.map((d) => {
    return h('li', { class: 'draft' },
      h('div', { class: 'draft-info' },
        h('strong', null, d.name || t('untitled')),
        h('div', { class: 'muted small' }, t('savedAt', { date: fmt.format(new Date(d.savedAt)) })),
        members(d)),
      h('div', { class: 'buttons' },
        h('button', { type: 'button', class: 'primary small', onClick: () => load(d) }, t('load')),
        h('button', {
          type: 'button', class: 'small',
          onClick: () => {
            const name = prompt(t('newName'), d.name);
            if (name !== null && name.trim()) { store.rename(d.id, name.trim()); app.render(); }
          },
        }, t('rename')),
        h('button', {
          type: 'button', class: 'small',
          onClick: () => openExport(app, teamFromJson(app.data, d.team).team),
        }, t('export')),
        h('button', {
          type: 'button', class: 'small danger',
          onClick: () => { if (confirm(t('confirmDelete', { name: d.name }))) { store.remove(d.id); app.render(); } },
        }, t('delete'))));
  });

  return h('div', { class: 'drafts-tab' },
    h('h2', null, t('drafts')),
    h('p', { class: 'muted' }, t('draftsHelp')),
    rows.length ? h('ul', { class: 'drafts' }, rows) : h('p', { class: 'muted' }, t('noDrafts')));
}

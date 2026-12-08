// Entry point: loads a player file (upload or ?player=name), keeps the app state and renders the tabs.
import { GameData } from './logic/data.js';
import { translator, loadLang, saveLang, LANGS } from './i18n.js';
import { DraftStore, MemoryStorage } from './logic/drafts.js';
import { emptyTeam, teamToJson, teamFromJson } from './logic/team.js';
import { h, chooseFile, readFileText } from './ui/dom.js';
import { focusQuietly } from './ui/combobox.js';
import { loadSpriteMap } from './ui/sprites.js';
import { teamView } from './ui/teamView.js';
import { mineView } from './ui/mineView.js';
import { dexView } from './ui/dexView.js';
import { draftsView } from './ui/draftsView.js';

const root = document.getElementById('app');
const TABS = [['team', 'tabTeam', teamView], ['mine', 'tabMine', mineView], ['dex', 'tabDex', dexView], ['drafts', 'tabDrafts', draftsView]];

const storage = (() => {
  try {
    const s = window.localStorage;
    s.setItem('galopin.probe', '1');
    s.removeItem('galopin.probe');
    return s;
  } catch {
    return new MemoryStorage();
  }
})();

let pending = false;
function scheduleRender() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    renderNow();
  });
}

const app = {
  lang: loadLang(storage),
  t: null,
  data: null,
  store: null,
  team: emptyTeam(),
  tab: TABS.some(([id]) => `#${id}` === location.hash) ? location.hash.slice(1) : 'team',
  ui: {},
  status: null, // { kind: 'loading' | 'error', message }
  render: scheduleRender,
  change(fn) {
    fn(this.team);
    this.persist();
    scheduleRender();
  },
  setTeam(team) {
    this.team = team;
    this.persist();
    scheduleRender();
  },
  setTab(tab) {
    this.tab = tab;
    history.replaceState(null, '', `${location.pathname}${location.search}#${tab}`);
    scheduleRender();
    window.scrollTo({ top: 0 });
  },
  persist() {
    if (this.store && this.data) this.store.saveCurrent(teamToJson(this.data, this.team));
  },
};
app.t = translator(app.lang);
window.galopin = app; // handy for debugging in the console

function setLang(lang) {
  app.lang = lang;
  app.t = translator(lang);
  saveLang(lang, storage);
  scheduleRender();
}

// Colour theme: js/theme.js (loaded in <head>) keeps the choice and applies it.
function setTheme(value) {
  window.galopinTheme.set(value);
  scheduleRender();
}

function themePicker(t) {
  const theme = window.galopinTheme;
  if (!theme) return null;
  const names = { auto: t('themeAuto'), light: t('themeLight'), dark: t('themeDark') };
  return h('label', { class: 'pick' }, h('span', null, t('theme')),
    h('select', { dataset: { fk: 'theme' }, onChange: (e) => setTheme(e.target.value) },
      theme.THEMES.map((v) => h('option', { value: v, selected: v === theme.get() }, names[v]))));
}

function setData(json) {
  let data;
  try {
    data = new GameData(json);
  } catch {
    app.status = { kind: 'error', message: app.t('errNotPlayer') };
    scheduleRender();
    return;
  }
  app.data = data;
  app.store = new DraftStore(data.playerKey, storage);
  app.team = emptyTeam();
  const current = app.store.loadCurrent();
  if (current) {
    try {
      app.team = teamFromJson(data, current).team;
    } catch { /* ignore a broken autosave */ }
  }
  app.ui = {};
  app.status = null;
  scheduleRender();
}

function parseAndSet(text) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    app.status = { kind: 'error', message: app.t('errJson') };
    scheduleRender();
    return;
  }
  setData(json);
}

async function loadFromServer(name) {
  if (!/^[\w.-]+$/.test(name)) {
    app.status = { kind: 'error', message: app.t('errNotPlayer') };
    scheduleRender();
    return;
  }
  const file = `players/${name}.json`;
  app.status = { kind: 'loading', message: app.t('loading') };
  scheduleRender();
  try {
    const res = await fetch(file, { cache: 'no-cache' });
    if (!res.ok) {
      app.status = { kind: 'error', message: app.t('errFetch', { file, status: res.status }) };
      scheduleRender();
      return;
    }
    parseAndSet(await res.text());
  } catch (e) {
    app.status = { kind: 'error', message: app.t('errFetch', { file, status: e.message }) };
    scheduleRender();
  }
}

async function upload() {
  const file = await chooseFile();
  if (file) parseAndSet(file.text);
}

// ---- Rendering ---------------------------------------------------------------------------------

function header() {
  const { t, data } = app;
  const raw = data && data.raw;
  return h('header', { class: 'top' },
    h('div', { class: 'brand' },
      h('h1', null, t('appTitle')),
      raw ? h('p', { class: 'muted small' }, t('playerLine', {
        player: raw.player.name, trainer: raw.player.trainerName, game: raw.player.game, seed: raw.source.log.seed || '—',
      })) : null),
    h('div', { class: 'top-actions' },
      h('select', {
        dataset: { fk: 'lang' }, 'aria-label': t('language'), title: t('language'),
        onChange: (e) => setLang(e.target.value),
      }, LANGS.map((l) => h('option', { value: l, selected: l === app.lang }, l === 'es' ? 'Español' : 'English'))),
      themePicker(t),
      h('button', { type: 'button', title: t('loadFile'), onClick: upload }, t('fileButton'))));
}

function loadScreen() {
  const { t, status } = app;
  return h('main', { class: 'load' },
    h('div', { class: 'dropzone' },
      h('h2', null, t('loadTitle')),
      h('p', null, t('loadDrop')),
      h('button', { type: 'button', class: 'primary', onClick: upload }, t('loadFile')),
      status ? h('p', { class: status.kind === 'error' ? 'issue' : 'muted', role: 'status' }, status.message) : null));
}

function warningsBlock() {
  const w = app.data.raw.warnings || [];
  if (!w.length) return null;
  return h('details', { class: 'warnings' },
    h('summary', null, app.t('warnings', { n: w.length })),
    h('ul', null, w.map((x) => h('li', null, x))));
}

function tabs() {
  return h('nav', { class: 'tabs', role: 'tablist' }, TABS.map(([id, key]) =>
    h('button', {
      type: 'button', role: 'tab', class: app.tab === id ? 'on' : '', 'aria-selected': String(app.tab === id),
      dataset: { fk: `tab-${id}` }, onClick: () => app.setTab(id),
    }, app.t(key))));
}

/** Keeps the tab bar's scroll position across renders, and the current tab in view. */
function keepTabInView(prevLeft) {
  const nav = root.querySelector('.tabs');
  const on = nav && nav.querySelector('.on');
  if (!on) return;
  nav.scrollLeft = prevLeft;
  if (on.offsetLeft < nav.scrollLeft) nav.scrollLeft = on.offsetLeft;
  else if (on.offsetLeft + on.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = on.offsetLeft + on.offsetWidth - nav.clientWidth;
}

function renderNow() {
  const active = document.activeElement;
  const tabsLeft = root.querySelector('.tabs')?.scrollLeft || 0;
  const fk = active && active.dataset ? active.dataset.fk : null;
  let sel = null;
  try {
    if (fk && typeof active.selectionStart === 'number') sel = [active.selectionStart, active.selectionEnd];
  } catch { /* inputs without selection */ }

  document.documentElement.lang = app.lang;
  document.title = app.t('appTitle');
  const parts = [header()];
  if (!app.data) {
    parts.push(loadScreen());
  } else {
    const view = TABS.find(([id]) => id === app.tab)[2];
    parts.push(tabs(), h('main', { class: `tab-${app.tab}` }, warningsBlock(), view(app)));
    if (app.status && app.status.kind === 'error') parts.push(h('p', { class: 'issue' }, app.status.message));
  }
  root.replaceChildren(...parts);
  keepTabInView(tabsLeft);

  if (fk) {
    const el = root.querySelector(`[data-fk="${CSS.escape(fk)}"]`);
    if (el) {
      focusQuietly(el);
      if (sel) {
        try { el.setSelectionRange(sel[0], sel[1]); } catch { /* not a text input */ }
      }
    }
  }
}

// Drop a player file anywhere on the page.
document.addEventListener('dragover', (e) => {
  if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault();
});
document.addEventListener('drop', async (e) => {
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (!f) return;
  e.preventDefault();
  parseAndSet(await readFileText(f));
});

// Back / forward between tabs.
window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (TABS.some(([tab]) => tab === id) && id !== app.tab) {
    app.tab = id;
    scheduleRender();
  }
});

const player = new URLSearchParams(location.search).get('player');
// The sprite map is small; waiting for it avoids drawing every sprite twice.
const spritesReady = loadSpriteMap();
if (player) spritesReady.then(() => loadFromServer(player));
else spritesReady.then(scheduleRender);
renderNow();

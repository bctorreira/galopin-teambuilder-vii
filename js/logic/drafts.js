// Drafts and the current team, stored in localStorage per player file (player name + seed).

const PREFIX = 'galopin.';

function read(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export class DraftStore {
  /** @param {string} playerKey  e.g. "test|158610471355460" */
  constructor(playerKey, storage = globalThis.localStorage) {
    this.storage = storage;
    this.draftsKey = `${PREFIX}drafts.${playerKey}`;
    this.currentKey = `${PREFIX}current.${playerKey}`;
  }

  /** Drafts, newest first: [{ id, name, savedAt, team }] where team is team JSON. */
  list() {
    const all = read(this.storage, this.draftsKey, []);
    return Array.isArray(all) ? all.slice().sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1)) : [];
  }

  save(name, teamJson, now = new Date()) {
    const all = this.list();
    const id = `d${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const draft = { id, name, savedAt: now.toISOString(), team: teamJson };
    all.unshift(draft);
    write(this.storage, this.draftsKey, all);
    return draft;
  }

  get(id) {
    return this.list().find((d) => d.id === id);
  }

  rename(id, name) {
    const all = this.list();
    const d = all.find((x) => x.id === id);
    if (!d) return false;
    d.name = name;
    if (d.team) d.team.name = name;
    return write(this.storage, this.draftsKey, all);
  }

  remove(id) {
    return write(this.storage, this.draftsKey, this.list().filter((d) => d.id !== id));
  }

  loadCurrent() {
    return read(this.storage, this.currentKey, null);
  }

  saveCurrent(teamJson) {
    return write(this.storage, this.currentKey, teamJson);
  }
}

/** In-memory Storage (tests, or when localStorage is blocked). */
export class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
}

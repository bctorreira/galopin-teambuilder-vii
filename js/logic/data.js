// Indexed access to a player file produced by the extraction CLI.

export class GameData {
  constructor(json) {
    if (!json || json.formatVersion !== 1 || !Array.isArray(json.forms) || !Array.isArray(json.pokemon)) {
      throw new Error('not-a-player-file');
    }
    this.raw = json;
    this.types = json.types;
    this.natures = json.natures;
    this.forms = new Map(json.forms.map((f) => [f.key, f]));
    this.moves = new Map(json.moves.map((m) => [m.id, m]));
    this.items = new Map(json.items.map((i) => [i.id, i]));
    this.abilities = new Map(json.abilities.map((a) => [a.id, a]));
    this.species = new Map(json.species.map((s) => [s.id, s]));
    this.pokemon = new Map(json.pokemon.map((p) => [p.uid, p]));
    this.tms = new Map(json.tms.map((t) => [t.number, t]));
    this.tutors = new Map(json.tutors.map((t) => [t.slot, t]));
    this.groups = new Map((json.formGroups || []).map((g) => [g.id, g]));
    this.locations = new Map((json.locations || []).map((l) => [l.id, l])); // older files have none

    this.moveByEn = new Map(json.moves.map((m) => [m.en, m.id]));
    this.abilityByEn = new Map();
    for (const a of json.abilities) if (!this.abilityByEn.has(a.en)) this.abilityByEn.set(a.en, a.id);

    // Items owned: bag counts plus items held by Pokémon.
    this.ownedCount = new Map();
    for (const pocket of json.inventory.pockets) {
      for (const it of pocket.items) this.ownedCount.set(it.id, (this.ownedCount.get(it.id) || 0) + it.count);
    }
    for (const h of json.inventory.held) this.ownedCount.set(h.item, (this.ownedCount.get(h.item) || 0) + 1);
    this.owned = new Set(json.inventory.owned);

    const b = json.battle;
    this.megaStones = b.megaStones;
    this.primalOrbs = b.primalOrbs;
    this.rayquaza = b.rayquaza;
    this.typeZByItem = new Map(b.typeZ.map((z) => [z.item, z]));
    this.speciesZByItem = new Map(b.speciesZ.map((z) => [z.item, z]));
    this.typeItems = new Map((b.typeItems || []).map((t) => [t.item, t]));
    this.formChangeItems = new Set([...b.megaStones.map((m) => m.item), ...b.primalOrbs.map((o) => o.item)]);

    this.playerKey = `${json.player.name}|${json.source.log.seed || ''}`;
  }

  form(key) { return this.forms.get(key); }
  move(id) { return this.moves.get(id); }
  item(id) { return this.items.get(id); }
  ability(id) { return this.abilities.get(id); }
  nature(id) { return this.natures[id]; }
  mon(uid) { return this.pokemon.get(uid); }
  location(id) { return this.locations.get(id); }

  /** Move ID by English name (PKHeX names), or 0. */
  moveId(en) { return this.moveByEn.get(en) || 0; }
  abilityId(en) { return this.abilityByEn.get(en) || 0; }

  /** Option of a Pokémon for a form key, or undefined. */
  option(uid, formKey) {
    const p = this.mon(uid);
    return p && p.options.find((o) => o.form === formKey);
  }
}

/** Name of a game object in the given language ("en" / "es"). */
export function nm(obj, lang) {
  if (!obj) return '';
  return obj[lang] || obj.en || '';
}

/** A beach's name without "Beach" or "Playa (de)", for the tutor lists: "Big Wave", "Kantai". */
export function beachName(name) {
  return String(name || '').replace(/\s+Beach$/i, '').replace(/^Playa\s+(de\s+)?/i, '');
}

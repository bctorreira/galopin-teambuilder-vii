// Mega Evolution, Primal Reversion, Ultra Burst, Z-Moves, held items that matter to a form, and
// battle-only forms shown for reference. Nothing here blocks a choice: it only describes it.
import { ITEM, SPECIES } from './ids.js';

/** Held item IDs of every Z-Crystal (type and species). */
export function isZCrystal(data, item) {
  return data.typeZByItem.has(item) || data.speciesZByItem.has(item);
}

function kindOfItemForm(data, key) {
  if (data.primalOrbs.some((o) => o.result === key)) return 'primal';
  if (data.raw.battle.speciesZ.some((z) => z.ultraBurst === key)) return 'ultra';
  return 'mega';
}

/**
 * Battle-only forms reachable from the member's form.
 * kind: mega | primal | ultra  -> the member can transform (toggle in stats and coverage);
 *       move | ability         -> reference only (e.g. Meloetta's Relic Song, Minior's Shields Down).
 * active: the member's current item / moves / ability would trigger it.
 */
export function battleTransformations(data, member) {
  const base = data.form(member.form);
  if (!base) return [];
  const out = [];
  const holdsZ = isZCrystal(data, member.item);
  for (const key of base.battleForms || []) {
    const form = data.form(key);
    const t = form && form.trigger;
    if (!t) continue;
    if (t.kind === 'item') {
      const kind = kindOfItemForm(data, key);
      out.push({ kind, form: key, items: t.items, active: t.items.includes(member.item) });
    } else if (t.kind === 'move') {
      const knows = member.moves.includes(t.move);
      if (data.rayquaza && data.rayquaza.result === key) {
        out.push({ kind: 'mega', form: key, move: t.move, knows, blockedByZ: holdsZ, active: knows && !holdsZ });
      } else {
        out.push({ kind: 'move', form: key, move: t.move, knows, active: false });
      }
    } else if (t.kind === 'ability') {
      const slotAbility = base.abilities[member.ability] || 0;
      out.push({ kind: 'ability', form: key, ability: t.ability, hasAbility: slotAbility === t.ability, active: false });
    }
  }
  return out;
}

/** True when the member can be shown in a Mega / Primal / Ultra form. */
export function canTransform(data, member) {
  return battleTransformations(data, member).some((t) => t.active);
}

/** Mega stones and orbs that do not match the given form. They are not offered to it. */
export function nonMatchingFormItems(data, formKey) {
  const out = new Set();
  for (const m of data.megaStones) if (m.base !== formKey) out.add(m.item);
  for (const o of data.primalOrbs) if (o.base !== formKey) out.add(o.item);
  return out;
}

/** Items with a special effect for this form: its Mega stones / orbs, species Z-Crystals, plates, etc. */
export function itemsForForm(data, formKey) {
  const form = data.form(formKey);
  const out = [];
  const add = (id) => { if (!out.includes(id)) out.push(id); };
  for (const m of data.megaStones) if (m.base === formKey) add(m.item);
  for (const o of data.primalOrbs) if (o.base === formKey) add(o.item);
  for (const z of data.raw.battle.speciesZ) if (z.users.includes(formKey)) add(z.item);
  if (form) {
    if (form.species === SPECIES.Giratina) add(ITEM.GriseousOrb);
    const kind = { [SPECIES.Arceus]: 'plate', [SPECIES.Silvally]: 'memory', [SPECIES.Genesect]: 'drive' }[form.species];
    if (kind) for (const t of data.typeItems.values()) if (t.kind === kind) add(t.item);
  }
  return out;
}

/**
 * Item choices for a member, in groups: owned first, then items for this form, Z-Crystals, all.
 * Mega stones and orbs of other Pokémon are left out.
 */
export function itemGroups(data, member) {
  const excluded = nonMatchingFormItems(data, member.form);
  const holdable = data.raw.items.filter((i) => i.holdable && !excluded.has(i.id)).map((i) => i.id);
  const holdableSet = new Set(holdable);
  const owned = [...data.owned].filter((id) => holdableSet.has(id));
  const forForm = itemsForForm(data, member.form).filter((id) => holdableSet.has(id));
  const z = [...data.typeZByItem.keys(), ...data.speciesZByItem.keys()].filter((id) => holdableSet.has(id));
  return [
    { id: 'owned', items: owned },
    { id: 'forForm', items: forForm },
    { id: 'zCrystals', items: z },
    { id: 'all', items: holdable },
  ];
}

/** Item problems for the member's form (an item kept from another form, Griseous Orb missing). */
export function itemIssues(data, member) {
  const issues = [];
  if (member.item && nonMatchingFormItems(data, member.form).has(member.item)) issues.push({ code: 'itemNotForForm', item: member.item });
  return issues;
}

/**
 * Z-Moves the member gets from its held Z-Crystal.
 * Returns { crystal, kind: 'type'|'species', entries: [...], note } or null when no Z-Crystal is held.
 * Each entry: { base, zMove, power?, status?, active } where active means the member knows the base move.
 * For species Z-Crystals that need a move the member doesn't know, requires = { move, learnable }.
 */
export function zMoves(data, member, option, resolveType) {
  const item = member.item;
  const typeZ = data.typeZByItem.get(item);
  if (typeZ) {
    const entries = [];
    for (const id of member.moves) {
      if (!id) continue;
      const mv = data.move(id);
      if (!mv || mv.isZ) continue;
      const type = resolveType ? resolveType(id) : mv.type;
      if (type !== typeZ.type) continue;
      if (mv.category === 'Status') {
        entries.push({ base: id, zMove: id, status: true, zBoost: mv.zBoost, zEffect: mv.zEffect, active: true });
      } else {
        const zMove = mv.category === 'Special' ? typeZ.zMove + 1 : typeZ.zMove;
        entries.push({ base: id, zMove, power: mv.zPower, active: true });
      }
    }
    return { crystal: item, kind: 'type', type: typeZ.type, entries, note: entries.length ? null : 'noMoveOfType' };
  }
  const speciesZ = data.speciesZByItem.get(item);
  if (speciesZ) {
    const user = speciesZ.users.includes(member.form);
    const knows = member.moves.includes(speciesZ.baseMove);
    const learnable = !!option && option.moves.some((m) => m.id === speciesZ.baseMove);
    const entry = { base: speciesZ.baseMove, zMove: speciesZ.zMove, power: speciesZ.zPower, active: user && knows };
    let note = null;
    if (!user) note = 'wrongUser';
    else if (!knows) note = learnable ? 'needsMoveLearnable' : 'needsMoveNotLearnable';
    return {
      crystal: item,
      kind: 'species',
      entries: [entry],
      requires: { move: speciesZ.baseMove, learnable, knows },
      ultraBurst: speciesZ.ultraBurst || null,
      users: speciesZ.users,
      note,
    };
  }
  return null;
}

/** Team-wide notes: more than one Mega Evolution or Z-Crystal (only one of each can be used per battle). */
export function teamBattleNotes(data, members) {
  const notes = [];
  const mega = members.filter((m) => m && battleTransformations(data, m).some((t) => t.kind === 'mega' && t.active));
  if (mega.length > 1) notes.push({ code: 'manyMegas', count: mega.length });
  const z = members.filter((m) => m && isZCrystal(data, m.item));
  if (z.length > 1) notes.push({ code: 'manyZ', count: z.length });
  return notes;
}

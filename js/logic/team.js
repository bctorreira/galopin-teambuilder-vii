// Team members: creation, lookups and the view used for stats and coverage.
import { calcStats } from './stats.js';
import { ITEM } from './ids.js';
import { battleTransformations, itemIssues } from './battle.js';
import { battleTypes } from './coverage.js';

export const TEAM_SIZE = 6;

/** New member from an eligible Pokémon, starting from its form, ability, nature, moves and item in the save. */
export function createMember(data, uid) {
  const p = data.mon(uid);
  const start = p.options.find((o) => o.form === p.formKey) || p.options[0];
  return {
    uid,
    form: start ? start.form : p.formKey,
    ability: p.abilitySlot ?? 0,
    item: p.heldItem || 0,
    moves: [...p.moves, 0, 0, 0, 0].slice(0, 4),
    nature: p.nature ?? 0,
    ivs: [31, 31, 31, 31, 31, 31],
    evs: [0, 0, 0, 0, 0, 0],
    battle: false, // show the Mega / Primal / Ultra form in stats and coverage
  };
}

export function emptyTeam() {
  return { name: '', members: Array(TEAM_SIZE).fill(null) };
}

/** The option (form + available moves) a member is built from. */
export function memberOption(data, member) {
  const p = data.mon(member.uid);
  if (!p) return undefined;
  return p.options.find((o) => o.form === member.form) || p.options[0];
}

export function availableMoveIds(option) {
  return new Set(option ? option.moves.map((m) => m.id) : []);
}

/**
 * Problems with a member that the player should know about. Nothing is blocked: these are shown
 * as notes (e.g. after switching back to an earlier form, a move may no longer be available).
 */
export function memberIssues(data, member) {
  const issues = [];
  const p = data.mon(member.uid);
  if (!p) return [{ code: 'unknownPokemon' }];
  const option = p.options.find((o) => o.form === member.form);
  if (!option) issues.push({ code: 'formNotReachable', form: member.form });
  const available = availableMoveIds(option);
  for (const m of member.moves) if (m && !available.has(m)) issues.push({ code: 'moveNotAvailable', move: m });
  const chosen = member.moves.filter((m) => m);
  if (new Set(chosen).size !== chosen.length) issues.push({ code: 'duplicateMove' });
  const form = data.form(member.form);
  if (form && !form.abilities[member.ability]) issues.push({ code: 'noAbilityInSlot' });
  if (member.form === '487-1' && member.item !== ITEM.GriseousOrb) issues.push({ code: 'needsGriseousOrb' });
  issues.push(...itemIssues(data, member));
  return issues;
}

/** Ability ID of a form for an ability slot (0, 1, 2 = hidden). */
export function abilityAt(form, slot) {
  return form ? form.abilities[slot] || 0 : 0;
}

/**
 * What a member looks like for stats and coverage: its chosen form, or its Mega / Primal / Ultra
 * form when the player toggled it on and the member can transform.
 */
export function memberView(data, member) {
  const baseForm = data.form(member.form);
  let form = baseForm;
  let battleForm = null;
  if (member.battle) {
    const active = battleTransformations(data, member).find((t) => t.active);
    if (active) {
      battleForm = active.form;
      form = data.form(active.form) || baseForm;
    }
  }
  const nature = data.nature(member.nature);
  const stats = form ? calcStats(form.stats, member.ivs, member.evs, nature, form.species) : [0, 0, 0, 0, 0, 0];
  const ability = abilityAt(form, member.ability); // a Mega form takes the ability in the same slot
  const typed = battleTypes(data, form ? form.types.slice() : [], ability, member.item);
  return {
    member,
    form,
    baseForm,
    battleForm,
    types: typed.types,
    typesChangedBy: typed.changedBy,
    ability,
    item: member.item,
    moves: member.moves.filter((m) => m),
    ivs: member.ivs,
    stats,
  };
}

/** Serializable team (drafts and JSON export). */
export function teamToJson(data, team) {
  return {
    format: 'galopin-team',
    version: 1,
    name: team.name || '',
    player: data.raw.player.name,
    seed: data.raw.source.log.seed || '',
    members: team.members.map((m) => (m ? memberToJson(data, m) : null)),
  };
}

function memberToJson(data, m) {
  const p = data.mon(m.uid);
  const form = data.form(m.form);
  return {
    uid: m.uid,
    pid: p ? p.pid : undefined,
    nickname: p ? p.nickname : undefined,
    form: m.form,
    species: form ? { id: form.species, en: data.species.get(form.species)?.en } : undefined,
    formName: form ? form.name.en : undefined,
    level: 50,
    abilitySlot: m.ability,
    ability: form ? { id: abilityAt(form, m.ability), en: data.ability(abilityAt(form, m.ability))?.en } : undefined,
    item: { id: m.item, en: m.item ? data.item(m.item)?.en : '' },
    nature: { id: m.nature, en: data.nature(m.nature)?.en },
    ivs: m.ivs.slice(),
    evs: m.evs.slice(),
    moves: m.moves.filter((x) => x).map((id) => ({ id, en: data.move(id)?.en })),
    battle: !!m.battle,
  };
}

/** Reads a team from JSON (from a draft or an export). Unknown Pokémon are dropped and reported. */
export function teamFromJson(data, obj) {
  if (!obj || obj.format !== 'galopin-team' || !Array.isArray(obj.members)) throw new Error('not-a-team-file');
  const dropped = [];
  const members = Array(TEAM_SIZE).fill(null);
  obj.members.slice(0, TEAM_SIZE).forEach((m, i) => {
    if (!m) return;
    if (!data.mon(m.uid)) {
      dropped.push(m.nickname || m.uid);
      return;
    }
    const id = (x) => (x && typeof x === 'object' ? x.id : x) || 0;
    members[i] = {
      uid: m.uid,
      form: m.form,
      ability: Number.isInteger(m.abilitySlot) ? m.abilitySlot : Number(m.ability) || 0,
      item: id(m.item),
      moves: [...(m.moves || []).map(id), 0, 0, 0, 0].slice(0, 4),
      nature: id(m.nature),
      ivs: (m.ivs || [31, 31, 31, 31, 31, 31]).slice(0, 6),
      evs: (m.evs || [0, 0, 0, 0, 0, 0]).slice(0, 6),
      battle: !!m.battle,
    };
  });
  return { team: { name: obj.name || '', members }, dropped, otherPlayer: obj.player && obj.player !== data.raw.player.name };
}

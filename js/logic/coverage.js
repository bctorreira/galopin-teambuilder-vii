// Offensive and defensive type coverage, including abilities and moves that change types.
import { TYPE, TYPE_COUNT, single, effectiveness } from './typechart.js';
import { hiddenPowerType } from './stats.js';
import { ABILITY as A, MOVE as M } from './ids.js';

const ATE = { [A.Aerilate]: TYPE.Flying, [A.Pixilate]: TYPE.Fairy, [A.Refrigerate]: TYPE.Ice, [A.Galvanize]: TYPE.Electric };
// Moves whose type is decided by something else; -ate abilities don't change them.
const VARIABLE_TYPE = new Set([M.HiddenPower, M.Judgment, M.TechnoBlast, M.MultiAttack, M.RevelationDance, M.WeatherBall, M.NaturalGift]);

/**
 * Types of a Pokémon in battle: Multitype (plates, type Z-Crystals) and RKS System (memories)
 * change the holder's type. Returns { types, changedBy } (changedBy = ability ID or 0).
 */
export function battleTypes(data, types, ability, item) {
  const typeItem = data.typeItems.get(item);
  if (ability === A.Multitype) {
    const z = data.typeZByItem.get(item);
    if (typeItem && typeItem.kind === 'plate') return { types: [typeItem.type], changedBy: ability };
    if (z) return { types: [z.type], changedBy: ability };
  }
  if (ability === A.RKSSystem && typeItem && typeItem.kind === 'memory') return { types: [typeItem.type], changedBy: ability };
  return { types, changedBy: 0 };
}

/**
 * Type of a move when used by this Pokémon.
 * view: { types, ability, item, ivs }. Returns { type, changedBy: 'ability' | 'move' | null }.
 */
export function moveType(data, view, moveId) {
  const mv = data.move(moveId);
  if (!mv) return { type: TYPE.Normal, changedBy: null };
  let type = mv.type;
  let changedBy = null;
  switch (moveId) {
    case M.HiddenPower:
      type = hiddenPowerType(view.ivs);
      changedBy = 'move';
      break;
    case M.RevelationDance:
      if (view.types.length) { type = view.types[0]; changedBy = 'move'; }
      break;
    case M.Judgment:
    case M.MultiAttack:
    case M.TechnoBlast: {
      const kind = { [M.Judgment]: 'plate', [M.MultiAttack]: 'memory', [M.TechnoBlast]: 'drive' }[moveId];
      const t = data.typeItems.get(view.item);
      if (t && t.kind === kind) { type = t.type; changedBy = 'move'; }
      break;
    }
    default:
      break;
  }
  if (view.ability === A.Normalize) {
    if (type !== TYPE.Normal) { type = TYPE.Normal; changedBy = 'ability'; }
  } else if (ATE[view.ability] !== undefined && mv.type === TYPE.Normal && !VARIABLE_TYPE.has(moveId)) {
    type = ATE[view.ability];
    changedBy = 'ability';
  } else if (view.ability === A.LiquidVoice && (mv.flags || []).includes('sound')) {
    type = TYPE.Water;
    changedBy = 'ability';
  }
  return { type, changedBy };
}

/** Whether a move counts for offensive coverage (damaging, not fixed-damage or OHKO, not a Z-Move). */
export function countsForCoverage(mv) {
  return !!mv && mv.category !== 'Status' && !mv.fixedDamage && !mv.ohko && !mv.isZ;
}

/** Multiplier of one of the Pokémon's moves against a defending type list. */
export function moveVs(data, view, moveId, defendTypes) {
  const { type } = moveType(data, view, moveId);
  let m = 1;
  for (const d of new Set(defendTypes)) {
    let x = single(type, d);
    if (moveId === M.FlyingPress) x = single(TYPE.Fighting, d) * single(TYPE.Flying, d);
    if (moveId === M.FreezeDry && d === TYPE.Water) x = 2;
    if (moveId === M.ThousandArrows && d === TYPE.Flying) x = 1;
    if (view.ability === A.Scrappy && d === TYPE.Ghost && (type === TYPE.Normal || type === TYPE.Fighting)) x = 1;
    m *= x;
  }
  return m;
}

/**
 * Best multiplier of the Pokémon's damaging moves against each single type.
 * Returns an array (index = defending type) of { mult, moves: [ids], marked } where marked means the
 * ability changed the result; mult is null when the Pokémon has no damaging move.
 */
export function offensiveProfile(data, view) {
  const moves = view.moves.filter((id) => countsForCoverage(data.move(id)));
  const plainView = { ...view, ability: 0 };
  const out = [];
  for (let d = 0; d < TYPE_COUNT; d++) {
    if (!moves.length) { out.push({ mult: null, moves: [], marked: false }); continue; }
    let best = -1;
    let bestPlain = -1;
    let bestMoves = [];
    for (const id of moves) {
      const mult = moveVs(data, view, id, [d]);
      if (mult > best) { best = mult; bestMoves = [id]; } else if (mult === best) bestMoves.push(id);
      bestPlain = Math.max(bestPlain, moveVs(data, plainView, id, [d]));
    }
    out.push({ mult: best, moves: bestMoves, marked: best !== bestPlain });
  }
  return out;
}

/**
 * Multiplier of each attacking type against the Pokémon, with its ability.
 * Returns an array (index = attacking type) of { mult, plain, marked } (plain = types only).
 */
export function defensiveProfile(view) {
  const out = [];
  for (let a = 0; a < TYPE_COUNT; a++) {
    const plain = effectiveness(a, view.types);
    let mult = plain;
    switch (view.ability) {
      case A.Levitate: if (a === TYPE.Ground) mult = 0; break;
      case A.FlashFire: if (a === TYPE.Fire) mult = 0; break;
      case A.VoltAbsorb: case A.LightningRod: case A.MotorDrive: if (a === TYPE.Electric) mult = 0; break;
      case A.WaterAbsorb: case A.StormDrain: if (a === TYPE.Water) mult = 0; break;
      case A.DrySkin: if (a === TYPE.Water) mult = 0; else if (a === TYPE.Fire) mult *= 1.25; break;
      case A.SapSipper: if (a === TYPE.Grass) mult = 0; break;
      case A.ThickFat: if (a === TYPE.Fire || a === TYPE.Ice) mult *= 0.5; break;
      case A.Heatproof: case A.WaterBubble: if (a === TYPE.Fire) mult *= 0.5; break;
      case A.Fluffy: if (a === TYPE.Fire) mult *= 2; break;
      case A.WonderGuard: if (plain <= 1) mult = 0; break;
      case A.PrimordialSea: if (a === TYPE.Fire) mult = 0; break;
      case A.DesolateLand: if (a === TYPE.Water) mult = 0; break;
      case A.Filter: case A.SolidRock: case A.PrismArmor: if (plain > 1) mult *= 0.75; break;
      case A.DeltaStream:
        if (view.types.includes(TYPE.Flying) && single(a, TYPE.Flying) > 1) mult = plain / single(a, TYPE.Flying);
        break;
      default: break;
    }
    out.push({ mult, plain, marked: mult !== plain });
  }
  return out;
}

/** Team summary for the defensive table: per attacking type, how many members are weak / resist. */
export function defensiveSummary(profiles) {
  const out = [];
  for (let a = 0; a < TYPE_COUNT; a++) {
    let weak = 0;
    let resist = 0;
    for (const p of profiles) {
      if (p[a].mult > 1) weak++;
      else if (p[a].mult < 1) resist++;
    }
    out.push({ weak, resist });
  }
  return out;
}

/** Team summary for the offensive table: per defending type, how many members hit it super effectively. */
export function offensiveSummary(profiles) {
  const out = [];
  for (let d = 0; d < TYPE_COUNT; d++) {
    let superEffective = 0;
    let best = null;
    for (const p of profiles) {
      const m = p[d].mult;
      if (m === null) continue;
      if (m > 1) superEffective++;
      if (best === null || m > best) best = m;
    }
    out.push({ superEffective, best });
  }
  return out;
}

/** "×2", "×½", "×¼", "×0", "×1.25"... */
export function formatMult(m) {
  if (m === null || m === undefined) return '—';
  const known = { 0: '0', 0.25: '¼', 0.5: '½', 0.375: '⅜', 0.1875: '3⁄16', 1: '1', 2: '2', 4: '4' };
  if (known[m] !== undefined) return `×${known[m]}`;
  return `×${Math.round(m * 1000) / 1000}`;
}

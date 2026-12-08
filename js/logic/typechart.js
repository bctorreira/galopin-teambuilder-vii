// Gen 6+ type chart. Type IDs follow the game / PKHeX order.
export const TYPE = Object.freeze({
  Normal: 0, Fighting: 1, Flying: 2, Poison: 3, Ground: 4, Rock: 5, Bug: 6, Ghost: 7, Steel: 8,
  Fire: 9, Water: 10, Grass: 11, Electric: 12, Psychic: 13, Ice: 14, Dragon: 15, Dark: 16, Fairy: 17,
});
export const TYPE_COUNT = 18;
export const TYPE_KEYS = Object.keys(TYPE); // English keys, index = type ID

const T = TYPE;
// attacker -> { defender: multiplier } for every non-neutral matchup
const CHART = {
  [T.Normal]: { [T.Rock]: 0.5, [T.Ghost]: 0, [T.Steel]: 0.5 },
  [T.Fighting]: { [T.Normal]: 2, [T.Flying]: 0.5, [T.Poison]: 0.5, [T.Rock]: 2, [T.Bug]: 0.5, [T.Ghost]: 0, [T.Steel]: 2, [T.Psychic]: 0.5, [T.Ice]: 2, [T.Dark]: 2, [T.Fairy]: 0.5 },
  [T.Flying]: { [T.Fighting]: 2, [T.Rock]: 0.5, [T.Bug]: 2, [T.Steel]: 0.5, [T.Grass]: 2, [T.Electric]: 0.5 },
  [T.Poison]: { [T.Poison]: 0.5, [T.Ground]: 0.5, [T.Rock]: 0.5, [T.Ghost]: 0.5, [T.Steel]: 0, [T.Grass]: 2, [T.Fairy]: 2 },
  [T.Ground]: { [T.Flying]: 0, [T.Poison]: 2, [T.Rock]: 2, [T.Bug]: 0.5, [T.Steel]: 2, [T.Fire]: 2, [T.Grass]: 0.5, [T.Electric]: 2 },
  [T.Rock]: { [T.Fighting]: 0.5, [T.Flying]: 2, [T.Ground]: 0.5, [T.Bug]: 2, [T.Steel]: 0.5, [T.Fire]: 2, [T.Ice]: 2 },
  [T.Bug]: { [T.Fighting]: 0.5, [T.Flying]: 0.5, [T.Poison]: 0.5, [T.Ghost]: 0.5, [T.Steel]: 0.5, [T.Fire]: 0.5, [T.Grass]: 2, [T.Psychic]: 2, [T.Dark]: 2, [T.Fairy]: 0.5 },
  [T.Ghost]: { [T.Normal]: 0, [T.Ghost]: 2, [T.Psychic]: 2, [T.Dark]: 0.5 },
  [T.Steel]: { [T.Rock]: 2, [T.Steel]: 0.5, [T.Fire]: 0.5, [T.Water]: 0.5, [T.Electric]: 0.5, [T.Ice]: 2, [T.Fairy]: 2 },
  [T.Fire]: { [T.Rock]: 0.5, [T.Bug]: 2, [T.Steel]: 2, [T.Fire]: 0.5, [T.Water]: 0.5, [T.Grass]: 2, [T.Ice]: 2, [T.Dragon]: 0.5 },
  [T.Water]: { [T.Ground]: 2, [T.Rock]: 2, [T.Fire]: 2, [T.Water]: 0.5, [T.Grass]: 0.5, [T.Dragon]: 0.5 },
  [T.Grass]: { [T.Flying]: 0.5, [T.Poison]: 0.5, [T.Ground]: 2, [T.Rock]: 2, [T.Bug]: 0.5, [T.Steel]: 0.5, [T.Fire]: 0.5, [T.Water]: 2, [T.Grass]: 0.5, [T.Dragon]: 0.5 },
  [T.Electric]: { [T.Flying]: 2, [T.Ground]: 0, [T.Water]: 2, [T.Grass]: 0.5, [T.Electric]: 0.5, [T.Dragon]: 0.5 },
  [T.Psychic]: { [T.Fighting]: 2, [T.Poison]: 2, [T.Steel]: 0.5, [T.Psychic]: 0.5, [T.Dark]: 0 },
  [T.Ice]: { [T.Flying]: 2, [T.Ground]: 2, [T.Steel]: 0.5, [T.Fire]: 0.5, [T.Water]: 0.5, [T.Grass]: 2, [T.Ice]: 0.5, [T.Dragon]: 2 },
  [T.Dragon]: { [T.Steel]: 0.5, [T.Dragon]: 2, [T.Fairy]: 0 },
  [T.Dark]: { [T.Fighting]: 0.5, [T.Ghost]: 2, [T.Psychic]: 2, [T.Dark]: 0.5, [T.Fairy]: 0.5 },
  [T.Fairy]: { [T.Fighting]: 2, [T.Poison]: 0.5, [T.Steel]: 0.5, [T.Fire]: 0.5, [T.Dragon]: 2, [T.Dark]: 2 },
};

/** Multiplier of an attacking type against one defending type. */
export function single(attack, defend) {
  const row = CHART[attack];
  if (!row) return 1;
  const m = row[defend];
  return m === undefined ? 1 : m;
}

/** Multiplier of an attacking type against a (possibly dual) type list. */
export function effectiveness(attack, defendTypes) {
  let m = 1;
  for (const d of new Set(defendTypes)) m *= single(attack, d);
  return m;
}

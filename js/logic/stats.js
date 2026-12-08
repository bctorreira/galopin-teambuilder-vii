// Level-50 stat calculation (Gen 3+ formulas, integer maths as in the games).

export const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
export const LEVEL = 50;
export const MAX_IV = 31;
export const MAX_EV = 252;
export const MAX_EV_TOTAL = 510;
const SHEDINJA = 292;

/** Nature multiplier ×10 for stat index i (1-5), from a nature with {plus, minus} stat indexes. */
function natureTenths(nature, i) {
  if (!nature || nature.plus == null || nature.plus === nature.minus) return 10;
  if (nature.plus === i) return 11;
  if (nature.minus === i) return 9;
  return 10;
}

/**
 * @param {number[]} base  base stats HP, Atk, Def, SpA, SpD, Spe
 * @param {number[]} ivs
 * @param {number[]} evs
 * @param {{plus:number|null, minus:number|null}} nature
 * @param {number} species  national dex number (Shedinja always has 1 HP)
 */
export function calcStats(base, ivs, evs, nature, species = 0, level = LEVEL) {
  return STATS.map((_, i) => {
    const core = Math.floor(((2 * base[i] + ivs[i] + Math.floor(evs[i] / 4)) * level) / 100);
    if (i === 0) return species === SHEDINJA ? 1 : core + level + 10;
    return Math.floor(((core + 5) * natureTenths(nature, i)) / 10);
  });
}

export function clampIv(v) {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? Math.min(MAX_IV, Math.max(0, n)) : 0;
}

/**
 * Sets EV i to value, limited to 252 per stat and 510 in total (the value is lowered to fit).
 * Returns a new array.
 */
export function setEv(evs, i, value) {
  const n = Math.trunc(Number(value));
  let v = Number.isFinite(n) ? Math.min(MAX_EV, Math.max(0, n)) : 0;
  const others = evs.reduce((s, e, j) => (j === i ? s : s + e), 0);
  v = Math.min(v, Math.max(0, MAX_EV_TOTAL - others));
  const out = evs.slice();
  out[i] = v;
  return out;
}

export const evTotal = (evs) => evs.reduce((a, b) => a + b, 0);

/** Hidden Power type from IVs (HP, Atk, Def, SpA, SpD, Spe). Returns a type ID (1 Fighting … 16 Dark). */
export function hiddenPowerType(ivs) {
  const [hp, atk, def, spa, spd, spe] = ivs;
  const bits = (hp & 1) + 2 * (atk & 1) + 4 * (def & 1) + 8 * (spe & 1) + 16 * (spa & 1) + 32 * (spd & 1);
  return Math.floor((bits * 15) / 63) + 1;
}

// ---- Stat bars ----------------------------------------------------------------------------------

/**
 * The base stat that gives this level-50 stat with 31 IVs, no EVs and a neutral nature
 * (HP: base + 75, others: base + 20). Bars use it so HP, which is always higher at level 50, is
 * compared on the same scale as the other stats; EVs and the nature move it up or down.
 */
export function baseEquivalent(value, statIndex) {
  return value - (statIndex === 0 ? LEVEL + 25 : 20);
}

/** Bar colour hue for a base stat, as on Pokémon Showdown: red (0) for low, yellow, green, up to cyan (180) at 255. */
export function statHue(base) {
  return Math.max(0, Math.min(180, Math.round((base * 180) / 255)));
}

/** Bar width in percent for a base stat (200 or more fills the bar). */
export function statBarPercent(base) {
  return Math.max(0, Math.min(100, (base / 200) * 100));
}

/** CSS colour of a bar for a base stat. */
export function statColor(base) {
  return `hsl(${statHue(base)} 75% 45%)`;
}

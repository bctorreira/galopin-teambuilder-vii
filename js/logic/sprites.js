// Which sprite to show for a Pokémon form or an item. Sprites are pokesprite's box sprites
// (https://github.com/msikma/pokesprite) in web/img/pokemon/ and web/img/items/<category>/;
// web/img/sprite-map.json (made by tools/sprites/make-sprite-map.mjs) names the file for each
// form key and item ID. Paths returned here are relative to web/img/.
import { TYPE_KEYS } from './typechart.js';

export const UNKNOWN_POKEMON = 'pokemon/_unknown.png';

/** Sprite file name for a name: "Farfetch'd" -> "farfetchd", "Mr. Mime" -> "mr-mime", "Flabébé" -> "flabebe", "Zygarde-10%" -> "zygarde-10". */
export function slug(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/['’.:%]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Sprites to try for a form, best first: the map's file; for forms missing from the map (forms
 * only some saves have, like Arceus-Water), the file named after its Showdown name; then the
 * species' base form; then the "unknown" sprite.
 */
export function pokemonSpriteCandidates(data, formKey, map) {
  const out = [];
  const add = (p) => { if (p && !out.includes(p)) out.push(p); };
  const pokemon = (map && map.pokemon) || {};
  if (pokemon[formKey]) add(`pokemon/${pokemon[formKey]}`);
  const form = data.form(formKey);
  if (form && !pokemon[formKey]) add(`pokemon/${slug(form.showdown || form.name.en)}.png`);
  const base = form ? `${form.species}-0` : String(formKey).replace(/-\d+$/, '-0');
  if (pokemon[base]) add(`pokemon/${pokemon[base]}`);
  add(UNKNOWN_POKEMON);
  return out;
}

/**
 * Sprite of an item, or null. TMs use the disc of their move's type, which comes from the
 * player file because the randomizer changes the TM moves.
 */
export function itemSpritePath(data, itemId, map) {
  if (!itemId) return null;
  for (const tm of data.tms.values()) {
    if (tm.item === itemId) {
      const mv = data.move(tm.move);
      return mv && TYPE_KEYS[mv.type] ? `items/tm/${TYPE_KEYS[mv.type].toLowerCase()}.png` : null;
    }
  }
  const file = map && map.items && map.items[itemId];
  return file ? `items/${file}` : null;
}

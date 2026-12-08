// Pokémon and item sprites (pokesprite). The map is loaded once at start-up; without it, Pokémon
// sprites are still guessed from the form's name and items show no picture.
import { h } from './dom.js';
import { pokemonSpriteCandidates, itemSpritePath } from '../logic/sprites.js';

let spriteMap = { pokemon: {}, items: {} };

export async function loadSpriteMap() {
  try {
    const res = await fetch('img/sprite-map.json');
    if (res.ok) spriteMap = await res.json();
  } catch { /* no map: fall back to names */ }
}

/** Box sprite (68 × 56) of a form; decorative, the name is always shown next to it. */
export function pokemonSprite(data, formKey, extraClass = '') {
  const list = pokemonSpriteCandidates(data, formKey, spriteMap);
  let i = 0;
  const img = h('img', {
    class: `sprite ${extraClass}`.trim(), src: `img/${list[0]}`, alt: '', width: 68, height: 56,
    loading: 'lazy', decoding: 'async', draggable: 'false',
  });
  img.addEventListener('error', () => {
    i += 1;
    if (i < list.length) img.src = `img/${list[i]}`;
    else img.style.visibility = 'hidden';
  });
  return img;
}

/**
 * Item icon (32 × 32), or an empty box of the same size when the item has none (so lists stay
 * aligned); null for "no item" unless `keepSpace` is set. `title` names the item on hover where
 * the name isn't shown next to it.
 */
export function itemSprite(data, itemId, { keepSpace = true, title } = {}) {
  const path = itemSpritePath(data, itemId, spriteMap);
  if (!path) return keepSpace ? h('span', { class: 'item-sprite' }) : null;
  const img = h('img', { class: 'item-sprite', src: `img/${path}`, alt: '', title, width: 32, height: 32, loading: 'lazy', draggable: 'false' });
  img.addEventListener('error', () => { img.style.visibility = 'hidden'; });
  return img;
}

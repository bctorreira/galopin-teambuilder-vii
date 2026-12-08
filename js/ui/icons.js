// Type and move-category icons. The images live in web/img/types/<type>.svg (english type name in
// lowercase, e.g. fire.svg) and web/img/categories/<physical|special|status>.svg. To use other
// icons, replace those files, or change the two paths below (e.g. to .png).
import { h } from './dom.js';
import { nm } from '../logic/data.js';
import { TYPE_KEYS } from '../logic/typechart.js';

export const typeIconUrl = (type) => `img/types/${TYPE_KEYS[type].toLowerCase()}.svg`;
export const categoryIconUrl = (category) => `img/categories/${String(category).toLowerCase()}.svg`;

const CATEGORY_KEY = { Physical: 'catPhysical', Special: 'catSpecial', Status: 'catStatus' };

/** Type icon with its name as tooltip and alternative text. */
export function typeIcon(data, type, lang) {
  const name = nm(data.types[type], lang);
  return h('img', { class: 'type-icon', src: typeIconUrl(type), alt: name, title: name, width: 20, height: 20, draggable: 'false' });
}

export function typeIcons(data, types, lang) {
  return h('span', { class: 'type-icons' }, types.map((t) => typeIcon(data, t, lang)));
}

/** Physical / Special / Status icon. */
export function categoryIcon(category, t) {
  const name = t(CATEGORY_KEY[category] || 'catStatus');
  return h('img', { class: 'cat-icon', src: categoryIconUrl(category), alt: name, title: name, width: 28, height: 16, draggable: 'false' });
}

export const CATEGORIES = ['Physical', 'Special', 'Status'];

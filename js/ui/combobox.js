// Searchable combobox: a text input with a filtered, grouped list of options.
import { h, clear, fold } from './dom.js';

let seq = 0;
let quiet = false;
const MAX_PER_GROUP = 250;

/** Focuses an element without opening a combobox list (used when focus is restored after a re-render). */
export function focusQuietly(el) {
  quiet = true;
  try {
    el.focus({ preventScroll: true });
  } finally {
    quiet = false;
  }
}

/**
 * @param {object} o
 * @param {*} o.value                      current value
 * @param {() => Array<{label?:string, options:Array<{value:*, label:string, search?:string, render?:() => Node}>}>} o.groups
 * @param {(value:*) => void} o.onChange
 * @param {(value:*) => string} o.labelFor text shown in the input for a value
 * @param {string} [o.placeholder]
 * @param {string} [o.ariaLabel]
 * @param {string} [o.fk]                  focus key, used to restore focus after a re-render
 * @param {boolean} [o.invalid]
 * @param {string} [o.noResults]
 * @param {(count:number) => string} [o.more]
 * @param {(refresh:() => void) => Node} [o.toolbar] controls shown above the list (e.g. filters);
 *   call refresh() after changing what o.filter accepts
 * @param {(option:object) => boolean} [o.filter] options for which this returns false are hidden
 * @param {string} [o.popClass]            extra class for the drop-down
 * @param {Node} [o.icon]                  picture shown inside the input, at the start (e.g. the item's sprite)
 */
export function combobox(o) {
  const id = `cb${++seq}`;
  const input = h('input', {
    type: 'text',
    class: 'combo-input',
    role: 'combobox',
    'aria-expanded': 'false',
    'aria-controls': `${id}-list`,
    'aria-autocomplete': 'list',
    'aria-label': o.ariaLabel,
    placeholder: o.placeholder,
    autocomplete: 'off',
    spellcheck: 'false',
    value: o.labelFor(o.value),
    dataset: o.fk ? { fk: o.fk } : undefined,
  });
  const list = h('div', { class: 'combo-list', role: 'listbox', id: `${id}-list` });
  const tools = o.toolbar ? h('div', { class: 'combo-tools' }) : null;
  const pop = h('div', { class: `combo-pop${o.popClass ? ` ${o.popClass}` : ''}`, hidden: true }, tools, list);
  const icon = o.icon ? h('span', { class: 'combo-icon', 'aria-hidden': 'true' }, o.icon) : null;
  const wrap = h('div', { class: `combo${o.invalid ? ' invalid' : ''}${icon ? ' with-icon' : ''}` }, icon, input, pop);

  let flat = [];
  let active = -1;
  let isOpen = false;
  let query = '';

  function renderTools() {
    if (tools) tools.replaceChildren(o.toolbar(refresh));
  }

  // Rebuilds the list only: the toolbar updates its own controls, so a focused button stays focused.
  function refresh() {
    build(query);
    selectInitial();
  }

  function selectInitial() {
    const cur = flat.findIndex((x) => x.value === o.value);
    if (query && flat.length) setActive(0);
    else if (cur >= 0) setActive(cur);
  }

  function setActive(i) {
    if (active >= 0 && flat[active]) flat[active].el.classList.remove('active');
    active = i;
    if (active >= 0 && flat[active]) {
      const el = flat[active].el;
      el.classList.add('active');
      input.setAttribute('aria-activedescendant', el.id);
      el.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function build(text) {
    clear(list);
    flat = [];
    active = -1;
    input.removeAttribute('aria-activedescendant');
    const q = fold(text.trim());
    for (const g of o.groups()) {
      let opts = o.filter ? g.options.filter(o.filter) : g.options;
      if (q) {
        opts = opts.filter((x) => fold(x.label).includes(q) || (x.search && fold(x.search).includes(q)));
        opts = opts.map((x, i) => [fold(x.label).startsWith(q) ? 0 : 1, i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
      }
      if (!opts.length) continue;
      if (g.label) list.append(h('div', { class: 'combo-group', role: 'presentation' }, g.label));
      for (const x of opts.slice(0, MAX_PER_GROUP)) {
        const el = h('div', {
          class: `combo-option${x.value === o.value ? ' current' : ''}`,
          role: 'option',
          id: `${id}-o${flat.length}`,
          'aria-selected': x.value === o.value ? 'true' : 'false',
        }, x.render ? x.render() : x.label);
        const index = flat.length;
        el.addEventListener('mousedown', (e) => {
          e.preventDefault();
          choose(flat[index].value);
        });
        el.addEventListener('mousemove', () => { if (active !== index) setActive(index); });
        flat.push({ value: x.value, el });
        list.append(el);
      }
      if (opts.length > MAX_PER_GROUP && o.more) list.append(h('div', { class: 'combo-more' }, o.more(opts.length - MAX_PER_GROUP)));
    }
    if (!flat.length) list.append(h('div', { class: 'combo-empty' }, o.noResults || '—'));
  }

  function openList(text = '') {
    query = text;
    build(query);
    if (!isOpen) renderTools();
    pop.hidden = false;
    isOpen = true;
    input.setAttribute('aria-expanded', 'true');
    selectInitial();
  }

  function closeList(restore = true) {
    pop.hidden = true;
    isOpen = false;
    query = '';
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    if (restore) input.value = o.labelFor(o.value);
  }

  function choose(value) {
    closeList(false);
    input.value = o.labelFor(value);
    if (value !== o.value) {
      o.value = value;
      o.onChange(value);
    }
  }

  input.addEventListener('focus', () => {
    if (quiet || isOpen) return;
    input.select();
    openList('');
  });
  input.addEventListener('click', () => { if (!isOpen) openList(''); });
  input.addEventListener('input', () => openList(input.value));
  // The list stays open while focus moves between the input and the toolbar.
  wrap.addEventListener('focusout', (e) => {
    if (isOpen && !wrap.contains(e.relatedTarget)) closeList(true);
  });
  // Clicking the toolbar or the list keeps the focus where it is (normally the input).
  pop.addEventListener('mousedown', (e) => e.preventDefault());
  pop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      closeList(true);
      focusQuietly(input);
      input.select();
    }
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) openList('');
      setActive(Math.min(flat.length - 1, active + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(Math.max(0, active - 1));
    } else if (e.key === 'Enter') {
      if (isOpen && active >= 0 && flat[active]) {
        e.preventDefault();
        choose(flat[active].value);
      }
    } else if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeList(true);
        input.select();
      }
    }
  });
  return wrap;
}

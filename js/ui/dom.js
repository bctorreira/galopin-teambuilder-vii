// Small DOM helpers and shared widgets (badges, dialogs, downloads).
import { nm } from '../logic/data.js';

const PROPS = new Set(['value', 'checked', 'selected', 'disabled', 'hidden', 'indeterminate', 'open']);

/** h('div', { class: 'x', onClick: fn }, child, [children], 'text') */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (PROPS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of children) {
    if (c === undefined || c === null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

/** Lowercase, no accents: for searching names in any language. */
export function fold(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function typeBadge(data, type, lang, extra = '') {
  const t = data.types[type];
  return h('span', { class: `type t${type} ${extra}`.trim() }, nm(t, lang));
}

export function typeBadges(data, types, lang) {
  return h('span', { class: 'types' }, types.map((t) => typeBadge(data, t, lang)));
}

/** Display name of a move (Z-Move copies lose their " (P)" / " (S)" suffix). */
export function moveName(data, id, lang) {
  const mv = data.move(id);
  if (!mv) return '';
  const s = nm(mv, lang);
  return mv.isZ ? s.replace(/\s\([PS]\)$/, '') : s;
}

export function itemName(data, id, lang) {
  return id ? nm(data.item(id), lang) : '';
}

export function formName(data, key, lang) {
  const f = data.form(key);
  return f ? nm(f.name, lang) : key;
}

export function download(filename, text, type = 'text/plain') {
  const blob = new Blob([text], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileText(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}

/** Opens a file chooser and resolves with the text of the chosen file (or null). */
export function chooseFile(accept = '.json,application/json') {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, style: { display: 'none' } });
    input.addEventListener('change', async () => {
      const f = input.files && input.files[0];
      input.remove();
      resolve(f ? { name: f.name, text: await readFileText(f) } : null);
    });
    document.body.append(input);
    input.click();
  });
}

/** Modal dialog. Returns { el, close }. content: Node or array. */
export function openDialog(title, content, { closeLabel = 'Close', wide = false, onClose } = {}) {
  const dlg = h('dialog', { class: wide ? 'dialog wide' : 'dialog' });
  const close = () => {
    if (dlg.open) dlg.close();
  };
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (onClose) onClose();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  append(dlg, [
    h('div', { class: 'dialog-head' },
      h('h2', null, title),
      h('button', { class: 'icon', type: 'button', 'aria-label': closeLabel, title: closeLabel, onClick: close }, '✕')),
    h('div', { class: 'dialog-body' }, content),
  ]);
  document.body.append(dlg);
  dlg.showModal();
  return { el: dlg, close };
}

let toastTimer = 0;
export function toast(message, kind = 'info') {
  let el = document.getElementById('toast');
  if (!el) {
    el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  el.className = `toast show ${kind}`;
  el.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 4000);
}

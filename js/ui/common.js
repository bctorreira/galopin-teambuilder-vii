// Labels shared by several views.
import { h, formName, moveName } from './dom.js';
import { nm } from '../logic/data.js';
import { statBarPercent, statColor } from '../logic/stats.js';

export function locationLabel(app, p) {
  const { t } = app;
  const loc = p.location;
  if (loc.area === 'party') return `${t('party')} #${loc.slot}`;
  return `${t('box', { name: loc.boxName || loc.box })} #${loc.slot}`;
}

/** Where the Pokémon was met (or hatched), or "—" if the file doesn't say. */
export function metLabel(app, p) {
  const { data, t, lang } = app;
  const place = p.met ? nm(data.location(p.met.location), lang) : '';
  if (!place) return '—';
  return p.met.hatched ? t('metHatched', { place }) : place;
}

/** Nickname if the Pokémon has one, else its form name. */
export function monName(app, p, formKey = p.formKey) {
  return p.isNicknamed ? p.nickname : formName(app.data, formKey, app.lang);
}

export function natureLabel(app, id) {
  const { data, t, lang } = app;
  const n = data.nature(id);
  if (!n) return '';
  if (n.plus == null || n.plus === n.minus) return `${nm(n, lang)} (${t('neutral')})`;
  const s = t('statNames');
  return `${nm(n, lang)} (+${s[n.plus]} −${s[n.minus]})`;
}

const STAT_INDEX = { atk: 1, def: 2, spa: 3, spd: 4, spe: 5 };

/** Text for the extra effect of a status Z-Move. */
export function zEffectText(app, mv) {
  const { t } = app;
  if (mv.zBoost) {
    const names = t('statNames');
    const parts = Object.entries(mv.zBoost).map(([k, v]) => {
      const name = STAT_INDEX[k] ? names[STAT_INDEX[k]] : k === 'accuracy' ? t('zAccuracy') : k === 'evasion' ? t('zEvasion') : k;
      return `${name} +${v}`;
    });
    return t('zBoost', { stats: parts.join(', ') });
  }
  const key = {
    heal: 'zHeal',
    clearnegativeboost: 'zClearNegative',
    crit2: 'zCrit',
    redirect: 'zRedirect',
    healreplacement: 'zHealReplacement',
    curse: 'zCurse',
  }[mv.zEffect];
  return t(key || 'zNone');
}

/** Bar for a stat, as long and as green as the base stat it is worth (see baseEquivalent). */
export function statBar(base) {
  return h('td', { class: 'bar-cell' }, h('span', { class: 'bar', style: { width: `${statBarPercent(base)}%`, background: statColor(base) } }));
}

export { moveName };

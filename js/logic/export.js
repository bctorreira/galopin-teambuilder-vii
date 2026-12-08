// Team exports: Showdown text (English, importable into PKHeX and Showdown), readable text in the
// chosen language, and Galopín team JSON.
import { nm } from './data.js';
import { hiddenPowerType, LEVEL } from './stats.js';
import { abilityAt, memberView, teamToJson } from './team.js';
import { MOVE } from './ids.js';

const SD_STATS = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'];
const GENDER = ['M', 'F'];

/** Showdown set of one member. */
export function showdownSet(data, member) {
  const p = data.mon(member.uid);
  const form = data.form(member.form);
  const species = form ? form.showdown : '';
  const lines = [];
  let first = p && p.isNicknamed && p.nickname && p.nickname !== species ? `${p.nickname} (${species})` : species;
  if (p && (p.gender === 0 || p.gender === 1)) first += ` (${GENDER[p.gender]})`;
  if (member.item) first += ` @ ${data.item(member.item)?.en ?? ''}`;
  lines.push(first);
  const ability = abilityAt(form, member.ability);
  if (ability) lines.push(`Ability: ${data.ability(ability)?.en ?? ''}`);
  lines.push(`Level: ${LEVEL}`);
  if (p && p.shiny) lines.push('Shiny: Yes');
  const evs = SD_STATS.map((s, i) => (member.evs[i] ? `${member.evs[i]} ${s}` : null)).filter(Boolean);
  if (evs.length) lines.push(`EVs: ${evs.join(' / ')}`);
  lines.push(`${data.nature(member.nature)?.en ?? 'Hardy'} Nature`);
  const ivs = SD_STATS.map((s, i) => (member.ivs[i] !== 31 ? `${member.ivs[i]} ${s}` : null)).filter(Boolean);
  if (ivs.length) lines.push(`IVs: ${ivs.join(' / ')}`);
  for (const id of member.moves) {
    if (!id) continue;
    if (id === MOVE.HiddenPower) lines.push(`- Hidden Power [${data.types[hiddenPowerType(member.ivs)].en}]`);
    else lines.push(`- ${data.move(id)?.en ?? ''}`);
  }
  return lines.join('\n');
}

export function showdownTeam(data, team) {
  return team.members.filter(Boolean).map((m) => showdownSet(data, m)).join('\n\n') + '\n';
}

function natureText(data, t, lang, id) {
  const n = data.nature(id);
  if (!n) return '';
  const names = t('statNames');
  if (n.plus == null || n.plus === n.minus) return `${nm(n, lang)} (${t('neutral')})`;
  return `${nm(n, lang)} (+${names[n.plus]}, −${names[n.minus]})`;
}

/** Readable text of the team in the chosen language. */
export function readableTeam(data, team, t, lang) {
  const blocks = [];
  if (team.name) blocks.push(team.name);
  for (const m of team.members) {
    if (!m) continue;
    const p = data.mon(m.uid);
    const view = memberView(data, m);
    const form = view.baseForm;
    const names = t('statNames');
    const lines = [];
    const formName = form ? nm(form.name, lang) : '';
    lines.push(p && p.isNicknamed ? `${p.nickname} (${formName})` : formName);
    lines.push(`${t('txtLevel')}: ${LEVEL}`);
    lines.push(`${t('txtAbility')}: ${nm(data.ability(abilityAt(form, m.ability)), lang) || t('noAbility')}`);
    lines.push(`${t('txtItem')}: ${m.item ? nm(data.item(m.item), lang) : t('noItem')}`);
    lines.push(`${t('txtNature')}: ${natureText(data, t, lang, m.nature)}`);
    lines.push(`IVs: ${m.ivs.map((v, i) => `${v} ${names[i]}`).join(' / ')}`);
    const evs = m.evs.map((v, i) => (v ? `${v} ${names[i]}` : null)).filter(Boolean);
    lines.push(`EVs: ${evs.length ? evs.join(' / ') : '0'}`);
    const plainView = view.battleForm ? memberView(data, { ...m, battle: false }) : view;
    lines.push(`${t('txtStats')}: ${plainView.stats.map((v, i) => `${v} ${names[i]}`).join(' / ')}`);
    if (view.battleForm) {
      lines.push(`${t('txtBattleForm')}: ${nm(view.form.name, lang)} — ${nm(data.ability(view.ability), lang)} — ${view.stats.map((v, i) => `${v} ${names[i]}`).join(' / ')}`);
    }
    lines.push(`${t('txtMoves')}:`);
    for (const id of m.moves) {
      if (!id) continue;
      const mv = data.move(id);
      const type = id === MOVE.HiddenPower ? data.types[hiddenPowerType(m.ivs)] : data.types[mv?.type ?? 0];
      lines.push(`- ${nm(mv, lang)} (${nm(type, lang)})`);
    }
    blocks.push(lines.join('\n'));
  }
  return blocks.join('\n\n') + '\n';
}

export function teamJsonText(data, team) {
  return JSON.stringify(teamToJson(data, team), null, 2) + '\n';
}

/** File name for downloads: letters, digits, dashes. */
export function fileSlug(name, fallback = 'team') {
  const s = String(name || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
  return s || fallback;
}

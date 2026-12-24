// v10.32.0 (F) : textes de l'XP d'ouvrier (Bastion › Ouvriers) et étiquette d'un compagnon déjà pris. Pur, testable.
import { BUILDINGS, WORKER_RULES } from '../data/bastion.js';

// Minutes de travail avant le prochain niveau : 1 XP par minute en jeu. null au niveau maximal.
export function minutesToNextLevel(info) {
  const lv = info.workerLevel ?? 1;
  if (lv >= WORKER_RULES.maxLevel) return null;
  const need = WORKER_RULES.levelXp[lv - 1];
  return Math.max(1, Math.ceil(need - (info.workerXp ?? 0)));
}
export function minutesText(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
export function xpRateLine(info) {
  const min = minutesToNextLevel(info);
  const lv = info.workerLevel ?? 1;
  return min === null ? '+1 XP par minute de travail · niveau maximal' : `+1 XP par minute de travail · niveau ${lv + 1} dans ${minutesText(min)}`;
}
export const XP_HELP = `Un ouvrier gagne 1 XP par minute passée dans un bâtiment. Chaque niveau donne +${WORKER_RULES.levelPct} % de vitesse à ce bâtiment, jusqu'au niveau ${WORKER_RULES.maxLevel} (soit +${WORKER_RULES.maxLevel * WORKER_RULES.levelPct} %). Il garde son niveau s'il change de bâtiment.`;
// Nom court d'un bâtiment pour l'étiquette : « Forge du forgeron » -> « Forge ». v10.39 : une seule source, le champ
// `short` de data/bastion.js (la carte et les portraits disaient « Marché » et « Comptoir », « Runes » et « Sanctuaire »).
// Accepte le nom entier ou l'identifiant du bâtiment.
export function shortBuilding(name) {
  const def = BUILDINGS.find((d) => d.name === name || d.id === name);
  if (def?.short) return def.short;
  const w = String(name ?? '').split(/\s+/);
  if (/^Atelier$/i.test(w[0]) && w.length > 1) { const l = w[w.length - 1].replace(/^d'/i, ''); return l.charAt(0).toUpperCase() + l.slice(1); }
  return w[0].replace(/^[ld]'/i, '');
}

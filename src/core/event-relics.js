// v10.23 lot C-1 : Reliques temporaires du grand événement (C5).
// 6 reliques par mois, trouvées dans les coffres « ? » de l'Expédition (étapes 5, 15, 25) et dans les coffres d'étoiles
// (10, 20, 30 étoiles). 3 équipables à la fois. Niveaux 1 à 3, payés avec la monnaie de l'événement (rec.coins).
// Actives seulement pendant le grand événement en cours ; rien n'est gardé d'un mois à l'autre (elles vivent dans
// l'enregistrement de la feuille : rec.fest.exp.relics).
import { RELIC_BY_ID, RELIC_RULES, relicText, relicsOfMonth } from '../data/event-relics.js';
import { currentFest, festEnsure } from './fest.js';
import { liveNow } from './live.js';
import { trackMissions } from './missions.js';

export const monthOf = (f) => (/^fest-(\d{4}-\d{2})-/.exec(f?.id ?? '') ?? [])[1] ?? f?.month ?? '';
const isGrand = (f) => Boolean(f) && f.kind === 'grand';

// Enregistrement de l'Expédition d'une feuille (créé au besoin).
export function expRecord(state, f) {
  const rec = festEnsure(state, f);
  rec.fest.exp ??= { stars: {}, chests: [], relics: { owned: {}, equipped: [null, null, null], found: [] }, challenges: { done: [], best: {} } };
  const e = rec.fest.exp;
  e.relics.found ??= [];
  return e;
}

// Donne la relique d'une source (`s5`, `s15`, `s25` : coffres « ? » ; `c10`, `c20`, `c30` : coffres d'étoiles).
// Source → relique : dans l'ordre des 6 reliques du mois. Une source ne donne qu'une fois.
const SOURCES = ['s5', 's15', 's25', 'c10', 'c20', 'c30'];
export function findRelic(state, f, source) {
  if (!isGrand(f)) return null;
  const e = expRecord(state, f);
  const i = SOURCES.indexOf(source);
  if (i < 0 || e.relics.found.includes(source)) return null;
  const r = relicsOfMonth(monthOf(f))[i];
  if (!r) return null;
  e.relics.found.push(source);
  if (e.relics.owned[r.id]) return null;
  e.relics.owned[r.id] = 1;
  const slot = e.relics.equipped.indexOf(null);
  if (slot >= 0) e.relics.equipped[slot] = r.id; // équipée d'office s'il reste une place
  trackMissions(state, 'relics_found', 1);
  return { id: r.id, name: r.name, slot };
}

export function relicsStatus(state, now = liveNow()) {
  const f = currentFest(now);
  if (!isGrand(f)) return null;
  const e = expRecord(state, f);
  const coins = festEnsure(state, f).coins ?? 0;
  const list = relicsOfMonth(monthOf(f)).map((r, i) => {
    const level = e.relics.owned[r.id] ?? 0;
    const cost = level > 0 && level < RELIC_RULES.maxLevel ? RELIC_RULES.upgradeCost[level] : null;
    return { ...r, source: SOURCES[i], level, owned: level > 0, equipped: e.relics.equipped.indexOf(r.id), text: relicText(r, Math.max(1, level)),
      next: cost !== null ? relicText(r, level + 1) : null, cost, canUp: cost !== null && coins >= cost && f.phase === 'play' };
  });
  return { list, equipped: [...e.relics.equipped], slots: RELIC_RULES.slots, coins, active: f.phase === 'play', currency: f.currency };
}

// Équipe une relique dans une place (0..2) ; `id` vide retire la relique de la place.
export function equipRelic(state, id, slot, now = liveNow()) {
  const f = currentFest(now);
  if (!isGrand(f)) return false;
  const e = expRecord(state, f);
  const s = Number(slot);
  if (!Number.isInteger(s) || s < 0 || s >= RELIC_RULES.slots) return false;
  if (!id) { e.relics.equipped[s] = null; return true; }
  if (!e.relics.owned[id]) return false;
  const was = e.relics.equipped.indexOf(id);
  if (was >= 0) e.relics.equipped[was] = e.relics.equipped[s];
  e.relics.equipped[s] = id;
  return true;
}

export function upgradeRelic(state, id, now = liveNow()) {
  const f = currentFest(now);
  if (!isGrand(f) || f.phase !== 'play') return null;
  const rec = festEnsure(state, f);
  const e = expRecord(state, f);
  const level = e.relics.owned[id] ?? 0;
  if (!level || level >= RELIC_RULES.maxLevel) return null;
  const cost = RELIC_RULES.upgradeCost[level];
  if ((rec.coins ?? 0) < cost) return null;
  rec.coins -= cost;
  e.relics.owned[id] = level + 1;
  return { id, level: level + 1, cost };
}

// Bonus total d'une clé (somme des reliques équipées), 0 hors du grand événement ou pendant l'échange.
export function relicBonus(state, key, now = liveNow()) {
  const f = currentFest(now);
  if (!isGrand(f) || f.phase !== 'play') return 0;
  const e = festEnsure(state, f).fest.exp;
  if (!e) return 0;
  let sum = 0;
  for (const id of e.relics.equipped) {
    const r = RELIC_BY_ID[id];
    const lv = e.relics.owned[id] ?? 0;
    if (r && lv && r.key === key) sum += r.per[lv - 1];
  }
  return sum;
}

// Effets actifs (bouton latéral « Effets ») : une ligne par relique équipée.
export function relicEffects(state, now = liveNow()) {
  const st = relicsStatus(state, now);
  if (!st) return [];
  return st.list.filter((r) => r.equipped >= 0).map((r) => ({ id: r.id, name: r.name, icon: r.icon, text: r.text, active: st.active }));
}

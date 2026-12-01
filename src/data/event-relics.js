// v10.23 lot C-1 : données de l'Expédition (étoiles, coffres d'étoiles), des Défis et des Reliques temporaires du grand
// événement (jours 1 à 14). Les règles vivent ici ; le moteur est dans core/event-expedition.js, core/event-relics.js et
// core/event-challenges.js. Enregistrement : rec.fest.exp (nettoyé par sanitizeExp, appelé depuis data/fest.js).
// Dessins : chaque mois déclare l'icône de ses 6 reliques (art.relics, data/seasons ; PixelLab, v10.24 et 10.24.1).

// ---- Expédition --------------------------------------------------------------------------------------------------
export const EXPEDITION = {
  maxStars: 3,
  // Part du combat utilisée pour vaincre le gardien (PV / dégâts sur la durée) : ≤ 1/3 → 3 étoiles, ≤ 2/3 → 2, sinon 1.
  starCuts: [1 / 3, 2 / 3],
  // Coffres d'étoiles : la relique du coffre (C5) + une récompense.
  chests: [
    { at: 10, give: { gems: 150 } },
    { at: 20, give: { ticketLimited: 2 } },
    { at: 30, give: { gems: 300, ticketLimited: 3 } },
  ],
  // Coffres « ? » de la Carte : la 5e étape de chaque région donne une relique.
  mysteryStages: [5, 15, 25],
  // Héros gratuit du mois (lot C-4, grantFreeHeroCopy) : l'unité à l'étape 10, +1 copie aux étapes 20 et 30.
  freeHeroStages: [10, 20, 30],
  // v10.28.0 C : fin de chaque monde (étapes 10, 20, 30) : +15 grimoires (première victoire seulement).
  worldEndStages: [10, 20, 30],
  worldEndGive: { grimoire: 15 },
};

// ---- Reliques temporaires ----------------------------------------------------------------------------------------
// `key` : bonus lu par relicBonus (core/event-relics.js) ; `per` : valeur aux niveaux 1, 2, 3 (fraction pour les %).
// Clés : bossDamage (World Boss, lot C-2), survivalTries (Survie, lot C-3), coinGain (monnaie de l'événement),
// expeditionDamage (combats de l'Expédition), challengeDamage (Défis), challengeSeconds (secondes en plus aux Défis).
export const RELIC_RULES = { perMonth: 6, slots: 3, maxLevel: 3, upgradeCost: [0, 40, 90] }; // coût pour passer au niveau 2, puis 3
export const RELIC_POOL = [
  { id: 'frost_shard', name: 'Éclat de givre', key: 'bossDamage', per: [0.05, 0.08, 0.12], icon: 'icon_damage', text: 'Dégâts au World Boss +{v}' },
  { id: 'ember_charm', name: 'Breloque de braise', key: 'coinGain', per: [0.05, 0.1, 0.15], icon: 'coin', text: 'Monnaie de l\'événement +{v}' },
  { id: 'trail_compass', name: 'Boussole du sentier', key: 'expeditionDamage', per: [0.1, 0.15, 0.2], icon: 'icon_map', text: 'Dégâts dans l\'Expédition +{v}' },
  { id: 'spare_heart', name: 'Cœur de réserve', key: 'survivalTries', per: [1, 1, 2], icon: 'icon_heart', text: 'Survie : +{v} essai par jour' },
  { id: 'trial_seal', name: 'Sceau d\'épreuve', key: 'challengeDamage', per: [0.1, 0.15, 0.2], icon: 'icon_star', text: 'Dégâts aux Défis +{v}' },
  { id: 'sand_glass', name: 'Sablier figé', key: 'challengeSeconds', per: [3, 5, 8], icon: 'icon_timer', text: 'Défis : +{v} de combat' },
  { id: 'storm_horn', name: 'Cor de tempête', key: 'bossDamage', per: [0.06, 0.09, 0.13], icon: 'icon_bolt', text: 'Dégâts au World Boss +{v}' },
  { id: 'gilded_purse', name: 'Bourse dorée', key: 'coinGain', per: [0.06, 0.11, 0.16], icon: 'icon_chest', text: 'Monnaie de l\'événement +{v}' },
  { id: 'scout_boots', name: 'Bottes d\'éclaireur', key: 'expeditionDamage', per: [0.12, 0.17, 0.22], icon: 'icon_upgrade', text: 'Dégâts dans l\'Expédition +{v}' },
  { id: 'twin_lantern', name: 'Lanterne jumelle', key: 'survivalTries', per: [1, 2, 2], icon: 'icon_regen', text: 'Survie : +{v} essai par jour' },
  { id: 'duel_banner', name: 'Bannière du duel', key: 'challengeDamage', per: [0.12, 0.17, 0.22], icon: 'icon_crit', text: 'Dégâts aux Défis +{v}' },
  { id: 'still_moon', name: 'Lune immobile', key: 'challengeSeconds', per: [4, 6, 9], icon: 'icon_defense', text: 'Défis : +{v} de combat' },
];
export const RELIC_BY_ID = Object.fromEntries(RELIC_POOL.map((r) => [r.id, r]));
export const RELIC_PCT_KEYS = ['bossDamage', 'coinGain', 'expeditionDamage', 'challengeDamage'];

// Les 6 reliques d'un mois (clé « AAAA-MM ») : deux jeux de 6 qui alternent d'un mois à l'autre (même tirage pour tous).
export function relicsOfMonth(month) {
  const [y, m] = String(month ?? '').split('-').map(Number);
  const i = Number.isFinite(y) && Number.isFinite(m) ? y * 12 + (m - 1) : 0;
  const start = (i % 2) * RELIC_RULES.perMonth;
  return RELIC_POOL.slice(start, start + RELIC_RULES.perMonth);
}
// Texte d'une relique au niveau donné.
export function relicText(r, level = 1) {
  const v = r.per[Math.max(0, Math.min(r.per.length - 1, level - 1))];
  const s = RELIC_PCT_KEYS.includes(r.key) ? `${Math.round(v * 100)} %` : r.key === 'challengeSeconds' ? `${v} s` : String(v);
  return r.text.replace('{v}', s);
}

// ---- Défis de l'événement ----------------------------------------------------------------------------------------
// 5 défis, un nouveau tous les 3 jours (jours 1, 4, 7, 10, 13). `mods` : modificateurs de core/challenge.js
// (CHALLENGE_MODIFIERS, lecture seule). Condition d'équipe : `only` (tous les compagnons de l'équipe ont ce rôle, au moins un),
// `without` (aucun compagnon de ce rôle). `seconds` : durée du combat. `stage` : niveau du gardien = celui de cette étape de la Carte.
export const EVENT_CHALLENGES = [
  { id: 'mages_only', day: 1, name: 'Mages seulement', text: 'Seuls des Mages dans l\'équipe', only: 'mage', mods: ['glass'], seconds: 30, stage: 8, give: { gems: 80, ascension: 2, mastery: 2 }, coins: 30 },
  { id: 'no_healer', day: 4, name: 'Sans soigneur', text: 'Aucun Soutien dans l\'équipe', without: 'healer', mods: ['noheal', 'fierce'], seconds: 30, stage: 12, give: { ticketLimited: 1, ascension: 2, mastery: 2 }, coins: 35 },
  { id: 'sixty', day: 7, name: '60 s', text: 'Un gardien très solide, 60 s pour le vaincre', mods: ['tough'], seconds: 60, stage: 16, give: { gems: 120, ascension: 2, mastery: 2 }, coins: 40 },
  { id: 'frozen_boss', day: 10, name: 'Contre le boss gelé', text: 'Le gardien gelé : peau de pierre et rage', mods: ['tough', 'enraged'], seconds: 45, stage: 20, give: { ticketLimited: 2, ascension: 2, mastery: 2 }, coins: 45 },
  { id: 'blessed_run', day: 13, name: 'Bénédiction', text: 'Héros béni, gardien féroce', mods: ['blessing', 'fierce', 'swift'], seconds: 30, stage: 26, give: { gems: 150, ticketLimited: 1, ascension: 2, mastery: 2 }, coins: 50 },
];

// ---- Nettoyage d'une sauvegarde : rec.fest.exp ---------------------------------------------------------------------
export function sanitizeExp(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const int = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
  const stars = {};
  for (const [k, v] of Object.entries(raw.stars && typeof raw.stars === 'object' ? raw.stars : {})) {
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && n <= 30 && int(v, 3) > 0) stars[n] = int(v, 3);
  }
  const chests = Array.isArray(raw.chests) ? [...new Set(raw.chests.filter((a) => EXPEDITION.chests.some((c) => c.at === a)))] : [];
  const r = raw.relics && typeof raw.relics === 'object' ? raw.relics : {};
  const owned = {};
  for (const [id, lv] of Object.entries(r.owned && typeof r.owned === 'object' ? r.owned : {})) if (RELIC_BY_ID[id]) owned[id] = Math.max(1, int(lv, RELIC_RULES.maxLevel));
  const equipped = Array.from({ length: RELIC_RULES.slots }, (_, i) => {
    const id = Array.isArray(r.equipped) ? r.equipped[i] : null;
    return typeof id === 'string' && owned[id] ? id : null;
  });
  for (let i = 0; i < equipped.length; i++) if (equipped[i] && equipped.indexOf(equipped[i]) !== i) equipped[i] = null;
  const found = Array.isArray(r.found) ? [...new Set(r.found.filter((s) => typeof s === 'string' && /^(s\d{1,2}|c\d{2})$/.test(s)))].slice(0, 6) : [];
  const c = raw.challenges && typeof raw.challenges === 'object' ? raw.challenges : {};
  const done = Array.isArray(c.done) ? [...new Set(c.done.filter((id) => EVENT_CHALLENGES.some((x) => x.id === id)))] : [];
  const best = {};
  for (const [id, v] of Object.entries(c.best && typeof c.best === 'object' ? c.best : {})) if (EVENT_CHALLENGES.some((x) => x.id === id)) best[id] = int(v, 1000);
  return { stars, chests, relics: { owned, equipped, found }, challenges: { done, best } };
}

// v10.3 (partie 10) : le Bastion — règles de base, sans dépendance vers le combat, le butin ou la Forge (ce fichier
// est lu par core/bonuses.js, core/stats.js, core/companions.js, core/forge.js… : il ne doit importer que des données).
// core/bastion.js le complète (coûts, commandes forgées, pas du jeu) et réexporte tout : l'interface importe bastion.js.
//  - l'état vit dans `state.bastion` : { buildings: { forge: { level, worker, build }, … }, research, orders, … } ;
//    absent ou vide = Bastion pas encore ouvert ;
//  - tout avance en temps réel (jeu fermé compris) : chaque travail garde ce qu'il lui RESTE à faire (`left`, en ms de
//    travail) et `advance(state, now)` l'avance depuis `bastion.at` à la vitesse de l'ouvrier en place. Retirer un
//    ouvrier met donc un chantier en pause, sans calcul de date à refaire ;
//  - jamais d'attente obligatoire pour l'histoire : aucune donnée de campagne ne lit ce fichier.
import {
  BASTION_MAX_LEVEL, BASTION_UNLOCK_STAGE, BUILDINGS, FORGE_PERKS, LIBRARY, MINE, ORDER_TIERS, RESEARCH, RESEARCH_BRANCHES,
  RESEARCH_STEPS, RESEARCH_UNLOCK_LEVEL, TRADES, TRADE_POST, TRAINING, WORKER_RULES, AGES, AGE_POWER, AGE_WORKER_SLOTS, RESEARCH_SLOTS_AT_AGE } from '../data/bastion.js';
import { UNITS } from '../data/banners.js';
import { BALANCE } from '../data/balance.js'; // v10.19 (1) : plafond hors ligne de l'XP des ouvriers
import { RARITIES, SLOTS } from '../data/items.js';
import { COMPANION_ROLES } from '../data/synergies.js';

export const HOUR = 3_600_000;
export const MINUTE = 60_000;

export const BASTION_AWAY_MS = 60_000; // au-delà : le joueur était parti → rappel au retour (Carnet, Sceau)
export const BASTION_SEAL_MS = 90_000; // le Sceau dit la chose une fois, pendant ce temps au plus

// Le Bastion s'ouvre à l'étape record 40 (jamais avant : un nouveau joueur a déjà assez à apprendre).
export function bastionOpen(state) {
  return Math.max(state?.maxStage ?? 1, state?.records?.bestStage ?? 1) >= BASTION_UNLOCK_STAGE;
}

export function buildingLevel(state, id) {
  return Math.max(0, Math.floor(state?.bastion?.buildings?.[id]?.level ?? 0));
}

// Niveau de la Forge du forgeron (0 = pas encore construite : la Forge garde ses chiffres de base).
export const forgeLevel = (state) => buildingLevel(state, 'forge');

// Ce que la Forge du forgeron apporte à un niveau donné.
export function forgePerks(state, level = forgeLevel(state)) {
  const p = FORGE_PERKS;
  const L = Math.max(0, level);
  return {
    level: L,
    fusionPoints: L * p.fusionPointsPerLevel,
    fusionCap: p.fusionCap,
    maxUpgradeBonus: L * p.maxUpgradePerLevel,
    upgradeCostPct: Math.min(p.upgradeCostPctCap, L * p.upgradeCostPctPerLevel),
    orderSlots: p.orderSlotsAt.filter((at) => L >= at).length,
    orderCostPct: Math.min(p.orderCostPctCap, L * p.orderCostPctPerLevel),
    legendaryOrders: L >= p.legendaryOrderLevel,
  };
}

// ---------------------------------------------------------------- état

const LEVELED = BUILDINGS.filter((b) => !b.existing);
export const buildingDef = (id) => BUILDINGS.find((b) => b.id === id) ?? null;
const emptyBuilding = (def) => ({ level: def.startLevel ?? 0, worker: null, build: null });

export function emptyBastion(now = Date.now()) {
  return {
    at: now, openedAt: now,
    buildings: Object.fromEntries(LEVELED.map((b) => [b.id, emptyBuilding(b)])),
    research: { levels: {}, active: [] },
    orders: [], nextOrder: 1,
    stock: { mine: 0, training: 0, menagerie: 0 },
    trade: { day: '', used: 0 },
    news: [], notices: [], cards: [],
    xpv: 2, workers: {}, departed: {}, autoReplace: true, // v10.31 : xpv = règle d'XP d'ouvrier (migration) ; v10.19 (1) : XP et niveau des ouvriers, départs signalés, remplacement auto
    kicked: 0, tips: [], away: null, // v10.4 (6) : démarrage fait, bulles vues, « Pendant ton absence » (core/bastion-start.js)
  };
}

// L'état du Bastion, ou null tant qu'il n'est pas ouvert.
export function bastionOf(state) {
  return state?.bastion?.buildings?.forge ? state.bastion : null;
}

// Ouvre le Bastion quand l'étape 40 est atteinte (Forge du forgeron offerte au niveau 1). Renvoie vrai à l'ouverture.
export function ensureBastion(state, now = Date.now()) {
  if (bastionOf(state) || !bastionOpen(state)) return false;
  state.bastion = emptyBastion(now);
  return true;
}

const bestStage = (state) => Math.max(state?.maxStage ?? 1, state?.records?.bestStage ?? 1);
// Même règle que l'onglet Expéditions (ui.js) : 5 compagnons, ou une expédition déjà faite.
const expeditionsOpen = (state) => Object.keys(state.companions?.owned ?? {}).length >= 5
  || (state.expeditions?.slots ?? []).some(Boolean) || (state.expeditions?.done ?? 0) > 0;

// Niveau du Bastion = somme des niveaux des bâtiments.
export function bastionLevel(state) {
  return LEVELED.reduce((t, b) => t + buildingLevel(state, b.id), 0);
}

// ---------------------------------------------------------------- v10.8 (partie 4) : les Âges du Bastion
// Âge atteint : le plus haut dont l'étape record (et, pour l'Âge V, le niveau du Bastion) est atteinte.
export function bastionAge(state) {
  if (!bastionOf(state)) return 0;
  const best = bestStage(state);
  let age = 1;
  for (const a of AGES) if (best >= a.stage && (!a.bastionLevel || bastionLevel(state) >= a.bastionLevel)) age = a.id;
  return age;
}
// Plafond des niveaux d'après l'étape record seule (réparation d'une sauvegarde, avant de connaître le Bastion).
export function ageCapForStage(state) {
  const best = bestStage(state);
  return Math.min(BASTION_MAX_LEVEL, [...AGES].reverse().find((a) => best >= a.stage)?.maxLevel ?? AGES[0].maxLevel); // v10.39 : niveau 10 au plus
}
export const ageDef = (id) => AGES.find((a) => a.id === id) ?? AGES[0];
export const nextAge = (state) => AGES.find((a) => a.id === bastionAge(state) + 1) ?? null;
// Niveau maximal des bâtiments à l'âge atteint.
// v10.39 : plafonné à BASTION_MAX_LEVEL (10). Avant, les Âges laissaient lancer le chantier 10 → 11, mais advance() le
// ramenait à 10 en fin de chantier : l'or et les éclats étaient perdus. Au niveau 10, plus d'amélioration possible.
export function maxBuildingLevel(state) {
  return Math.min(BASTION_MAX_LEVEL, ageDef(bastionAge(state) || 1).maxLevel);
}
// Multiplicateur du Bastion (dégâts ou vie) : ×(1 + 2 %) par niveau de bâtiment au-delà du 10e, et les recherches
// multiplicatives des paliers II à V. Il ne joue qu'à partir de l'Âge II.
export function bastionMult(state, kind) {
  const b = bastionOf(state);
  if (!b) return 1;
  let levels = 0;
  for (const def of LEVELED) levels += Math.max(0, buildingLevel(state, def.id) - 10);
  let m = (1 + AGE_POWER.perLevelPct / 100) ** levels;
  // v10.8.1 : dès l'Âge II, chaque niveau du Bastion compte (×1,017 dégâts et vie) : environ ×2 au mois 1.
  if ((kind === 'damage' || kind === 'hp') && bastionAge(state) >= 2) m *= (1 + AGE_POWER.agePerLevelPct / 100) ** bastionLevel(state);
  const key = kind === 'hp' ? 'hpMult' : kind === 'companion' ? 'companionMult' : kind === 'gold' ? 'goldMult' : 'damageMult';
  const lv = b.research?.levels ?? {};
  for (const r of RESEARCH) {
    const v = r.effect?.[key];
    if (v && lv[r.id]) m *= (1 + v / 100) ** Math.min(r.max, lv[r.id]);
  }
  return kind === 'damage' || kind === 'hp' ? m : m;
}

// Bâtiment disponible ? Un seul à l'ouverture, puis un par un : étape record atteinte ET bâtiment précédent construit.
// Renvoie { available, reason } (reason : la condition, en une ligne, quand il est verrouillé).
export function buildingAccess(state, id) {
  const def = buildingDef(id);
  if (!def || !bastionOf(state)) return { available: false, reason: `S'ouvre à l'étape ${BASTION_UNLOCK_STAGE}` };
  if (def.existing) return expeditionsOpen(state) ? { available: true, reason: '' } : { available: false, reason: 'S\'ouvre avec 5 compagnons' };
  if (buildingLevel(state, id) > 0) return { available: true, reason: '' };
  if (def.age && bastionAge(state) < def.age) { const a = ageDef(def.age); return { available: false, reason: `Âge ${a.roman} : ${a.name} (étape ${a.stage}${a.bastionLevel ? `, Bastion niveau ${a.bastionLevel}` : ''})` }; }
  if (def.bastionLevel) {
    return bastionLevel(state) >= def.bastionLevel ? { available: true, reason: '' } : { available: false, reason: `Bastion niveau ${def.bastionLevel} requis` };
  }
  if (bestStage(state) < def.stage) return { available: false, reason: `Arrive à l'étape ${def.stage}` };
  const staged = LEVELED.filter((b) => b.stage);
  const prev = staged[staged.indexOf(def) - 1];
  if (prev && buildingLevel(state, prev.id) < 1) return { available: false, reason: `Construis d'abord : ${prev.name}` };
  return { available: true, reason: '' };
}

// ---------------------------------------------------------------- ouvriers

const unit = (id) => UNITS.find((c) => c.id === id) ?? null;
const ROLE_TRADE = { guardian: 'trainer', archer: 'miner', mage: 'scholar', assassin: 'miner', healer: 'scholar', berserker: 'smith' };
// Métier d'un compagnon : son champ `trade` (data/companions.js), sinon celui de son rôle (persos de bannière).
export function tradeOf(companionId) {
  const c = unit(companionId);
  return c?.trade ?? ROLE_TRADE[COMPANION_ROLES[companionId]] ?? null;
}

export function workerSlots(state) {
  const lv = bastionLevel(state);
  return WORKER_RULES.slotsAt.filter((at) => lv >= at).length + Math.max(0, bastionAge(state) - 1) * AGE_WORKER_SLOTS; // v10.8 : une place par âge
}
export function workersPlaced(state) {
  return Object.values(bastionOf(state)?.buildings ?? {}).filter((b) => b.worker).length;
}
export const workerOf = (state, buildingId) => bastionOf(state)?.buildings?.[buildingId]?.worker ?? null;
export function workerBuilding(state, companionId) {
  const b = bastionOf(state);
  if (!b || !companionId) return null;
  return Object.keys(b.buildings).find((id) => b.buildings[id].worker === companionId) ?? null;
}

const inTeam = (state, id) => (state.companions?.equipped ?? []).includes(id);
const away = (state, id) => (state.expeditions?.slots ?? []).some((s) => s?.companionId === id);
// Un ouvrier est un compagnon possédé (kind 'ally', pas à l'essai) qui n'est ni dans l'équipe, ni en expédition.
export function canWork(state, companionId) {
  const c = unit(companionId);
  const owned = state.companions?.owned?.[companionId];
  return Boolean(c && c.kind === 'ally' && owned && !owned.trial && !inTeam(state, companionId) && !away(state, companionId));
}
// Compagnons qu'on peut poser sur un bâtiment (ceux déjà posés ailleurs compris : ils changent de poste).
export function availableWorkers(state) {
  return UNITS.filter((c) => canWork(state, c.id));
}
// v10.19 (1) : compagnons qui pourraient travailler mais sont pris ailleurs : [{ c, why: 'team' | 'expedition' }]
// (montrés grisés dans le choix d'ouvrier).
export function busyWorkers(state) {
  return UNITS.filter((c) => c.kind === 'ally' && state.companions?.owned?.[c.id] && !state.companions.owned[c.id].trial && !canWork(state, c.id))
    .map((c) => ({ c, why: away(state, c.id) ? 'expedition' : 'team' }));
}

// ---------------------------------------------------------------- v10.19 (1) : niveaux d'ouvrier
// Niveau atteint pour une XP totale (1 à 10).
export function workerLevelFor(xp) {
  let lv = 1;
  for (const need of WORKER_RULES.levelXp) if (xp >= need) lv += 1;
  return Math.min(WORKER_RULES.maxLevel, lv);
}
// Fiche d'ouvrier d'un compagnon : { workerXp, workerLevel } (niveau 1, 0 XP s'il n'a jamais travaillé). Gardée quand
// il quitte son poste : il la retrouve en revenant.
export function workerInfo(state, companionId) {
  const w = state?.bastion?.workers?.[companionId];
  const xp = Math.max(0, Number.isFinite(w?.workerXp) ? w.workerXp : 0);
  return { workerXp: xp, workerLevel: workerLevelFor(xp) };
}
// Barre d'XP : { level, xp, to, max } — `to` : XP totale du niveau suivant (null au niveau maximal).
export function workerProgress(state, companionId) {
  const { workerXp, workerLevel } = workerInfo(state, companionId);
  const max = workerLevel >= WORKER_RULES.maxLevel;
  return { level: workerLevel, xp: Math.floor(workerXp), from: WORKER_RULES.levelXp[workerLevel - 2] ?? 0, to: max ? null : WORKER_RULES.levelXp[workerLevel - 1], max };
}
// Ajoute de l'XP d'ouvrier (minutes de travail). Renvoie le nouveau niveau s'il change, sinon null.
export function addWorkerXp(state, companionId, xp) {
  const b = bastionOf(state);
  if (!b || !companionId || !(xp > 0)) return null;
  b.workers ??= {};
  const before = workerInfo(state, companionId);
  const cap = WORKER_RULES.levelXp[WORKER_RULES.levelXp.length - 1];
  const workerXp = Math.min(cap, before.workerXp + xp);
  const workerLevel = workerLevelFor(workerXp);
  b.workers[companionId] = { workerXp, workerLevel };
  return workerLevel !== before.workerLevel ? workerLevel : null;
}
// Ce que la vitesse d'un bâtiment accélère, en clair (sous le bonus de la carte de l'ouvrier).
const SPEED_TEXT = {
  forge: 'commandes et chantiers plus rapides', library: 'recherches et chantiers plus rapides', mine: 'plus d\'éclats, chantiers plus rapides',
  training: 'plus de grimoires, chantiers plus rapides', menagerie: 'plus d\'essences, chantiers plus rapides',
};
export const workerSpeedText = (buildingId) => SPEED_TEXT[buildingId] ?? 'chantiers plus rapides';

// Bonus d'un ouvrier dans un bâtiment : rareté (+5 à +20 %), métier (+20 % au bon bâtiment), niveau (+2 % par niveau,
// v10.19), recherche « Ouvriers appliqués ». S'applique à la vitesse de production du bâtiment (et de ses chantiers).
export function workerBonus(state, companionId, buildingId) {
  const c = unit(companionId);
  if (!c) return { rarityPct: 0, tradePct: 0, levelPct: 0, level: 1, researchPct: 0, totalPct: 0, factor: 1, match: false };
  const rarityPct = WORKER_RULES.rarityBonusPct[c.rarity] ?? 0;
  const match = Boolean(buildingId) && buildingDef(buildingId)?.trade === tradeOf(companionId);
  const tradePct = match ? WORKER_RULES.tradeBonusPct : 0;
  const level = workerInfo(state, companionId).workerLevel;
  const levelPct = level * WORKER_RULES.levelPct;
  const researchPct = researchEffects(state).workerPct ?? 0;
  const totalPct = rarityPct + tradePct + levelPct + researchPct;
  return { rarityPct, tradePct, levelPct, level, researchPct, totalPct, factor: 1 + totalPct / 100, match };
}

// Vitesse de production d'un bâtiment : 50 % sans ouvrier, sinon 100 % + bonus de l'ouvrier.
export function productionFactor(state, buildingId) {
  const w = workerOf(state, buildingId);
  return w ? workerBonus(state, w, buildingId).factor : WORKER_RULES.idlePct / 100;
}
// Vitesse d'un chantier : à l'arrêt sans ouvrier.
const buildFactor = (state, buildingId) => (workerOf(state, buildingId) ? productionFactor(state, buildingId) : 0);

// Pose un ouvrier sur un bâtiment (il quitte son ancien poste ; l'ouvrier déjà en place est remplacé).
// Renvoie null si c'est fait, sinon la raison du refus.
export function assignWorker(state, buildingId, companionId, now = Date.now()) {
  const b = bastionOf(state);
  const def = buildingDef(buildingId);
  if (!b || !def || def.existing || !buildingAccess(state, buildingId).available) return 'Ce bâtiment n\'est pas encore ouvert.';
  if (!state.companions?.owned?.[companionId] || unit(companionId)?.kind !== 'ally') return 'Seuls tes compagnons peuvent travailler au Bastion.';
  if (inTeam(state, companionId)) return 'Ce compagnon est dans l\'équipe : retire-le d\'abord.';
  if (away(state, companionId)) return 'Ce compagnon est en expédition.';
  if (!canWork(state, companionId)) return 'Ce compagnon ne peut pas travailler.';
  advance(state, now);
  const slot = b.buildings[buildingId];
  if (slot.worker === companionId) return null;
  const from = workerBuilding(state, companionId);
  if (!from && !slot.worker && workersPlaced(state) >= workerSlots(state)) return `Toutes les places d'ouvrier sont prises (${workerSlots(state)}).`;
  if (from) b.buildings[from].worker = null;
  slot.worker = companionId;
  if (b.departed) delete b.departed[buildingId]; // v10.19 (1) : le bandeau « parti » s'efface
  return null;
}

// v10.11 (3) : « Poser au mieux » — remplit les places libres : chaque bâtiment ouvert sans ouvrier reçoit le compagnon
// libre qui y travaille le mieux (métier et rareté). Renvoie [{ building, companionId }] (ce qui a été fait).
export function autoAssignWorkers(state, now = Date.now()) {
  const done = [];
  const open = BUILDINGS.filter((d) => !d.existing && buildingAccess(state, d.id).available && !workerOf(state, d.id));
  for (const def of open) {
    if (workersPlaced(state) >= workerSlots(state)) break;
    const free = availableWorkers(state).filter((c) => !workerBuilding(state, c.id));
    if (!free.length) break;
    const best = free.sort((a, b) => workerBonus(state, b.id, def.id).totalPct - workerBonus(state, a.id, def.id).totalPct)[0];
    if (!assignWorker(state, def.id, best.id, now)) done.push({ building: def.id, companionId: best.id });
  }
  return done;
}

export function removeWorker(state, buildingId, now = Date.now()) {
  const slot = bastionOf(state)?.buildings?.[buildingId];
  if (!slot?.worker) return false;
  advance(state, now);
  slot.worker = null;
  return true;
}

// Un compagnon rejoint l'équipe ou part en expédition : il quitte son bâtiment. Appelé par core/companions.js et
// core/expeditions.js ; `why` : 'team' ou 'expedition'. Renvoie l'avis { companionId, building, why, paused } ou null.
// L'avis est aussi gardé dans `bastion.notices` : l'interface le dit au joueur (une fois).
// Sans `now` (core/companions.js ne connaît pas l'heure), le travail compte jusqu'au dernier pas du Bastion (une seconde).
export function releaseWorker(state, companionId, why = 'team', now = null) {
  const b = bastionOf(state);
  const from = workerBuilding(state, companionId);
  if (!b || !from) return null;
  if (now !== null) advance(state, now);
  const paused = Boolean(b.buildings[from].build);
  b.buildings[from].worker = null;
  const notice = { companionId, building: from, why, paused };
  b.notices = [...(b.notices ?? []), notice].slice(-6);
  return notice;
}

// Filet de sécurité (équipe changée par un Build, une équipe conseillée, une sauvegarde abîmée…) : aucun ouvrier
// n'est aussi dans l'équipe ou en expédition.
// v10.19 (1) : chaque départ (ici ou par releaseWorker) est ensuite traité une fois : avec l'option « Remplacer
// automatiquement » (activée par défaut), autoAssignWorkers pose le meilleur ouvrier libre ; sinon le bâtiment garde un
// bandeau « X est parti… » (bastion.departed) jusqu'à ce qu'un ouvrier y soit posé.
export function reconcileWorkers(state, now = Date.now()) {
  const b = bastionOf(state);
  if (!b) return [];
  const out = [];
  for (const slot of Object.values(b.buildings)) {
    if (!slot.worker) continue;
    if (canWork(state, slot.worker)) continue;
    const why = away(state, slot.worker) ? 'expedition' : inTeam(state, slot.worker) ? 'team' : 'gone';
    const n = releaseWorker(state, slot.worker, why, now);
    if (n) out.push(n); else slot.worker = null;
  }
  const fresh = (b.notices ?? []).filter((n) => !n.handled);
  if (fresh.length) {
    const placed = b.autoReplace !== false ? autoAssignWorkers(state, now) : [];
    for (const n of fresh) {
      n.handled = true;
      const by = placed.find((p) => p.building === n.building);
      if (by) n.replacedBy = by.companionId;
      else if (!workerOf(state, n.building)) (b.departed ??= {})[n.building] = { companionId: n.companionId, why: n.why };
    }
  }
  return out;
}
// Option « Remplacer automatiquement si un ouvrier part » (vraie par défaut).
export const autoReplaceOn = (state) => bastionOf(state)?.autoReplace !== false;
export function setAutoReplace(state, on) {
  const b = bastionOf(state);
  if (b) b.autoReplace = Boolean(on);
}
// Bandeau d'un bâtiment dont l'ouvrier est parti : { companionId, why } ou null.
export const departedFrom = (state, buildingId) => (workerOf(state, buildingId) ? null : bastionOf(state)?.departed?.[buildingId] ?? null);
// Meilleur ouvrier libre (sans poste) pour un bâtiment, ou null.
export function bestFreeWorker(state, buildingId) {
  const free = availableWorkers(state).filter((c) => !workerBuilding(state, c.id));
  return free.sort((x, y) => workerBonus(state, y.id, buildingId).totalPct - workerBonus(state, x.id, buildingId).totalPct)[0] ?? null;
}
export function dismissDeparted(state, buildingId) {
  const b = bastionOf(state);
  if (b?.departed) delete b.departed[buildingId];
}

// ---------------------------------------------------------------- v10.39 : qui va dans quel bâtiment (lecture des règles)
// Rien ici ne change une règle : ces fonctions disent au joueur ce que les règles ci-dessus font déjà.
// Bâtiments que l'ouvrier fait tourner : sans lui, production (commandes, recherches, éclats, grimoires, essences) à
// 50 % (WORKER_RULES.idlePct). Pour les autres, l'effet marche sans ouvrier : il ne sert qu'à faire avancer un chantier.
export const WORKER_DRIVEN = ['forge', 'library', 'mine', 'training', 'menagerie'];
export const workerDriven = (id) => WORKER_DRIVEN.includes(id);
// Nom court d'un bâtiment : une seule source (data/bastion.js, champ `short`) pour la carte, les portraits et les listes.
export const shortBuildingName = (id) => { const d = buildingDef(id); return d?.short ?? d?.name ?? ''; };
// Bâtiments d'un métier (le +20 %), dans l'ordre d'arrivée.
export const buildingsOfTrade = (trade) => BUILDINGS.filter((d) => d.trade === trade);
export const slotsFull = (state) => workersPlaced(state) >= workerSlots(state);
// Ce qu'un bâtiment perd sans ouvrier : { production, build, any }.
export function workerNeed(state, id) {
  const production = workerDriven(id);
  const build = Boolean(bastionOf(state)?.buildings?.[id]?.build);
  return { production, build, any: production || build };
}
// Ce que perd un bâtiment si son ouvrier part, en clair.
export function workerLossText(state, id) {
  const n = workerNeed(state, id);
  if (n.production && n.build) return 'production à 50 % et chantier arrêté';
  if (n.production) return 'production à 50 %';
  if (n.build) return 'chantier arrêté';
  return 'rien ne s\'arrête : son effet continue';
}
// Prochaine place d'ouvrier : « Bastion niveau 8 », « Âge V »… ou null (aucune).
export function nextWorkerSlot(state) {
  const lv = bastionLevel(state);
  const at = WORKER_RULES.slotsAt.find((x) => x > lv);
  if (at !== undefined) return `Bastion niveau ${at}`;
  const nx = nextAge(state);
  return nx ? `Âge ${nx.roman}` : null;
}
// Bâtiments ouverts qui ont un ouvrier (hors Expéditions).
const openBuildings = (state) => BUILDINGS.filter((d) => !d.existing && buildingAccess(state, d.id).available).map((d) => d.id);
// État d'un compagnon pour la fiche d'un bâtiment :
//  'here' (y travaille), 'free' (libre, posable), 'noroom' (libre, mais toutes les places sont prises),
//  'away' (travaille ailleurs : posable, il change de poste), 'team' / 'expedition' (non posable).
export function workerStatus(state, companionId, buildingId) {
  if (inTeam(state, companionId)) return 'team';
  if (away(state, companionId)) return 'expedition';
  const at = workerBuilding(state, companionId);
  if (at === buildingId) return 'here';
  if (at) return 'away';
  return !workerOf(state, buildingId) && slotsFull(state) ? 'noroom' : 'free';
}
// Portraits de la fiche d'un bâtiment, dans l'ordre : celui qui y travaille, les libres (par bonus ici), ceux qui
// travaillent ailleurs (par bonus ici), puis l'équipe et l'expédition. Places pleines : les « ailleurs » (seuls posables)
// passent avant les libres « Pas de place ». [{ c, status, at, bonus }]
export function workerChoices(state, buildingId) {
  const full = !workerOf(state, buildingId) && slotsFull(state);
  const rank = { here: 0, free: 1, noroom: full ? 3 : 1, away: 2, team: 4, expedition: 4 };
  return UNITS.filter((c) => c.kind === 'ally' && state.companions?.owned?.[c.id] && !state.companions.owned[c.id].trial)
    .map((c) => ({ c, status: workerStatus(state, c.id, buildingId), at: workerBuilding(state, c.id), bonus: workerBonus(state, c.id, buildingId) }))
    .sort((x, y) => rank[x.status] - rank[y.status] || y.bonus.totalPct - x.bonus.totalPct || x.c.name.localeCompare(y.c.name));
}
// « Remplacer qui ? » : les ouvriers posés dans les autres bâtiments, d'abord ceux dont le départ ne coûte rien
// (effet qui marche sans ouvrier, pas de chantier), puis chantier arrêté, puis production à 50 %. [{ building, companionId, loss, bonus }]
export function swapCandidates(state, buildingId) {
  const cost = (n) => (n.production ? 2 : 0) + (n.build ? 1 : 0);
  return openBuildings(state).filter((id) => id !== buildingId && workerOf(state, id))
    .map((id) => ({ building: id, companionId: workerOf(state, id), need: workerNeed(state, id), loss: workerLossText(state, id), bonus: workerBonus(state, workerOf(state, id), id).totalPct }))
    .sort((x, y) => cost(x.need) - cost(y.need) || x.bonus - y.bonus);
}
// « Réorganiser au mieux » : le meilleur placement des compagnons qui peuvent travailler (jamais l'équipe ni l'expédition).
// D'abord les bâtiments que l'ouvrier fait tourner et ceux qui ont un chantier en cours, chacun avec le meilleur bonus,
// puis les autres tant qu'il reste des places. À bonus égal, l'ouvrier en place reste. Ne change rien : renvoie
// { before, after, changes: [{ building, from, to, fromPct, toPct }] } (voir applyWorkerPlan).
export function bestWorkerPlan(state) {
  const open = openBuildings(state);
  const before = Object.fromEntries(open.map((id) => [id, workerOf(state, id)]));
  const after = Object.fromEntries(open.map((id) => [id, null]));
  const pool = new Set(availableWorkers(state).map((c) => c.id));
  const slots = workerSlots(state);
  let used = 0;
  const fill = (ids) => {
    const left = new Set(ids);
    while (used < slots && left.size && pool.size) {
      let best = null;
      for (const id of left) {
        for (const cid of pool) {
          const v = workerBonus(state, cid, id).totalPct + (before[id] === cid ? 0.5 : 0);
          if (!best || v > best.v) best = { id, cid, v };
        }
      }
      after[best.id] = best.cid; left.delete(best.id); pool.delete(best.cid); used += 1;
    }
  };
  const first = open.filter((id) => workerNeed(state, id).any);
  fill(first);
  fill(open.filter((id) => !first.includes(id)));
  const pct = (cid, id) => (cid ? workerBonus(state, cid, id).totalPct : null);
  const changes = open.filter((id) => before[id] !== after[id])
    .map((id) => ({ building: id, from: before[id], to: after[id], fromPct: pct(before[id], id), toPct: pct(after[id], id) }));
  return { before, after, changes };
}
// Applique un plan de bestWorkerPlan (après confirmation du joueur). Renvoie le nombre de bâtiments changés.
export function applyWorkerPlan(state, plan, now = Date.now()) {
  const b = bastionOf(state);
  if (!b || !plan?.after) return 0;
  advance(state, now);
  const ids = Object.keys(plan.after).filter((id) => b.buildings[id] && buildingAccess(state, id).available && !buildingDef(id)?.existing);
  const next = ids.map((id) => [id, plan.after[id] && canWork(state, plan.after[id]) ? plan.after[id] : null]);
  const kept = new Set();
  let n = 0;
  for (const [id] of next) b.buildings[id].worker = null;
  for (const [id, cid] of next) {
    if (!cid || kept.has(cid) || kept.size >= workerSlots(state)) continue;
    b.buildings[id].worker = cid; kept.add(cid);
    if (b.departed) delete b.departed[id];
  }
  for (const id of ids) if ((plan.before?.[id] ?? null) !== b.buildings[id].worker) n += 1;
  return n;
}

// Texte de l'avertissement (toast) quand un ouvrier quitte son poste.
export function workerNoticeText(notice) {
  const c = unit(notice.companionId);
  const def = buildingDef(notice.building);
  const where = notice.why === 'expedition' ? 'part en expédition' : notice.why === 'team' ? 'rejoint l\'équipe' : 'n\'est plus disponible';
  if (notice.replacedBy) return `${c?.name ?? 'Ton ouvrier'} ${where} et quitte ${def?.the ?? 'son bâtiment'} : ${unit(notice.replacedBy)?.name ?? 'un autre ouvrier'} le remplace`; // v10.19 (1)
  return `${c?.name ?? 'Ton ouvrier'} ${where} et quitte ${def?.the ?? 'son bâtiment'}${notice.paused ? ' : le chantier est en pause' : ' : production à 50 %'}`;
}
export function takeNotices(state) {
  const b = bastionOf(state);
  if (!b?.notices?.length) return [];
  const out = b.notices;
  b.notices = [];
  return out;
}

// ---------------------------------------------------------------- chantiers

// Temps réel restant d'un travail (ms) à la vitesse actuelle ; Infinity s'il est en pause.
const remaining = (job, factor) => (factor > 0 ? job.left / factor : Infinity);
export function buildRemaining(state, id) {
  const job = bastionOf(state)?.buildings?.[id]?.build;
  return job ? remaining(job, buildFactor(state, id)) : null;
}

// ---------------------------------------------------------------- production (Mine, Camp d'entraînement)

// v10.8 : la Ménagerie (Âge II) produit des essences de maîtrise.
const MENAGERIE_RULE = { basePerHour: 0, perLevel: 0.08, capHours: [12, 12] };
const PRODUCERS = { mine: { rule: MINE, resource: 'shards' }, training: { rule: TRAINING, resource: 'grimoire' }, menagerie: { rule: MENAGERIE_RULE, resource: 'mastery' } };
const capHours = (rule, level) => rule.capHours[0] + ((rule.capHours[1] - rule.capHours[0]) * (Math.max(1, level) - 1)) / (BASTION_MAX_LEVEL - 1);
// Production d'un bâtiment à un niveau donné : { perHour (sans ouvrier ni bonus), cap, capHours, resource } ou null.
export function productionOf(state, id, level = buildingLevel(state, id)) {
  const p = PRODUCERS[id];
  if (!p || level < 1) return null;
  const boost = id === 'mine' ? 1 + (researchEffects(state).minePct ?? 0) / 100 : id === 'menagerie' ? 1 + (researchEffects(state).essencePct ?? 0) / 100 : 1;
  const perHour = (p.rule.basePerHour + p.rule.perLevel * level) * boost;
  const hours = capHours(p.rule, level);
  return { perHour, capHours: hours, cap: Math.max(1, Math.floor(perHour * hours)), resource: p.resource };
}
export const stockOf = (state, id) => Math.max(0, bastionOf(state)?.stock?.[id] ?? 0);

// Récupère le stock d'un bâtiment (unités entières). Renvoie { resource, amount } ou null.
export function collectStock(state, id, now = Date.now()) {
  const b = bastionOf(state);
  const prod = productionOf(state, id);
  if (!b || !prod) return null;
  advance(state, now);
  const amount = Math.floor(b.stock[id] ?? 0);
  if (amount < 1) return null;
  b.stock[id] -= amount;
  state.materials[prod.resource] = (state.materials[prod.resource] ?? 0) + amount;
  return { resource: prod.resource, amount };
}

// ---------------------------------------------------------------- recherches (Bibliothèque)

export const researchDef = (id) => RESEARCH.find((r) => r.id === id) ?? null;
export const researchLevel = (state, id) => {
  const def = researchDef(id);
  return def ? Math.max(0, Math.min(def.max, Math.floor(bastionOf(state)?.research?.levels?.[id] ?? 0))) : 0;
};
const WONDER_PCT = 5;
export const branchOf = (branch, tier = 1) => RESEARCH.filter((r) => r.branch === branch && (r.tier ?? 1) === tier && !r.keystone); // v10.8 : par palier

// Effets cumulés de toutes les recherches : { damagePct, maxHpPct, goldPct, critChance, … }.
export function researchEffects(state) {
  const levels = state?.bastion?.research?.levels;
  const out = {};
  if (!levels) return out;
  for (const r of RESEARCH) {
    const lv = Math.max(0, Math.min(r.max, Math.floor(levels[r.id] ?? 0)));
    if (!lv) continue;
    for (const [k, v] of Object.entries(r.effect)) out[k] = Math.round(((out[k] ?? 0) + v * lv) * 100) / 100;
  }
  return out;
}
// Part des recherches lue par les statistiques du héros (core/bonuses.js, source « Recherches »).
const HERO_KEYS = ['damagePct', 'maxHpPct', 'critChance', 'armor', 'regenPct', 'goldPct', 'xpPct'];
// v10.8 : la Merveille de saison ajoute or et expérience ; les recherches « Trésor » donnent +2 % d'or par niveau.
export function researchBonuses(state) {
  const all = { ...researchEffects(state) };
  all.goldPct = (all.goldPct ?? 0) + (all.goldMult ?? 0) + (WONDER_PCT * buildingLevel(state, 'wonder'));
  all.xpPct = (all.xpPct ?? 0) + (WONDER_PCT * buildingLevel(state, 'wonder'));
  return Object.fromEntries(HERO_KEYS.filter((k) => all[k]).map((k) => [k, all[k]]));
}
// Total au niveau maximal (affichage et tests des plafonds).
export function researchCaps() { // palier I (les paliers II à V sont multiplicatifs, à part)
  const out = {};
  for (const r of RESEARCH.filter((x) => !x.tier)) for (const [k, v] of Object.entries(r.effect)) out[k] = Math.round(((out[k] ?? 0) + v * r.max) * 100) / 100;
  return out;
}

export function researchSlots(state) {
  const lv = buildingLevel(state, 'library');
  return lv < 1 ? 0 : Math.max(lv >= LIBRARY.secondSlotLevel ? 2 : 1, RESEARCH_SLOTS_AT_AGE[bastionAge(state)] ?? (bastionAge(state) > 4 ? 4 : 0)); // v10.8 : 3e place à l'âge III, 4e à l'âge IV
}

// État d'une recherche pour l'écran : { def, level, active, unlocked, lockedBy, maxed }.
export function researchStatus(state, id) {
  const def = researchDef(id);
  const tier = def.tier ?? 1;
  const list = branchOf(def.branch, tier);
  const prev = def.keystone ? null : list[list.indexOf(def) - 1];
  const ageOk = tier <= 1 || bastionAge(state) >= tier; // v10.8 : le palier N s'ouvre avec l'âge N
  const unlocked = ageOk && (!prev || researchLevel(state, prev.id) >= Math.min(RESEARCH_UNLOCK_LEVEL, prev.max));
  const active = (bastionOf(state)?.research?.active ?? []).find((a) => a.id === id) ?? null;
  return { def, level: researchLevel(state, id), active, unlocked, lockedBy: unlocked ? null : ageOk ? prev : null, ageLock: ageOk ? null : ageDef(tier), /* v10.8 : verrouillé par l'âge */ maxed: researchLevel(state, id) >= def.max };
}

export function researchRemaining(state, id) {
  const job = (bastionOf(state)?.research?.active ?? []).find((a) => a.id === id);
  return job ? remaining(job, productionFactor(state, 'library')) : null;
}

// ---------------------------------------------------------------- commandes du forgeron

export const orderTier = (id) => ORDER_TIERS.find((t) => t.id === id) ?? null;
export const orderSlots = (state) => forgePerks(state).orderSlots;
export function orderTierOpen(state, tierId) {
  const t = orderTier(tierId);
  return Boolean(t) && forgeLevel(state) >= (t.forgeLevel ?? 1);
}
// Chances de rareté du résultat, en % : [{ rarity, pct }].
export function orderChances(tierId) {
  const t = orderTier(tierId);
  const total = Object.values(t?.weights ?? {}).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(t?.weights ?? {}).map(([rarity, w]) => ({ rarity, pct: Math.round((w / total) * 100) }));
}
export function ordersInProgress(state) {
  return (bastionOf(state)?.orders ?? []).filter((o) => !o.ready);
}
export function ordersReady(state) {
  return (bastionOf(state)?.orders ?? []).filter((o) => o.ready);
}

export function orderRemaining(state, order) {
  return order && !order.ready ? remaining(order, productionFactor(state, 'forge')) : null;
}
export const orderLabel = (order) => `${SLOTS[order.slot] ?? 'Objet'} ${order.item ? RARITIES.find((r) => r.id === order.item.rarity)?.label ?? '' : orderTier(order.tier)?.label ?? ''}`.trim();

// ---------------------------------------------------------------- Comptoir

const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function tradeLeft(state, now = Date.now()) {
  const b = bastionOf(state);
  const lv = buildingLevel(state, 'trade');
  if (!b || lv < 1) return 0;
  const max = TRADE_POST.perDay.base + TRADE_POST.perDay.perLevel * lv;
  return Math.max(0, max - (b.trade?.day === dayKey(now) ? b.trade.used ?? 0 : 0));
}
// Taux d'un échange au niveau du Comptoir : { give, get, giveAmount, getAmount }. Acheter coûte moins cher, vendre rapporte plus.
export function tradeOffer(state, offerId, level = buildingLevel(state, 'trade')) {
  const o = TRADE_POST.offers.find((x) => x.id === offerId);
  if (!o) return null;
  const k = (TRADE_POST.ratePctPerLevel / 100) * Math.max(0, level - 1);
  return o.sell
    ? { ...o, giveAmount: 1, getAmount: Math.round(o.price * (1 + k)) }
    : { ...o, giveAmount: Math.max(1, Math.round(o.price * (1 - k))), getAmount: 1 };
}
export function trade(state, offerId, now = Date.now()) {
  const b = bastionOf(state);
  const o = tradeOffer(state, offerId);
  if (!b || !o || tradeLeft(state, now) < 1 || (state.materials?.[o.give] ?? 0) < o.giveAmount) return null;
  if (b.trade?.day !== dayKey(now)) b.trade = { day: dayKey(now), used: 0 };
  b.trade.used += 1;
  state.materials[o.give] -= o.giveAmount;
  state.materials[o.get] = (state.materials[o.get] ?? 0) + o.getAmount;
  return o;
}

// ---------------------------------------------------------------- le temps passe

// Garde un rappel pour le retour du joueur (Carnet, Sceau) : { kind, ref, text }.
export function pushNews(state, kind, ref, text, now = Date.now()) {
  const b = bastionOf(state);
  if (b) b.news = [...(b.news ?? []), { kind, ref, text, at: now, seal: 0, book: false }].slice(-12);
}

// Avance tout le Bastion jusqu'à `now` : production, chantiers, recherches, commandes. Renvoie les événements
// { type: 'build' | 'research', ref, text, away } — `away` : le joueur n'était pas là (plus d'une minute, ou fenêtre
// masquée) : l'événement devient un rappel (Carnet, Sceau) au lieu d'un simple message. Une commande arrivée au bout
// est seulement marquée (`left` à 0, `away` gardé) : core/bastion.js forge l'objet et le livre (`settle`).
export function advance(state, now = Date.now(), { away: forcedAway = false } = {}) {
  const b = bastionOf(state);
  if (!b) return [];
  const dt = Number.isFinite(now - b.at) ? Math.max(0, now - b.at) : 0; // horloge reculée : rien n'avance
  b.at = now;
  if (!(dt > 0)) return [];
  const wasAway = forcedAway || dt >= BASTION_AWAY_MS;
  const events = [];
  const say = (kind, ref, text) => {
    events.push({ type: kind, ref, text, away: wasAway });
    if (wasAway) pushNews(state, kind, ref, text, now);
  };
  // v10.19 (1) : 1 XP par minute de travail pour chaque ouvrier en place. v10.31 (O) : CAUSE DU « TOUS NIVEAU 10 » : le
  // temps d'absence comptait au même taux (24 h de plafond hors ligne = 1440 XP, alors que le niveau 10 n'en demande que
  // 550) : une seule nuit hors ligne montait tous les ouvriers en place au maximum. Désormais, hors ligne : 1 XP pour
  // 4 minutes (WORKER_RULES.awayXpShare) et au plus 8 h comptées (WORKER_RULES.awayXpHours) = 120 XP par absence ;
  // le niveau 10 demande donc de vrais jours de travail.
  const xpMinutes = wasAway
    ? (Math.min(dt, WORKER_RULES.awayXpHours * HOUR) / MINUTE) * WORKER_RULES.awayXpShare
    : dt / MINUTE;
  const workers = Object.values(b.buildings).map((s) => s.worker).filter(Boolean);
  // Production d'abord (au niveau d'avant les chantiers finis pendant l'absence).
  for (const id of Object.keys(PRODUCERS)) {
    const prod = productionOf(state, id);
    if (!prod) continue;
    b.stock[id] = Math.min(prod.cap, Math.max(0, b.stock[id] ?? 0) + (prod.perHour * productionFactor(state, id) * dt) / HOUR);
  }
  for (const [id, slot] of Object.entries(b.buildings)) {
    if (!slot.build) continue;
    slot.build.left -= dt * buildFactor(state, id);
    if (slot.build.left > 0) continue;
    slot.level = Math.min(BASTION_MAX_LEVEL, slot.level + 1);
    slot.build = null;
    say('build', id, `${buildingDef(id).name} niveau ${slot.level}`);
  }
  const lib = productionFactor(state, 'library');
  for (const job of [...b.research.active]) {
    job.left -= dt * lib;
    if (job.left > 0) continue;
    const def = researchDef(job.id);
    b.research.levels[job.id] = Math.min(def.max, researchLevel(state, job.id) + 1);
    b.research.active = b.research.active.filter((a) => a !== job);
    say('research', job.id, `${def.name} niveau ${b.research.levels[job.id]}`);
  }
  const forge = productionFactor(state, 'forge');
  for (const order of b.orders) {
    if (order.ready || order.left <= 0) continue;
    order.left -= dt * forge;
    if (order.left <= 0) { order.left = 0; order.away = wasAway; }
  }
  for (const id of workers) addWorkerXp(state, id, xpMinutes);
  return events;
}

// Bâtiments arrivés dont la carte de déblocage n'a pas encore été montrée (une à la fois, dans l'ordre).
export function nextBuildingCard(state) {
  const b = bastionOf(state);
  if (!b) return null;
  const def = BUILDINGS.find((x) => !x.existing && buildingAccess(state, x.id).available && !(b.cards ?? []).includes(x.id));
  return def ?? null;
}
export function markBuildingCard(state, id) {
  const b = bastionOf(state);
  if (b && !(b.cards ?? []).includes(id)) b.cards = [...(b.cards ?? []), id];
}

// ---------------------------------------------------------------- rappels : chacun dit la chose UNE seule fois

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

// Carnet : « Le Bastion a fini 2 chantiers » (chantiers et recherches finis, commandes prêtes), ou null.
export function bastionDaybookLine(state) {
  const list = (bastionOf(state)?.news ?? []).filter((n) => !n.book);
  if (!list.length) return null;
  const works = list.filter((n) => n.kind !== 'order').length;
  const orders = list.length - works;
  if (works && orders) return `Le Bastion a fini ${plural(works, 'chantier')} et ${plural(orders, 'commande')}`;
  return works ? `Le Bastion a fini ${plural(works, 'chantier')}` : `Le Bastion a fini ${plural(orders, 'commande')}`;
}

// Sceau, une fois par retour : « Commande prête : Arme Épique » (commande d'abord, puis chantier, puis recherche).
// Renvoie la consigne { id: 'bastion', text, action, value, why } ou null. Tant que l'interface ne l'a pas montrée
// (bastionSealShown), elle reste proposée ; une fois montrée, elle s'efface d'elle-même après BASTION_SEAL_MS.
export function bastionSeal(state, now = Date.now()) {
  const list = (bastionOf(state)?.news ?? []).filter((n) => n.seal === 0 || n.seal > now);
  if (!list.length) return null;
  const pick = list.find((n) => n.kind === 'order') ?? list.find((n) => n.kind === 'build') ?? list[0];
  const head = pick.kind === 'order' ? 'Commande prête' : pick.kind === 'build' ? 'Chantier terminé' : 'Recherche terminée';
  const more = list.length - 1;
  return {
    id: 'bastion', text: `${head} : ${pick.text}`, action: 'bastion-open',
    value: pick.kind === 'order' ? 'forge' : pick.kind === 'research' ? 'research' : pick.ref,
    why: more > 1 ? `Et ${more} autres nouvelles du Bastion` : more === 1 ? 'Et 1 autre nouvelle du Bastion' : pick.kind === 'order' ? 'Ton objet t\'attend dans le coffre de butin' : 'Le Bastion a travaillé pendant ton absence',
  };
}
// L'interface vient de montrer la consigne du Bastion : toutes les nouvelles du moment sont dites (une fois par retour).
export function bastionSealShown(state, now = Date.now()) {
  for (const n of bastionOf(state)?.news ?? []) if (n.seal === 0) n.seal = now + BASTION_SEAL_MS;
  prune(state, now);
}
// Le joueur a vu : `channel` 'book' (Carnet lu), 'seal' (Sceau touché) ou rien (écran du Bastion ouvert : tout est dit).
export function ackBastionNews(state, channel = null, now = Date.now()) {
  for (const n of bastionOf(state)?.news ?? []) {
    if (channel !== 'seal') n.book = true;
    if (channel !== 'book') n.seal = 1;
  }
  prune(state, now);
}
function prune(state, now) {
  const b = bastionOf(state);
  if (b) b.news = (b.news ?? []).filter((n) => !(n.book && n.seal !== 0 && n.seal <= now));
}

// Notification du téléphone (core/notify-plan.js) : quand tous les travaux en cours seront finis. { at, title, body } ou null.
export function bastionNotification(state, now = Date.now()) {
  const b = bastionOf(state);
  if (!b) return null;
  const ends = [];
  for (const id of Object.keys(b.buildings)) { const r = buildRemaining(state, id); if (r !== null && Number.isFinite(r)) ends.push(r); }
  for (const job of b.research.active) { const r = researchRemaining(state, job.id); if (Number.isFinite(r)) ends.push(r); }
  const orders = ordersInProgress(state);
  for (const o of orders) { const r = orderRemaining(state, o); if (Number.isFinite(r)) ends.push(r); }
  if (!ends.length) return null;
  return { at: Math.round(now + Math.max(...ends)), title: 'Le Bastion a fini', body: orders.length ? `Commande prête : ${orderLabel(orders[0])}` : 'Tes chantiers et recherches sont terminés.' };
}

// Raccourcis lus par la Forge et l'écran d'Équipement : commandes en cours / places de commande ; recherches en
// cours / places ; ouvriers posés / places. Liste vide si le Bastion n'est pas ouvert.
export function bastionShortcuts(state, now = Date.now()) { // eslint-disable-line no-unused-vars
  const b = bastionOf(state);
  if (!b) return [];
  const slots = researchSlots(state);
  return [
    { id: 'forge', label: 'Forge du forgeron', busy: ordersInProgress(state).length, total: orderSlots(state), ready: ordersReady(state).length },
    { id: 'research', label: 'Recherches', busy: b.research.active.length, total: slots, ready: 0, locked: slots < 1 },
    { id: 'workers', label: 'Ouvriers', busy: workersPlaced(state), total: workerSlots(state), ready: 0 },
  ];
}

// ---------------------------------------------------------------- sauvegarde

const num = (v, min = 0, max = Infinity) => (Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min);
const cleanJob = (raw, maxMs) => {
  if (!raw || typeof raw !== 'object' || !Number.isFinite(raw.left) || !Number.isFinite(raw.total) || raw.total <= 0) return null;
  const total = num(raw.total, 1, maxMs);
  return { left: num(raw.left, 0, total), total };
};

// Répare `state.bastion` (sauvegarde abîmée ou ancienne) : niveaux bornés, ouvriers possédés et libres, travaux valides,
// stocks plafonnés. Une sauvegarde sans Bastion mais déjà à l'étape 40 : le Bastion s'ouvre (Forge niveau 1 offerte).
export function sanitizeBastion(raw, state, now = Date.now(), isItem = () => true, cleanItem = (i) => i) {
  if (!bastionOpen(state)) return null;
  const out = emptyBastion(now);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  out.openedAt = num(raw.openedAt, 0, now) || now;
  out.at = Number.isFinite(raw.at) && raw.at > 0 ? Math.min(raw.at, now) : now;
  const seen = new Set();
  for (const def of LEVELED) {
    const r = raw.buildings?.[def.id];
    const slot = out.buildings[def.id];
    if (!r || typeof r !== 'object') continue;
    slot.level = Math.floor(num(r.level, def.startLevel ?? 0, ageCapForStage(state))); // v10.8 : plafond de l'âge atteint
    if (typeof r.worker === 'string' && !seen.has(r.worker)) { slot.worker = r.worker; seen.add(r.worker); }
    const j = slot.level < ageCapForStage(state) ? cleanJob(r.build, (ageCapForStage(state) > 10 ? 48 : 8) * HOUR) : null;
    if (j) slot.build = { ...j, level: slot.level + 1 };
  }
  state.bastion = out; // les règles ci-dessous lisent l'état en cours de réparation
  for (const [id, slot] of Object.entries(out.buildings)) {
    if (slot.worker && (!canWork(state, slot.worker) || !buildingAccess(state, id).available)) slot.worker = null;
    if (slot.level < 1 && !buildingAccess(state, id).available) slot.build = null;
  }
  while (workersPlaced(state) > workerSlots(state)) Object.values(out.buildings).reverse().find((s) => s.worker).worker = null;
  for (const r of RESEARCH) {
    const lv = Math.floor(num(raw.research?.levels?.[r.id], 0, r.max));
    if (lv) out.research.levels[r.id] = lv;
  }
  const actives = new Set();
  for (const a of Array.isArray(raw.research?.active) ? raw.research.active : []) {
    const def = researchDef(a?.id);
    const j = cleanJob(a, RESEARCH_STEPS.maxMinutes * MINUTE);
    if (!def || !j || actives.has(def.id) || researchLevel(state, def.id) >= def.max || out.research.active.length >= Math.max(1, researchSlots(state))) continue;
    actives.add(def.id);
    out.research.active.push({ id: def.id, ...j, level: researchLevel(state, def.id) + 1 });
  }
  if (researchSlots(state) < 1) out.research.active = [];
  let nextOrder = 1;
  for (const o of Array.isArray(raw.orders) ? raw.orders : []) {
    const t = orderTier(o?.tier);
    if (!t || !SLOTS[o.slot] || out.orders.length >= 3) continue;
    const id = Number.isInteger(o.id) && o.id > 0 ? o.id : nextOrder;
    nextOrder = Math.max(nextOrder, id + 1);
    if (o.ready && o.item && isItem(o.item)) { out.orders.push({ id, slot: o.slot, tier: t.id, left: 0, total: t.hours * HOUR, ready: true, item: cleanItem(o.item) }); continue; }
    const j = cleanJob(o, 8 * HOUR);
    if (j) out.orders.push({ id, slot: o.slot, tier: t.id, ...j, ready: false, item: null });
  }
  out.nextOrder = Math.max(nextOrder, Number.isInteger(raw.nextOrder) && raw.nextOrder > 0 ? raw.nextOrder : 1);
  for (const id of Object.keys(PRODUCERS)) out.stock[id] = num(raw.stock?.[id], 0, productionOf(state, id)?.cap ?? 0);
  if (raw.trade && typeof raw.trade.day === 'string') out.trade = { day: raw.trade.day.slice(0, 12), used: Math.floor(num(raw.trade.used, 0, 99)) };
  out.news = (Array.isArray(raw.news) ? raw.news : []).filter((n) => n && ['build', 'research', 'order'].includes(n.kind) && typeof n.text === 'string')
    .slice(-12).map((n) => ({ kind: n.kind, ref: n.ref ?? null, text: n.text.slice(0, 80), at: num(n.at, 0, now), seal: num(n.seal, 0), book: Boolean(n.book) }));
  out.cards = (Array.isArray(raw.cards) ? raw.cards : []).filter((id) => buildingDef(id)).slice(0, BUILDINGS.length);
  // v10.19 (1) : XP d'ouvrier (migration : absente = niveau 1), départs signalés, remplacement automatique (oui par défaut).
  const xpCap = WORKER_RULES.levelXp[WORKER_RULES.levelXp.length - 1];
  out.xpv = 2;
  for (const [id, w] of Object.entries(raw.workers && typeof raw.workers === 'object' ? raw.workers : {})) {
    if (!unit(id) || !state.companions?.owned?.[id]) continue;
    // v10.31 (O) : sauvegarde d'avant la correction (pas de `xpv`). Le travail en jeu comptait déjà 1 XP/min (juste) ;
    // seule l'XP hors ligne était gonflée (jusqu'à 24 h d'un coup). On ne touche donc PAS à l'XP gagnée en jeu : le
    // maximum légitime d'un ouvrier est le temps de jeu cumulé (`playSeconds`, en minutes). On ne retire que ce qui
    // dépasse ce maximum (le bonus hors ligne injuste). Un joueur qui a vraiment travaillé ne perd rien. Une seule fois.
    const stored = num(w?.workerXp, 0, xpCap);
    const legit = stored; // v10.32 (F) : on ne retire plus rien — un ouvrier déjà niveau 10 garde son niveau.
    const workerXp = Math.floor(legit * 1000) / 1000;
    if (workerXp > 0) out.workers[id] = { workerXp, workerLevel: workerLevelFor(workerXp) };
  }
  for (const [id, d] of Object.entries(raw.departed && typeof raw.departed === 'object' ? raw.departed : {})) {
    if (buildingDef(id) && !out.buildings[id]?.worker && unit(d?.companionId)) out.departed[id] = { companionId: d.companionId, why: ['team', 'expedition', 'gone'].includes(d.why) ? d.why : 'gone' };
  }
  out.autoReplace = raw.autoReplace !== false;
  // v10.4 (6) : démarrage automatique fait (date), bulles vues, rapport « Pendant ton absence ».
  out.kicked = num(raw.kicked, 0, now);
  // v10.8 : Ménagerie, Marché noir, « Œil du destin »
  if (Number.isInteger(raw.blackMarketWeek)) out.blackMarketWeek = raw.blackMarketWeek;
  if (typeof raw.fateDay === 'string') out.fateDay = raw.fateDay.slice(0, 20);
  out.tips = [...new Set((Array.isArray(raw.tips) ? raw.tips : []).filter((id) => buildingDef(id) || id === 'research'))];
  const KINDS = ['build', 'research', 'item', 'order'];
  const list = (Array.isArray(raw.away?.list) ? raw.away.list : []).filter((x) => x && KINDS.includes(x.kind) && (typeof x.ref === 'string' || Number.isFinite(x.ref)))
    .slice(-12).map((x) => ({ kind: x.kind, ref: x.ref, ...(Number.isFinite(x.level) ? { level: Math.floor(num(x.level, 0, 99)) } : {}),
      ...(typeof x.name === 'string' ? { name: x.name.slice(0, 80) } : {}), ...(typeof x.rarity === 'string' ? { rarity: x.rarity.slice(0, 20) } : {}),
      ...(typeof x.slot === 'string' ? { slot: x.slot.slice(0, 20) } : {}), ...(typeof x.text === 'string' ? { text: x.text.slice(0, 80) } : {}) }));
  out.away = list.length ? { at: num(raw.away.at, 0, now), list } : null;
  return out;
}

export { BUILDINGS, ORDER_TIERS, RESEARCH, RESEARCH_BRANCHES, TRADES };

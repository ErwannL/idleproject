// Gains hors ligne.
// Le rythme de farm est mesuré en faisant tourner la vraie simulation de combat
// (sans rendu) sur une copie de la partie : les gains hors ligne suivent donc
// exactement les mêmes règles que le farm actif, sans simuler des heures d'animation.
import { BALANCE } from '../data/balance.js';
import { createCombat, isBossStage, levelForStage, step, zoneIndexForStage } from './combat.js'; // v9.2.0 (monde marin) : levelForStage
import { addGold } from './economy.js';
import { trackContracts } from './contracts.js';
import { UPGRADE_GUARANTEE, collectItem, isUpgrade, upgradeGuarantee } from './inventory.js';
import { canEquip } from './classes.js';
import { addXp } from './level.js';
import { generateItem, recycleValue } from './loot.js';
import { Rng } from './rng.js';
import { endWorldRun } from './banner.js';
import { researchEffects } from './bastion-base.js'; // v10.3 (10.4)
import { SMART_HUNT, offlineFarmStage, smartHuntEnabled } from './smart-hunt.js'; // v10.39 (A) : même étape que la Chasse intelligente
import { markItem } from './forge.js'; // v10.39 (B) : amélioration, gain et place dans la fusion de chaque objet

// v10.39 (B) : objets réels du retour hors ligne : 1 par tranche de 2 h comptée (au moins 1), 8 au plus ; Chasse rapide : 2.
export const OFFLINE_LOOT = { hoursPerItem: 2, maxItems: 8, quickItems: 2 };
export function offlineItemCap(countedSeconds, { quick = false } = {}) {
  if (quick) return OFFLINE_LOOT.quickItems;
  return Math.min(OFFLINE_LOOT.maxItems, Math.max(1, Math.floor(countedSeconds / (OFFLINE_LOOT.hoursPerItem * 3600))));
}

// Rythme de farm mesuré sur une copie de la partie, à l'étape `stage` (jamais un boss), pendant `seconds` s.
// v10.39 : exportée (la Chasse intelligente mesure ses étapes avec elle). → { goldPerSecond, killsPerSecond,
// dropsPerSecond, xpPerSecond, stage, died, damageShare }.
export function measureAt(state, stage, balance, seconds) {
  const clone = structuredClone(state);
  clone.autoAdvance = false; // hors ligne : on farme l'étape, sans progresser
  clone.dungeon = null; // donjon ou tour en cours : mis en pause, on mesure le farm de campagne
  clone.tower = null;
  clone.challenge = null;
  endWorldRun(clone, 'left'); // v9.1.3 (doc4 lot 6) : mode monde neutralisé (équipe d'avant l'essai, sans essai gratuit)
  clone.inventory = [];
  clone.smartHunt = null; // v10.39 : mesure brute (ni plafond de la chasse ni niveau de butin du record)
  clone.stage = stage;
  if (isBossStage(stage, balance)) clone.stage = Math.max(1, stage - 1); // jamais de boss hors ligne
  const start = clone.stage;
  const world = createCombat(clone, balance);
  world.recordEvents = false;
  const rng = new Rng(state.rngSeed ^ 0x5bd1e995);
  const dt = balance.simulation.tickSeconds;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) step(clone, world, dt, rng, balance);
  return {
    goldPerSecond: world.counters.gold / seconds,
    killsPerSecond: world.counters.kills / seconds,
    dropsPerSecond: world.counters.drops / seconds,
    xpPerSecond: world.counters.xp / seconds,
    stage: start,
    died: clone.stage < start,
    damageShare: damageShare(world.counters.damage),
  };
}

// v9.1.3 (S3) : part des dégâts directs par unité (héros, compagnons), triée, en fractions de 0 à 1. Un soutien
// (soin, bouclier, or) n'y figure pas : il ne frappe pas directement.
export function damageShare(damage = {}) {
  const total = Object.values(damage).reduce((a, b) => a + b, 0);
  if (!(total > 0)) return [];
  return Object.entries(damage).map(([id, v]) => ({ id, share: v / total })).sort((a, b) => b.share - a.share);
}

// v8.4 : on farme la meilleure étape VRAIMENT farmable (avant : l'étape actuelle, même si le héros
// n'y tuait rien — par ex. après une ascension de la Tour → « +0 » partout).
function farmRateFrom(state, start, balance, seconds) {
  let stage = start;
  let rate = measureAt(state, stage, balance, seconds);
  for (let tries = 0; tries < 8 && (rate.died || rate.killsPerSecond <= 0) && stage > 1; tries++) {
    stage = Math.max(1, Math.min(rate.stage - 1, stage - Math.max(1, Math.round(stage * 0.08 * (tries + 1)))));
    rate = measureAt(state, stage, balance, Math.min(seconds, 60)); // v8.5 : essais suivants plus courts (chargement plus rapide)
  }
  return rate;
}

// v10.39 (A, équilibrage) : le hors-ligne mesuré à l'étape de la Chasse intelligente donne bien plus de monstres et
// d'objets, mais son or, son XP, ses gemmes et l'or des objets fondus sont plafonnés à `gainCap` fois ce que le héros
// gagnait à son étape record (mesure de la 10.38, `legacySeconds` s). Sans ce plafond, la nuit au mur rapportait jusqu'à
// ×6 d'or et le compte test avançait de 2 à 3 jours trop vite (BILAN-retour.md).
export const OFFLINE_HUNT = { legacySeconds: 60, get gainCap() { return SMART_HUNT.gainCap; } }; // même plafond qu'en jeu

// → rate de measureAt + { hunt (étape de chasse utilisée), legacy (rythme à l'étape d'avant la 10.39, ou null), paused }.
export function measureFarmRate(state, balance = BALANCE, seconds = balance.offline.measureSeconds) {
  const stage = offlineFarmStage(state, balance); // v10.39 (A) : l'étape de la Chasse intelligente (sinon l'étape actuelle)
  const rate = farmRateFrom(state, stage, balance, seconds);
  const farming = state.smartHunt?.phase === 'farm';
  const hunt = smartHuntEnabled(state) && rate.stage < state.maxStage && (farming || stage < state.stage);
  const legacy = hunt ? farmRateFrom(state, farming ? state.maxStage : state.stage, balance, OFFLINE_HUNT.legacySeconds) : null;
  return { ...rate, hunt, legacy, paused: state.tower ? 'tower' : state.dungeon ? 'dungeon' : state.challenge ? 'challenge' : null };
}

// v10.3 (10.4) : plafond des gains hors ligne, en heures (la recherche « Longue veille » ajoute 1 h par niveau).
export function offlineCapHours(state, balance = BALANCE) {
  return balance.offline.capHours + (researchEffects(state).offlineHours ?? 0);
}

// fromMs / nowMs : horodatages en millisecondes (Date.now()).
// v10.39 (B) : `opts.quick` (Chasse rapide) : 2 objets réels. Le résultat donne aussi `melted` (objets fondus, = excessDrops),
// `meltedGold` (leur or, = excessGold) et `marks` : pour chaque objet de `items` (même ordre), { isUpgrade, gainPct, fusion }
// (voir markItem dans forge.js). L'or total est celui d'avant la v10.39 : le surplus fondu est compté comme si un seul
// objet était gardé (les objets en plus sont un cadeau).
export function computeOfflineRewards(state, fromMs, nowMs, rng, balance = BALANCE, opts = {}) {
  const elapsed = (nowMs - fromMs) / 1000;
  const result = {
    elapsedSeconds: 0,
    countedSeconds: 0,
    capped: false,
    clockSuspicious: false,
    gold: 0,
    gems: 0,
    kills: 0,
    items: [],
    excessDrops: 0,
    excessGold: 0,
    melted: 0,
    meltedGold: 0,
    marks: [],
    guaranteed: null,
    huntStage: null,
    xp: 0,
    stage: state.stage,
  };
  if (!Number.isFinite(elapsed) || !(fromMs > 0)) return result;
  if (elapsed < 0) return { ...result, clockSuspicious: true };

  const cap = offlineCapHours(state, balance) * 3600;
  const counted = Math.min(elapsed, cap);
  const rate = measureFarmRate(state, balance);
  const factor = counted * balance.offline.farmMultiplier;

  // v10.39 : plafond des gains à l'étape de chasse (voir OFFLINE_HUNT) ; monstres et objets réels suivent l'étape de chasse.
  const L = rate.legacy;
  const capped = (v, base) => (L ? Math.min(v, OFFLINE_HUNT.gainCap * base) : v);
  const goldPerSecond = capped(rate.goldPerSecond, L?.goldPerSecond);
  const xpPerSecond = capped(rate.xpPerSecond, L?.xpPerSecond);
  const gemKillsPerSecond = capped(rate.killsPerSecond, L?.killsPerSecond);
  const dropCount = Math.floor(rate.dropsPerSecond * factor);
  const itemCount = Math.min(dropCount, offlineItemCap(counted, opts));
  const items = [];
  // v9.1.3 (doc3, décision) : le butin hors ligne donne aussi des pièces d'ensemble du monde farmé, comme le combat.
  const setZone = zoneIndexForStage(rate.stage);
  // v10.39 (A) : mesuré à l'étape de chasse (sous le record) : les objets gardent le niveau du record, comme en combat.
  const itemLevel = levelForStage(rate.hunt ? state.maxStage : rate.stage, balance);
  const roll = () => generateItem(state, rng, { level: itemLevel, setZone, weights: balance.loot.dropRarityWeights }, balance);
  for (let i = 0; i < itemCount; i++) items.push(roll());
  // v10.39 (D) : garantie d'amélioration armée (30 min de jeu actif sans amélioration ramassée) : le Coffre du Camp compte
  // comme un boss vaincu — son dernier objet est une amélioration (même méthode, 120 essais au plus).
  let guaranteed = null;
  if (items.length && upgradeGuarantee(state).due) {
    const ok = (it) => canEquip(state, it) && isUpgrade(state, it, balance);
    let it = items.at(-1);
    for (let k = 0; k < UPGRADE_GUARANTEE.tries && !ok(it); k++) it = roll();
    if (ok(it)) { items[items.length - 1] = it; guaranteed = items.length - 1; }
  }
  const excessDrops = dropCount - itemCount;
  // v9.1.9 : surplus compté comme avant la baisse du butin (÷ dropScale) : l'or hors ligne ne baisse pas.
  // v10.39 (B) : compté comme avant la v10.39 (un seul objet gardé) : l'or total ne change pas avec les objets en plus.
  const meltCount = Math.floor(capped(rate.dropsPerSecond, L?.dropsPerSecond) * factor);
  const goldDrops = meltCount - Math.min(meltCount, balance.offline.maxItems);
  const excessGold = (goldDrops / (balance.loot.dropScale ?? 1)) * recycleValue({ rarity: 'common', level: levelForStage(L ? L.stage : rate.stage, balance) }, balance);
  const marks = items.map((item) => markItem(state, item, balance));

  return {
    ...result,
    elapsedSeconds: elapsed,
    countedSeconds: counted,
    capped: elapsed > cap,
    gold: Math.floor(goldPerSecond * factor),
    kills: Math.floor(rate.killsPerSecond * factor),
    // Étape 4 : une part des gemmes de kill aussi hors ligne (avant : aucune).
    gems: Math.floor(gemKillsPerSecond * factor * balance.gems.killChance
      * ((balance.gems.killAmount[0] + balance.gems.killAmount[1]) / 2) * (balance.offline.gemShare ?? 0)),
    xp: Math.floor(xpPerSecond * factor),
    guaranteed, // v10.39 (D) : index dans `items` de l'objet donné par la garantie d'amélioration (null : aucun)
    huntStage: rate.hunt ? rate.stage : null, // v10.39 : étape de la Chasse intelligente mesurée (null : étape habituelle)
    items,
    marks,
    excessDrops,
    excessGold,
    melted: excessDrops,
    meltedGold: excessGold,
    stage: rate.stage,
    paused: rate.paused,
  };
}

export function applyOfflineRewards(state, rewards, balance = BALANCE) {
  const before = { shards: state.materials.shards };
  const gold = addGold(state, rewards.gold + rewards.excessGold);
  state.records.kills += rewards.kills;
  if (state.times) state.times.offline += Math.max(0, rewards.elapsedSeconds ?? 0);
  state.gems += rewards.gems ?? 0;
  const levelsGained = addXp(state, rewards.xp);
  trackContracts(state, 'kills', rewards.kills);
  trackContracts(state, 'gold', gold);
  let autoRecycledGold = 0;
  let autoRecycledCount = 0;
  let baggedCount = 0; // v9.7.1 : objets laissés dans le sac de butin (à trier au retour)
  for (const item of rewards.items) {
    const result = collectItem(state, item, balance);
    if (result.bagged) baggedCount += 1;
    if (result.recycled) { // v9.1.3 : un objet rangé au coffre ou au Musée n'est pas « recyclé »
      autoRecycledGold += result.recycledGold;
      autoRecycledCount += 1;
    }
  }
  state.records.itemsFound += rewards.excessDrops;
  const materials = { shards: state.materials.shards - before.shards };
  return { ...rewards, totalGold: gold + autoRecycledGold, autoRecycledGold, autoRecycledCount, baggedCount, levelsGained, materials };
}

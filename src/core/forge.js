// Forge : fabrication ciblée (choix de l'emplacement), relance des effets spéciaux,
// amélioration et fusion.
import { BALANCE } from '../data/balance.js';
import { ACCESSORY_SLOTS, AFFIXES, ITEM_BASES, RARITIES, heroSlot } from '../data/items.js';
import { levelForStage, referenceKillGold } from './combat.js'; // v9.2.0 (monde marin) : niveau des étapes
import { addToInventory, isUpgrade, keptByAffix, recycleRules } from './inventory.js';
import { generateItem, itemBase, itemPower, makeItem, rarityIndex, refreshItemStats, rerollAffixes } from './loot.js';
import { trackMissions } from './missions.js';
import { CLASS_WEAPON_DROP } from '../data/classes.js';
import { activeClass, canEquip, classWeaponBases, weaponClass } from './classes.js';
import { usefulSetPiece } from './sets.js';
import { forgePerks } from './bastion-base.js'; // v10.3 (10.5) : la Forge du forgeron améliore les chiffres de la Forge
import { computeHeroStats } from './stats.js'; // v10.3 (8) : Puissance avant → après d'un renforcement
import { smartHuntRetryNow } from './smart-hunt.js'; // v10.39 (A) : un renfort relance tout de suite l'essai du record

// tier 'rare' : Rare ou mieux (or + éclats) ; 'epic' : Épique ou mieux (or + plus d'éclats ; v9.1.3 : plus d'essences).
export function craftCost(state, balance = BALANCE, tier = 'rare') {
  const f = balance.forge;
  const kill = referenceKillGold(levelForStage(state.maxStage, balance), balance);
  if (tier === 'epic') return { gold: Math.floor(f.epicCraft.goldKills * kill), shards: f.epicCraft.shards };
  return { gold: Math.floor(f.craftGoldKills * kill), shards: f.craftShards };
}

export function craftItem(state, slot, rng, balance = BALANCE, tier = 'rare') {
  const cost = craftCost(state, balance, tier);
  if (state.gold < cost.gold || state.materials.shards < cost.shards) return null;
  if (state.inventory.length >= balance.loot.inventorySize) return null;
  state.gold -= cost.gold;
  state.materials.shards -= cost.shards;
  const minRarity = tier === 'epic' ? 'epic' : balance.forge.craftMinRarity;
  const item = generateItem(state, rng, { level: levelForStage(state.maxStage, balance), minRarity, slot }, balance);
  addToInventory(state, item, balance);
  trackMissions(state, 'upgrades', 1);
  return item;
}

// v9.1.3 (doc3 lot 1, point 10) : la Forge voit aussi le coffre.
const findItem = (state, id) => [...state.inventory, ...Object.values(state.equipment), ...(state.stash ?? [])].find((i) => i?.id === id);

export function canReforge(item) {
  return Boolean(item) && rarityIndex(item.rarity) >= 1 && !itemBase(item.baseId).signature;
}

// v10.8 (4, 5) : coût d'une relance d'effet — −3 % par niveau de l'Atelier d'enchantement et par niveau d'« Alchimie »
// (au plus −60 %) ; gratuite une fois par jour avec le nœud clé « Œil du destin ».
export function reforgeCost(state, balance = BALANCE) {
  const lv = state?.bastion?.research?.levels ?? {};
  if (lv.key_fate && state.bastion.fateDay !== new Date().toDateString()) return 0;
  const alchemy = Object.entries(lv).filter(([k]) => k.startsWith('alchemy')).reduce((t, [, v]) => t + 3 * v, 0);
  const pct = Math.min(60, 3 * (state?.bastion?.buildings?.enchant?.level ?? 0) + alchemy);
  return Math.round(balance.forge.reforgeShards * (1 - pct / 100));
}
export function reforgeItem(state, id, rng, balance = BALANCE) {
  const item = findItem(state, id);
  const f = balance.forge;
  const cost = reforgeCost(state, balance);
  if (!canReforge(item) || state.materials.shards < cost) return false;
  state.materials.shards -= cost;
  if (cost === 0) state.bastion.fateDay = new Date().toDateString(); // « Œil du destin » : la relance gratuite du jour est prise
  rerollAffixes(item, rng, balance);
  // v9.1.3 (doc3 lot 1, point 7) : les renforcements d'effets s'appliquent tout de suite aux nouveaux effets
  // (avant, ils semblaient perdus jusqu'au prochain recalcul).
  for (const a of item.affixes ?? []) delete a.base;
  refreshItemStats(item, balance);
  return true;
}

// v9.1.3 (doc3 lot 3) : relance orientée. Épique et Légendaire seulement (pas les ancestraux, effets fixes) ;
// la 1re ligne d'effet tirée (après l'effet principal d'un accessoire) devient l'effet choisi, valeur ±20 % ;
// les autres lignes (Légendaire) restent au hasard. `dropChance` n'est jamais une cible.
export function targetRerollCost(item, balance = BALANCE) {
  const row = balance.forge.targetReroll?.[item?.rarity];
  if (!row) return null;
  return ACCESSORY_SLOTS.includes(item.slot) ? row.accessory : row.gear;
}
export function canTargetReroll(item, balance = BALANCE) {
  return canReforge(item) && targetRerollCost(item, balance) !== null;
}
// Effets proposés pour la 1re ligne : ceux de l'emplacement, hors effet principal et hors exclus.
export function targetRerollChoices(item, balance = BALANCE) {
  if (!canTargetReroll(item, balance)) return [];
  const main = itemBase(item.baseId).mainAffix?.type;
  const excluded = new Set(balance.forge.targetRerollExcluded ?? []);
  return Object.entries(AFFIXES).filter(([type, a]) => a.slots.includes(item.slot) && type !== main && !excluded.has(type)).map(([type]) => type);
}
export function targetReroll(state, id, type, rng, balance = BALANCE) {
  const item = findItem(state, id);
  const cost = targetRerollCost(item, balance);
  if (!canTargetReroll(item, balance) || !targetRerollChoices(item, balance).includes(type) || state.materials.shards < cost) return false;
  state.materials.shards -= cost;
  rerollAffixes(item, rng, balance, type);
  for (const a of item.affixes ?? []) delete a.base;
  refreshItemStats(item, balance);
  return true;
}

// v10.13 (§ 3, Reforger) : « Changer le type » : l'arme garde son niveau, sa rareté, ses renforts et ses effets, et prend un autre
// modèle de la même famille de classe (dague → katar, épée → espadon…). Armes non ancestrales seulement ; coût en éclats.
export const retypeCost = (balance = BALANCE) => balance.forge.retypeShards;
export function retypeChoices(item) {
  const base = item ? itemBase(item.baseId) : null;
  if (!base || base.signature || base.slot !== 'weapon' || base.mainAffix || base.affixes) return [];
  const cls = weaponClass(base);
  if (!cls) return [];
  return ITEM_BASES.filter((b) => b.slot === 'weapon' && !b.signature && !b.mainAffix && !b.affixes && b.id !== base.id && weaponClass(b)?.id === cls.id);
}
export const canRetype = (item) => retypeChoices(item).length > 0;
export function retypeItem(state, id, rng, balance = BALANCE) {
  const item = findItem(state, id);
  const cost = retypeCost(balance);
  const choices = retypeChoices(item);
  if (!choices.length || state.materials.shards < cost) return false;
  const next = choices[Math.floor(rng.next() * choices.length) % choices.length];
  state.materials.shards -= cost;
  item.baseId = next.id; item.name = next.name;
  refreshItemStats(item, balance);
  return true;
}

// v10.13 (§ 2) : un objet de niveau inférieur à ton étape est « dépassé » :
// l'écran le dit (étiquette) et propose « Trouver mieux » (sac filtré sur la place, sinon Forge › Fabriquer).
// v10.19 (6.5) : un objet tout neuf n'est jamais « dépassé » : il faut au moins OUTDATED_STAGES étapes de retard (l'objet est
// d'un niveau inférieur à celui de l'étape record moins 3), et jamais pendant les 10 premières minutes de jeu.
export const OUTDATED_STAGES = 3;
export const OUTDATED_GRACE_S = 600;
export function outdatedLevel(state, item) {
  if (!item || (state.playSeconds ?? Infinity) < OUTDATED_GRACE_S) return 0;
  const now = levelForStage(state.maxStage);
  return item.level < levelForStage(Math.max(1, (state.maxStage ?? 1) - OUTDATED_STAGES + 1)) ? now : 0;
}
// L'étiquette d'un renfort « presque sans effet » (sous WEAK_GAIN_PCT) : le niveau d'objet en retard, sinon la phrase générale.
export function weakLabel(state, item) {
  const lvl = outdatedLevel(state, item);
  return lvl ? `⚠ Objet dépassé · Niv. ${item.level}, ton étape : ${lvl}` : '⚠ Presque sans effet sur ta puissance';
}

// --- Amélioration : chaque niveau augmente une statistique de l'objet (+12 %), la moins renforcée d'abord. ---
// v10.3 (10.5) : avec `state`, la Forge du forgeron (Bastion) repousse le plafond (FORGE_PERKS.maxUpgradePerLevel par niveau) et baisse le coût
// (−2 % par niveau). Sans `state` : les chiffres de base (objet seul, outils de mesure).
export function maxUpgrades(item, balance = BALANCE, state = null) {
  const base = balance.forge.maxUpgrades[item.rarity] ?? 0;
  return base ? base + (state ? forgePerks(state).maxUpgradeBonus : 0) : 0;
}

export function upgradeCost(item, balance = BALANCE, state = null) {
  const f = balance.forge;
  const n = (item.upgrades ?? 0) + 1;
  const k = state ? 1 - forgePerks(state).upgradeCostPct / 100 : 1;
  return { gold: Math.floor(f.upgradeGoldKills * n * referenceKillGold(item.level, balance) * k), shards: Math.max(1, Math.ceil(f.upgradeShards * n * k)) };
}

// Statistiques améliorables : les statistiques positives et l'effet principal d'un accessoire.
export function upgradableStats(item) { // v9.1.3 (doc3 lot 3) : exportée pour l'outil de mesure
  const base = itemBase(item.baseId);
  const stats = Object.entries(base.stats).filter(([, v]) => v > 0).map(([k]) => k);
  if (base.mainAffix) stats.push('main');
  // v8.2 : les effets spéciaux (affixes) s'améliorent aussi — indispensable pour les accessoires et les
  // objets ancestraux qui n'ont parfois aucune statistique de base (avant, « Améliorer » ne faisait rien).
  (item.affixes ?? []).forEach((a, i) => {
    if (!(base.mainAffix && i === 0 && a.type === base.mainAffix.type)) stats.push(`affix:${i}`);
  });
  return stats;
}

// v10.3 (8) : le renforcement n'est plus tiré au hasard. La statistique renforcée est celle qui a reçu le moins de
// renforts (égalité : ordre de `upgradableStats`) : l'écran peut annoncer un « avant → après » exact, stat nommée.
export function nextUpgradeStat(item) {
  const stats = item ? upgradableStats(item) : [];
  let best = null;
  for (const s of stats) if (best === null || (item.boosts?.[s] ?? 0) < (item.boosts?.[best] ?? 0)) best = s;
  return best;
}

// Applique un renfort sur `stat` (même code pour l'aperçu et pour l'action : l'aperçu ne peut pas mentir).
function applyUpgrade(item, stat, balance) {
  item.boosts = { ...(item.boosts ?? {}), [stat]: (item.boosts?.[stat] ?? 0) + 1 };
  item.upgrades = (item.upgrades ?? 0) + 1;
  refreshItemStats(item, balance);
}

// Lignes d'un objet pour un « avant → après » : chaque statistique puis chaque effet spécial.
// [{ key, kind: 'stat' | 'affix', stat | type, before, after }] ; `key` est le nom rendu par nextUpgradeStat.
function upgradeRows(item, next) {
  const base = itemBase(item.baseId);
  const rows = Object.keys(item.stats ?? {}).map((k) => ({ key: k, kind: 'stat', stat: k, before: item.stats[k], after: next.stats[k] }));
  (item.affixes ?? []).forEach((a, i) => rows.push({
    key: base.mainAffix && i === 0 && a.type === base.mainAffix.type ? 'main' : `affix:${i}`, kind: 'affix', type: a.type, before: a.value, after: next.affixes[i].value }));
  return rows;
}

// Aperçu exact du prochain renforcement d'un objet (porté, dans le sac ou dans la Réserve) :
// { level, max, atMax, stat, cost, canPay, lack: { gold, shards }, rows, after, power: { before, after, worn } }.
// `stat` = statistique qui sera renforcée ; `rows` = chaque statistique et effet avant → après ; `power` = Puissance
// du héros avec l'objet à sa place, avant → après (null si le héros ne peut pas le porter) ; `after` = copie de
// l'objet après le renfort. Au maximum : atMax, sans coût ni lignes.
export function upgradePreview(state, item, balance = BALANCE) {
  if (!item) return null;
  const level = item.upgrades ?? 0;
  const max = maxUpgrades(item, balance, state);
  const stat = nextUpgradeStat(item);
  if (level >= max || !stat) return { level, max, atMax: true, stat: null, cost: null, canPay: false, lack: null, rows: [], after: null, power: null };
  const cost = upgradeCost(item, balance, state);
  const lack = { gold: Math.max(0, Math.ceil(cost.gold - state.gold)), shards: Math.max(0, cost.shards - state.materials.shards) };
  const after = JSON.parse(JSON.stringify(item));
  applyUpgrade(after, stat, balance);
  let power = null;
  const slot = heroSlot(item);
  const worn = state.equipment?.[slot]?.id === item.id;
  if (worn || canEquip(state, item)) {
    power = { worn, before: computeHeroStats(state, balance, { ...state.equipment, [slot]: item }).combatPower,
      after: computeHeroStats(state, balance, { ...state.equipment, [slot]: after }).combatPower };
  }
  return { level, max, atMax: false, stat, cost, canPay: !lack.gold && !lack.shards, lack, rows: upgradeRows(item, after), after, power };
}

// v10.3 (9) : atelier « Renforcer » — objets portés par le héros, triés par gain de Puissance par éclat (le meilleur
// investissement d'abord). [{ item, slot, preview, gainPct, perShard }] ; les objets au maximum sont à la fin.
export function upgradeRanking(state, balance = BALANCE) {
  const rows = Object.entries(state.equipment ?? {}).filter(([, item]) => item).map(([slot, item]) => {
    const preview = upgradePreview(state, item, balance);
    const gainPct = preview.power && preview.power.before > 0 ? (preview.power.after / preview.power.before - 1) * 100 : 0;
    return { item, slot, preview, gainPct, perShard: preview.cost ? gainPct / preview.cost.shards : -1 };
  });
  // v10.3.1 : d'abord les objets dont le prochain renfort augmente la Puissance (gain par éclat décroissant), puis ceux
  // dont le renfort touche un effet spécial sans effet sur la Puissance (Coup critique…), puis les objets au maximum.
  const rank = (r) => (r.preview.atMax ? 2 : gainsPower(r) ? 0 : 1);
  return rows.sort((a, b) => rank(a) - rank(b) || b.perShard - a.perShard || b.gainPct - a.gainPct);
}

// Le prochain renfort de cette ligne de classement augmente-t-il la Puissance affichée (au moins +0,05 %, le plus
// petit gain que l'écran écrit) ? Sinon l'écran nomme la statistique gagnée au lieu de « 0 % de puissance ».
export const gainsPower = (row) => !row.preview.atMax && row.gainPct >= 0.05;

// v10.4 (partie 2) : sous 0,5 % de Puissance, un renfort est « presque sans effet » et l'écran le dit franchement.
export const WEAK_GAIN_PCT = 0.5;
// Gain réel du prochain renfort d'un objet (en % de Puissance), ou null si le héros ne peut pas le porter ou s'il est au max.
export function upgradeGainPct(preview) {
  if (!preview || preview.atMax || !preview.power || !(preview.power.before > 0)) return null;
  return (preview.power.after / preview.power.before - 1) * 100;
}
export const weakUpgrade = (preview) => { const g = upgradeGainPct(preview); return g !== null && g < WEAK_GAIN_PCT; };

// v10.4 (partie 2) : ce que l'atelier 2 propose. Jamais un renfort à +0 % :
// 1. le renfort payable au meilleur gain réel (≥ 0,5 % de Puissance) ;
// 2. sinon, un renfort payable qui nomme une statistique hors Puissance (Coup critique… : règle de la v10.3.1) ;
// 3. sinon rien (le bouton mène à Fabriquer ou Fusionner).
// → { kind: 'upgrade' | 'stat' | 'none', row?, item?, slot?, cost?, canPay?, ranking }
export function upgradeAdvice(state, balance = BALANCE) {
  const ranking = upgradeRanking(state, balance);
  const real = ranking.find((r) => r.preview.canPay && !r.preview.atMax && r.gainPct >= WEAK_GAIN_PCT);
  if (real) return { kind: 'upgrade', row: real, ranking };
  const stat = ranking.find((r) => r.preview.canPay && !r.preview.atMax && !gainsPower(r));
  if (stat) return { kind: 'stat', row: stat, ranking };
  return { kind: 'none', ranking };
}

// Renvoie le nom de la statistique améliorée, ou null. `_rng` n'est plus consulté (gardé pour les appelants).
export function upgradeItem(state, id, _rng = null, balance = BALANCE) {
  const item = findItem(state, id);
  if (!item || (item.upgrades ?? 0) >= maxUpgrades(item, balance, state)) return null;
  const cost = upgradeCost(item, balance, state);
  if (state.gold < cost.gold || state.materials.shards < cost.shards) return null;
  const stat = nextUpgradeStat(item);
  if (!stat) return null;
  state.gold -= cost.gold;
  state.materials.shards -= cost.shards;
  applyUpgrade(item, stat, balance);
  trackMissions(state, 'upgrades', 1);
  if (Object.values(state.equipment ?? {}).includes(item)) smartHuntRetryNow(state); // v10.39 (A)
  return stat;
}

// --- Fusion : 5 objets d'un même emplacement et d'une même rareté → 1 objet de la rareté suivante. ---
// v9.1.3 (doc3 lot 2) : fusion à pourcentage. Table `BALANCE.forge.fusion` : une rareté absente n'est pas
// fusionnable ; `rate` = chance de la mise de 5, `stakes` = mises plus courtes (chance de base), `pityStep` = jauge
// gagnée à l'échec. Commun et Rare : 5 pour 1, sûr. Épique : 5 = 100 %, 4 = 65 %, 3 = 30 %.
export function fusionRule(rarity, balance = BALANCE) {
  const rule = balance.forge.fusion?.[rarity];
  return rule && rarityIndex(rarity) >= 0 && rarityIndex(rarity) < RARITIES.length - 1 ? rule : null;
}
// v10.8 (3) : nombre d'objets d'une fusion (5 d'ordinaire, 3 pour Légendaire et Mythique).
export const fusionSize = (rarity, balance = BALANCE) => balance.forge.fusion?.[rarity]?.count ?? balance.forge.fusionCount;
export const fusableRarities = (balance = BALANCE) => RARITIES.map((r) => r.id).filter((r) => fusionRule(r, balance));

// Mises possibles d'une rareté, de la plus courte à 5.
export function fusionStakes(rarity, balance = BALANCE) {
  const rule = fusionRule(rarity, balance);
  if (!rule) return [];
  const n = fusionSize(rarity, balance);
  return [...Object.keys(rule.stakes ?? {}).map(Number).filter((k) => k > 0 && k < n), n].sort((a, b) => a - b);
}

export const pityKey = (slot, rarity) => `${slot}|${rarity}`;
export const fusionPity = (state, slot, rarity) => state.fusionPity?.[pityKey(slot, rarity)] ?? 0;

// Chance d'une mise en % : base + jauge, au plus 100. `base` seule : sans la jauge. null = mise impossible.
export function fusionChance(state, slot, rarity, stake, balance = BALANCE, { base = false } = {}) {
  const rule = fusionRule(rarity, balance);
  if (!rule) return null;
  const rate = stake === fusionSize(rarity, balance) ? rule.rate : rule.stakes?.[stake];
  if (!Number.isFinite(rate)) return null;
  // v10.3 (10.5) : la Forge du forgeron ajoute +5 points par niveau aux mises courtes (plafond 95 % avant la jauge).
  const perks = forgePerks(state);
  const forged = stake < fusionSize(rarity, balance) && rate < 100 ? Math.min(Math.max(rate, perks.fusionCap), rate + perks.fusionPoints) : rate;
  return Math.min(100, forged + (base ? 0 : fusionPity(state, slot, rarity)));
}

const fusable = (item) => !item.locked && !itemBase(item.baseId).signature;

// v9.1.3 : la fusion à la main (un groupe ou « Fusionner tout ») protège comme l'automatique — objet meilleur que
// l'équipé, pièce d'ensemble utile — et en plus tout objet payé (renforcé avec de l'or et des éclats).
// v9.1.3 (doc3 lot 1, point 4) : et le filtre « garder si tel effet » des règles de recyclage.
// v9.1.3 (doc3 lot 2) : une seule protection pour tout (groupes, écran, main.js, fusion auto). Toujours exclus :
// verrouillés et ancestraux. Exclus sauf « Inclure » (à la main seulement) : renforcés, meilleurs que l'équipé,
// pièces d'ensemble utiles, effets à garder, objets d'un build. `fusionKeep(state)` = automatique et « Fusionner
// tout » ; `{ include: ['weapon|epic'] }` = groupes dont le joueur a inclus les objets protégés.
// Le prédicat porte `reason(item)` : 'locked', 'ancestral', 'upgraded', 'better', 'set', 'affix', 'build' ou null.
export function fusionKeep(state, { include = [] } = {}) {
  const rules = recycleRules(state);
  const inBuild = new Set((state.loadouts ?? []).flatMap((l) => Object.values(l?.gear ?? {})).filter(Boolean));
  const included = new Set(include);
  const reason = (i) => {
    if (i.locked) return 'locked';
    if (itemBase(i.baseId).signature) return 'ancestral';
    if ((i.upgrades ?? 0) > 0) return 'upgraded';
    if (inBuild.has(i.id)) return 'build';
    if (keptByAffix(rules, i)) return 'affix';
    if (usefulSetPiece(state, i, itemPower)) return 'set';
    if (isUpgrade(state, i)) return 'better';
    return null;
  };
  const keep = (i) => {
    const r = reason(i);
    if (!r) return false;
    if (r === 'locked' || r === 'ancestral') return true;
    return !included.has(pityKey(i.slot, i.rarity));
  };
  keep.reason = reason;
  return keep;
}

// Groupes du sac : [{ slot, rarity, next, bag, usable, protected, auto, stakes }].
// bag = objets du sac de ce couple ; usable = ceux que `keep` laisse passer ; protected = protégés qu'un appui
// sur « Inclure » rend utilisables (hors verrouillés et ancestraux). Seuil d'écran : la plus petite mise (3 pour
// l'Épique, 5 ailleurs) en objets utilisables ou incluables. auto = « Fusionner tout » / fusion auto possibles
// (5 utilisables et 100 % de base).
export function fusionGroups(state, balance = BALANCE, keep = null) {
  const n = balance.forge.fusionCount;
  const groups = new Map();
  for (const item of state.inventory) {
    if (!fusionRule(item.rarity, balance)) continue;
    const key = pityKey(item.slot, item.rarity);
    if (!groups.has(key)) groups.set(key, { slot: item.slot, rarity: item.rarity, bag: 0, usable: 0, protected: 0 });
    const g = groups.get(key);
    g.bag += 1;
    if (!fusable(item)) continue;
    if (!keep?.(item)) g.usable += 1;
    else if (!['locked', 'ancestral'].includes(keep.reason?.(item))) g.protected += 1;
  }
  return [...groups.values()]
    .map((g) => {
      const stakes = fusionStakes(g.rarity, balance);
      return { ...g, count: g.usable, next: RARITIES[rarityIndex(g.rarity) + 1].id, stakes,
        auto: g.usable >= fusionSize(g.rarity, balance) && fusionChance(state, g.slot, g.rarity, fusionSize(g.rarity, balance), balance, { base: true }) >= 100 };
    })
    .filter((g) => g.usable + g.protected >= g.stakes[0])
    .sort((a, b) => rarityIndex(a.rarity) - rarityIndex(b.rarity) || a.slot.localeCompare(b.slot));
}

// Objets qu'une mise consommerait : armes non portables d'abord, puis niveau croissant.
export function fusionPool(state, slot, rarity, keep = null) {
  return state.inventory.filter((i) => i.slot === slot && i.rarity === rarity && fusable(i) && !keep?.(i))
    .sort((a, b) => Number(canEquip(state, a)) - Number(canEquip(state, b)) || a.level - b.level);
}

// Fusionne `stake` objets du groupe (5 par défaut). null = fusion impossible (rareté non fusionnable, mise
// inconnue, pas assez d'objets). Sinon { ok, item, returned, lost, chance } :
// - réussite : nouvel objet au niveau du meilleur ; jauge remise à 0, sauf si la mise de 5 était à 100 % sans elle ;
// - échec : l'objet de plus haut niveau reste dans le sac (jamais retiré : pas de faux objet trouvé), les autres
//   sont perdus (`lost` = leur nombre), jauge +pityStep (au plus 100).
// v9.1.3 (doc3 lot 2) : une arme fusionnée suit la règle du butin (70 % de modèles de la classe active).
// v9.1.3 (doc3 lot 5) : héritage d'ensemble. Ensembles présents parmi les objets consommés, avec la chance
// min(pièces × perPiece, max) % que le résultat en fasse partie : [{ set, n, chance }], le plus fréquent d'abord.
export function fusionInheritOptions(used, balance = BALANCE) {
  const rule = balance.forge.fusionSetInherit;
  if (!rule) return [];
  const counts = new Map();
  for (const i of used) if (i.set) counts.set(i.set, (counts.get(i.set) ?? 0) + 1);
  return [...counts].map(([set, n]) => ({ set, n, chance: Math.min(rule.max, n * rule.perPiece) }))
    .sort((a, b) => b.n - a.n || a.set.localeCompare(b.set));
}
// Objets qu'une mise consommerait (pour l'écran : chance d'héritage de la mise la plus haute possible).
export function fusionUsed(state, slot, rarity, keep, stake) {
  return fusionPool(state, slot, rarity, keep).slice(0, stake);
}

// v10.3 (9) : fusion détaillée — ce que l'écran montre avant d'appuyer. Les cases sont remplies d'elles-mêmes avec les
// moins bons objets du sac (jamais un objet porté : il n'est pas dans le sac ; jamais un objet verrouillé, ancestral ou
// protégé par `keep`). { count, used, available, stake, chance, stakes: [{ stake, chance, base, possible }], pity,
// pityStep, next, level, inherit } ; `stake` = la plus haute mise possible avec les objets disponibles (null : aucune).
export function fusionPreview(state, slot, rarity, keep = null, balance = BALANCE) {
  const rule = fusionRule(rarity, balance);
  if (!rule) return null;
  const count = fusionSize(rarity, balance);
  const pool = fusionPool(state, slot, rarity, keep);
  const all = fusionStakes(rarity, balance);
  const stake = all.filter((s) => s <= pool.length).at(-1) ?? null;
  const used = pool.slice(0, stake ?? Math.min(count, pool.length));
  return {
    count, used, available: pool.length, stake,
    chance: stake ? fusionChance(state, slot, rarity, stake, balance) : null,
    stakes: all.map((s) => ({ stake: s, chance: fusionChance(state, slot, rarity, s, balance), base: fusionChance(state, slot, rarity, s, balance, { base: true }), possible: s <= pool.length })),
    pity: fusionPity(state, slot, rarity), pityStep: rule.pityStep ?? 0,
    next: RARITIES[rarityIndex(rarity) + 1].id,
    level: used.length ? Math.max(...used.map((i) => i.level)) : null,
    inherit: stake ? fusionInheritOptions(used, balance) : [],
  };
}

// Gain estimé d'une fusion ou d'une fabrication : Puissance du héros avec un objet type de cette place, de cette
// rareté et de ce niveau (sans effet spécial tiré), par rapport à l'objet porté. En % ; null si la classe du héros
// ne porte aucun modèle de cette place.
export function estimateGainPct(state, slot, rarity, level, balance = BALANCE) {
  const bases = slot === 'weapon' ? classWeaponBases(activeClass(state).id) : ITEM_BASES.filter((b) => b.slot === slot && !b.signature);
  const base = bases.find((b) => !b.signature);
  if (!base || !Number.isFinite(level)) return null;
  const item = makeItem({ nextItemId: 0 }, base.id, rarity, Math.max(1, level), balance, null);
  if (!canEquip(state, item)) return null;
  const cur = computeHeroStats(state, balance).combatPower;
  if (!(cur > 0)) return null;
  return (computeHeroStats(state, balance, { ...state.equipment, [heroSlot(item)]: item }).combatPower / cur - 1) * 100;
}

// Chances de rareté d'une fabrication (mêmes poids que le tirage : RARITIES à partir de la rareté minimale).
export function craftOdds(tier = 'rare', balance = BALANCE) {
  const min = tier === 'epic' ? 'epic' : balance.forge.craftMinRarity;
  const pool = RARITIES.slice(Math.max(0, rarityIndex(min))).filter((r) => r.weight > 0); // v10.8 : Mythique et au-delà ne se fabriquent pas
  const total = pool.reduce((sum, r) => sum + r.weight, 0);
  return pool.map((r) => ({ rarity: r.id, pct: (r.weight / total) * 100 }));
}

// `inherit` (lot 5) : 'auto' = ensemble le plus fréquent parmi les objets consommés, un id = cet ensemble,
// null = « Aucun ». Le tirage d'héritage n'a lieu qu'après une réussite et seulement s'il y a des pièces :
// chances, jauge et garanties du lot 2 inchangées.
export function fuseItems(state, slot, rarity, rng, balance = BALANCE, keep = null, stake = fusionSize(rarity, balance), inherit = 'auto') {
  const chance = fusionChance(state, slot, rarity, stake, balance);
  if (chance === null) return null;
  const pool = fusionPool(state, slot, rarity, keep);
  if (pool.length < stake) return null;
  const used = pool.slice(0, stake);
  const rule = fusionRule(rarity, balance);
  const key = pityKey(slot, rarity);
  state.fusionPity ??= {};
  const success = chance >= 100 || rng.next() * 100 < chance;
  if (!success) {
    const returned = used.reduce((best, i) => (i.level > best.level ? i : best), used[0]);
    const ids = new Set(used.filter((i) => i !== returned).map((i) => i.id));
    state.inventory = state.inventory.filter((i) => !ids.has(i.id));
    state.fusionPity[key] = Math.min(100, fusionPity(state, slot, rarity) + (rule.pityStep ?? 0));
    return { ok: false, item: null, returned, lost: ids.size, chance };
  }
  const ids = new Set(used.map((i) => i.id));
  state.inventory = state.inventory.filter((i) => !ids.has(i.id));
  const safe = stake === fusionSize(rarity, balance) && rule.rate >= 100;
  if (!safe) delete state.fusionPity[key];
  const level = Math.max(...used.map((i) => i.level));
  const classPool = slot === 'weapon' ? classWeaponBases(activeClass(state).id) : [];
  const base = classPool.length && rng.next() < CLASS_WEAPON_DROP
    ? rng.pick(classPool) : rng.pick(ITEM_BASES.filter((b) => b.slot === slot));
  const item = makeItem(state, base.id, RARITIES[rarityIndex(rarity) + 1].id, level, balance, rng);
  if (inherit !== null) {
    const opts = fusionInheritOptions(used, balance);
    const pick = inherit === 'auto' ? opts[0] : opts.find((o) => o.set === inherit);
    if (pick && rng.next() * 100 < pick.chance) item.set = pick.set;
  }
  addToInventory(state, item, balance);
  return { ok: true, item, returned: null, lost: 0, chance };
}

// Fusion automatique (v8.1) : dès que 5 objets du même emplacement et de la même rareté (parmi les raretés
// choisies) sont dans le sac, ils sont fusionnés. v9.1.3 (doc3 lot 2) : mise de 5 seulement, à 100 % de base
// seulement, jamais un objet protégé (`fusionKeep`). Renvoie les objets créés.
export function autoFuse(state, rng, _isUpgrade = null, balance = BALANCE) { // v9.1.3 : 3e paramètre gardé pour les appelants
  const rules = state.ui?.autoFuse;
  if (!rules?.on || !rules.rarities?.length) return [];
  const made = [];
  for (let guard = 0; guard < 50; guard++) {
    const keep = fusionKeep(state);
    const g = fusionGroups(state, balance, keep).find((x) => x.auto && rules.rarities.includes(x.rarity));
    if (!g) break;
    const r = fuseItems(state, g.slot, g.rarity, rng, balance, keep);
    if (!r?.ok) break;
    made.push(r.item);
  }
  return made;
}

// « Fusionner tout » : mêmes règles que l'automatique, toutes raretés. Renvoie le nombre de fusions réussies.
export function fuseAll(state, rng, balance = BALANCE) {
  let n = 0;
  for (let guard = 0; guard < 500; guard++) {
    const keep = fusionKeep(state);
    const g = fusionGroups(state, balance, keep).find((x) => x.auto);
    if (!g) break;
    const r = fuseItems(state, g.slot, g.rarity, rng, balance, keep);
    if (!r?.ok) break;
    n += 1;
  }
  return n;
}

// v9.1.3 (doc3 lot 2) : message d'échec, ex. « Échec (65 %) : 3 objets perdus, Hache rendue, jauge Arme +20 ».
const FEMININE = new Set(['Épée', 'Hache', 'Dague', 'Massue', 'Lance', 'Hallebarde', 'Arbalète', 'Baguette', 'Faux', 'Faucheuse',
  'Cuirasse', 'Robe', 'Chevalière', 'Créoles']);
export function fusionFailText(result, slotLabel, step) {
  const word = String(result.returned?.name ?? '').split(' ')[0];
  const plural = /s$/.test(word) && word !== 'Faux';
  const given = `rendu${FEMININE.has(word) ? 'e' : ''}${plural ? 's' : ''}`;
  const n = result.lost;
  return `Échec (${result.chance} %) : ${n} objet${n > 1 ? 's' : ''} perdu${n > 1 ? 's' : ''}, ${result.returned?.name} ${given}, jauge ${slotLabel} +${step}`;
}

// v10.12.1 (téléphone, Équipement › Améliorer) : « Tout améliorer » du héros. Même renfort, mêmes coûts qu'un appui sur
// « Améliorer » (upgradeItem) ; on prend toujours le meilleur gain de Puissance par éclat parmi les objets portés et
// payables, et on s'arrête dès qu'aucun renfort utile n'est payable (jamais un renfort sans effet sur la Puissance, jamais
// au-delà du maximum). → { n, gold, shards, before, after } (Puissance avant / après).
export function upgradeAllHero(state, rng = null, { max = 60, balance = BALANCE } = {}) {
  const before = computeHeroStats(state, balance).combatPower;
  const gold0 = state.gold, shards0 = state.materials.shards;
  let n = 0;
  for (let i = 0; i < max; i++) {
    const row = upgradeRanking(state, balance).find((r) => r.preview.canPay && !r.preview.atMax && gainsPower(r));
    if (!row || !upgradeItem(state, row.item.id, rng, balance)) break;
    n++;
  }
  return { n, gold: gold0 - state.gold, shards: shards0 - state.materials.shards, before, after: n ? computeHeroStats(state, balance).combatPower : before };
}

// Pourquoi « Tout améliorer » (héros) n'a rien à faire : null s'il y a un renfort utile payable, sinon une ligne courte.
export function upgradeAllHeroWhy(state, balance = BALANCE) {
  const rows = upgradeRanking(state, balance);
  if (!rows.length) return 'Rien de porté';
  const open = rows.filter((r) => !r.preview.atMax);
  if (!open.length) return 'Tout est au maximum';
  const useful = open.filter(gainsPower);
  if (!useful.length) return 'Rien d\'utile à renforcer';
  if (useful.some((r) => r.preview.canPay)) return null;
  const r = useful[0].preview;
  return r.lack.shards > 0 ? `Il manque ${r.lack.shards} éclat${r.lack.shards > 1 ? 's' : ''}` : 'Il manque de l\'or';
}

// --- v10.39 (envie de revenir, C) : jauge de fusion d'un objet ---
// Raretés dont l'écran montre la jauge (Épique → Légendaire, Légendaire → Mythique, Mythique → Astral).
export const FUSION_GAUGE_RARITIES = ['epic', 'legendary', 'mythic'];
/**
 * Place d'un objet dans la prochaine fusion de sa place et de sa rareté (ex. arme Légendaire 3/5 → Mythique).
 * @param {object} state
 * @param {object} item objet (du sac, du butin à venir ou du retour hors ligne ; un objet porté compte aussi)
 * @param {object} [balance]
 * @param {Function} [keep] protection de fusionKeep(state) déjà calculée (facultatif : à passer pour plusieurs objets)
 * @returns {null | { have: number, need: number, next: string, chance: number, ready: boolean, slot: string, rarity: string }}
 *   have = objets utilisables pour cette fusion, cet objet compris (les objets protégés — renforcés, meilleurs que
 *   l'équipé, verrouillés… — ne comptent pas, sauf celui-ci) ; need = taille de la fusion (5 Épiques, 5 Légendaires,
 *   3 Mythiques) ; next = rareté obtenue ; chance = chance de la mise complète en % (jauge de pitié comprise) ;
 *   ready = have ≥ need. null : rareté sans jauge, objet ancestral ou rareté non fusionnable.
 */
export function fusionProgress(state, item, balance = BALANCE, keep = null) {
  if (!item || !FUSION_GAUGE_RARITIES.includes(item.rarity) || !fusionRule(item.rarity, balance) || itemBase(item.baseId)?.signature) return null;
  const need = fusionSize(item.rarity, balance);
  const pool = fusionPool(state, item.slot, item.rarity, keep ?? fusionKeep(state));
  const self = pool.some((i) => i.id === item.id) || item.locked ? 0 : 1;
  const have = pool.length + self;
  return { have, need, next: RARITIES[rarityIndex(item.rarity) + 1].id, chance: fusionChance(state, item.slot, item.rarity, need, balance), ready: have >= need, slot: item.slot, rarity: item.rarity };
}

// --- v10.39 (D) : héritage des renforts ---
// À l'équipement d'un objet de même place et de rareté au moins égale, les renforts de l'objet porté passent au nouveau,
// dans la limite de maxUpgrades de sa rareté (et de la place qui lui reste) ; l'ancien les perd (jamais de renfort créé
// ni perdu : ce qui ne passe pas reste sur l'ancien). Coût : 50 % des éclats dépensés pour les niveaux transmis (coût
// de base, sans la remise de la Forge du forgeron). Pas assez d'éclats : rien n'est transmis (et isUpgrade compare l'objet nu).
export const INHERIT = { shardShare: 0.5 };
const shardsOfLevels = (from, to, balance) => { let s = 0; for (let n = from + 1; n <= to; n++) s += Math.max(1, Math.ceil(balance.forge.upgradeShards * n)); return s; };
/**
 * Ce que l'équipement de `item` à la place de l'objet porté transmettrait.
 * @returns {null | { from: object, levels: number, shards: number, canPay: boolean }} null : rien à transmettre
 *   (place vide, même objet, rareté plus basse, objet porté sans renfort, nouvel objet déjà au maximum).
 */
export function inheritPlan(state, item, balance = BALANCE) {
  if (!item || !state?.equipment || !canEquip(state, item)) return null;
  const worn = state.equipment[heroSlot(item)];
  if (!worn || worn.id === item.id || rarityIndex(item.rarity) < rarityIndex(worn.rarity)) return null;
  const have = worn.upgrades ?? 0;
  const levels = Math.min(have, maxUpgrades(item, balance, state) - (item.upgrades ?? 0));
  if (!(levels > 0) || !upgradableStats(item).length) return null;
  const shards = Math.ceil(INHERIT.shardShare * shardsOfLevels(have - levels, have, balance));
  return { from: worn, levels, shards, canPay: (state.materials?.shards ?? 0) >= shards };
}
// Copie de `item` avec les renforts qu'il hériterait (l'objet lui-même s'il n'hérite de rien ou si les éclats manquent).
// Sert aux comparaisons (isUpgrade, equipBest, heroGains) : la flèche verte tient compte de l'héritage.
export function withInherited(state, item, balance = BALANCE) {
  const plan = inheritPlan(state, item, balance);
  if (!plan?.canPay) return item;
  const copy = structuredClone(item);
  for (let i = 0; i < plan.levels; i++) { const stat = nextUpgradeStat(copy); if (!stat) break; applyUpgrade(copy, stat, balance); }
  return copy;
}
// Retire le dernier renfort d'un objet (la statistique la plus renforcée ; égalité : la dernière de upgradableStats).
function removeUpgrade(item, balance) {
  const stats = upgradableStats(item);
  let top = null;
  for (const s of stats) if ((item.boosts?.[s] ?? 0) > 0 && (top === null || (item.boosts[s] ?? 0) >= (item.boosts[top] ?? 0))) top = s;
  if (!top) return false;
  item.boosts = { ...item.boosts, [top]: item.boosts[top] - 1 };
  if (!item.boosts[top]) delete item.boosts[top];
  item.upgrades = Math.max(0, (item.upgrades ?? 0) - 1);
  // refreshItemStats ne remet pas un effet spécial à sa valeur d'origine quand son renfort retombe à 0.
  (item.affixes ?? []).forEach((a, i) => { if (Number.isFinite(a.base) && !item.boosts?.[`affix:${i}`]) a.value = a.base; });
  refreshItemStats(item, balance);
  return true;
}
/**
 * Transmet les renforts de l'objet porté à `item` (appelé par equipItem juste avant l'échange). Paie les éclats.
 * @returns {null | { levels: number, shards: number, from: string }} ce qui a été transmis (from = id de l'ancien objet).
 */
export function applyInheritance(state, item, balance = BALANCE) {
  const plan = inheritPlan(state, item, balance);
  if (!plan?.canPay) return null;
  let moved = 0;
  for (let i = 0; i < plan.levels; i++) {
    const stat = nextUpgradeStat(item);
    if (!stat || !removeUpgrade(plan.from, balance)) break;
    applyUpgrade(item, stat, balance);
    moved += 1;
  }
  if (!moved) return null;
  const shards = moved === plan.levels ? plan.shards : Math.ceil(INHERIT.shardShare * shardsOfLevels((plan.from.upgrades ?? 0), (plan.from.upgrades ?? 0) + moved, balance));
  state.materials.shards -= shards;
  trackMissions(state, 'upgrades', 1); // v10.40 : un héritage est une amélioration d'objet (mission « Améliorer ou fusionner »)
  return { levels: moved, shards, from: plan.from.id };
}

/**
 * Marque d'un objet pour l'écran (retour hors ligne, coffre, sac).
 * @returns {{ isUpgrade: boolean, gainPct: number|null, fusion: object|null, inherit: object|null }}
 *   isUpgrade = meilleur pour le héros (héritage des renforts compris) ; gainPct = gain de Puissance en % s'il était
 *   équipé (null : le héros ne peut pas le porter) ; fusion = fusionProgress ; inherit = { levels, shards } transmis à l'équipement.
 */
export function markItem(state, item, balance = BALANCE, keep = null) {
  const hero = canEquip(state, item);
  const up = hero && isUpgrade(state, item, balance);
  let gainPct = null;
  if (hero) {
    const cur = computeHeroStats(state, balance).combatPower;
    const inh = withInherited(state, item, balance);
    gainPct = cur > 0 ? (computeHeroStats(state, balance, { ...state.equipment, [heroSlot(item)]: inh }).combatPower / cur - 1) * 100 : 0;
  }
  const plan = hero ? inheritPlan(state, item, balance) : null;
  return { isUpgrade: Boolean(up), gainPct, fusion: fusionProgress(state, item, balance, keep), inherit: plan?.canPay ? { levels: plan.levels, shards: plan.shards } : null };
}

// v10.39 (envie de revenir, moteur) : Chasse intelligente (A), butin du retour hors ligne (B), jauge de fusion (C),
// héritage des renforts et garantie d'amélioration (D), migration de la sauvegarde.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALANCE } from '../src/data/balance.js';
import { createCombat, isBossStage, step } from '../src/core/combat.js';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { makeItem, recycleValue } from '../src/core/loot.js';
import { levelForStage } from '../src/core/combat.js';
import { Rng } from '../src/core/rng.js';
import { computeOfflineRewards, measureFarmRate, offlineItemCap, OFFLINE_HUNT, OFFLINE_LOOT, applyOfflineRewards } from '../src/core/offline.js';
import { quickHunt } from '../src/core/quick-hunt.js';
import { SMART_HUNT, bestFarmStage, huntGain, huntLootLevel, huntOf, setSmartHunt, smartHuntEnabled, smartHuntRetryNow, smartHuntTick, smartHuntView } from '../src/core/smart-hunt.js';
import { applyInheritance, fusionProgress, inheritPlan, markItem, maxUpgrades, upgradeItem, withInherited } from '../src/core/forge.js';
import { UPGRADE_GUARANTEE, collectItem, equipBest, equipItem, isUpgrade, noteUpgradeFound, upgradeGuarantee } from '../src/core/inventory.js';
import { computeHeroStats } from '../src/core/stats.js';
import { nextAction } from '../src/core/guide.js';
import { sanitizeRetour1039 } from '../src/core/migrations-v1039.js';

const T0 = Date.UTC(2026, 11, 7, 8);
const HOUR = 3_600_000;

// Une partie « au mur » : record à l'étape 30, héros trop faible pour la tuer vite, assez fort plus bas.
function wallState(seed = 1) {
  const s = createNewState(T0, seed);
  s.maxStage = 31; s.stage = 31; s.level = 30;
  s.upgrades.damage = 60; s.upgrades.health = 60;
  s.equipment.weapon = makeItem(s, 'short_sword', 'epic', 30);
  s.equipment.armor = makeItem(s, 'chainmail', 'epic', 30);
  s.equipment.helmet = makeItem(s, 'iron_helm', 'epic', 30);
  s.playSeconds = 10_000; s.recordAt = 10_000;
  return s;
}
const totalUpgrades = (s) => [...Object.values(s.equipment), ...s.inventory].reduce((n, i) => n + (i?.upgrades ?? 0), 0);

// ---------------- A. Chasse intelligente ----------------
test('A · bestFarmStage : étapes sous le record, jamais un boss ni sous 1, recul plafonné, chiffres et cache', () => {
  const s = wallState();
  const best = bestFarmStage(s);
  assert.equal(best.record, s.maxStage);
  assert.ok(best.stage <= s.maxStage && best.stage >= 1);
  assert.ok(best.back <= SMART_HUNT.maxBack + 1, `recul ${best.back}`); // +1 : une étape de boss se remplace par celle d'avant
  for (const r of best.rows) { assert.ok(!isBossStage(r.stage), `boss ${r.stage}`); assert.ok(r.stage >= 1); }
  for (const k of ['killsPerMin', 'goldPerMin', 'itemsPerHour', 'secondsPerKill']) assert.equal(typeof best[k], 'number');
  assert.ok(best.ratio && 'gold' in best.ratio && 'kills' in best.ratio && 'items' in best.ratio);
  // Cache : même objet pendant 5 min de jeu, nouvelle mesure ensuite ou au nouveau record.
  assert.equal(bestFarmStage(s), best);
  s.playSeconds += SMART_HUNT.cacheSeconds + 1;
  assert.notEqual(bestFarmStage(s), best);
});

test('A · étape 1 et record bas : jamais sous l\'étape 1', () => {
  const s = createNewState(T0, 3);
  const best = bestFarmStage(s);
  assert.equal(best.stage, 1);
  assert.ok(best.rows.every((r) => r.stage >= 1));
});

test('A · déclenchement après 3 min sans record, essai du record toutes les 5 min, fin au nouveau record', () => {
  const s = wallState();
  const w = createCombat(s);
  // Mesure forcée : l'étape la plus basse mesurée est la plus rentable (pour le test, sans dépendre de l'équilibrage).
  const best = bestFarmStage(s);
  best.stage = 22; best.ok = true; best.back = s.maxStage - 22;
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'off');
  s.playSeconds += SMART_HUNT.noRecordSeconds + 1;
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'farm');
  assert.equal(s.stage, 22);
  assert.equal(s.autoAdvance, false);
  assert.ok(w.events.some((e) => e.type === 'smartHuntStart' && e.stage === 22));
  const view = smartHuntView(s);
  assert.equal(view.phase, 'farm');
  assert.equal(view.stage, 22);
  assert.ok(view.retryIn > 0 && view.retryIn <= SMART_HUNT.retrySeconds);
  // 5 min plus tard : essai du record.
  s.playSeconds += SMART_HUNT.retrySeconds + 1;
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'retry');
  assert.equal(s.stage, s.maxStage);
  assert.equal(s.autoAdvance, true);
  // Nouveau record : la chasse s'arrête.
  s.maxStage += 1;
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'off');
  assert.equal(smartHuntView(s), null);
  assert.ok(w.events.some((e) => e.type === 'smartHuntEnd'));
});

test('A · déclenchement aussi à plus de 6 s par monstre sur la dernière minute', () => {
  const s = wallState();
  const w = createCombat(s);
  const best = bestFarmStage(s);
  best.stage = 22; best.ok = true;
  s.recordAt = s.playSeconds;
  smartHuntTick(s, w); // ouvre la fenêtre d'une minute
  s.playSeconds += SMART_HUNT.windowSeconds + 1;
  w.counters.kills += 5; // 5 monstres en 61 s : plus de 6 s par monstre
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'farm');
});

test('A · Retenter maintenant, objet meilleur, renfort : essai du record tout de suite', () => {
  const s = wallState();
  const w = createCombat(s);
  assert.equal(smartHuntRetryNow(s), false); // pas de chasse : rien à faire
  const best = bestFarmStage(s); best.stage = 22; best.ok = true;
  smartHuntTick(s, w); // ouvre la fenêtre d'observation
  s.playSeconds += SMART_HUNT.noRecordSeconds + 1;
  smartHuntTick(s, w);
  assert.equal(smartHuntRetryNow(s), true);
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'retry');
  // Renfort d'un objet porté pendant la chasse → demande d'essai.
  smartHuntTick(s, w); // ouvre la fenêtre d'observation de l'essai
  s.playSeconds += SMART_HUNT.noRecordSeconds + 1;
  Object.assign(bestFarmStage(s), { stage: 22, ok: true }); // nouvelle mesure (le cache a expiré), forcée pour le test
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'farm');
  s.gold = 1e30; s.materials.shards = 1e6;
  assert.ok(upgradeItem(s, s.equipment.weapon.id));
  assert.equal(huntOf(s).nudge, true);
});

test('A · le joueur garde la main : choisir une étape coupe la chasse jusqu\'au prochain record ; réglage ⚙', () => {
  const s = wallState();
  const w = createCombat(s);
  const best = bestFarmStage(s); best.stage = 22; best.ok = true;
  smartHuntTick(s, w);
  s.playSeconds += SMART_HUNT.noRecordSeconds + 1;
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'farm');
  s.stage = 12; // choix du joueur
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'off');
  s.stage = s.maxStage; s.autoAdvance = true;
  s.playSeconds += 10 * SMART_HUNT.noRecordSeconds;
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'off', 'pas de reprise avant un nouveau record');
  s.maxStage += 1; s.recordAt = s.playSeconds;
  smartHuntTick(s, w);
  assert.equal(huntOf(s).manualUntil, 0);
  // Réglage coupé : rien ne se déclenche.
  assert.equal(smartHuntEnabled(s), true);
  setSmartHunt(s, false);
  assert.equal(s.ui.smartHunt, false);
  s.playSeconds += 10 * SMART_HUNT.noRecordSeconds;
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'off');
  setSmartHunt(s, true);
  assert.equal(s.ui.smartHunt, undefined);
});

test('A · sans effet dans un combat de mesure et hors campagne ; le Sceau ne dit pas « Reprendre l\'avance » pendant la chasse', () => {
  const s = wallState();
  const w = createCombat(s);
  w.recordEvents = false;
  s.playSeconds += 10 * SMART_HUNT.noRecordSeconds;
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'off');
  const w2 = createCombat(s);
  s.dungeon = { id: 'x', room: 1 };
  smartHuntTick(s, w2);
  assert.equal(huntOf(s).phase, 'off');
  s.dungeon = null;
  const best = bestFarmStage(s); best.stage = 22; best.ok = true;
  smartHuntTick(s, w2); smartHuntTick(s, w2);
  assert.equal(huntOf(s).phase, 'farm');
  assert.notEqual(nextAction(s, { now: T0 })?.id, 'advance');
});

test('A · le vrai pas de combat fait tourner la chasse (step)', () => {
  const s = wallState();
  const w = createCombat(s);
  const best = bestFarmStage(s); best.stage = 22; best.ok = true;
  step(s, w, BALANCE.simulation.tickSeconds, new Rng(1)); // ouvre la fenêtre d'observation
  s.playSeconds += SMART_HUNT.noRecordSeconds + 1;
  step(s, w, BALANCE.simulation.tickSeconds, new Rng(1));
  assert.equal(huntOf(s).phase, 'farm');
  assert.equal(s.stage, 22);
});

test('A · compensation : or et XP de la chasse plafonnés à ×gainCap l\'étape record ; butin au niveau du record', () => {
  const s = wallState();
  const w = createCombat(s);
  const best = bestFarmStage(s);
  Object.assign(best, { stage: 22, ok: true });
  best.ratio = { gold: 6, kills: 20, items: 8, xp: 3 };
  assert.deepEqual(huntGain(s), { gold: 1, xp: 1 }); // pas en chasse
  smartHuntTick(s, w);
  s.playSeconds += SMART_HUNT.noRecordSeconds + 1;
  smartHuntTick(s, w);
  assert.equal(huntOf(s).phase, 'farm');
  const g = huntGain(s);
  assert.ok(Math.abs(g.gold - SMART_HUNT.gainCap / 6) < 1e-9);
  assert.ok(Math.abs(g.xp - SMART_HUNT.gainCap / 3) < 1e-9);
  assert.equal(smartHuntView(s).goldRatio, SMART_HUNT.gainCap);
  assert.equal(huntLootLevel(s, { level: levelForStage(22) }), levelForStage(s.maxStage));
  assert.equal(huntLootLevel(s, { level: 5, dungeon: {} }), 5);
});

test('A · hors ligne pendant la chasse : étape de chasse, or plafonné par rapport à l\'étape record', () => {
  const s = wallState();
  s.smartHunt = { phase: 'farm', stage: 22, record: s.maxStage, since: s.playSeconds, retryAt: s.playSeconds + 300, power: 1, manualUntil: 0, recordKills: 0, nudge: false };
  s.stage = 22; s.autoAdvance = false;
  const rate = measureFarmRate(s);
  assert.equal(rate.stage, 22);
  assert.equal(rate.hunt, true);
  assert.ok(rate.legacy && rate.legacy.stage > 22);
  const r = computeOfflineRewards(s, T0, T0 + 10 * HOUR, new Rng(9));
  const counted = 10 * 3600 * BALANCE.offline.farmMultiplier;
  assert.ok(r.gold <= Math.floor(Math.min(rate.goldPerSecond, OFFLINE_HUNT.gainCap * rate.legacy.goldPerSecond) * counted) + 1);
  assert.equal(r.huntStage, 22);
  for (const it of r.items) assert.equal(it.level, levelForStage(s.maxStage));
});

// ---------------- B. Butin du retour hors ligne ----------------
test('B · 1 objet par tranche de 2 h (au moins 1), 8 au plus ; Chasse rapide : 2', () => {
  assert.equal(offlineItemCap(30 * 60), 1);
  assert.equal(offlineItemCap(2 * 3600), 1);
  assert.equal(offlineItemCap(8 * 3600), 4);
  assert.equal(offlineItemCap(16 * 3600), 8);
  assert.equal(offlineItemCap(24 * 3600), OFFLINE_LOOT.maxItems);
  assert.equal(offlineItemCap(2 * 3600, { quick: true }), 2);
  const s = createNewState(T0, 5);
  s.maxStage = 10; s.stage = 10; s.level = 10; s.upgrades.damage = 20;
  const r = computeOfflineRewards(s, T0, T0 + 12 * HOUR, new Rng(1));
  assert.ok(r.items.length <= 6 && r.items.length >= 1, `objets ${r.items.length}`);
  assert.equal(r.marks.length, r.items.length);
  for (const m of r.marks) { assert.equal(typeof m.isUpgrade, 'boolean'); assert.ok(m.gainPct === null || Number.isFinite(m.gainPct)); assert.ok('fusion' in m); }
  assert.equal(r.melted, r.excessDrops);
  assert.equal(r.meltedGold, r.excessGold);
});

test('B · l\'or total ne change pas : le surplus fondu est compté comme avec un seul objet gardé', () => {
  const s = createNewState(T0, 6);
  s.maxStage = 12; s.stage = 12; s.level = 12; s.upgrades.damage = 25;
  s.ui.smartHunt = false; // même étape mesurée que la 10.38 (on ne compare ici que le butin)
  const r = computeOfflineRewards(s, T0, T0 + 20 * HOUR, new Rng(2));
  const drops = r.items.length + r.excessDrops;
  const old = (drops - Math.min(drops, BALANCE.offline.maxItems)) / BALANCE.loot.dropScale * recycleValue({ rarity: 'common', level: levelForStage(r.stage) });
  assert.ok(Math.abs(r.excessGold - old) < 1e-6 * Math.max(1, old));
  assert.ok(r.items.length > 1, 'plus d\'un objet après 20 h');
});

test('B · Chasse rapide : 2 objets réels', () => {
  const s = createNewState(T0, 7);
  s.maxStage = 12; s.stage = 12; s.level = 12; s.upgrades.damage = 25;
  const out = quickHunt(s, new Rng(3), T0);
  assert.ok(out);
  assert.ok(out.items.length <= 2);
  assert.equal(out.items.length, Math.min(2, out.items.length + out.excessDrops));
});

// ---------------- C. Jauge de fusion ----------------
test('C · fusionProgress : arme Légendaire 3/5 → Mythique ; Épique → Légendaire ; rien pour un Rare', () => {
  const s = createNewState(T0, 8);
  for (let i = 0; i < 2; i++) s.inventory.push(makeItem(s, 'battle_axe', 'legendary', 5));
  const it = makeItem(s, 'battle_axe', 'legendary', 5);
  const p = fusionProgress(s, it);
  assert.deepEqual({ have: p.have, need: p.need, next: p.next }, { have: 3, need: 5, next: 'mythic' });
  assert.equal(p.ready, false);
  assert.equal(typeof p.chance, 'number');
  s.inventory.push(it); // dans le sac : compté une seule fois
  assert.equal(fusionProgress(s, it).have, 3);
  const e = makeItem(s, 'iron_helm', 'epic', 5);
  assert.equal(fusionProgress(s, e).next, 'legendary');
  assert.equal(fusionProgress(s, makeItem(s, 'iron_helm', 'rare', 5)), null);
  const m = makeItem(s, 'iron_helm', 'mythic', 5);
  assert.deepEqual([fusionProgress(s, m).need, fusionProgress(s, m).next], [3, 'astral']);
});

// ---------------- D. Héritage des renforts ----------------
test('D · héritage : les renforts passent au nouvel objet (même nombre), l\'ancien les perd, coût 50 % des éclats', () => {
  const s = createNewState(T0, 9);
  s.gold = 1e30; s.materials.shards = 10_000;
  const old = makeItem(s, 'short_sword', 'legendary', 40);
  s.equipment.weapon = old;
  for (let i = 0; i < 10; i++) assert.ok(upgradeItem(s, old.id));
  const before = totalUpgrades(s);
  const fresh = makeItem(s, 'short_sword', 'legendary', 50);
  s.inventory.push(fresh);
  const plan = inheritPlan(s, fresh);
  assert.equal(plan.levels, 10);
  assert.equal(plan.shards, Math.ceil(0.5 * BALANCE.forge.upgradeShards * 55));
  // Comparaison AVEC l'héritage : un Légendaire neuf de niveau plus haut redevient une amélioration.
  assert.ok(isUpgrade(s, fresh));
  assert.ok(withInherited(s, fresh).upgrades === 10 && fresh.upgrades === undefined || (fresh.upgrades ?? 0) === 0);
  const shards0 = s.materials.shards;
  assert.ok(equipItem(s, fresh.id));
  assert.equal(s.equipment.weapon, fresh);
  assert.equal(fresh.upgrades, 10);
  assert.equal(old.upgrades, 0);
  assert.deepEqual(old.boosts, {});
  assert.equal(totalUpgrades(s), before, 'aucun renfort créé ni perdu');
  assert.equal(shards0 - s.materials.shards, plan.shards);
  // L'ancien, sans renfort, a retrouvé ses chiffres d'origine.
  const ref = makeItem(createNewState(T0, 9), 'short_sword', 'legendary', 40);
  assert.deepEqual(old.stats, ref.stats);
});

test('D · pas d\'héritage : rareté plus basse, éclats insuffisants, tenue (loadout) ; plafond de la rareté', () => {
  const s = createNewState(T0, 10);
  s.gold = 1e30; s.materials.shards = 10_000;
  const old = makeItem(s, 'short_sword', 'legendary', 40);
  s.equipment.weapon = old;
  for (let i = 0; i < 10; i++) upgradeItem(s, old.id);
  const low = makeItem(s, 'short_sword', 'epic', 60);
  s.inventory.push(low);
  assert.equal(inheritPlan(s, low), null);
  const rare = makeItem(s, 'short_sword', 'legendary', 60);
  s.inventory.push(rare);
  s.materials.shards = 3;
  assert.equal(inheritPlan(s, rare).canPay, false);
  assert.equal(withInherited(s, rare), rare);
  s.materials.shards = 10_000;
  assert.ok(equipItem(s, rare.id, { inherit: false }));
  assert.equal(rare.upgrades ?? 0, 0);
  assert.equal(old.upgrades, 10);
  // Plafond : un Rare (5 au plus) ne prend pas les 10 renforts d'un Rare… et ce qui ne passe pas reste sur l'ancien.
  const t = createNewState(T0, 11);
  t.gold = 1e30; t.materials.shards = 10_000;
  const a = makeItem(t, 'iron_helm', 'epic', 10); t.equipment.helmet = a;
  for (let i = 0; i < 10; i++) upgradeItem(t, a.id);
  const b = makeItem(t, 'iron_helm', 'epic', 12); b.upgrades = 4; b.boosts = { maxHp: 2, armor: 2 };
  t.inventory.push(b);
  const before = totalUpgrades(t);
  const got = applyInheritance(t, b);
  assert.equal(got.levels, maxUpgrades(b) - 4);
  assert.equal(b.upgrades, maxUpgrades(b));
  assert.equal(a.upgrades, 10 - got.levels);
  assert.equal(totalUpgrades(t), before);
});

test('D · equipBest choisit l\'objet neuf grâce à l\'héritage ; markItem donne le gain', () => {
  const s = createNewState(T0, 12);
  s.gold = 1e30; s.materials.shards = 10_000;
  const old = makeItem(s, 'short_sword', 'legendary', 40);
  s.equipment.weapon = old;
  for (let i = 0; i < 10; i++) upgradeItem(s, old.id);
  const fresh = makeItem(s, 'short_sword', 'legendary', 52);
  s.inventory.push(fresh);
  const m = markItem(s, fresh);
  assert.equal(m.isUpgrade, true);
  assert.ok(m.gainPct > 0);
  assert.equal(m.inherit.levels, 10);
  const p0 = computeHeroStats(s).combatPower;
  assert.ok(equipBest(s) >= 1);
  assert.equal(s.equipment.weapon, fresh);
  assert.ok(computeHeroStats(s).combatPower > p0);
});

// ---------------- D. Garantie d'amélioration ----------------
test('D · garantie : armée après 30 min sans amélioration, remise à zéro par une amélioration ramassée', () => {
  const s = createNewState(T0, 13);
  s.playSeconds = 100;
  assert.equal(upgradeGuarantee(s).due, false);
  s.playSeconds = UPGRADE_GUARANTEE.seconds + 1;
  assert.equal(upgradeGuarantee(s).due, true);
  collectItem(s, makeItem(s, 'iron_helm', 'common', 1)); // place vide : c'est une amélioration
  assert.equal(upgradeGuarantee(s).due, false);
  assert.equal(upgradeGuarantee(s).elapsed, 0);
  s.playSeconds += 60;
  noteUpgradeFound(s);
  assert.equal(s.lootGuarantee.lastUpgradeAt, s.playSeconds);
});

test('D · garantie : le prochain boss vaincu donne une amélioration', () => {
  const s = createNewState(T0, 14);
  s.maxStage = 5; s.stage = 5; s.level = 25; s.upgrades.damage = 80; s.upgrades.health = 80;
  for (const [slot, base] of [['weapon', 'short_sword'], ['helmet', 'iron_helm'], ['armor', 'chainmail'], ['amulet', 'necklace'], ['ring', 'ring'], ['bracelet', 'bracelet']]) {
    try { s.equipment[slot] = makeItem(s, base, 'rare', 5); } catch { /* modèle absent */ }
  }
  s.ui.smartHunt = false;
  s.playSeconds = 5000; s.lootGuarantee = { lastUpgradeAt: 0 };
  assert.ok(isBossStage(5));
  const w = createCombat(s);
  const rng = new Rng(4);
  let got = null;
  for (let i = 0; i < 20 * 60 * 20 && !got; i++) {
    step(s, w, BALANCE.simulation.tickSeconds, rng);
    got = w.events.find((e) => e.type === 'guaranteedUpgrade');
    if (!got) w.events.length = 0;
  }
  assert.ok(got, 'objet garanti');
  assert.equal(upgradeGuarantee(s).due, false);
});

// ---------------- Migration ----------------
test('D · garantie armée : une élite arrive avec la prochaine vague de campagne', () => {
  const s = wallState();
  s.ui.smartHunt = false;
  s.lootGuarantee = { lastUpgradeAt: 0 };
  const w = createCombat(s);
  step(s, w, BALANCE.simulation.tickSeconds, new Rng(1));
  assert.ok(w.pendingElite || w.enemies.some((e) => e.elite));
  noteUpgradeFound(s);
  const w2 = createCombat(s);
  step(s, w2, BALANCE.simulation.tickSeconds, new Rng(1));
  assert.equal(w2.pendingElite, false);
});

test('Migration : chasse, réglage et compteur gardés ; partie d\'avant la 10.39 : compteur au temps de jeu actuel', () => {
  const s = wallState();
  s.smartHunt = { phase: 'farm', stage: 22, record: 31, since: 50, retryAt: 999, power: 5, manualUntil: 0, nudge: true, cache: { at: 1 } };
  s.stage = 22; s.autoAdvance = false;
  s.ui.smartHunt = false;
  s.lootGuarantee = { lastUpgradeAt: 1234 };
  const r = sanitizeState(JSON.parse(JSON.stringify(s)), BALANCE, T0);
  assert.equal(r.smartHunt.phase, 'farm');
  assert.equal(r.smartHunt.stage, 22);
  assert.equal(r.smartHunt.retryAt, 999);
  assert.equal(r.smartHunt.nudge, false);
  assert.equal(r.smartHunt.cache, undefined);
  assert.equal(r.ui.smartHunt, false);
  assert.equal(r.lootGuarantee.lastUpgradeAt, 1234);
  const old = JSON.parse(JSON.stringify(wallState()));
  delete old.smartHunt; delete old.lootGuarantee;
  const r2 = sanitizeState(old, BALANCE, T0);
  assert.equal(r2.smartHunt, undefined);
  assert.equal(r2.lootGuarantee.lastUpgradeAt, r2.playSeconds);
  assert.equal(r2.ui.smartHunt, undefined);
  // Valeurs folles : nettoyées.
  const bad = createNewState(T0, 1);
  sanitizeRetour1039(bad, { smartHunt: { phase: 'farm', stage: 999 }, lootGuarantee: { lastUpgradeAt: -5 } });
  assert.equal(bad.smartHunt.phase, 'off');
  assert.equal(bad.lootGuarantee.lastUpgradeAt, 0);
});

test('Hors ligne : applyOfflineRewards ramasse les objets (garantie remise à zéro par une amélioration)', () => {
  const s = createNewState(T0, 15);
  s.maxStage = 10; s.stage = 10; s.level = 10; s.upgrades.damage = 20;
  s.playSeconds = 4000; s.lootGuarantee = { lastUpgradeAt: 0 };
  const r = computeOfflineRewards(s, T0, T0 + 10 * HOUR, new Rng(5));
  const anyUp = r.marks.some((m) => m.isUpgrade);
  applyOfflineRewards(s, r);
  if (anyUp) assert.equal(upgradeGuarantee(s).due, false);
  else assert.equal(upgradeGuarantee(s).due, true);
});

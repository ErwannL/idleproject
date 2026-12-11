// v10.22 : moteur propre au FESTIVAL DES AURORES (data/aurora-fest.js). Le reste (World Boss, Brèche, jalons d'invocation,
// missions, boutique, conversion de fin) passe par le moteur des Fêtes (core/fest.js), sur le même enregistrement :
// state.economy.events.aurora_fest (+ son champ fest.aurora : passe, cadeaux, cosmétiques).
//   - Carte « Terres boréales » : 40 étapes en 4 régions ; étape 5 de chaque région = coffre « ? » (ouvert sans combat),
//     étape 10 = World Boss de la région (gardien × 1,3) ; régions 3 et 4 fermées jusqu'au 21/12 ; Nouki aux étapes 10, 25, 40.
//   - Passe du Festival : 30 paliers (gratuit + premium), un palier par tranche d'Aurores gagnées.
//   - Calendrier : 1 ticket limité par jour du 24 au 26/12.
import { AURORA_FEST, AURORA_PASS, auroraEnd, auroraStageKind, auroraTotalStages, auroraWeek, dayEnd, dayStart, regionOpen, regionOpenAt, weekOf } from '../data/aurora-fest.js';
import { currentFest, festEarn, festEnsure, giveCopy } from './fest.js';
import { grantReward } from './rewards.js';
import { grandBoss } from '../data/grand-bosses.js';
import { dayKey } from './income.js';
import { liveNow } from './live.js';

const M = AURORA_FEST.map;
const PER = M.stagesPerRegion;

// Fête en cours si c'est le Festival, sinon null.
export function auroraFest(now = liveNow()) {
  const f = currentFest(now);
  return f?.kind === 'aurora' ? f : null;
}
export function auroraRec(state, now = liveNow()) {
  const f = auroraFest(now);
  return f ? festEnsure(state, f) : null;
}

// Semaine en cours et minuteurs : { week, weekEnd, end, nextWeekAt }.
export function auroraClock(now = liveNow()) {
  const week = auroraWeek(now);
  const w = weekOf(week);
  const next = weekOf(week + 1);
  return { week, weekEnd: w ? dayEnd(w.to) : 0, end: auroraEnd(), nextWeekAt: next ? dayStart(next.from) : 0 };
}

// ---- Carte ---------------------------------------------------------------------------------------------------------
export function auroraStageLevel(state, n) {
  const best = Math.max(1, state.records?.bestStage ?? 1, state.maxStage ?? 1);
  return Math.max(1, Math.round(best * (M.stageScale.from + M.stageScale.per * n)));
}
const regionOf = (n) => Math.floor((n - 1) / PER);
export const noukiAt = (n) => M.nouki.includes(n);

// Étapes de la Carte : { n, region, kind, status: 'done' | 'next' | 'off' | 'locked', nouki, coins }.
export function auroraMap(state, now = liveNow()) {
  const rec = auroraRec(state, now);
  if (!rec) return null;
  const stages = Array.from({ length: auroraTotalStages() }, (_, i) => {
    const n = i + 1;
    const region = regionOf(n);
    const kind = auroraStageKind(n);
    const locked = !regionOpen(region, now);
    const status = n <= rec.cleared ? 'done' : locked ? 'locked' : n === rec.cleared + 1 ? 'next' : 'off';
    return { n, region, kind, status, nouki: noukiAt(n), coins: kind === 'chest' ? M.chestCoins : kind === 'boss' ? M.bossCoins : M.stageCoins };
  });
  const regions = AURORA_FEST.regions.map((r, i) => ({ ...r, index: i, open: regionOpen(i, now), opensAt: regionOpenAt(i),
    done: rec.cleared >= (i + 1) * PER, cleared: Math.max(0, Math.min(PER, rec.cleared - i * PER)) }));
  const next = stages[rec.cleared] ?? null;
  return { cleared: rec.cleared, total: stages.length, stages, regions, next };
}

// Une étape : coffre « ? » (ouvert sans combat) ou combat résolu d'un coup (comme la Carte du héros). `power` = { dps, hpOf(stage) }.
// `opts.beaten` : le boss de fin de région a été vaincu dans le vrai combat de World Boss (auroraRegionBossFinish).
export function auroraFight(state, n, power, now = liveNow(), opts = {}) {
  const f = auroraFest(now);
  if (!f) return { error: 'closed' };
  const rec = festEnsure(state, f);
  if (n !== rec.cleared + 1 || n > auroraTotalStages()) return { error: 'locked' };
  if (!regionOpen(regionOf(n), now)) return { error: 'week' };
  const kind = auroraStageKind(n);
  let dealt = 0;
  let hp = 0;
  if (kind !== 'chest' && !(kind === 'boss' && opts.beaten)) {
    hp = power.hpOf(auroraStageLevel(state, n)) * (kind === 'boss' ? M.bossHp : 1);
    dealt = power.dps * M.fightSeconds;
    if (dealt < hp) return { won: false, kind, dealt, hp };
  }
  rec.cleared = n;
  const reward = { coins: festEarn(rec, (kind === 'chest' ? M.chestCoins : kind === 'boss' ? M.bossCoins : M.stageCoins) * (f.params?.coinMult ?? 1)), given: {}, units: [] };
  if (kind === 'chest') reward.given = grantReward(state, M.chests[regionOf(n)] ?? {});
  if (noukiAt(n)) {
    const u = giveCopy(state, AURORA_FEST.freeHero);
    if (u) { reward.units.push(u); for (const [k, v] of Object.entries(u.given)) reward.given[k] = (reward.given[k] ?? 0) + v; }
    else reward.nouki = true; // compagnon pas encore livré : l'étape est franchie, la copie sera donnée par la boutique / plus tard
  }
  return { won: true, kind, dealt, hp, reward };
}

// « Enchaîner » : joue les étapes à la suite tant qu'elles sont gagnées (au plus 40), coffres compris.
// `opts.stopAtBoss` (jeu) : s'arrête AVANT le boss de fin de région, qui se joue dans le vrai combat (auroraRegionBossStart).
export function auroraChain(state, power, now = liveNow(), opts = {}) {
  const rec = auroraRec(state, now);
  if (!rec) return null;
  const out = { won: 0, coins: 0, given: {}, units: [], stop: null };
  // v10.25.0 : opts.max limite le nombre d'étapes (PC : « Combattre » joue une seule étape, plus d'enchaînement).
  for (let i = 0; i < Math.min(auroraTotalStages(), opts.max ?? Infinity); i += 1) {
    const nx = rec.cleared + 1;
    if (opts.stopAtBoss && nx <= auroraTotalStages() && auroraStageKind(nx) === 'boss' && regionOpen(regionOf(nx), now)) { out.stop = 'boss'; out.boss = { n: nx, id: AURORA_FEST.regions[regionOf(nx)].boss }; break; }
    const r = auroraFight(state, nx, power, now);
    if (r.error || !r.won) { out.stop = r.error ?? 'lost'; out.last = r; break; }
    out.won += 1;
    out.coins += r.reward.coins;
    for (const [k, v] of Object.entries(r.reward.given)) out.given[k] = (out.given[k] ?? 0) + v;
    out.units.push(...r.reward.units);
  }
  return out;
}

// ---- Boss de fin de région : le VRAI combat de World Boss (ui/world-boss.js, WorldBossFight, render/world-boss-scene.js) ----
// La 10e étape d'une région se joue contre son boss (grimgel, brasko, glaceris, aurorax). Sa barre de PV vaut celle du gardien
// (PV de l'étape × bossHp), rapportée à la durée du vrai combat ; la vider franchit l'étape (auroraRegionBossFinish).
export function auroraRegionBossStart(state, power, now = liveNow()) {
  const rec = auroraRec(state, now);
  if (!rec) return null;
  const n = rec.cleared + 1;
  if (n > auroraTotalStages() || auroraStageKind(n) !== 'boss' || !regionOpen(regionOf(n), now)) return null;
  const seconds = grandBoss(AURORA_FEST.regions[regionOf(n)].boss).fight?.seconds ?? 60;
  const hp = power.hpOf(auroraStageLevel(state, n)) * M.bossHp * Math.max(1, seconds / M.fightSeconds) * 0.8;
  return { carte: n, bossId: AURORA_FEST.regions[regionOf(n)].boss, maxHp: Math.max(1, Math.round(hp)), seed: 1000 + n, event: AURORA_FEST.id };
}
export function auroraRegionBossFinish(state, setup, result, now = liveNow()) {
  if (!setup?.carte) return null;
  const won = (result?.cleared ?? 0) >= 1 || (result?.layer ?? 0) >= 1;
  if (!won) return { won: false, n: setup.carte, bossId: setup.bossId, damage: Math.floor(result?.damage ?? 0) };
  const r = auroraFight(state, setup.carte, { dps: 0, hpOf: () => 0 }, now, { beaten: true });
  return { ...r, n: setup.carte, bossId: setup.bossId, damage: Math.floor(result?.damage ?? 0), won: Boolean(r.won) };
}

// ---- Passe du Festival ----------------------------------------------------------------------------------------------
export function auroraPass(state, now = liveNow()) {
  const rec = auroraRec(state, now);
  if (!rec) return null;
  const a = rec.fest.aurora;
  const earned = rec.fest.earned;
  const tier = Math.min(AURORA_FEST.pass.tiers, Math.floor(earned / AURORA_FEST.pass.per));
  const tiers = AURORA_PASS.map((p) => ({ ...p, reached: tier >= p.tier, freeClaimed: a.free.includes(p.tier), premClaimed: a.prem.includes(p.tier) }));
  const ready = tiers.filter((p) => p.reached && (!p.freeClaimed || (a.premium && !p.premClaimed))).length;
  return { tier, tiers, earned, per: AURORA_FEST.pass.per, premium: a.premium, premiumGems: AURORA_FEST.pass.premiumGems, ready,
    toNext: tier >= AURORA_FEST.pass.tiers ? 0 : (tier + 1) * AURORA_FEST.pass.per - earned };
}
// Récupère tous les paliers atteints (gratuit, et premium s'il est débloqué).
export function claimAuroraPass(state, now = liveNow()) {
  const p = auroraPass(state, now);
  if (!p?.ready) return null;
  const a = auroraRec(state, now).fest.aurora;
  const given = {};
  const add = (g) => { for (const [k, v] of Object.entries(grantReward(state, g))) given[k] = (given[k] ?? 0) + v; };
  for (const t of p.tiers) {
    if (!t.reached) continue;
    if (!t.freeClaimed) { a.free.push(t.tier); add(t.free); }
    if (p.premium && !t.premClaimed) { a.prem.push(t.tier); add(t.premium); }
  }
  return { given };
}
// Passe premium : débloqué avec des gemmes, pour toute la durée du Festival.
export function unlockAuroraPremium(state, now = liveNow()) {
  const rec = auroraRec(state, now);
  if (!rec || rec.fest.aurora.premium) return false;
  if ((state.gems ?? 0) < AURORA_FEST.pass.premiumGems) return false;
  state.gems -= AURORA_FEST.pass.premiumGems;
  rec.fest.aurora.premium = true;
  return true;
}

// ---- Cadeaux du calendrier (24 → 26/12) -----------------------------------------------------------------------------
export function auroraGifts(state, now = liveNow()) {
  const rec = auroraRec(state, now);
  const today = dayKey(now);
  return AURORA_FEST.gifts.map((g) => ({ ...g, today: g.day === today, past: dayEnd(g.day) <= now,
    claimed: Boolean(rec?.fest.aurora.gifts.includes(g.day)), ready: Boolean(rec) && g.day === today && !rec.fest.aurora.gifts.includes(g.day) }));
}
export function claimAuroraGift(state, now = liveNow()) {
  const g = auroraGifts(state, now).find((x) => x.ready);
  if (!g) return null;
  auroraRec(state, now).fest.aurora.gifts.push(g.day);
  return { given: grantReward(state, g.give), day: g.day };
}

// Pastilles des tuiles de la page du Festival.
export function auroraBadges(state, now = liveNow()) {
  const p = auroraPass(state, now);
  const gifts = auroraGifts(state, now).filter((g) => g.ready).length;
  return { pass: p?.ready ?? 0, gifts };
}

export { auroraWeek };

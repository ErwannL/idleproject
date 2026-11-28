// v10.22 (3.3) : classement d'AURORAX, le world boss colossal du Festival des Aurores (data/grand-bosses.js).
// Règles : 3 essais par jour, MEILLEUR score gardé (jamais cumulé), récompenses selon la tranche (top 1 %, 10 %, 50 %)
// et ligue de guilde. Le combat est celui de tous les grands boss (core/world-boss.js, WorldBossFight, bossId 'aurorax') ;
// le classement réutilise celui du World Boss / des Fêtes côté serveur (server/guilds.mjs : période « aurora-… »,
// AURORA_RULES, route /api/worldboss/aurora et /api/worldboss/ranking?mode=event&period=aurora-…).
// Progression locale : state.economy.events['aurorax'].boss (même enregistrement que les fêtes, gardé par la sauvegarde).
// Branchement de l'écran (page de l'événement) :
//   openWorldBoss(state, { start: () => startAurorax(state, () => bossHpForDay(state)), finish: (s, r) => finishAurorax(state, s, r),
//     left: () => auroraxStatus(state).left })  puis envoyer auroraxReport(setup, result, state) au serveur.
import { ensureEconomy } from './wallet.js';
import { attemptSeed } from './world-boss.js';
import { computeHeroStats } from './stats.js';

export const AURORA_RANKING = {
  bossId: 'aurorax',
  attemptsPerDay: 3,
  // Tranches (part des joueurs strictement devant) et récompenses de fin de festival (valeurs provisoires, gemmes).
  brackets: [
    { id: 'top1', max: 0.01, rewards: { gems: 1500, shards: 60 } },
    { id: 'top10', max: 0.1, rewards: { gems: 800, shards: 30 } },
    { id: 'top50', max: 0.5, rewards: { gems: 400, shards: 15 } },
  ],
  participant: { gems: 150 },
  // Ligue de guilde : moyenne des meilleurs scores des 10 meilleurs membres ; récompense des contributeurs.
  guild: { topN: 10, rewards: { top1: { gems: 500 }, top10: { gems: 300 }, top50: { gems: 150 } } },
};

const KEY = 'aurorax';
const dayKey = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// Période du classement (une par festival : décembre de l'année).
export const auroraPeriod = (now = Date.now()) => `aurora-${new Date(now).getFullYear()}`;

function rec(state) {
  const eco = ensureEconomy(state);
  eco.events[KEY] ??= { cleared: 0, coins: 0, bought: {}, goals: {}, claimed: [], boss: { day: '', used: 0, best: 0 }, fragment: false };
  return eco.events[KEY];
}

export function auroraxStatus(state, now = Date.now()) {
  const b = rec(state).boss;
  const today = dayKey(now);
  const used = b.day === today ? b.used : 0;
  return { perDay: AURORA_RANKING.attemptsPerDay, used, left: Math.max(0, AURORA_RANKING.attemptsPerDay - used), best: b.best ?? 0 };
}

// Un essai : null si les 3 essais du jour sont pris. PV du boss fixés au 1er essai du jour (comme les fêtes).
export function startAurorax(state, hpOf, now = Date.now()) {
  if (auroraxStatus(state, now).left <= 0) return null;
  const r = rec(state);
  const today = dayKey(now);
  if (r.boss.day !== today) r.boss = { day: today, used: 0, best: r.boss.best ?? 0, today: 0, todayBest: 0, hp: 0, tiers: 0 };
  if (!(r.boss.hp > 0)) r.boss.hp = Math.max(1, Math.round(hpOf()));
  r.boss.used += 1;
  const period = auroraPeriod(now);
  return { event: period, day: today, attempt: r.boss.used, seed: attemptSeed(`${period}#${today}`, r.boss.used), maxHp: r.boss.hp, bossId: KEY };
}

// Fin d'un essai : seul le meilleur score compte.
export function finishAurorax(state, setup, result) {
  const r = rec(state);
  if (!setup || setup.bossId !== KEY || r.boss.day !== setup.day) return null;
  const damage = Math.max(0, Math.floor(result.damage));
  const record = damage > (r.boss.best ?? 0);
  r.boss.best = Math.max(r.boss.best ?? 0, damage);
  r.boss.todayBest = Math.max(r.boss.todayBest ?? 0, damage);
  r.boss.tiers = Math.max(r.boss.tiers ?? 0, result.tiers ?? 0);
  return { damage, record, best: r.boss.best, tiers: result.tiers ?? 0, left: auroraxStatus(state).left };
}

// Rapport pour le serveur (POST /api/worldboss/report) : mode 'event', période « aurora-… ».
export function auroraxReport(setup, result, state) {
  return { mode: 'event', event: setup.event, damage: Math.floor(result.damage), tiers: result.tiers ?? 0, power: Math.round(computeHeroStats(state).combatPower ?? 0) };
}

// Tranche d'après le nombre de joueurs devant (même calcul que le serveur) et sa récompense.
export function auroraBracket(ahead, total) {
  if (!(total > 0)) return null;
  const share = ahead / total;
  const b = AURORA_RANKING.brackets.find((x) => share < x.max);
  return b ? { id: b.id, rewards: b.rewards } : { id: 'part', rewards: AURORA_RANKING.participant };
}

// v10.23 lot C-1 : Défis du grand événement (C4). 5 défis, un nouveau tous les 3 jours (jours 1, 4, 7, 10, 13), chacun avec
// une condition d'équipe ou de durée et des modificateurs repris de core/challenge.js (CHALLENGE_MODIFIERS, lecture seule).
// Combat résolu d'un coup comme la Carte : dégâts réels du héros × durée contre les PV réels du gardien, règles appliquées.
import { EVENT_CHALLENGES } from '../data/event-relics.js';
import { COMPANION_ROLES, ROLES } from '../data/synergies.js';
import { modifierById } from './challenge.js';
import { currentFest, festEarn, festEnsure, festGuardianPreview, festStageLevel } from './fest.js';
import { grantReward } from './rewards.js';
import { liveNow } from './live.js';
import { trackMissions } from './missions.js';
import { expRecord, relicBonus } from './event-relics.js';

// Produit (ou drapeau) d'une règle sur les modificateurs d'un défi.
export function challengeMod(c, key) {
  let out = null;
  for (const id of c.mods) {
    const v = modifierById(id)?.[key];
    if (v === undefined) continue;
    out = typeof v === 'number' ? (out ?? 1) * v : v;
  }
  return out;
}

// Condition d'équipe : renvoie null si elle est remplie, sinon la raison.
export function teamProblem(state, c) {
  const team = (state.companions?.equipped ?? []).filter(Boolean);
  const roles = team.map((id) => COMPANION_ROLES[id]);
  if (c.only) {
    if (!team.length || roles.some((r) => r !== c.only)) return `Équipe de ${ROLES[c.only].label}s seulement`;
  }
  if (c.without && roles.includes(c.without)) return `Retire les ${ROLES[c.without].label}s de l'équipe`;
  return null;
}

export function challengeStatus(state, now = liveNow()) {
  const f = currentFest(now);
  if (!f || f.kind !== 'grand') return null;
  const e = expRecord(state, f);
  const list = EVENT_CHALLENGES.map((c) => {
    const open = f.day >= c.day;
    const done = e.challenges.done.includes(c.id);
    return { ...c, open, done, best: e.challenges.best[c.id] ?? 0, problem: open ? teamProblem(state, c) : null,
      mods: c.mods.map((id) => modifierById(id)).filter(Boolean), level: festStageLevel(state, c.stage),
      seconds: c.seconds + Math.round(relicBonus(state, 'challengeSeconds', now)) };
  });
  const next = EVENT_CHALLENGES.find((c) => f.day < c.day);
  return { list, cleared: e.challenges.done.length, play: f.phase === 'play', nextDay: next?.day ?? null };
}

// `power` = { dps, hpOf(level) } (main.js, comme festFight).
export function startEventChallenge(state, id, power, now = liveNow()) {
  const f = currentFest(now);
  if (!f || f.kind !== 'grand') return { error: 'closed' };
  if (f.phase !== 'play') return { error: 'pause' };
  const c = EVENT_CHALLENGES.find((x) => x.id === id);
  if (!c) return { error: 'unknown' };
  if (f.day < c.day) return { error: 'locked' };
  const problem = teamProblem(state, c);
  if (problem) return { error: 'team', problem };
  const e = expRecord(state, f);
  const seconds = c.seconds + relicBonus(state, 'challengeSeconds', now);
  const dmg = (challengeMod(c, 'heroDamage') ?? 1) * (1 + relicBonus(state, 'challengeDamage', now));
  const hp = Math.min(power.hpOf(festStageLevel(state, c.stage)), festGuardianPreview(state, c.stage, now) ?? Infinity) /* v10.25 : force de référence prise à l'Expédition */ * (challengeMod(c, 'enemyHp') ?? 1) * (challengeMod(c, 'instantRage') ? 1.2 : 1);
  const dealt = power.dps * dmg * seconds;
  const pct = Math.min(1000, Math.round((dealt / Math.max(1, hp)) * 100));
  e.challenges.best[c.id] = Math.max(e.challenges.best[c.id] ?? 0, pct);
  if (dealt < hp) return { won: false, dealt, hp, pct };
  if (e.challenges.done.includes(c.id)) return { won: true, dealt, hp, pct, again: true };
  e.challenges.done.push(c.id);
  trackMissions(state, 'challenge_clears', 1);
  const rec = festEnsure(state, f);
  const coins = festEarn(rec, c.coins * (1 + relicBonus(state, 'coinGain', now)));
  return { won: true, dealt, hp, pct, reward: { coins, given: grantReward(state, c.give) } };
}

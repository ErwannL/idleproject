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
  // v10.27.0 (D) : seuls les compagnons (qui ont un rôle) comptent ; un familier n'empêche plus « Mages seulement ».
  const team = (state.companions?.equipped ?? []).filter((id) => id && COMPANION_ROLES[id]);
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

// v10.27.0 (D) : chiffres d'un défi, calculés une seule fois ici pour l'aperçu (« Gardien : X PV · tu fais Y en 30 s ») et
// pour le combat : PV du gardien (règles du défi comprises) et dégâts de l'équipe sur la durée.
function challengeNumbers(state, c, power, now) {
  const seconds = c.seconds + relicBonus(state, 'challengeSeconds', now);
  const dmg = (challengeMod(c, 'heroDamage') ?? 1) * (1 + relicBonus(state, 'challengeDamage', now));
  // Test du grand événement : le gardien suit la courbe de l'Expédition (force figée au 1er combat) quand elle est connue ;
  // avant, min(PV du niveau du record, courbe) rendait chaque Défi gagné « en moins d'une seconde ».
  const base = festGuardianPreview(state, c.stage, now) ?? power.hpOf(festStageLevel(state, c.stage));
  const hp = base * (challengeMod(c, 'enemyHp') ?? 1) * (challengeMod(c, 'instantRage') ? 1.2 : 1);
  return { seconds, hp, dealt: power.dps * dmg * seconds };
}
// v10.27.0 (D) : aperçu sans rien modifier → { need, have, ratio, win, seconds } ou null.
export function challengePreview(state, id, power, now = liveNow()) {
  const f = currentFest(now);
  const c = EVENT_CHALLENGES.find((x) => x.id === id);
  if (!f || f.kind !== 'grand' || !c || !(power?.dps >= 0)) return null;
  const { seconds, hp, dealt } = challengeNumbers(state, c, power, now);
  return { need: hp, have: dealt, ratio: hp > 0 ? dealt / hp : 1, win: dealt >= hp, seconds };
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
  const { hp, dealt } = challengeNumbers(state, c, power, now); // v10.27.0 (D) : mêmes chiffres que l'aperçu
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

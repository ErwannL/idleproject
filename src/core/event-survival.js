// v10.23 lot C-3 : SURVIE DES COMPAGNONS — moteur (règles et récompenses : data/event-survival.js).
// Pendant le grand événement (jours 1 à 14, phase de jeu). Enregistrement : rec.fest.survival =
//   { day, tries, best, bestUnit, claimed: [10..70], run: { v: 2, unit, wave, hp (‰ des PV max), upgrades: [], offer: [] | null, seed } | null }.
// v10.34.0 : VRAIE SURVIE. `survivalFight` enchaîne les vagues sans s'arrêter jusqu'à la chute du compagnon (PV à 0),
// avec une pause toutes les SURVIVAL_RULES.pickEvery vagues pour choisir 1 amélioration sur 3. Pas de vies, pas de
// dernière vague. Pour chaque vague : durée = PV de la vague / dégâts du compagnon ; PV perdus = durée × pression.
// `power` = { dps, hpOf(niveau) } ; dps = dégâts par seconde du héros ; le compagnon en porte une part
// (SURVIVAL_RULES.unitShare × son multiplicateur).
// Missions : trackMissions('survival_wave', +n) seulement quand le record monte (jamais compté deux fois).
import { SURVIVAL_REWARDS, SURVIVAL_RULES, SURVIVAL_UPGRADES } from '../data/event-survival.js';
import { currentFest, festEnsure, festGoldMinutes, festScaleGive } from './fest.js'; // v10.39 : or qui suit la progression
import { companionById, companionMultiplier } from './companions.js';
import { grantReward } from './rewards.js';
import { dayKey } from './income.js';
import { liveNow } from './live.js';
import { trackMissions } from './missions.js';

const S = SURVIVAL_RULES;
// Point d'accroche pour les reliques du mois (lot C-1 : relicBonus('survivalTries')) : essais en plus par jour.
export const SURVIVAL_HOOKS = { extraTries: () => 0 };

const open = (f) => Boolean(f) && f.kind === 'grand';
const playing = (f) => open(f) && f.phase === 'play';
function rec(state, f, now) {
  const r = festEnsure(state, f);
  r.fest.survival ??= { day: '', tries: 0, best: 0, bestUnit: '', claimed: [], run: null };
  const s = r.fest.survival;
  const today = dayKey(now);
  if (s.day !== today) { s.day = today; s.tries = 0; }
  return s;
}
export const survivalTriesMax = (state, now = liveNow()) => S.triesPerDay + Math.max(0, Math.floor(SURVIVAL_HOOKS.extraTries(state, now) ?? 0));
// Compagnons du mois : vedette de la bannière et héros gratuit de la feuille en cours.
export const survivalFeatured = (f) => [f?.featured, f?.freeHero].filter(Boolean);
export const isSurvivalFeatured = (f, id) => survivalFeatured(f).includes(id);

const sum = (run, key) => (run?.upgrades ?? []).reduce((a, id) => a + (SURVIVAL_UPGRADES[id]?.[key] ?? 0), 0);
export const survivalDamageMult = (run) => 1 + sum(run, 'dmg');
export const survivalArmor = (run) => Math.min(0.6, sum(run, 'armor'));
export const survivalTough = (run) => Math.max(-0.5, Math.min(0.7, sum(run, 'tough'))); // dégâts reçus −x
export const survivalRegen = (run) => S.regen + sum(run, 'regen');
// PV perdus par seconde de combat (part des PV max) à la vague n, après « Peau de givre » / « Frénésie ».
export const survivalPressure = (run, n) => (S.pressure.base + S.pressure.per * n) * (1 - survivalTough(run));
export const survivalWaveLevel = (state, n) => {
  const best = Math.max(1, state.records?.bestStage ?? 1, state.maxStage ?? 1);
  return Math.max(1, Math.round(best * (S.scale.from + S.scale.per * n)));
};
// Dégâts par seconde du compagnon seul (avant améliorations) ; ×2 pour un compagnon du mois.
export function survivalUnitDps(state, f, unitId, heroDps) {
  const owned = state.companions?.owned?.[unitId];
  if (!owned || owned.trial) return 0;
  return Math.max(0, heroDps) * S.unitShare * companionMultiplier(state, unitId) * (isSurvivalFeatured(f, unitId) ? S.featuredMult : 1);
}

export function survivalStatus(state, now = liveNow()) {
  const f = currentFest(now);
  if (!open(f)) return null;
  const s = rec(state, f, now);
  const max = survivalTriesMax(state, now);
  return {
    open: playing(f), tries: s.tries, triesMax: max, triesLeft: Math.max(0, max - s.tries), best: s.best, bestUnit: s.bestUnit,
    run: s.run, featured: survivalFeatured(f), pickEvery: S.pickEvery,
    rewards: Object.entries(SURVIVAL_REWARDS).map(([w, give]) => ({ wave: Number(w), give: festScaleGive(state, give), ...(give.gold > 0 ? { goldMinutes: festGoldMinutes(give.gold) } : {}), ready: s.best >= Number(w) && !s.claimed.includes(Number(w)), claimed: s.claimed.includes(Number(w)) })),
  };
}

const seedOf = (str) => { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };
export function startSurvival(state, unitId, now = liveNow()) {
  const f = currentFest(now);
  if (!playing(f)) return null;
  const s = rec(state, f, now);
  const c = companionById(unitId);
  const owned = state.companions?.owned?.[unitId];
  if (s.run || !c || !owned || owned.trial || s.tries >= survivalTriesMax(state, now)) return null;
  s.tries += 1;
  s.run = { v: 2, unit: unitId, wave: 1, hp: 1000, upgrades: [], offer: null, seed: seedOf(`${f.id}#${dayKey(now)}#${s.tries}#${unitId}`) };
  return s.run;
}

// Offre de 3 améliorations différentes après la vague n (graine de l'essai : même tirage au rechargement).
export function survivalOffer(seed, n) {
  const ids = Object.keys(SURVIVAL_UPGRADES);
  let h = (seed ^ Math.imul(n + 1, 2654435761)) >>> 0;
  const out = [];
  while (out.length < 3) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const id = ids[h % ids.length];
    if (!out.includes(id)) out.push(id);
  }
  return out;
}
function endRun(s) {
  // vagues tenues = `wave` − 1 (`wave` = la prochaine vague à jouer, ou celle où le compagnon est tombé)
  const reached = s.run.wave - 1;
  const out = { unit: s.run.unit, waves: Math.max(0, reached), best: s.best };
  s.run = null;
  return out;
}

// v10.34.0 : combat continu. Joue les vagues l'une après l'autre à partir de `run.wave`, jusqu'à la chute du
// compagnon (fin de l'essai) ou jusqu'à la prochaine amélioration (toutes les `pickEvery` vagues).
// Retour : { waves: [{ wave, secs, hp, dps, from, to, won }], died, wave (dernière jouée), record?, end?, offer? }.
// from / to = PV du compagnon (‰) avant / après la vague ; une vague perdue a won = false et to = 0.
export function survivalFight(state, power, now = liveNow()) {
  const f = currentFest(now);
  if (!open(f)) return { error: 'closed' };
  if (!playing(f)) return { error: 'pause' };
  const s = rec(state, f, now);
  const run = s.run;
  if (!run || run.offer) return { error: 'state' };
  const dps = survivalUnitDps(state, f, run.unit, power.dps) * survivalDamageMult(run);
  const waves = [];
  let hp = Math.max(0, Math.min(1000, run.hp ?? 1000)) / 1000;
  const best0 = s.best;
  let died = false;
  for (let k = 0; k < S.maxSegment; k += 1) {
    const n = run.wave;
    const waveHp = power.hpOf(survivalWaveLevel(state, n)) * (1 - survivalArmor(run));
    const secs = dps > 0 ? waveHp / dps : Infinity;
    const loss = secs * survivalPressure(run, n);
    const from = hp;
    if (loss >= hp) { // le compagnon tombe pendant cette vague
      waves.push({ wave: n, secs: Number.isFinite(secs) ? secs : 999, hp: waveHp, dps, from: Math.round(from * 1000), to: 0, won: false, left: dps > 0 && Number.isFinite(secs) ? 1 - hp / loss : 1 });
      died = true;
      break;
    }
    hp = Math.min(1, hp - loss + survivalRegen(run));
    waves.push({ wave: n, secs, hp: waveHp, dps, from: Math.round(from * 1000), to: Math.round(hp * 1000), won: true });
    if (n > s.best) { s.best = n; s.bestUnit = run.unit; }
    run.wave = n + 1;
    if (n % S.pickEvery === 0) { run.offer = survivalOffer(run.seed, n); break; }
  }
  run.hp = Math.max(0, Math.round(hp * 1000));
  const out = { waves, died, wave: waves.at(-1)?.wave ?? run.wave, dealt: dps };
  if (s.best > best0) { out.record = s.best - best0; trackMissions(state, 'survival_wave', out.record); } // record : missions comptées une seule fois
  out.ready = Object.keys(SURVIVAL_REWARDS).map(Number).filter((w) => w > best0 && w <= s.best && !s.claimed.includes(w));
  if (died) out.end = endRun(s);
  else out.offer = run.offer;
  return out;
}

export function survivalPick(state, id, now = liveNow()) {
  const f = currentFest(now);
  if (!playing(f)) return null;
  const s = rec(state, f, now);
  const run = s.run;
  if (!run?.offer?.includes(id)) return null;
  const u = SURVIVAL_UPGRADES[id];
  run.upgrades.push(id);
  if (u.heal) run.hp = Math.min(1000, (run.hp ?? 1000) + Math.round(u.heal * 1000));
  run.offer = null;
  return run;
}

export function survivalQuit(state, now = liveNow()) {
  const f = currentFest(now);
  if (!open(f)) return null;
  const s = rec(state, f, now);
  return s.run ? endRun(s) : null;
}

// Récompense d'une vague palier (10, 20 … 70) : une fois par mois, quand le record l'a atteinte.
export function claimSurvivalWave(state, wave, now = liveNow()) {
  const f = currentFest(now);
  if (!open(f)) return null;
  const s = rec(state, f, now);
  const w = Number(wave);
  const give = SURVIVAL_REWARDS[w];
  if (!give || s.best < w || s.claimed.includes(w)) return null;
  s.claimed.push(w);
  return { wave: w, given: grantReward(state, festScaleGive(state, give)) }; // v10.39 : or à l'échelle du joueur
}

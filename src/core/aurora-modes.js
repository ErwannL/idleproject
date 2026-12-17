// v10.22 (3.5) : moteur des MODES du Festival des Aurores (data/aurora-modes.js) — Brèche des Aurores, Pêche sur glace,
// Histoire en 14 épisodes, Missions. Progression : state.auroraModes (sanitizeAuroraModes à la lecture de la sauvegarde).
// Monnaie : les Aurores de l'événement (core/aurora-fest.js) ; voir « Monnaie » plus bas.
// Combats : `power` = { dps, hpOf(stage) } (même règle que la Brèche des Fêtes, core/fest.js riftFight).
import { AURORA_BLESSINGS, AURORA_DAILY, AURORA_EVENT, AURORA_FEST, AURORA_FISHING, AURORA_MISSION_TYPES, AURORA_RIFT, AURORA_STORY, AURORA_STORY_RULES } from '../data/aurora-modes.js';
import { grantReward } from './rewards.js';
import { auroraRec } from './aurora-fest.js';
import { UNITS } from '../data/banners.js';
import { festEarn } from './fest.js';
import { dayKey } from './income.js';
import { liveNow } from './live.js';

const DAY = 24 * 3600 * 1000;
const RF = AURORA_RIFT;
const FI = AURORA_FISHING;
const ST = AURORA_STORY_RULES;
const at = ([y, m, d]) => new Date(y, m - 1, d).getTime();

// ---- Calendrier -----------------------------------------------------------------------------------------------------
export function auroraFest(now = liveNow()) {
  const start = at(AURORA_FEST.start);
  const end = at(AURORA_FEST.end);
  if (now < start || now >= end) return null;
  const day = Math.min(AURORA_FEST.days, Math.floor((now - start) / DAY) + 1);
  return { id: AURORA_FEST.id, start, end, day, days: AURORA_FEST.days, week: day <= 7 ? 1 : 2, fishing: day >= AURORA_FEST.fishingFrom };
}

// ---- Sauvegarde -----------------------------------------------------------------------------------------------------
export function emptyAuroraModes() {
  return {
    coins: 0, seen: [],
    rift: { stock: RF.perDay, refill: '', run: null, best: 0, firsts: [], codex: [] },
    fish: { day: '', used: 0, bite: null, week: { key: 0, best: 0, name: '' }, total: 0 },
    story: { done: [], trials: [], tried: [] },
    missions: { day: '', p: {}, done: [], goals: {}, claimed: [] },
  };
}
export function sanitizeAuroraModes(raw) {
  const out = emptyAuroraModes();
  if (!raw || typeof raw !== 'object') return out;
  const int = (v, max = 1e9) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
  const num = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0);
  const str = (v, n = 16) => (typeof v === 'string' ? v.slice(0, n) : '');
  const ids = (a, ok, n) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string' && ok(x)))].slice(0, n) : []);
  const nums = (a, max) => (Array.isArray(a) ? [...new Set(a.filter((x) => Number.isInteger(x) && x > 0 && x <= max))] : []);
  const map = (o, keys) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => keys.includes(k)).map(([k, v]) => [k, int(v)]));
  const bless = (x) => Object.hasOwn(AURORA_BLESSINGS, x);
  out.coins = int(raw.coins);
  out.seen = ids(raw.seen, (x) => /^\d{4}-\d\d-\d\d$/.test(x), AURORA_FEST.days);
  const r = raw.rift ?? {};
  const run = r.run && typeof r.run === 'object' ? r.run : null;
  out.rift = {
    stock: Number.isFinite(r.stock) ? int(r.stock, RF.maxStock) : RF.perDay, refill: str(r.refill, 10), best: int(r.best, RF.floors),
    firsts: nums(r.firsts, RF.floors), codex: ids(r.codex, bless, 6),
    run: run ? { floor: Math.max(1, int(run.floor, RF.floors + 1)), hearts: int(run.hearts, 20), blessings: [],
      offer: Array.isArray(run.offer) ? ids(run.offer, bless, 3) : null, coins: int(run.coins), seed: int(run.seed, 2 ** 32) } : null,
  };
  if (out.rift.run) out.rift.run.blessings = Array.isArray(run.blessings) ? run.blessings.filter((x) => typeof x === 'string' && bless(x)).slice(0, 12) : [];
  const f = raw.fish ?? {};
  const w = f.week ?? {};
  out.fish = { day: str(f.day, 10), used: int(f.used, FI.linesPerDay), bite: f.bite && typeof f.bite === 'object' ? { coins: int(f.bite.coins, 100) } : null,
    week: { key: int(w.key, 2), best: num(w.best, 100), name: str(w.name, 40) }, total: int(f.total) };
  const s = raw.story ?? {};
  const trialIds = Object.values(ST.trials).map((t) => t.hero);
  out.story = { done: nums(s.done, AURORA_STORY.length), trials: ids(s.trials, (x) => trialIds.includes(x), 2), tried: ids(s.tried, (x) => trialIds.includes(x), 2) };
  const m = raw.missions ?? {};
  const types = Object.keys(AURORA_MISSION_TYPES);
  out.missions = { day: str(m.day, 10), p: map(m.p, types), done: ids(m.done, (x) => AURORA_DAILY.some((d) => d.id === x), 5),
    goals: map(m.goals, types), claimed: ids(m.claimed, (x) => AURORA_EVENT.some((e) => e.id === x), 10) };
  return out;
}

function rec(state) {
  state.auroraModes ??= emptyAuroraModes();
  return state.auroraModes;
}
// Le jour est compté (connexion) dès qu'un mode est regardé pendant l'événement.
function touch(state, now) {
  const r = rec(state);
  const d = dayKey(now);
  if (r.missions.day !== d) Object.assign(r.missions, { day: d, p: {}, done: [] });
  if (!r.seen.includes(d)) { r.seen.push(d); r.missions.goals.login = r.seen.length; }
  return r;
}

// ---- Monnaie --------------------------------------------------------------------------------------------------------
// v10.22 (intégration) : UNE seule monnaie, les Aurores de l'événement (core/aurora-fest.js, state.economy.events.aurora_fest
// .coins, compteur en haut de la page du Festival). Les gains des modes y vont (et comptent pour le passe : fest.earned).
// Hors du Festival (ou si la fête n'est pas connue), ils attendent dans state.auroraModes.coins, versés à la première occasion
// (migration des sauvegardes qui ont gagné des Aurores avant la fusion).
function festCoins(state, now) {
  const fr = auroraRec(state, now);
  const r = rec(state);
  if (fr && r.coins > 0) { festEarn(fr, r.coins); r.coins = 0; } // réserve d'avant l'unification
  return fr;
}
export function addAurora(state, n, now = liveNow()) {
  const c = Math.max(0, Math.round(n));
  if (!c) return 0;
  const fr = festCoins(state, now);
  if (fr) festEarn(fr, c);
  else rec(state).coins += c;
  return c;
}
export function auroraBalance(state, now = liveNow()) {
  const fr = festCoins(state, now);
  return fr ? fr.coins : rec(state).coins;
}

// ---- Missions -------------------------------------------------------------------------------------------------------
const label = (m) => AURORA_MISSION_TYPES[m.type].replace('{n}', m.n.toLocaleString('fr-FR')).replace(/^(Terminer 1 épisode)s$/, '$1');
// Appelé par trackMissions (core/missions.js) et par les modes eux-mêmes.
export function auroraTrack(state, type, amount = 1, now = liveNow()) {
  if (!auroraFest(now) || !Object.hasOwn(AURORA_MISSION_TYPES, type) || type === 'login') return;
  const m = touch(state, now).missions;
  m.p[type] = (m.p[type] ?? 0) + amount;
  m.goals[type] = (m.goals[type] ?? 0) + amount;
}
export function auroraMissions(state, now = liveNow()) {
  const f = auroraFest(now);
  if (!f) return null;
  const m = touch(state, now).missions;
  const daily = AURORA_DAILY.map((d) => {
    const p = Math.min(d.n, d.type === 'login' ? 1 : m.p[d.type] ?? 0);
    const done = m.done.includes(d.id);
    return { ...d, label: label(d), p, done, ready: !done && p >= d.n };
  });
  const event = AURORA_EVENT.map((e) => {
    const p = Math.min(e.n, m.goals[e.type] ?? 0);
    const done = m.claimed.includes(e.id);
    return { ...e, label: label(e), p, done, ready: !done && p >= e.n };
  });
  return { daily, event };
}
export function claimAuroraMission(state, id, now = liveNow()) {
  const list = auroraMissions(state, now);
  if (!list) return null;
  const m = rec(state).missions;
  const d = list.daily.find((x) => x.id === id);
  if (d) {
    if (!d.ready) return null;
    m.done.push(id);
    return { coins: addAurora(state, d.coins, now), given: {} };
  }
  const e = list.event.find((x) => x.id === id);
  if (!e?.ready) return null;
  m.claimed.push(id);
  return { coins: addAurora(state, e.coins, now), given: grantReward(state, e.give) };
}
// « Tout récupérer ».
export function claimAuroraAll(state, now = liveNow()) {
  const list = auroraMissions(state, now);
  if (!list) return null;
  let coins = 0;
  const given = {};
  for (const x of [...list.daily, ...list.event].filter((y) => y.ready)) {
    const r = claimAuroraMission(state, x.id, now);
    coins += r.coins;
    for (const [k, v] of Object.entries(r.given)) given[k] = (given[k] ?? 0) + v;
  }
  return coins ? { coins, given } : null;
}

// ---- Brèche des Aurores ---------------------------------------------------------------------------------------------
function riftRec(state, now) {
  const r = rec(state).rift;
  const today = dayKey(now);
  if (!r.refill) r.refill = today;
  if (r.refill !== today) {
    const days = Math.max(1, Math.round((new Date(`${today}T12:00:00`) - new Date(`${r.refill}T12:00:00`)) / DAY));
    r.stock = Math.min(RF.maxStock, r.stock + RF.perDay * days);
    r.refill = today;
  }
  return r;
}
const blessSum = (run, key) => (run?.blessings ?? []).reduce((s, b) => s + (AURORA_BLESSINGS[b]?.[key] ?? 0), 0);
const bestStage = (state) => Math.max(1, state.records?.bestStage ?? 1, state.maxStage ?? 1);
export const auroraRiftLevel = (state, n) => Math.max(1, Math.round(bestStage(state) * (RF.scale.from + RF.scale.per * n)));
export const auroraRiftSeconds = (run) => Math.max(10, RF.fightSeconds + blessSum(run, 'secs'));
export const auroraRiftCoins = (run, n) => Math.round((RF.coins.base + RF.coins.per * n) * (1 + blessSum(run, 'coins')));
const seedOf = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

export function auroraRiftStatus(state, now = liveNow()) {
  const f = auroraFest(now);
  if (!f) return null;
  touch(state, now);
  const r = riftRec(state, now);
  return { stock: r.stock, maxStock: RF.maxStock, perDay: RF.perDay, run: r.run, best: r.best, firsts: r.firsts, codex: r.codex, floors: RF.floors };
}
export function auroraRiftStart(state, now = liveNow()) {
  if (!auroraFest(now)) return null;
  const r = riftRec(state, now);
  if (r.run || r.stock <= 0) return null;
  r.stock -= 1;
  r.run = { floor: 1, hearts: RF.hearts, blessings: [], offer: null, coins: 0, seed: seedOf(`${AURORA_FEST.id}#${dayKey(now)}#${r.stock}#${r.best}#${r.codex.length}`) };
  return r.run;
}
function endRun(r) {
  const cleared = Math.min(RF.floors, r.run.floor - (r.run.offer ? 0 : 1));
  r.best = Math.max(r.best, cleared);
  const out = { cleared, coins: r.run.coins };
  r.run = null;
  return out;
}
export function auroraRiftOffer(seed, n) {
  const ids = Object.keys(AURORA_BLESSINGS);
  let h = (seed ^ Math.imul(n + 1, 2654435761)) >>> 0;
  const out = [];
  while (out.length < 3) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const id = ids[h % ids.length];
    if (!out.includes(id)) out.push(id);
  }
  return out;
}
export function auroraRiftFight(state, power, now = liveNow()) {
  if (!auroraFest(now)) return { error: 'closed' };
  const r = riftRec(state, now);
  const run = r.run;
  if (!run || run.offer) return { error: 'state' };
  const n = run.floor;
  const hp = power.hpOf(auroraRiftLevel(state, n)) * (n === RF.bossFloor ? 1.15 : 1); // vague 10 : mini Aurorax
  const dealt = power.dps * auroraRiftSeconds(run) * (1 + blessSum(run, 'dmg'));
  if (dealt < hp) {
    run.hearts -= 1;
    const out = { won: false, floor: n, dealt, hp, hearts: run.hearts };
    if (run.hearts <= 0) out.end = endRun(r);
    return out;
  }
  const coins = addAurora(state, auroraRiftCoins(run, n), now);
  run.coins += coins;
  auroraTrack(state, 'rift', 1, now);
  const out = { won: true, floor: n, dealt, hp, coins };
  const bonus = RF.firstClear[n];
  if (bonus && !r.firsts.includes(n)) { r.firsts.push(n); out.given = grantReward(state, bonus); }
  if (n >= RF.floors) { run.floor = n + 1; out.end = endRun(r); return out; }
  run.offer = auroraRiftOffer(run.seed, n);
  return out;
}
export function auroraRiftPick(state, id, now = liveNow()) {
  if (!auroraFest(now)) return null;
  const r = riftRec(state, now);
  const run = r.run;
  if (!run?.offer?.includes(id)) return null;
  run.blessings.push(id);
  run.hearts += AURORA_BLESSINGS[id].hearts ?? 0;
  if (!r.codex.includes(id)) r.codex.push(id); // codex : chaque bénédiction trouvée est gardée
  run.offer = null;
  run.floor += 1;
  return run;
}
export function auroraRiftQuit(state, now = liveNow()) {
  const r = rec(state).rift;
  return r.run ? endRun(r) : null;
}

// ---- Pêche sur glace ------------------------------------------------------------------------------------------------
function fishRec(state, now) {
  const fr = rec(state).fish;
  const d = dayKey(now);
  if (fr.day !== d) Object.assign(fr, { day: d, used: 0 });
  const f = auroraFest(now);
  if (f && fr.week.key !== f.week) fr.week = { key: f.week, best: 0, name: '' };
  return fr;
}
export function auroraFishStatus(state, now = liveNow()) {
  const f = auroraFest(now);
  if (!f) return null;
  touch(state, now);
  const fr = fishRec(state, now);
  return { open: f.fishing, opensDay: AURORA_FEST.fishingFrom, left: Math.max(0, FI.linesPerDay - fr.used), lines: FI.linesPerDay, bite: fr.bite, record: fr.week, total: fr.total };
}
// Qualité d'un lancer d'après la position du curseur (0..1, centre = parfait).
export function fishQuality(pos) {
  const d = Math.abs(Math.max(0, Math.min(1, pos)) - 0.5);
  return d <= FI.perfect ? 'perfect' : d <= FI.good ? 'good' : 'miss';
}
function land(state, fr, quality, rate, rng, now) {
  const c = FI.catches[quality];
  const [lo, hi] = c.weight;
  const weight = Math.round((lo + (hi - lo) * rng()) * 10) / 10;
  const coins = addAurora(state, c.coins * rate, now);
  fr.used += 1;
  fr.total += 1;
  let record = false;
  if (weight > fr.week.best) { fr.week.best = weight; fr.week.name = c.name; record = true; }
  return { quality, name: c.name, weight, coins, record };
}
// Un lancer manuel. `rng` : tirage du poids et de la morsure de Glacéris.
export function auroraFishCast(state, pos, now = liveNow(), rng = Math.random) {
  const f = auroraFest(now);
  if (!f) return { error: 'closed' };
  if (!f.fishing) return { error: 'soon' };
  const fr = fishRec(state, now);
  if (fr.bite) return { error: 'bite' };
  if (fr.used >= FI.linesPerDay) return { error: 'empty' };
  const out = land(state, fr, fishQuality(pos), 1, rng, now);
  auroraTrack(state, 'fish', 1, now);
  if (rng() < FI.biteChance) { fr.bite = { coins: FI.bossCoins }; out.bite = true; }
  return out;
}
// « Pêche auto » : toutes les lignes restantes, prise « bonne » à 50 % des gains, sans Glacéris.
export function auroraFishAuto(state, now = liveNow(), rng = Math.random) {
  const f = auroraFest(now);
  if (!f?.fishing) return null;
  const fr = fishRec(state, now);
  if (fr.bite || fr.used >= FI.linesPerDay) return null;
  const out = [];
  while (fr.used < FI.linesPerDay) out.push(land(state, fr, 'good', FI.autoRate, rng, now));
  auroraTrack(state, 'fish', out.length, now);
  return { lines: out, coins: out.reduce((s, x) => s + x.coins, 0) };
}
// Glacéris a mordu : mini-combat court (world boss `glaceris` quand il existe ; sinon combat classique).
export function auroraFishFight(state, power, now = liveNow()) {
  if (!auroraFest(now)) return { error: 'closed' };
  const fr = fishRec(state, now);
  if (!fr.bite) return { error: 'state' };
  const hp = power.hpOf(Math.max(1, Math.round(bestStage(state) * FI.bossScale)));
  const dealt = power.dps * FI.bossSeconds;
  const won = dealt >= hp;
  const coins = won ? addAurora(state, fr.bite.coins, now) : 0;
  fr.bite = null;
  return { won, dealt, hp, coins, boss: FI.boss };
}

// v10.22 (intégration) : le même mini-combat joué contre le VRAI Glacéris (ui/world-boss.js, WorldBossFight `glaceris`),
// en combat court (FI.bossSeconds) ; vider sa barre = victoire. auroraFishFight reste le calcul sans scène (tests, repli).
export function auroraFishBossStart(state, power, now = liveNow()) {
  if (!auroraFest(now)) return null;
  const fr = fishRec(state, now);
  if (!fr.bite) return null;
  const hp = power.hpOf(Math.max(1, Math.round(bestStage(state) * FI.bossScale)));
  return { fish: true, bossId: FI.boss, seconds: FI.bossSeconds, maxHp: Math.max(1, Math.round(hp * 0.8)), seed: 4242 + fr.total };
}
export function auroraFishBossFinish(state, setup, result, now = liveNow()) {
  if (!setup?.fish || !auroraFest(now)) return null;
  const fr = fishRec(state, now);
  if (!fr.bite) return null;
  const won = (result?.cleared ?? 0) >= 1 || (result?.layer ?? 0) >= 1;
  const coins = won ? addAurora(state, fr.bite.coins, now) : 0;
  fr.bite = null;
  return { won, coins, damage: Math.floor(result?.damage ?? 0), boss: FI.boss };
}

// ---- Histoire -------------------------------------------------------------------------------------------------------
export function auroraStoryStatus(state, now = liveNow()) {
  const f = auroraFest(now);
  if (!f) return null;
  const s = touch(state, now).story;
  const episodes = AURORA_STORY.map((e, i) => {
    const n = i + 1;
    return { n, ...e, open: n <= f.day, done: s.done.includes(n), trial: ST.trials[n] ?? null, date: new Date(f.start + i * DAY + DAY / 2) };
  });
  return { day: f.day, episodes, done: s.done.length, trials: s.trials, tried: s.tried, next: episodes.find((e) => e.open && !e.done)?.n ?? null };
}
export const auroraStoryLevel = (state, n) => Math.max(1, Math.round(bestStage(state) * (ST.scale.from + ST.scale.per * n)));
export function auroraStoryFight(state, n, power, now = liveNow()) {
  const f = auroraFest(now);
  if (!f) return { error: 'closed' };
  if (!Number.isInteger(n) || n < 1 || n > AURORA_STORY.length) return { error: 'state' };
  if (n > f.day) return { error: 'locked' };
  const s = rec(state).story;
  if (s.done.includes(n)) return { error: 'done' };
  const hp = power.hpOf(auroraStoryLevel(state, n));
  const dealt = power.dps * ST.fightSeconds;
  if (dealt < hp) return { won: false, n, dealt, hp };
  s.done.push(n);
  auroraTrack(state, 'story', 1, now);
  const out = { won: true, n, dealt, hp, coins: addAurora(state, ST.coins, now), given: ST.give[n] ? grantReward(state, ST.give[n]) : {} };
  const t = ST.trials[n];
  if (t && !s.trials.includes(t.hero)) { s.trials.push(t.hero); out.trial = t; }
  return out;
}
// Essai d'un personnage débloqué : un combat court à ses côtés (une récompense la première fois).
export function auroraTrial(state, hero, power, now = liveNow()) {
  if (!auroraFest(now)) return { error: 'closed' };
  const s = rec(state).story;
  if (!s.trials.includes(hero)) return { error: 'locked' };
  const hp = power.hpOf(bestStage(state));
  const dealt = power.dps * ST.fightSeconds * 1.5; // l'invité prête main-forte
  const won = dealt >= hp;
  let coins = 0;
  if (won && !s.tried.includes(hero)) { s.tried.push(hero); coins = addAurora(state, ST.trialCoins, now); }
  return { won, hero, coins };
}

// v10.22 (intégration) : l'essai joue le VRAI personnage (Nouki `snow_hunter`, Ysolde `aurora_blade`, data/festival-units.js) :
// il entre dans l'équipe le temps d'un combat court de World Boss (Nouki contre Brasko, Ysolde contre Aurorax), avec une
// copie d'essai (comme les essais de bannière : owned[id].trial) posée sur l'état PRÊTÉ au combat, jamais sur la sauvegarde.
export const AURORA_TRIAL_BOSS = { snow_hunter: 'brasko', aurora_blade: 'aurorax' };
export function auroraTrialState(state, hero) {
  const owned = { ...(state.companions?.owned ?? {}) };
  if (!owned[hero]) owned[hero] = { stars: 1, level: 1, trial: true };
  const eq = [...(state.companions?.equipped ?? [])].filter((id) => id !== hero);
  const ally = eq.findIndex((id) => UNIT_KIND(id) === 'ally');
  if (ally >= 0) eq.splice(ally, 1, hero); else eq.unshift(hero);
  return { ...state, companions: { ...state.companions, owned, equipped: eq } };
}
const UNIT_KIND = (id) => UNITS.find((u) => u.id === id)?.kind;
export function auroraTrialStart(state, hero, power, now = liveNow()) {
  if (!auroraFest(now)) return null;
  if (!rec(state).story.trials.includes(hero)) return null;
  const hp = power.hpOf(bestStage(state)) * 1.5 * 0.8; // même seuil que l'essai sans scène (l'invitée prête main-forte)
  return { trial: hero, bossId: AURORA_TRIAL_BOSS[hero] ?? 'grimgel', seconds: ST.fightSeconds, maxHp: Math.max(1, Math.round(hp)), seed: 777 };
}
export function auroraTrialFinish(state, setup, result, now = liveNow()) {
  if (!setup?.trial || !auroraFest(now)) return null;
  const s = rec(state).story;
  const hero = setup.trial;
  const won = (result?.cleared ?? 0) >= 1 || (result?.layer ?? 0) >= 1;
  let coins = 0;
  if (won && !s.tried.includes(hero)) { s.tried.push(hero); coins = addAurora(state, ST.trialCoins, now); }
  return { won, hero, coins, damage: Math.floor(result?.damage ?? 0) };
}

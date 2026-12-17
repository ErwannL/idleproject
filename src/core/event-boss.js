// v10.23 lot C-2 : WORLD BOSS DU MOIS (docs/plan-v1023.md §3, prompt 10.23 C2, image 06).
// Un boss par grand événement (data/grand-bosses.js, EVENT_BOSSES), avec des PV CUMULÉS sur les 14 jours : chaque essai
// retire ses dégâts de la barre du mois, et la phase du boss (1 à 3) suit ce qui reste (66 %, 33 %).
// 3 essais par jour. Paliers de contribution (10 M, 50 M, 200 M, 1 Md, 2 Md, ajustés au record du joueur) ; à chaque
// version (+1, à partir de mai 2027), 1 palier de plus et ×1,5 PV.
// Classement : LOCAL (les meilleurs essais du joueur sur ce boss). Une barre commune à tous les joueurs viendra plus tard,
// avec le serveur (rien n'est simulé ici : pas de faux joueurs, pas de fausse barre).
// Enregistrement : state.economy.events['fest-AAAA-MM-g'].fest.boss14 =
//   { boss, version, scale, hpMax, dealt, day, used, tiers: [paliers récupérés], runs: [{ d, day }] }
// nettoyé par sanitizeBoss14 (data/grand-bosses.js) depuis sanitizeFestRecord (data/fest.js).
// Combat : le moteur des grands boss (core/world-boss.js, WorldBossFight ; render/world-boss-scene.js), barre d'un essai =
// PV du boss du jour (bossHpForDay) comme les autres Fêtes ; seuls les dégâts comptent pour la barre du mois.
import { EVENT_BOSS_EXTRA_TIER, EVENT_BOSS_RULES, EVENT_BOSS_TIERS, eventBossAt, eventBossDef } from '../data/grand-bosses.js';
import { FEST_RULES } from '../data/fest.js';
import { currentFest, festEarn, festEnsure, storyBossTry } from './fest.js'; // v10.24 lot 4bis : storyBossTry
import { dayKey } from './income.js';
import { liveNow } from './live.js';
import { grantReward } from './rewards.js';
import { trackMissions } from './missions.js';

const ER = EVENT_BOSS_RULES;
export const SCALE_MAX = 1e280; // PV du mois (≤ 2,5e9 × 1,5^version × échelle) toujours finis
const PHASE_AT = [0.66, 0.33]; // part des PV restants où le boss passe en phase 2, puis 3
// hpFactor du moteur (barre d'un essai = dégâts mesurés × hpFactor) : sert à retrouver les dégâts d'un essai.
const GRAND_FIGHT_FACTOR = eventBossDef('frost_colossus')?.fight?.hpFactor ?? 1;

// Grand événement en cours dont le boss est un World Boss du mois, ou null.
export function eventBossFest(now = liveNow()) {
  const f = currentFest(now);
  return f && f.kind === 'grand' && eventBossDef(f.boss) ? f : null;
}
export const isEventBoss = (id) => Boolean(eventBossDef(id));

// Version du boss (0 = première) : mois n° f.index de la rotation, si c'est bien son boss.
export function eventBossVersion(f) {
  const at = eventBossAt(Number.isInteger(f?.index) ? f.index : 0);
  return at.id === f?.boss ? at.version : 0;
}

// Arrondi à 2 chiffres significatifs (paliers lisibles : 12 M, 340 M…).
const nice = (x) => { if (!(x > 0)) return 1; const p = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1); return Math.max(1, Math.round(x / p) * p); };

// Paliers d'une version, à l'échelle `scale` (1 = valeurs de référence). Chaque version ajoute 1 palier (×1,5 du précédent).
export function bossTiers(version = 0, scale = 1) {
  const list = EVENT_BOSS_TIERS.map((t) => ({ ...t }));
  for (let v = 0; v < version; v++) list.push({ at: list[list.length - 1].at * ER.hpPerVersion, give: { ...EVENT_BOSS_EXTRA_TIER } });
  return list.map((t) => ({ at: nice(t.at * scale), give: t.give }));
}
// PV du boss pour le mois : 1,25 × le dernier palier de référence, × 1,5 par version (le dernier palier reste atteignable).
export function bossHpMax(version = 0, scale = 1) {
  const last = EVENT_BOSS_TIERS[EVENT_BOSS_TIERS.length - 1].at;
  return nice(last * ER.hpOverLastTier * ER.hpPerVersion ** version * scale);
}
// Échelle au record : un joueur qui fait ses 3 essais par jour pendant 14 jours avec son niveau du moment atteint le
// palier de 2 Md vers 90 % de sa participation (`fullShare`). `perTry` : dégâts d'un essai (≈ barre du jour / hpFactor).
export function bossScale(perTry) {
  const full = Math.max(1, perTry) * ER.triesPerDay * ER.days;
  const last = EVENT_BOSS_TIERS[EVENT_BOSS_TIERS.length - 1].at;
  const s = (full * ER.fullShare) / last;
  // Test du grand événement : plafond relevé (1e12 → 1e280). Avec 1e12, un joueur de fin de partie (plus de ~5e19 dégâts par
  // essai) vidait la barre des 14 jours en UN essai : boss « vaincu » le 1er jour, plus rien à faire pendant deux semaines.
  return Number(Math.min(SCALE_MAX, Math.max(1e-7, s)).toPrecision(2));
}
export const bossPhase = (hpLeft, hpMax) => {
  const f = hpMax > 0 ? hpLeft / hpMax : 1;
  return f > PHASE_AT[0] ? 1 : f > PHASE_AT[1] ? 2 : 3;
};

function rec14(state, f) {
  const rec = festEnsure(state, f);
  const b = rec.fest.boss14;
  if (!b || b.boss !== f.boss) rec.fest.boss14 = { boss: f.boss, version: eventBossVersion(f), scale: 0, hpMax: 0, dealt: 0, day: '', used: 0, tiers: [], runs: [] };
  return rec;
}

// État du boss du mois : null hors grand événement à World Boss du mois.
//   { boss (fiche), version, hpMax, hpLeft, dealt, phase (1..3), triesLeft, perDay, open, defeated, unlockStage,
//     tiers: [{ at, ready, claimed, give }], ranking: [{ rank, d, day }], top: eventBossTop (v10.39 : 5 meilleurs essais) }
// Tant que le premier essai n'a pas eu lieu, l'échelle n'est pas fixée : `scale` 0, paliers et PV de référence (×1).
export function eventBossStatus(state, now = liveNow()) {
  const f = eventBossFest(now);
  if (!f) return null;
  const rec = rec14(state, f);
  const b = rec.fest.boss14;
  const scale = b.scale || 1;
  const hpMax = b.hpMax || bossHpMax(b.version, scale);
  const hpLeft = Math.max(0, hpMax - b.dealt);
  const today = dayKey(now);
  const perDay = (f.params?.attemptsPerDay ?? ER.triesPerDay);
  const used = b.day === today ? b.used : 0;
  const playing = f.phase === 'play';
  const unlockStage = FEST_RULES.map.bossUnlockStage;
  const unlocked = rec.cleared >= unlockStage;
  const defeated = b.hpMax > 0 && hpLeft <= 0;
  const open = playing && unlocked && !defeated;
  return {
    boss: eventBossDef(f.boss), event: f.id, version: b.version, scaled: b.scale > 0, hpMax, hpLeft, dealt: b.dealt,
    phase: bossPhase(hpLeft, hpMax), triesLeft: open ? Math.max(0, perDay - used) : 0, perDay, used, open, playing, unlocked, unlockStage, defeated,
    tiers: bossTiers(b.version, scale).map((t) => ({ ...t, ready: b.dealt >= t.at, claimed: b.tiers.includes(t.at) })),
    ranking: eventBossRanking(state, now),
    top: eventBossTop(state, now), // v10.39 : les 5 meilleurs essais du mois (objectif personnel)
  };
}

// Classement local : les meilleurs essais du joueur sur le boss du mois (rang, dégâts, jour).
export function eventBossRanking(state, now = liveNow()) {
  const f = eventBossFest(now);
  if (!f) return [];
  const b = rec14(state, f).fest.boss14;
  return [...b.runs].sort((x, y) => y.d - x.d).map((r, i) => ({ rank: i + 1, d: r.d, day: r.day }));
}

// v10.39 : OBJECTIF PERSONNEL du World Boss du mois : ses `n` meilleurs essais du mois (5 par défaut), du plus fort au
// plus faible. → [{ rank, d (dégâts), day ('AAAA-MM-JJ'), eventDay (jour de l'événement, 1 à 14), record (le n° 1),
// isNew (l'essai qui vient de finir, quand `mark` = { d, day } est donné : finishEventBoss) }].
// Liste vide : pas encore d'essai ce mois-ci (ou pas de World Boss du mois).
export const BOSS_TOP = 5;
const DAY_MS = 86400000;
const eventDayOf = (f, day) => {
  const t = Date.parse(`${day}T12:00:00`);
  if (!Number.isFinite(t) || !(f?.start > 0)) return null;
  return Math.max(1, Math.floor((t - f.start) / DAY_MS) + 1);
};
export function eventBossTop(state, now = liveNow(), n = BOSS_TOP, mark = null) {
  const f = eventBossFest(now);
  if (!f) return [];
  const runs = [...rec14(state, f).fest.boss14.runs].sort((x, y) => y.d - x.d).slice(0, n);
  let marked = false;
  return runs.map((r, i) => {
    const isNew = Boolean(mark && !marked && r.d === mark.d && r.day === mark.day);
    if (isNew) marked = true;
    return { rank: i + 1, d: r.d, day: r.day, eventDay: eventDayOf(f, r.day), record: i === 0, isNew };
  });
}

// Lance un essai. `hpOf()` : PV de la barre d'un essai (core/world-boss.js bossHpForDay). Renvoie le `setup` du combat
// (WorldBossFight) ou null (fermé, plus d'essai, boss vaincu).
export function startEventBoss(state, hpOf, now = liveNow()) {
  const st = eventBossStatus(state, now);
  if (!st?.open || st.triesLeft <= 0) return null;
  const f = eventBossFest(now);
  const rec = rec14(state, f);
  const b = rec.fest.boss14;
  const today = dayKey(now);
  const bar = Math.max(1, Math.round(hpOf() * (f.params?.bossHpMult ?? 1)));
  if (!(b.scale > 0)) { // premier essai du mois : échelle fixée au record du moment (elle ne bouge plus ensuite)
    b.scale = bossScale(bar / (GRAND_FIGHT_FACTOR || 1));
    b.hpMax = bossHpMax(b.version, b.scale);
  }
  if (b.day !== today) { b.day = today; b.used = 0; }
  b.used += 1;
  return { event: f.id, day: today, attempt: b.used, seed: seedOf(`${f.id}#boss14#${today}#${b.used}`), maxHp: bar, bossId: f.boss,
    boss14: true, poolPhase: bossPhase(b.hpMax - b.dealt, b.hpMax), hpLeft: b.hpMax - b.dealt, hpMax: b.hpMax };
}

// Fin d'un essai : les dégâts retirent des PV du mois (jamais plus que ce qui reste), monnaie de la fête comme le
// World Boss des Fêtes, mission `boss_damage`, classement local. Renvoie le rapport, ou null (essai d'un autre jour / mois).
export function finishEventBoss(state, setup, result, now = liveNow()) {
  const f = eventBossFest(now);
  if (!f || !setup?.boss14 || setup.event !== f.id) return null;
  const rec = rec14(state, f);
  const b = rec.fest.boss14;
  if (b.day !== setup.day || !(b.hpMax > 0)) return null;
  const raw = Math.max(0, Math.floor(result?.damage ?? 0));
  const before = Math.max(0, b.hpMax - b.dealt);
  const damage = Math.min(raw, before);
  const phaseBefore = bossPhase(before, b.hpMax);
  b.dealt += damage;
  const hpLeft = b.hpMax - b.dealt;
  const best = b.runs.reduce((m, r) => Math.max(m, r.d), 0);
  const firstTry = b.runs.length === 0;
  b.runs = [...b.runs, { d: damage, day: setup.day }].sort((x, y) => y.d - x.d).slice(0, ER.ranking);
  rec.boss.best = Math.max(rec.boss.best ?? 0, damage); // même record que le World Boss des Fêtes (écran de la fête)
  const tiers = result?.tiers ?? 0;
  const coins = festEarn(rec, (FEST_RULES.boss.coinsBase + FEST_RULES.boss.coinsPerTier * tiers) * (f.params?.coinMult ?? 1));
  if (damage > 0) trackMissions(state, 'boss_damage', damage);
  trackBossMechanics(state, f, result); // v10.24 lot 4bis
  const ready = bossTiers(b.version, b.scale).filter((t) => b.dealt >= t.at && !b.tiers.includes(t.at)).map((t) => t.at);
  // Test du grand événement : `today` (dégâts du jour, l'écran de fin affichait 0), `currency` (il écrivait « écus » au lieu de
  // la monnaie du mois) et `name` (titre « Narvalorn vaincu ! » quand la barre du mois est vidée).
  const today = b.runs.filter((r) => r.day === setup.day).reduce((a, r) => a + r.d, 0);
  const top = eventBossTop(state, now, BOSS_TOP, { d: damage, day: setup.day });
  return { damage, raw, coins, record: damage > best, best: Math.max(best, damage), tiers, hpLeft, hpMax: b.hpMax,
    phase: bossPhase(hpLeft, b.hpMax), phaseChanged: bossPhase(hpLeft, b.hpMax) !== phaseBefore, defeated: hpLeft <= 0, ready, event14: true,
    today, currency: f.currency ?? '', name: eventBossDef(f.boss)?.name ?? '',
    // v10.39 : objectif personnel. `top` : les 5 meilleurs essais du mois (l'essai fini marqué isNew) ; `rank` : sa place
    // dans ce top (null s'il n'y entre pas) ; `prevBest` : l'ancien record ; `firstTry` : premier essai du mois (pas de
    // « nouveau record » à fêter, seulement le premier score) ; `record` (déjà là) : l'essai bat l'ancien record.
    top, rank: top.find((r) => r.isNew)?.rank ?? null, prevBest: best, firstTry };
}

// Récupère le palier `at` (dégâts cumulés atteints). Renvoie { at, given } ou null.
export function claimBossTier(state, at, now = liveNow()) {
  const f = eventBossFest(now);
  if (!f) return null;
  const b = rec14(state, f).fest.boss14;
  const t = bossTiers(b.version, b.scale || 1).find((x) => x.at === Number(at));
  if (!t || b.dealt < t.at || b.tiers.includes(t.at)) return null;
  b.tiers.push(t.at);
  return { at: t.at, given: grantReward(state, t.give) };
}

// v10.24 lot 4bis : missions des mécaniques des nouveaux boss (core/fest.js BOSS_MECH_MISSIONS), envoyées une seule fois
// par essai terminé, d'après ce que le combat a réellement atteint (WorldBossFight.result()) :
//   `phase` : phases franchies dans la barre de l'essai (1 = seuil 66 %, 2 = seuil 33 %) ;
//   `interrupts` / `headHits` : comptes fournis par le moteur quand l'attaque le permet (Prière, Éclipse). Tant que le moteur
//   ne les envoie pas, la phase 33 % atteinte compte pour 1 (la Danse des faux suit la Prière, l'Éclipse est la phase 33 %).
// Quêtes d'histoire : 1 essai de plus (objectif « boss_try »).
const MECH = {
  frost_colossus: { p66: 'boss_floe', p33: 'boss_horn' }, // banquise brisée ; corne brisée (Plongée)
  ash_king: { p66: 'boss_mane', p33: 'boss_darts' }, // crinière embrasée ; Pluie de dards
  sylvan_abomination: { p66: 'boss_cocoons', p33: 'boss_prayer', count: 'interrupts' }, // cocons ; Prière interrompue
  void_archon: { p66: 'boss_coil', p33: 'boss_head', count: 'headHits' }, // enroulement ; tête visée pendant l'Éclipse
};
export function trackBossMechanics(state, f, result) {
  storyBossTry(state, f);
  const m = MECH[f.boss];
  const ph = Math.max(0, Math.floor(result?.phase ?? 0));
  if (!m) return;
  if (ph >= 1) trackMissions(state, m.p66, 1);
  const extra = m.count && Number.isFinite(result?.[m.count]) ? Math.max(0, Math.floor(result[m.count])) : null;
  const n33 = extra ?? (ph >= 2 ? 1 : 0);
  if (n33 > 0) trackMissions(state, m.p33, n33);
}
// fin v10.24 lot 4bis

function seedOf(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

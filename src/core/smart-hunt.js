// v10.39 (envie de revenir, A) : Chasse intelligente.
// Au mur (pas de nouveau record depuis 3 min de jeu actif, ou plus de 6 s par monstre sur la dernière minute), le héros
// recule tout seul vers l'étape qui rapporte le plus (or par minute mesuré avec la vraie simulation, comme le hors-ligne),
// avance automatique coupée. Il retente le record toutes les 5 min, et tout de suite après un objet meilleur équipé, un
// renfort, ou un gain de Puissance d'au moins +15 % (talent, niveau de compagnon, améliorations…). Nouveau record : la
// chasse s'arrête. Le joueur garde la main : choisir une étape lui-même (ou « Avancer ») coupe la chasse jusqu'au
// prochain record. Réglage : state.ui.smartHunt (false = coupée ; activée par défaut).
//
// Équilibrage (v10.39, _prompt-v10.39/BILAN-retour.md). Le joueur doit VOIR plus de combat et de butin, pas avancer deux
// fois plus vite :
// 1. recul plafonné : on descend étape par étape de la liste `offsets` et on arrête de mesurer à la PREMIÈRE étape où un
//    monstre tombe en `fastKillSeconds` au plus, et à `maxBack` étapes sous le record ; parmi les étapes mesurées, la plus
//    rentable (or par minute ; à 10 % près, celle où il tombe le plus de monstres) ;
// 2. or et XP de la chasse plafonnés à `gainCap` (×1) fois ceux de l'étape de référence : la plus haute étape mesurée
//    qui rapporte, le record ou juste en dessous (huntGain, en jeu ; OFFLINE_HUNT, hors ligne, par rapport à l'ancien calcul).
// Le butin (nombre d'objets, niveau du record) n'est pas plafonné.
//
// Pour l'interface (agent 9) : smartHuntView(state) donne tout ce que le bandeau affiche ; smartHuntRetryNow(state)
// est le bouton « Retenter maintenant » ; smartHuntEnabled / setSmartHunt pour le réglage ⚙.
import { BALANCE } from '../data/balance.js';
import { changeStage, heroPower, isBossStage, levelForStage } from './combat.js';
import { computeHeroStats } from './stats.js';
import { measureAt } from './offline.js';

export const SMART_HUNT = {
  offsets: [0, 3, 6, 10, 15, 20], // étapes mesurées sous le record (jamais de boss, jamais sous l'étape 1)
  maxBack: 10, // compensation : recul plafonné à 10 étapes
  fastKillSeconds: 3, // compensation : on s'arrête à la première étape (en descendant) où un monstre tombe en ≤ 3 s
  measureSeconds: 30, // durée de combat simulée par étape mesurée
  cacheSeconds: 300, // une mesure au plus toutes les 5 min de jeu (même record)
  noRecordSeconds: 180, // déclenchement : pas de nouveau record depuis 3 min de jeu actif…
  slowKillSeconds: 6, // … ou plus de 6 s par monstre en moyenne…
  windowSeconds: 60, // … sur la dernière minute
  retrySeconds: 300, // nouvel essai du record toutes les 5 min
  // Compensation : or et XP de la chasse plafonnés à ×1 ceux de l'étape de référence (en jeu et hors ligne) : la chasse donne
  // plus de monstres et d'objets, pas plus d'or ni d'XP (mesuré : ×1,5 avançait la graine 1 de 13 % au jour 7, voir BILAN-retour.md).
  gainCap: 1,
  powerRetry: 1.15, // nouvel essai tout de suite si la Puissance a monté d'au moins 15 % depuis le dernier essai
};

const PHASES = ['off', 'farm', 'retry'];

// Réglage ⚙ « Chasse intelligente » (activé par défaut).
export const smartHuntEnabled = (state) => state?.ui?.smartHunt !== false;
export function setSmartHunt(state, on) {
  state.ui ??= {};
  if (on) delete state.ui.smartHunt; else state.ui.smartHunt = false;
  if (!on && huntOf(state).phase !== 'off') stopFarm(state, null, { resume: true });
  return smartHuntEnabled(state);
}

// État de la chasse dans la sauvegarde (créé au besoin). Champs gardés par migrations-v1039.js.
export function huntOf(state) {
  const h = state.smartHunt;
  if (h && typeof h === 'object' && PHASES.includes(h.phase)) return h;
  state.smartHunt = { phase: 'off', stage: null, record: 0, since: 0, retryAt: 0, power: 0, manualUntil: 0, recordKills: 0, nudge: false };
  return state.smartHunt;
}

const campaign = (state) => !state.dungeon && !state.tower && !state.challenge && !state.worldRun && !state.worldBossRun && !state.farmBoss;
const now = (state) => state.playSeconds ?? 0;
const powerOf = (state, balance) => computeHeroStats(state, balance).combatPower;

// Étape farmable la plus proche à partir de `stage` (jamais un boss, jamais sous 1).
function farmable(stage, balance) {
  let s = Math.max(1, Math.floor(stage));
  while (s > 1 && isBossStage(s, balance)) s -= 1;
  return s;
}

function row(rate, record) {
  const kpm = rate.killsPerSecond * 60;
  return {
    stage: rate.stage,
    back: record - rate.stage,
    killsPerMin: kpm,
    secondsPerKill: kpm > 0 ? 60 / kpm : Infinity,
    goldPerMin: rate.goldPerSecond * 60,
    itemsPerHour: rate.dropsPerSecond * 3600,
    xpPerMin: rate.xpPerSecond * 60,
    died: Boolean(rate.died),
  };
}

/**
 * Meilleure étape de chasse sous le record (mesurée avec la vraie simulation courte, comme le hors-ligne).
 * @param {object} state partie
 * @param {object} [balance]
 * @param {{ force?: boolean, seconds?: number }} [opts] force : ignore le cache ; seconds : durée mesurée par étape
 * @returns {{ stage: number, record: number, back: number, ok: boolean, killsPerMin: number, secondsPerKill: number, goldPerMin: number,
 *   itemsPerHour: number, ratio: { gold: number, kills: number, items: number, xp: number }, rows: object[], at: number }}
 *   stage = étape choisie ; record = étape record (maxStage) ; back = étapes de recul ;
 *   ok = false si le héros tombe à toutes les étapes mesurées (stage = étape record : pas de chasse) ; ratio = rapport à l'étape
 *   de référence : l'étape mesurée la plus haute où le héros gagne de l'or (le record, ou juste en dessous quand le record
 *   le bat : c'est là que le jeu le ferait reculer sans la chasse) ; ×6 d'or : ratio.gold = 6 ; rows = chaque étape mesurée
 *   ({ stage, back, killsPerMin, secondsPerKill, goldPerMin, itemsPerHour, xpPerMin, died }) ; at = temps de jeu de la mesure.
 *   Résultat gardé en cache 5 min de jeu (même record).
 */
export function bestFarmStage(state, balance = BALANCE, { force = false, seconds = SMART_HUNT.measureSeconds } = {}) {
  const hunt = huntOf(state);
  const record = Math.max(1, state.maxStage ?? 1);
  const c = hunt.cache;
  if (!force && c && c.record === record && now(state) - c.at < SMART_HUNT.cacheSeconds && now(state) >= c.at) return c.result;
  const rows = [];
  const seen = new Set();
  let stop = false;
  for (const off of SMART_HUNT.offsets) {
    if (off > SMART_HUNT.maxBack || stop) break;
    const stage = farmable(record - off, balance);
    if (seen.has(stage)) continue;
    seen.add(stage);
    const r = row(measureAt(state, stage, balance, seconds), record);
    rows.push(r);
    if (!r.died && r.secondsPerKill <= SMART_HUNT.fastKillSeconds) stop = true; // recul plafonné (compensation)
    if (stage <= 1) break;
  }
  const alive = rows.filter((r) => !r.died && r.killsPerMin > 0);
  // Étape la plus rentable parmi celles mesurées (égalité à 5 % près : la plus haute). Les mesures s'arrêtent à la première
  // étape rapide (≤ fastKillSeconds) et à maxBack étapes : c'est le plafond du recul.
  const top = alive.reduce((b, r) => (!b || r.goldPerMin > b.goldPerMin * 1.05 ? r : b), null);
  // À 10 % d'or près, l'étape où il tombe le plus de monstres (plus de combat à l'écran pour le même or).
  const richest = top && alive.filter((r) => r.goldPerMin >= top.goldPerMin * 0.9).reduce((b, r) => (r.killsPerMin > b.killsPerMin ? r : b), top);
  const pick = richest ?? rows[0]; // le héros tombe partout : pas de chasse (le jeu le fait reculer lui-même)
  // Référence de la compensation : la plus haute étape mesurée qui rapporte (sans elle, un record mortel donnait un
  // rapport infini, donc aucun plafond).
  const atRecord = rows.find((r) => r.goldPerMin > 0) ?? rows[0];
  const ratio = (a, b) => (b > 0 ? a / b : a > 0 ? Infinity : 1);
  const result = {
    stage: pick.stage, record, back: record - pick.stage, ok: Boolean(richest),
    killsPerMin: pick.killsPerMin, secondsPerKill: pick.secondsPerKill, goldPerMin: pick.goldPerMin, itemsPerHour: pick.itemsPerHour,
    ratio: { gold: ratio(pick.goldPerMin, atRecord.goldPerMin), kills: ratio(pick.killsPerMin, atRecord.killsPerMin), items: ratio(pick.itemsPerHour, atRecord.itemsPerHour), xp: ratio(pick.xpPerMin, atRecord.xpPerMin) },
    rows, at: now(state),
  };
  hunt.cache = { at: now(state), record, result };
  return result;
}

// Fin de la chasse (record battu, réglage coupé, choix du joueur). `manual` : maxStage au-delà duquel elle peut reprendre.
function stopFarm(state, world, { manual = false, resume = false } = {}) {
  const hunt = huntOf(state);
  if (resume && hunt.phase === 'farm') state.autoAdvance = true; // chasse coupée : le héros reprend sa route depuis l'étape de chasse
  hunt.phase = 'off';
  hunt.stage = null;
  hunt.nudge = false;
  hunt.since = now(state);
  if (manual) hunt.manualUntil = state.maxStage;
  if (world) world.hunt = null;
}

function startFarm(state, world, best, balance) {
  const hunt = huntOf(state);
  // Monstres déjà vaincus à l'étape record : gardés pour le prochain essai (sinon un mur à 20 s par monstre ne tomberait jamais).
  hunt.recordKills = state.stage === state.maxStage && !isBossStage(state.stage, balance) ? state.kills ?? 0 : 0;
  hunt.phase = 'farm';
  hunt.stage = best.stage;
  hunt.record = state.maxStage;
  hunt.since = now(state);
  hunt.retryAt = now(state) + SMART_HUNT.retrySeconds;
  hunt.nudge = false;
  state.autoAdvance = false;
  changeStage(state, world, best.stage, balance);
  hunt.stage = state.stage; // porte scellée : changeStage a pu reculer d'une étape
  world.hunt = null;
  emitHunt(world, 'smartHuntStart', { stage: hunt.stage, record: hunt.record, goldRatio: best.ratio.gold });
}

function startRetry(state, world, balance) {
  const hunt = huntOf(state);
  const retry = state.bossRetry;
  // Boss qui a battu le héros : le jeu attend +15 % de Puissance avant de le retenter (combat.js) ; d'ici là, rien à essayer.
  if (retry && retry.stage === state.maxStage && heroPower(state, balance) < retry.power * balance.stages.bossRetryPower && !hunt.nudge) {
    hunt.retryAt = now(state) + SMART_HUNT.retrySeconds;
    return;
  }
  if (retry && retry.stage === state.maxStage) state.bossRetry = null;
  hunt.phase = 'retry';
  hunt.since = now(state);
  hunt.power = powerOf(state, balance);
  hunt.nudge = false;
  state.autoAdvance = true;
  changeStage(state, world, state.maxStage, balance);
  if (state.stage === hunt.record && hunt.recordKills > 0) state.kills = Math.min(hunt.recordKills, balance.stages.killsPerStage - 1);
  hunt.recordKills = 0;
  world.hunt = null;
  emitHunt(world, 'smartHuntRetry', { stage: state.stage, record: state.maxStage, kills: state.kills });
}

function emitHunt(world, type, data) {
  if (!world?.recordEvents) return;
  world.events.push({ type, time: world.time, ...data });
}

/**
 * Un pas de la Chasse intelligente (appelé par combat.js step, au début de chaque pas de la vraie partie).
 * Ne fait rien dans les combats de mesure (world.recordEvents === false), hors campagne, ou si le réglage est coupé.
 * Événements émis dans world.events : smartHuntStart { stage, record, goldRatio }, smartHuntRetry { stage, record },
 * smartHuntEnd { record } (nouveau record pendant la chasse).
 */
export function smartHuntTick(state, world, balance = BALANCE) {
  if (world.recordEvents === false || !world.enemies) return;
  const hunt = huntOf(state);
  const t = now(state);
  // Renaissance (ou partie rechargée plus bas) : on repart de zéro.
  if (hunt.record > state.maxStage) { hunt.record = state.maxStage; hunt.manualUntil = 0; if (hunt.phase !== 'off') stopFarm(state, world); }
  if (hunt.manualUntil && state.maxStage > hunt.manualUntil) hunt.manualUntil = 0;
  if (!smartHuntEnabled(state)) { if (hunt.phase !== 'off') stopFarm(state, world, { resume: true }); return; }
  if (!campaign(state)) { world.hunt = null; return; } // donjon, Tour, défi, mode monde : la chasse attend
  // Nouveau record : la chasse s'arrête.
  if (hunt.phase !== 'off' && state.maxStage > hunt.record) { const record = state.maxStage; stopFarm(state, world); hunt.record = record; emitHunt(world, 'smartHuntEnd', { record }); return; }

  if (hunt.phase === 'farm') {
    // Le joueur retente lui-même le record (« Retenter le boss », étape record choisie) : c'est un essai de la chasse.
    if (state.stage >= state.maxStage && state.stage !== hunt.stage) {
      hunt.phase = 'retry'; hunt.since = t; hunt.power = powerOf(state, balance); hunt.nudge = false; state.autoAdvance = true; world.hunt = null;
      return;
    }
    // Le joueur a repris la main (« Avancer », autre étape choisie) : plus de chasse jusqu'au prochain record.
    if (state.autoAdvance || (state.stage !== hunt.stage && state.stage !== hunt.stage - 1)) { stopFarm(state, world, { manual: true }); return; }
    if (state.stage === hunt.stage - 1) hunt.stage = state.stage; // défaite à l'étape de chasse : le héros a reculé d'une étape
    if (t >= hunt.retryAt || hunt.nudge || (hunt.power > 0 && powerOf(state, balance) >= hunt.power * SMART_HUNT.powerRetry)) startRetry(state, world, balance);
    return;
  }

  // Phases 'off' et 'retry' : le héros avance ; est-il au mur ?
  if (!state.autoAdvance || hunt.manualUntil || state.stage < state.maxStage - 1) { world.hunt = null; return; }
  // Combat de boss en cours (il peut durer jusqu'à 6 min avec la rage) : on attend son issue.
  if (world.enemies.some((e) => e.boss && !e.summoned)) return;
  const win = world.hunt;
  if (!win || win.stage !== state.stage) { world.hunt = { stage: state.stage, t, kills: world.counters.kills }; return; }
  const since = t - Math.max(state.recordAt ?? 0, hunt.since ?? 0);
  let wall = since >= SMART_HUNT.noRecordSeconds;
  if (!wall && t - win.t >= SMART_HUNT.windowSeconds) {
    const kills = world.counters.kills - win.kills;
    wall = !isBossStage(state.stage, balance) && kills * SMART_HUNT.slowKillSeconds < t - win.t;
    world.hunt = { stage: state.stage, t, kills: world.counters.kills };
  }
  if (!wall) return;
  const best = bestFarmStage(state, balance);
  if (best.ok && best.stage < farmable(state.stage, balance)) { hunt.power = powerOf(state, balance); startFarm(state, world, best, balance); return; }
  // Rien de mieux plus bas : on reste, nouvelle évaluation dans 3 min.
  hunt.phase = 'off';
  hunt.since = t;
  world.hunt = null;
}

/**
 * Demande un nouvel essai du record au prochain pas (bouton « Retenter maintenant », objet meilleur équipé, renfort,
 * talent, niveau de compagnon). Sans effet si la chasse n'est pas en cours. Renvoie true si un essai est demandé.
 */
export function smartHuntRetryNow(state) {
  const hunt = huntOf(state);
  if (hunt.phase !== 'farm') return false;
  hunt.nudge = true;
  return true;
}

/**
 * Ce que le bandeau de la scène affiche.
 * @returns {null | { phase: 'farm' | 'retry', stage: number, record: number, goldRatio: number|null, killsRatio: number|null,
 *   killsPerMin: number|null, retryIn: number }} null si la chasse ne tourne pas (ou réglage coupé). retryIn = secondes de jeu avant le prochain
 *   essai du record (0 pendant un essai). goldRatio = ×or réellement gagné par rapport à l'étape record (plafond
 *   gainCap compris), killsRatio = ×monstres par minute, killsPerMin = monstres par minute mesurés (null : pas de mesure).
 */
export function smartHuntView(state) {
  if (!smartHuntEnabled(state)) return null;
  const hunt = huntOf(state);
  if (hunt.phase === 'off') return null;
  const best = hunt.cache?.record === state.maxStage ? hunt.cache.result : null;
  return {
    phase: hunt.phase,
    stage: hunt.phase === 'farm' ? hunt.stage : state.stage,
    record: state.maxStage,
    goldRatio: best && Number.isFinite(best.ratio.gold) ? Math.min(best.ratio.gold, SMART_HUNT.gainCap) : null, // or réellement gagné (plafond compris)
    killsRatio: best && Number.isFinite(best.ratio.kills) ? best.ratio.kills : null,
    killsPerMin: best ? best.killsPerMin : null,
    retryIn: hunt.phase === 'farm' ? Math.max(0, Math.ceil(hunt.retryAt - now(state))) : 0,
  };
}

/**
 * Compensation (équilibrage v10.39) : multiplicateurs d'or et d'XP d'un monstre vaincu pendant la chasse, pour que la
 * chasse rapporte au plus `gainCap` fois l'étape record (mesure de bestFarmStage). { gold: 1, xp: 1 } hors chasse.
 */
export function huntGain(state) {
  const hunt = state.smartHunt;
  if (!hunt || hunt.phase !== 'farm' || !(state.stage < state.maxStage) || !smartHuntEnabled(state)) return { gold: 1, xp: 1 };
  const r = hunt.cache?.record === state.maxStage ? hunt.cache.result?.ratio : null;
  const k = (x) => (Number.isFinite(x) && x > SMART_HUNT.gainCap ? SMART_HUNT.gainCap / x : 1);
  return { gold: k(r?.gold), xp: k(r?.xp) };
}

/**
 * Niveau du butin d'un monstre vaincu : celui de la rencontre, sauf pendant la chasse (étape de chasse sous le record) où
 * il garde le niveau de l'étape record. Aussi pour les objets du retour hors ligne mesuré à l'étape de chasse.
 */
export function huntLootLevel(state, enc, balance = BALANCE) {
  if (!enc || enc.dungeon || enc.tower || enc.challenge || enc.world || enc.worldBoss) return enc?.level;
  const hunt = state.smartHunt;
  if (!hunt || hunt.phase !== 'farm' || !smartHuntEnabled(state) || !(state.stage < state.maxStage)) return enc.level;
  return Math.max(enc.level, levelForStage(state.maxStage, balance));
}

// Étape mesurée par le hors-ligne et la Chasse rapide : celle de la chasse en cours, sinon la meilleure sous le record
// (si la chasse est activée et que le héros est en campagne), sinon l'étape actuelle.
export function offlineFarmStage(state, balance = BALANCE) {
  if (!smartHuntEnabled(state) || !campaign(state)) return state.stage;
  const hunt = huntOf(state);
  if (hunt.phase === 'farm' && hunt.stage) return hunt.stage;
  if (hunt.manualUntil || !state.autoAdvance) return state.stage; // étape choisie par le joueur : on la respecte
  const best = bestFarmStage(state, balance);
  return best.ok ? Math.min(state.stage, best.stage) : state.stage;
}

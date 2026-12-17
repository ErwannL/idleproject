// v10.23 lot D-1 : ÉVÉNEMENT SECONDAIRE (jours 15 à 28, image 09 du prompt 10.23).
// Le mode du mois vient de festMonth().light.secondaryMode (data/seasons/AAAA-MM.js, sinon la rotation SECONDARY_ORDER).
//   - 'rift'  : Faille dimensionnelle = la Brèche de core/fest.js, ouverte au secondaire (bloc D-1 de core/fest.js) ;
//   - 'tower' : Tour des Épreuves (ce fichier) : 20 étages, une règle par étage, enregistrement à part (rec.fest.tower) ;
//     reprend core/tower.js EN LECTURE SEULE (règles TOWER_RULES, ordre des boss towerBoss) : la Tour de l'Éternité
//     (state.tower, state.towerBest…) n'est jamais touchée.
//   - 'squad', 'relic_hunt' : reportés en 10.24 (SECONDARY_MODES.ready = false) : secondaryStatus le dit, rien n'est simulé.
// Missions « Semaine 2 » : WEEK2_MISSIONS (data/event-tower.js), progrès dans rec.fest.week2 (C-5 les affiche dans son onglet).
// Classement de la quinzaine : à brancher sur le serveur plus tard (comme le World Boss) ; en attendant, seul le record du
// joueur est montré.
import { EVENT_TOWER as T, EVENT_TOWER_EFFECTS, WEEK2_MISSIONS } from '../data/event-tower.js';
import { SECONDARY_MODES } from '../data/seasons/index.js';
import { festCycleAt } from '../data/fest.js';
import { TOWER_RULES, towerBoss } from './tower.js';
import { BOSSES } from '../data/enemies.js';
import { currentFest, festEarn, festEnsure, riftStatus } from './fest.js';
import { grantReward } from './rewards.js';
import { dayKey } from './income.js';
import { liveNow } from './live.js';

const PLAYABLE = ['rift', 'tower']; // modes faits dans cette version (lot D-1)
// Fête secondaire en cours, avec son mode jouable, ou null.
function secondary(now, mode = null) {
  const f = currentFest(now);
  if (!f || f.kind !== 'light' || !f.secondaryMode) return null;
  if (mode && f.secondaryMode !== mode) return null;
  return f;
}
const modeReady = (m) => PLAYABLE.includes(m) && Boolean(SECONDARY_MODES[m]?.ready);

// État de l'événement secondaire pour l'interface (écran Événements, page du secondaire).
// { mode, name, ready, open, phase: 'soon' | 'play' | 'pause', start, playEnd, end } ; null hors calendrier.
// Pendant le grand événement : le mode du mois, verrouillé (`phase: 'soon'`, `start` = début du secondaire).
export function secondaryStatus(state, now = liveNow()) {
  const f = secondary(now);
  if (f) {
    const ready = modeReady(f.secondaryMode);
    return { mode: f.secondaryMode, name: SECONDARY_MODES[f.secondaryMode]?.name ?? f.secondaryMode, ready, open: ready && f.phase === 'play',
      phase: f.phase, start: f.start, playEnd: f.playEnd, end: f.end, id: f.id };
  }
  const c = festCycleAt(now);
  if (c?.phase === 'grand' && c.sheet) {
    const l = festCycleAt(c.sheet.end)?.sheet; // feuille du secondaire du même mois
    if (l?.kind === 'light') return { mode: l.secondaryMode, name: SECONDARY_MODES[l.secondaryMode]?.name ?? l.secondaryMode, ready: modeReady(l.secondaryMode),
      open: false, phase: 'soon', start: l.start, playEnd: l.playEnd, end: l.end, id: l.id };
  }
  return null;
}

// ---- Tour des Épreuves ---------------------------------------------------------------------------------------------
const RULE_IDS = Object.keys(EVENT_TOWER_EFFECTS);
function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
// Règle de l'étage n : chaque règle revient à tour de rôle, dans un ordre propre à la quinzaine (même pour tous les joueurs).
export function towerFloorRule(fid, n) {
  const ids = [...RULE_IDS];
  let h = hash(fid);
  for (let i = ids.length - 1; i > 0; i -= 1) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; const j = h % (i + 1); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const id = ids[(n - 1) % ids.length];
  const base = TOWER_RULES[id] ?? {};
  const e = EVENT_TOWER_EFFECTS[id];
  return { id, name: e.name ?? base.name, text: e.text ?? base.text, hp: e.hp ?? 1, secs: e.secs ?? 0, dmg: e.dmg ?? 1 };
}
// Gardien de l'étage n : le boss de la Tour de l'Éternité au même étage (nom seulement).
export function towerFloorBoss(n) {
  const id = towerBoss(n);
  return { id, name: BOSSES[id]?.name ?? id };
}
export const towerFloorLevel = (state, n) => {
  const best = Math.max(1, state.records?.bestStage ?? 1, state.maxStage ?? 1);
  return Math.max(1, Math.round(best * (T.scale.from + T.scale.per * n)));
};
export const towerSeconds = (rule) => Math.max(10, T.fightSeconds + (rule?.secs ?? 0));
export const towerCoins = (f, n) => Math.round((T.coins.base + T.coins.per * n) * (f?.params?.coinMult ?? 1));

function towerRec(rec, now) {
  rec.fest.tower ??= { day: '', used: 0, best: 0, floors: 0, runs: 0, claimed: [], run: null };
  const t = rec.fest.tower;
  const d = dayKey(now);
  if (t.day !== d) { t.day = d; t.used = 0; }
  return t;
}
function week2(rec) {
  rec.fest.week2 ??= { p: { floors: 0, runs: 0 }, claimed: [] };
  return rec.fest.week2;
}

// { open, triesLeft, perDay, floors, best, run, rule (de l'étage en cours ou du 1er), milestones: [{ at, give, ready, claimed }] }
export function towerStatus(state, now = liveNow()) {
  const f = secondary(now, 'tower');
  if (!f || !modeReady('tower')) return null;
  const t = towerRec(festEnsure(state, f), now);
  const n = t.run?.floor ?? 1;
  return { open: f.phase === 'play', triesLeft: Math.max(0, T.perDay - t.used), perDay: T.perDay, floors: T.floors, best: t.best, run: t.run,
    floor: n, rule: towerFloorRule(f.id, n), boss: towerFloorBoss(n), level: towerFloorLevel(state, n), seconds: towerSeconds(towerFloorRule(f.id, n)),
    coins: towerCoins(f, n), ranking: null, // classement de la quinzaine : serveur à brancher (null = pas encore)
    milestones: Object.entries(T.milestones).map(([at, give]) => ({ at: Number(at), give, ready: t.best >= Number(at) && !t.claimed.includes(Number(at)), claimed: t.claimed.includes(Number(at)) })) };
}
export function startTower(state, now = liveNow()) {
  const f = secondary(now, 'tower');
  if (!f || !modeReady('tower') || f.phase !== 'play') return null;
  const t = towerRec(festEnsure(state, f), now);
  if (t.run || t.used >= T.perDay) return null;
  t.used += 1;
  t.run = { floor: 1, coins: 0 };
  return t.run;
}
function endClimb(rec, t) {
  const reached = t.run.floor - 1;
  const out = { reached, coins: t.run.coins, best: t.best, record: reached > 0 && reached === t.best };
  t.run = null;
  t.runs += 1;
  week2(rec).p.runs += 1;
  return out;
}
// Combat de l'étage en cours. `power` = { dps, hpOf(stage) } (comme riftFight).
export function towerFight(state, power, now = liveNow()) {
  const f = secondary(now, 'tower');
  if (!f || !modeReady('tower')) return { error: 'closed' };
  if (f.phase !== 'play') return { error: 'pause' };
  const rec = festEnsure(state, f);
  const t = towerRec(rec, now);
  if (!t.run) return { error: 'state' };
  const n = t.run.floor;
  const rule = towerFloorRule(f.id, n);
  const hp = power.hpOf(towerFloorLevel(state, n)) * rule.hp;
  const dealt = power.dps * towerSeconds(rule) * rule.dmg;
  if (dealt < hp) return { won: false, floor: n, dealt, hp, rule, end: endClimb(rec, t) };
  const coins = festEarn(rec, towerCoins(f, n));
  t.run.coins += coins;
  t.floors += 1;
  week2(rec).p.floors += 1;
  t.best = Math.max(t.best, n);
  t.run.floor = n + 1;
  const out = { won: true, floor: n, dealt, hp, rule, coins, milestone: T.milestones[n] && !t.claimed.includes(n) ? n : null };
  if (n >= T.floors) out.end = endClimb(rec, t);
  return out;
}
// v10.39 : aperçu du combat de l'étage en cours, SANS rien changer : mêmes calculs que towerFight (même issue).
// { floor, floors, level, seconds, need, have, win, rule, boss } ou null (pas d'ascension en cours).
export function towerPreview(state, power, now = liveNow()) {
  const f = secondary(now, 'tower');
  if (!f || !modeReady('tower') || !(power?.dps >= 0)) return null;
  const t = towerRec(festEnsure(state, f), now);
  if (!t.run) return null;
  const n = t.run.floor;
  const rule = towerFloorRule(f.id, n);
  const level = towerFloorLevel(state, n);
  const seconds = towerSeconds(rule);
  const need = power.hpOf(level) * rule.hp;
  const have = power.dps * seconds * rule.dmg;
  return { floor: n, floors: T.floors, level, seconds, need, have, win: have >= need, rule, boss: towerFloorBoss(n) };
}
export function towerQuit(state, now = liveNow()) {
  const f = secondary(now, 'tower');
  if (!f) return null;
  const rec = festEnsure(state, f);
  const t = towerRec(rec, now);
  return t.run ? endClimb(rec, t) : null;
}
// Récompense des 5 étages (`at` = 5, 10, 15 ou 20), une fois par quinzaine. Reste récupérable pendant l'échange.
export function claimTowerFloor(state, at, now = liveNow()) {
  const f = secondary(now, 'tower');
  const give = T.milestones[at];
  if (!f || !give) return null;
  const t = towerRec(festEnsure(state, f), now);
  if (t.best < at || t.claimed.includes(at)) return null;
  t.claimed.push(at);
  return { at, given: grantReward(state, give) };
}

// ---- Missions « Semaine 2 » ------------------------------------------------------------------------------------------
// Liste du mode en cours : { id, label, p, n, ready, done, coins, give, go } ; [] hors secondaire ou mode pas encore jouable.
export function week2Missions(state, now = liveNow()) {
  const f = secondary(now);
  if (!f || !modeReady(f.secondaryMode)) return [];
  const rec = festEnsure(state, f);
  const w = week2(rec);
  const best = f.secondaryMode === 'tower' ? towerRec(rec, now).best : (riftStatus(state, now)?.best ?? 0);
  return (WEEK2_MISSIONS[f.secondaryMode] ?? []).map((m) => {
    const p = Math.min(m.n, m.type === 'best' ? best : w.p[m.type] ?? 0);
    const done = w.claimed.includes(m.id);
    return { ...m, label: m.label.replace('{n}', m.n.toLocaleString('fr-FR')), p, done, ready: !done && p >= m.n, go: { action: 'fest-secondary', value: '' } };
  });
}
export function claimWeek2(state, id, now = liveNow()) {
  const f = secondary(now);
  const m = week2Missions(state, now).find((x) => x.id === id);
  if (!f || !m?.ready) return null;
  const rec = festEnsure(state, f);
  week2(rec).claimed.push(id);
  return { coins: festEarn(rec, m.coins * (f.params?.coinMult ?? 1)), given: grantReward(state, m.give) };
}

// Nombre de choses à récupérer / faire (pastille) : missions prêtes, paliers prêts, ascension possible.
export function secondaryReadyCount(state, now = liveNow()) {
  const s = secondary(now);
  if (!s || !modeReady(s.secondaryMode)) return 0;
  let n = week2Missions(state, now).filter((m) => m.ready).length;
  if (s.secondaryMode === 'tower') {
    const t = towerStatus(state, now);
    n += t.milestones.filter((x) => x.ready).length + (t.open && !t.run && t.triesLeft > 0 ? 1 : 0);
  }
  return n;
}

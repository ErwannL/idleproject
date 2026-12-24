// v10.14 : moteur des FÊTES DU MOIS (data/fest.js, docs/evenements-v1014.md).
// Une fête = une feuille (grande ou petite) active entre `start` et `end` ; ses `pauseDays` derniers jours sont l'ÉCHANGE :
// on n'y gagne plus rien (combats, boss, missions fermés), mais la boutique et les récompenses déjà gagnées restent
// ouvertes. À la fin de l'échange, la monnaie restante est convertie en éclats (settleFests), jamais perdue.
// Source de la fête en cours :
//   - config live connue (core/live.js) : un élément d'événement de type « fest » et sa feuille (params.sheet) ;
//   - serveur jamais joint : le calendrier de data/fest.js (festAt), à l'heure locale.
// Progression : state.economy.events[<id de la fête>] (même enregistrement que les autres événements) + son champ `fest`.
import { FEST_DAY, FEST_MISSIONS, FEST_MISSION_TYPES, FEST_RULES, FEST_SHOPS, LIGHT_PATH, RIFT_BLESSINGS, festAt, festMonth, festSheet, previewOpen, previewSheet } from '../data/fest.js';
import { UNITS } from '../data/banners.js'; // v10.22 : permanents + Ysolde et Nouki (data/festival-units.js)
import { TIER_OF } from '../data/economy.js';
import { eventParams } from '../data/live-catalog.js';
import { grantReward } from './rewards.js';
import { ensureEconomy } from './wallet.js';
import { dayKey } from './income.js';
import { addCopy } from './invocation.js';
import { liveEvent, liveKnown, liveNow } from './live.js';
import { AURORA_FEST, AURORA_ID, auroraWeek, bossWindowOpen, dayEnd, dayStart } from '../data/aurora-fest.js'; // v10.22 : Festival des Aurores
import { killGoldAt } from './economy.js';
import { auroraMissions, auroraRiftStatus } from './aurora-modes.js'; // v10.22 (intégration)
import { claimBossTier, eventBossStatus, finishEventBoss, isEventBoss, startEventBoss } from './event-boss.js'; // v10.23 lot C-2 (+ claimBossTier : v10.24 lot 4bis)
// v10.23 lot C-1 : Expédition (étoiles, coffres « ? », héros gratuit) et reliques temporaires
import { expeditionStageWon, expeditionStars } from './event-expedition.js';
import { relicBonus } from './event-relics.js';
// v10.23 lot C-5 : missions en 5 onglets, fragment 1/mois, copie du héros gratuit en boutique
import { FEST_FRAGMENT_SUBSTITUTE, FEST_MISSION_TABS } from '../data/fest.js';
import { grantFreeHeroCopy } from './event-heroes.js';
import { claimWeek2, week2Missions } from './event-tower.js'; // Semaine 2 : missions du mode secondaire (lot D-1)
// v10.23 lot D-1 : événement secondaire (Faille = la Brèche au secondaire, Tour des Épreuves, missions « Semaine 2 »)
import { SECONDARY_MODES } from '../data/seasons/index.js';
import { secondaryReadyCount } from './event-tower.js';
// fin v10.23 lot D-1
// v10.24 lot 4bis : quêtes d'histoire (7 par grand événement) et missions des mécaniques des nouveaux boss
import { GENERIC_QUESTS, STORY_GOALS, STORY_RULES } from '../data/event-quests.js';
import { seasonOf } from '../data/seasons/index.js';
import { claimSurvivalWave, survivalStatus } from './event-survival.js';
import { claimStarChest, expeditionStatus } from './event-expedition.js';
import { challengeStatus } from './event-challenges.js';
// fin v10.24 lot 4bis
// v10.39 : or qui suit la progression, monstres de la Brèche pris dans la région du mois
import { levelForStage, referenceKillGold } from './combat.js';
import { computeHeroStats } from './stats.js';
import { ZONES } from '../data/zones.js';
import { BOSSES, ENEMIES } from '../data/enemies.js';
import { grandBoss } from '../data/grand-bosses.js';

const DAY = FEST_DAY;
const R = FEST_RULES;

// Fête en cours : feuille + { start, end, playEnd, phase: 'play' | 'pause', day, days, params, live } ou null.
export function currentFest(now = liveNow()) {
  let sheet = null;
  let start = 0;
  let end = 0;
  let params = eventParams('fest', {});
  let live = false;
  if (liveKnown()) {
    const e = liveEvent(now);
    // v10.24.3 : avant-première de décembre. Le serveur peut encore avoir l'Expédition des Anciens programmée : le jeu la
    // remplace par l'avant-première (calendrier du jeu), sauf si le serveur programme lui-même une fête à ce moment.
    if ((!e || e.type !== 'fest') && previewOpen(now)) {
      sheet = previewSheet();
      ({ start, end } = sheet);
    } else {
      if (!e || e.type !== 'fest') return null;
      params = eventParams('fest', e.params);
      sheet = festSheet(params.sheet);
      if (!sheet) return null;
      start = e.start;
      end = e.end ?? sheet.end;
      live = true;
    }
  } else {
    sheet = festAt(now);
    if (!sheet) return null;
    ({ start, end } = sheet);
  }
  // v10.22 : le Festival n'a pas d'échange. v10.23 : dates de la feuille quand le calendrier n'a pas été déplacé (heure d'été comprise).
  const playEnd = end === sheet.end && start === sheet.start && sheet.playEnd ? sheet.playEnd : Math.max(start + DAY, end - (sheet.pauseDays ?? R.pauseDays) * DAY);
  return { ...sheet, start, end, playEnd, live, params, phase: now < playEnd ? 'play' : 'pause',
    day: Math.floor((now - start) / DAY) + 1, days: Math.max(1, Math.round((playEnd - start) / DAY)) };
}
const playing = (f) => f && f.phase === 'play';
// v10.22 : le Festival des Aurores (kind 'aurora') reprend tout ce que la grande fête a (World Boss, Brèche, jalons, missions).
const grandLike = (f) => Boolean(f) && (f.kind === 'grand' || f.kind === 'aurora');
const missionsOf = (f) => FEST_MISSIONS[f.kind] ?? FEST_MISSIONS.grand;

function ensure(state, f) {
  const eco = ensureEconomy(state);
  eco.events[f.id] ??= { cleared: 0, coins: 0, bought: {}, goals: {}, claimed: [], boss: { day: '', used: 0, best: 0 }, fragment: false };
  const r = eco.events[f.id];
  r.fest ??= { earned: 0, steps: [], summons: 0, daily: { day: '', p: {}, done: [] }, trickle: { day: '', got: 0, kills: 0 }, until: f.end, settled: false };
  if (f.kind === 'aurora') r.fest.aurora ??= { free: [], prem: [], premium: false, gifts: [], looks: [], gold: 0 }; // v10.22
  return r;
}
export { ensure as festEnsure, earn as festEarn };
export function festRecord(state, now = liveNow()) {
  const f = currentFest(now);
  return f ? ensure(state, f) : null;
}

const mult = (f, k) => f.params?.[k] ?? 1;
function earn(rec, coins) {
  const c = Math.max(0, Math.round(coins));
  rec.coins += c;
  rec.fest.earned += c;
  return c;
}

// ---- Missions ----------------------------------------------------------------------------------------------------
const missionLabel = (m) => FEST_MISSION_TYPES[m.type].label.replace('{n}', m.n.toLocaleString('fr-FR'));
// Missions du jour : même tirage pour tous (graine = jour + fête), `count` différentes.
export function dailyMissions(f, now = liveNow()) {
  const pool = f.missions?.daily ?? missionsOf(f).daily; // v10.23 lot C-5 : fichier de saison d'abord
  let h = 2166136261;
  for (const ch of `${f.id}#${dayKey(now)}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const idx = pool.map((_, i) => i);
  const out = [];
  for (let k = 0; k < Math.min(R.dailyCount, pool.length); k += 1) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    out.push(pool[idx.splice(h % idx.length, 1)[0]]);
  }
  // « Se connecter » d'abord quand il est tiré : un geste immédiat.
  return out.sort((a, b) => (a.type === 'login' ? -1 : 0) - (b.type === 'login' ? -1 : 0)).map((m) => ({ ...m, id: `d_${m.type}`, label: missionLabel(m) }));
}
function daily(rec, now) {
  const d = dayKey(now);
  if (rec.fest.daily.day !== d) rec.fest.daily = { day: d, p: {}, done: [] };
  return rec.fest.daily;
}

export function festMissions(state, now = liveNow()) {
  const f = currentFest(now);
  if (!f) return null;
  const rec = ensure(state, f);
  const dd = daily(rec, now);
  const open = playing(f);
  const day = dailyMissions(f, now).map((m) => {
    const p = Math.min(m.n, m.type === 'login' && open ? m.n : dd.p[m.type] ?? 0);
    const done = dd.done.includes(m.id);
    return { ...m, p, done, ready: open && !done && p >= m.n, tab: FEST_MISSION_TYPES[m.type].tab };
  });
  // v10.23 lot C-5 : 4 listes « longues » (Événement, Boss, Défis, Semaine 2) en plus du Jour.
  const lists = goalLists(f);
  const hpMax = lists.boss.length ? eventBossStatus(state, now)?.hpMax ?? 0 : 0;
  const out = { daily: day, story: storyQuests(state, f, rec, now) }; // v10.24 lot 4bis : onglet Histoire
  for (const k of FEST_MISSION_TABS.slice(1)) {
    out[k] = lists[k].map((m0) => {
      const m = m0.pct ? { ...m0, n: Math.max(1, Math.round(hpMax * m0.pct)) } : m0;
      if (m0.pct && !(hpMax > 0)) return null; // pas de World Boss du mois : pas d'objectif chiffrable
      const p = Math.min(m.n, rec.goals[m.id] ?? 0);
      const done = rec.claimed.includes(m.id);
      return { ...m, ...festGoldOf(state, m.give) /* v10.39 : or qui suit la progression */, label: missionLabel(m), p, done, ready: !done && p >= m.n, tab: FEST_MISSION_TYPES[m.type].tab, list: k };
    }).filter(Boolean);
  }
  // Missions du mode secondaire (Faille, Tour : core/event-tower.js, lot D-1), réutilisées telles quelles ; `d1` : réclamées par claimWeek2.
  if (f.kind === 'light') {
    const go = SECONDARY_MODES[f.secondaryMode]?.ready ? 'hub:secondary' : null;
    out.week2.push(...week2Missions(state, now).map((m) => ({ ...m, list: 'week2', d1: true, tab: go })));
  }
  // Semaine 2 vue pendant le grand événement : verrouillée jusqu'au 15 (missions du secondaire du même mois).
  if (f.kind === 'grand' && !out.week2.length) {
    const l = festSheet(String(f.sheet ?? '').replace(/-g$/, '-l'));
    if (l) out.week2Opens = l.start;
  }
  return out;
}
// v10.23 lot C-5 : toutes les missions des 5 onglets à plat.
export const festMissionList = (m) => (m ? ['story', ...FEST_MISSION_TABS].flatMap((k) => m[k] ?? []) : []); // v10.24 lot 4bis : + Histoire
// Listes du mois : celles du fichier de saison (`grand.missions`) passent avant les listes par défaut.
function goalLists(f) {
  const base = missionsOf(f);
  const own = f.missions ?? {};
  const grand = f.kind === 'grand';
  return {
    event: f.kind === 'light' ? [] : own.event ?? base.event,
    boss: grand ? [...(own.boss ?? base.boss ?? []), ...(BOSS_MECH_MISSIONS[f.boss] ?? [])] : [], // v10.24 lot 4bis : mécaniques du boss
    challenges: grand ? own.challenges ?? base.challenges ?? [] : [],
    week2: f.kind === 'light' ? own.week2 ?? base.week2 ?? base.event : [],
  };
}
// Fragment Légendaire universel : 1 par mois au plus, drapeau partagé avec la Carte (rec.fragment du grand événement).
function monthFragmentRec(state, f, rec) {
  if (f.kind !== 'light') return rec;
  const g = festSheet(String(f.sheet ?? '').replace(/-l$/, '-g'));
  return g ? ensure(state, g) : rec;
}
function grantMissionGive(state, f, rec, give) {
  if (!give?.ssrFragment) return grantReward(state, give);
  const fr = monthFragmentRec(state, f, rec);
  const { ssrFragment, ...rest } = give;
  if (fr.fragment) return grantReward(state, { ...rest, ...Object.fromEntries(Object.entries(FEST_FRAGMENT_SUBSTITUTE).map(([k, v]) => [k, (rest[k] ?? 0) + v])) });
  fr.fragment = true;
  return grantReward(state, { ...rest, ssrFragment: 1 });
}
// fin v10.23 lot C-5

// Appelé par trackMissions (core/missions.js) : missions du jour, de la fête, et monnaie au fil du jeu (petite fête).
export function festTrack(state, type, amount = 1, now = liveNow()) {
  if (!state.economy) return;
  const f = currentFest(now);
  if (!playing(f)) return;
  const rec = ensure(state, f);
  const dd = daily(rec, now);
  dd.p[type] = (dd.p[type] ?? 0) + amount;
  // v10.23 lot C-5 : les 4 listes longues ; `pct` (dégâts au World Boss) : objectif variable, cumul non plafonné.
  const lists = goalLists(f);
  for (const m of FEST_MISSION_TABS.slice(1).flatMap((k) => lists[k])) {
    if (m.type === type) rec.goals[m.id] = m.pct ? (rec.goals[m.id] ?? 0) + amount : Math.min(m.n, (rec.goals[m.id] ?? 0) + amount);
  }
  if (f.kind === 'light' && (type === 'kills' || type === 'bosses')) {
    const t = rec.fest.trickle;
    if (t.day !== dd.day) Object.assign(t, { day: dd.day, got: 0, kills: 0 });
    let gain = 0;
    if (type === 'kills') { t.kills += amount; gain = Math.floor(t.kills / R.trickle.kills); t.kills %= R.trickle.kills; }
    else gain = amount * R.trickle.bosses;
    gain = Math.min(gain, R.trickle.dailyCap - t.got);
    if (gain > 0) { t.got += gain; earn(rec, gain); }
  }
}
// Invocations sur la bannière limitée pendant la grande fête (core/gacha.js) : jalons d'invocation.
export function festSummons(state, pool, count, now = liveNow()) {
  const f = currentFest(now);
  if (!playing(f) || !grandLike(f) || pool !== 'limited') return;
  ensure(state, f).fest.summons += count;
}

export function claimFestMission(state, id, now = liveNow()) {
  const f = currentFest(now);
  const list = festMissions(state, now);
  if (!list) return null;
  const rec = ensure(state, f);
  const d = list.daily.find((m) => m.id === id);
  if (d) {
    if (!d.ready) return null;
    daily(rec, now).done.push(id);
    return { coins: earn(rec, d.coins * mult(f, 'coinMult')), given: {} };
  }
  const m = festMissionList(list).find((x) => x.id === id && x.list); // v10.23 lot C-5 : les 4 listes longues
  if (!m?.ready) return null;
  if (m.d1) return claimWeek2(state, id, now); // v10.23 lot C-5 : mission du mode secondaire (lot D-1)
  if (m.story) return claimStory(state, f, rec, m); // v10.24 lot 4bis : quête d'histoire
  rec.claimed.push(id);
  const given = grantMissionGive(state, f, rec, m.give); // v10.23 lot C-5
  const units = [];
  // v10.28.0 C : mission qui donne un exemplaire du héros gratuit (« 90 étoiles », clé 'stars90').
  const raw = FEST_MISSION_TABS.slice(1).flatMap((k) => goalLists(f)[k] ?? []).find((x) => x.id === id);
  if (raw?.copy === 'freeHero') { const u = grantFreeHeroCopy(state, f, 'stars90'); if (u) { units.push(u); for (const [k, v] of Object.entries(u.given ?? {})) given[k] = (given[k] ?? 0) + v; } }
  return { coins: earn(rec, m.coins * mult(f, 'coinMult')), given, units };
}
// v10.23 lot C-5 : `tab` (facultatif) = ne récupérer que cet onglet.
export function claimFestAll(state, now = liveNow(), tab = null) {
  const list = festMissions(state, now);
  if (!list) return null;
  let coins = 0;
  const given = {};
  const units = [];
  for (const m of (tab && list[tab] ? list[tab] : festMissionList(list)).filter((x) => x.ready)) {
    const r = claimFestMission(state, m.id, now);
    if (!r) continue;
    coins += r.coins;
    for (const [k, v] of Object.entries(r.given)) given[k] = (given[k] ?? 0) + v;
    if (r.units) units.push(...r.units); // v10.24 lot 4bis : copie du héros gratuit (quête 7)
  }
  return coins || Object.keys(given).length || units.length ? { coins, given, units } : null;
}

// v10.24 lot 4bis : QUÊTES D'HISTOIRE (prompt 10.24 § 2 bis ; data/event-quests.js, data/seasons/AAAA-MM.js `quests`).
// Quête n ouverte le jour n du grand événement, rattrapable jusqu'à la fin du jour 14 (après : le secondaire, plus de quête).
// Progrès LU dans l'état (étapes franchies, record de Survie, défis réussis, essais du boss) : rien n'est compté deux fois.
// Gains : monnaie du mois (earn), give (grantMissionGive : fragment 1/mois), quête 7 = copie du héros gratuit sous la clé
// 'quest' de grantFreeHeroCopy (indépendante des étapes 10/20/30 et de la boutique).
export function storyQuestList(f) {
  if (!f || f.kind !== 'grand') return [];
  return seasonOf(String(f.sheet ?? f.id ?? '').replace(/^fest-/, '').slice(0, 7))?.quests ?? GENERIC_QUESTS;
}
export const storyRec = (rec) => { rec.fest.story ??= { claimed: [], p: {} }; rec.fest.story.p ??= {}; return rec.fest.story; };
const sv0 = (fn) => { try { return fn(); } catch { return null; } };
function storyProgress(state, f, rec, type, now) {
  if (type === 'expedition_stage') return rec.cleared ?? 0;
  if (type === 'boss_try') return storyRec(rec).p.boss ?? 0;
  if (type === 'survival_wave') return sv0(() => survivalStatus(state, now)?.best) ?? rec.fest.survival?.best ?? 0;
  if (type === 'challenge') return sv0(() => challengeStatus(state, now)?.cleared) ?? 0;
  return 0;
}
const whoOf = (f, w) => (w === 'free' ? f.freeHero : w === 'featured' ? f.featured : w);
export function storyQuests(state, f, rec, now = liveNow()) {
  const list = storyQuestList(f);
  if (!list.length) return [];
  const st = storyRec(rec);
  return list.map((q) => {
    const g = STORY_GOALS[q.goal.type];
    const n = q.goal.n;
    const p = Math.min(n, storyProgress(state, f, rec, q.goal.type, now));
    const unlocked = f.day >= q.day && f.day <= STORY_RULES.lastDay;
    const open = playing(f) && unlocked;
    const done = st.claimed.includes(q.id);
    return { id: `s_${q.id}`, qid: q.id, day: q.day, title: q.title, type: q.goal.type, n, p, coins: q.coins, give: q.give ?? null,
      copy: Boolean(q.copy), copyOf: q.copy ? f.freeHero : null, label: g.label.replace('{n}', n.toLocaleString('fr-FR')).replace('{s}', n > 1 ? 's' : ''), icon: g.icon,
      talk: (q.talk ?? []).map((t) => ({ who: whoOf(f, t.who), text: t.text })),
      locked: !unlocked, done, ready: open && !done && p >= n, tab: g.go, list: 'story', story: true };
  });
}
function claimStory(state, f, rec, m) {
  const st = storyRec(rec);
  if (st.claimed.includes(m.qid)) return null;
  st.claimed.push(m.qid);
  const given = grantMissionGive(state, f, rec, m.give);
  const units = [];
  if (m.copy) { const u = grantFreeHeroCopy(state, f, 'quest'); if (u) { units.push(u); for (const [k, v] of Object.entries(u.given ?? {})) given[k] = (given[k] ?? 0) + v; } }
  return { coins: earn(rec, m.coins * mult(f, 'coinMult')), given, units };
}
// Essai terminé sur le World Boss du mois (core/event-boss.js finishEventBoss) : objectif « boss_try » des quêtes.
export function storyBossTry(state, f) { const st = storyRec(ensure(state, f)); st.p.boss = (st.p.boss ?? 0) + 1; }

// « Tout récupérer » de l'écran Récompenses de l'événement : coffres d'étoiles, paliers du boss, paliers de Survie, jalons
// d'invocation, missions et quêtes prêtes. Chaque source garde sa propre règle (rien n'est donné deux fois).
// Renvoie { given, coins, units, count } ou null.
export function claimEventRewardsAll(state, now = liveNow()) {
  const f = currentFest(now);
  if (!f) return null;
  const given = {};
  const units = [];
  let count = 0;
  const add = (r) => { if (!r) return; count += 1; for (const [k, v] of Object.entries(r.given ?? {})) given[k] = (given[k] ?? 0) + v; if (r.units) units.push(...r.units.filter(Boolean)); };
  for (const c of sv0(() => expeditionStatus(state, now)?.chests) ?? []) if (c.ready) add(claimStarChest(state, c.at, now));
  for (const t of sv0(() => eventBossStatus(state, now)?.tiers) ?? []) if (t.ready && !t.claimed) add(claimBossTier(state, t.at, now));
  for (const w of sv0(() => survivalStatus(state, now)?.rewards) ?? []) if (w.ready) add(claimSurvivalWave(state, w.wave, now));
  for (const s of festSummonSteps(state, now)) if (s.reached && !s.claimed) add(claimFestStep(state, `s${s.index}`, now));
  const m = claimFestAll(state, now);
  let coins = 0;
  if (m) { coins = m.coins; add(m); }
  return count ? { given, coins, units, count } : null;
}

// Missions des MÉCANIQUES des 4 World Boss du mois (onglet Boss), comptées par core/event-boss.js à la fin d'un essai.
Object.assign(FEST_MISSION_TYPES, {
  boss_floe: { label: 'Briser la banquise de Narvalorn {n} fois', tab: 'hub:boss' },
  boss_horn: { label: 'Briser la corne de Narvalorn {n} fois', tab: 'hub:boss' },
  boss_mane: { label: 'Embraser la crinière d\'Ignarok {n} fois', tab: 'hub:boss' },
  boss_darts: { label: 'Survivre à la Pluie de dards d\'Ignarok {n} fois', tab: 'hub:boss' },
  boss_cocoons: { label: 'Faire éclore les cocons de Sylvamante {n} fois', tab: 'hub:boss' },
  boss_prayer: { label: 'Interrompre la Prière de Sylvamante {n} fois', tab: 'hub:boss' },
  boss_coil: { label: 'Percer l\'enroulement de Nyxapode {n} fois', tab: 'hub:boss' },
  boss_head: { label: 'Viser la tête de Nyxapode pendant l\'Éclipse {n} fois', tab: 'hub:boss' },
});
export const BOSS_MECH_MISSIONS = {
  frost_colossus: [{ id: 'bm_floe', type: 'boss_floe', n: 5, coins: 30, give: { grimoire: 10 } }, { id: 'bm_horn', type: 'boss_horn', n: 3, coins: 40, give: { ticketLimited: 1 } }],
  ash_king: [{ id: 'bm_mane', type: 'boss_mane', n: 5, coins: 30, give: { grimoire: 10 } }, { id: 'bm_darts', type: 'boss_darts', n: 3, coins: 40, give: { ticketLimited: 1 } }],
  sylvan_abomination: [{ id: 'bm_cocoons', type: 'boss_cocoons', n: 5, coins: 30, give: { grimoire: 10 } }, { id: 'bm_prayer', type: 'boss_prayer', n: 3, coins: 40, give: { ticketLimited: 1 } }],
  void_archon: [{ id: 'bm_coil', type: 'boss_coil', n: 5, coins: 30, give: { grimoire: 10 } }, { id: 'bm_head', type: 'boss_head', n: 3, coins: 40, give: { ticketLimited: 1 } }],
};
// fin v10.24 lot 4bis

// ---- Grande fête : Carte du héros ----------------------------------------------------------------------------------
export const festTotalStages = () => R.map.regions * R.map.stagesPerRegion;
export function festStageLevel(state, n) {
  const best = Math.max(1, state.records?.bestStage ?? 1, state.maxStage ?? 1);
  return Math.max(1, Math.round(best * (R.map.stageScale.from + R.map.stageScale.per * n)));
}
// v10.25 : gardien de l'Expédition à la mesure du joueur (force mesurée à son 1er combat de la fête, puis figée).
// Test du grand événement : courbe `guardianV2` (data/fest.js), seule (plus de min avec les PV du niveau du record).
// v10.39 : courbe géométrique (`double` : la force demandée double toutes les `double` étapes) ; sans, la droite d'avant.
export const guardianPart = (n) => { const g = R.map.guardianV2 ?? R.map.guardian; return g.double > 0 ? g.from * 2 ** (n / g.double) : g.from + g.per * n; };
export function festGuardianHp(state, n, dps, now = liveNow()) {
  const f = currentFest(now);
  if (!f) return Infinity;
  const rec = ensure(state, f);
  if (!(rec.powerRef > 0) && dps > 0) rec.powerRef = dps;
  return Math.max(1, (rec.powerRef || dps || 1) * R.map.fightSeconds * guardianPart(n));
}
export function festGuardianPreview(state, n, now = liveNow()) {
  const f = currentFest(now);
  const ref = f ? ensure(state, f).powerRef : 0;
  return ref > 0 ? ref * R.map.fightSeconds * guardianPart(n) : null;
}
// v10.26.0 (G) : avant le combat, mêmes calculs que festFight (PV du gardien et dégâts en `fightSeconds`), sans rien modifier.
// `power` = { dps, hpOf(stage) } comme festFight. → { need, have, ratio, win } ou null si la fête n'est pas une grande fête.
export function festFightPreview(state, n, power, now = liveNow()) {
  const f = currentFest(now);
  if (!f || f.kind !== 'grand' || !(power?.dps >= 0)) return null;
  const ref = ensure(state, f).powerRef;
  const newHp = Math.max(1, (ref > 0 ? ref : power.dps || 1) * R.map.fightSeconds * guardianPart(n));
  const need = power.dps > 0 || ref > 0 ? newHp : power.hpOf(festStageLevel(state, n)); // test du grand événement : la courbe seule
  const have = power.dps * R.map.fightSeconds * (1 + relicBonus(state, 'expeditionDamage', now));
  return { need, have, ratio: need > 0 ? have / need : 1, win: have >= need };
}
export const featuredInTeam =(state, f) => Boolean(f?.featured && state.companions?.equipped?.includes(f.featured));

// `power` = { dps, hpOf(stage) } (main.js : stats réelles du héros, PV réels du gardien).
export function festFight(state, n, power, now = liveNow()) {
  const f = currentFest(now);
  if (!f || f.kind !== 'grand') return { error: 'closed' };
  if (!playing(f)) return { error: 'pause' };
  const rec = ensure(state, f);
  // v10.23 lot C-1 : une étape déjà franchie se rejoue pour les étoiles (sans monnaie).
  const replay = n >= 1 && n <= rec.cleared;
  if ((!replay && n !== rec.cleared + 1) || n > festTotalStages()) return { error: 'locked' };
  // Test du grand événement : la courbe seule (avant : min avec les PV du niveau du record, toujours bien plus faibles).
  const hp = power.dps > 0 || ensure(state, f).powerRef > 0 ? festGuardianHp(state, n, power.dps, now) : power.hpOf(festStageLevel(state, n));
  const dealt = power.dps * R.map.fightSeconds * (1 + relicBonus(state, 'expeditionDamage', now)); // v10.23 lot C-1 : relique
  if (dealt < hp) return { won: false, dealt, hp };
  const stars = expeditionStars(state, f, n, dealt, hp); // v10.23 lot C-1
  if (replay) return { won: true, dealt, hp, replay: true, stars, reward: { coins: 0 } };
  rec.cleared = n;
  let coins = R.map.stageCoins + (n % R.map.stagesPerRegion === 0 ? R.map.regionCoins : 0);
  coins *= mult(f, 'coinMult') * (featuredInTeam(state, f) ? 1 + R.map.featuredBonus : 1);
  coins *= 1 + relicBonus(state, 'coinGain', now); // v10.23 lot C-1 : relique
  const reward = { coins: earn(rec, coins) };
  if (n === R.map.fragmentStage && !rec.fragment) {
    rec.fragment = true;
    reward.given = grantReward(state, { ssrFragment: 1 });
  }
  const exp = expeditionStageWon(state, f, n); // v10.23 lot C-1 : relique du coffre « ? », héros gratuit (C-4)
  if (exp.world) { reward.given ??= {}; for (const [k, v] of Object.entries(exp.world)) reward.given[k] = (reward.given[k] ?? 0) + v; } // v10.28.0 C : fin de monde
  return { won: true, dealt, hp, reward, stars, ...exp };
}

// Jalons d'invocation : atteint, récupéré.
export function festSummonSteps(state, now = liveNow()) {
  const f = currentFest(now);
  if (!grandLike(f)) return [];
  const rec = ensure(state, f);
  return R.summonSteps.map((s, i) => ({ ...s, index: i, reached: rec.fest.summons >= s.at, claimed: rec.fest.steps.includes(`s${i}`) }));
}

// ---- Grande fête : World Boss -------------------------------------------------------------------------------------
// v10.22 : World Boss du Festival des Aurores : celui de la dernière région franchie dont la fenêtre est ouverte (sinon le
// prochain à ouvrir). Ouvert quand la fin de sa région est franchie sur la Carte.
export function auroraBossNow(state, now = liveNow()) {
  const f = currentFest(now);
  if (f?.kind !== 'aurora') return null;
  const rec = ensure(state, f);
  const per = AURORA_FEST.map.stagesPerRegion;
  const list = AURORA_FEST.bosses.map((b) => ({ ...b, window: bossWindowOpen(b, now), beaten: rec.cleared >= (b.region + 1) * per, unlockStage: (b.region + 1) * per,
    opensAt: dayStart(b.from), closesAt: dayEnd(b.to) }));
  const ready = list.filter((b) => b.window && b.beaten);
  const pick = ready[ready.length - 1] ?? list.find((b) => b.window) ?? list.find((b) => b.opensAt > now) ?? list[list.length - 1];
  return { ...pick, list };
}
// v10.22 (intégration) : `pick` choisit l'un des 4 boss du Festival (écran World boss) ; sinon celui du moment.
export function festBossStatus(state, now = liveNow(), pick = null) {
  const f = currentFest(now);
  if (!grandLike(f) || f.params.worldBoss === false) return null;
  const rec = ensure(state, f);
  if (f.kind === 'aurora') {
    const now0 = auroraBossNow(state, now);
    const b = (pick && now0.list.find((x) => x.id === pick)) || now0;
    f.boss = b.id;
    const per0 = f.params.attemptsPerDay ?? R.boss.attemptsPerDay;
    const today0 = dayKey(now);
    const used0 = rec.boss.day === today0 ? rec.boss.used : 0;
    const open0 = playing(f) && b.window && b.beaten;
    return { open: open0, pause: false, unlockStage: b.unlockStage, window: b.window, opensAt: b.opensAt, closesAt: b.closesAt, beaten: b.beaten, list: now0.list, left: open0 ? Math.max(0, per0 - used0) : 0, perDay: per0,
      best: rec.boss.best ?? 0, boss: b.id, ranking: Boolean(b.ranking), today: rec.boss.day === today0 ? rec.boss.today ?? 0 : 0, tiers: rec.boss.day === today0 ? rec.boss.tiers ?? 0 : 0 };
  }
  // v10.23 lot C-2 : World Boss du mois (PV cumulés sur 14 jours, core/event-boss.js) — même forme pour l'écran de la fête.
  if (f.kind === 'grand' && isEventBoss(f.boss)) {
    const e = eventBossStatus(state, now);
    return { open: e.open, pause: !playing(f), unlockStage: e.unlockStage, left: e.triesLeft, perDay: e.perDay, best: rec.boss.best ?? 0, boss: f.boss,
      today: 0, tiers: 0, event14: e };
  }
  const per = f.params.attemptsPerDay ?? R.boss.attemptsPerDay;
  const today = dayKey(now);
  const used = rec.boss.day === today ? rec.boss.used : 0;
  return { open: playing(f) && rec.cleared >= R.map.bossUnlockStage, pause: !playing(f), unlockStage: R.map.bossUnlockStage,
    left: playing(f) ? Math.max(0, per - used) : 0, perDay: per, best: rec.boss.best ?? 0, boss: f.boss,
    today: rec.boss.day === today ? rec.boss.today ?? 0 : 0, tiers: rec.boss.day === today ? rec.boss.tiers ?? 0 : 0 };
}
export function startFestBoss(state, hpOf, now = liveNow(), pick = null) {
  const st = festBossStatus(state, now, pick);
  if (!st?.open || st.left <= 0) return null;
  if (st.event14) return startEventBoss(state, hpOf, now); // v10.23 lot C-2
  const f = currentFest(now);
  const rec = ensure(state, f);
  const today = dayKey(now);
  if (rec.boss.day !== today) rec.boss = { day: today, used: 0, best: rec.boss.best ?? 0, today: 0, todayBest: 0, hp: 0, tiers: 0 };
  if (!(rec.boss.hp > 0)) rec.boss.hp = Math.max(1, Math.round(hpOf() * mult(f, 'bossHpMult')));
  rec.boss.used += 1;
  return { event: f.id, day: today, attempt: rec.boss.used, seed: seedOf(`${f.id}#${today}#${rec.boss.used}`), maxHp: rec.boss.hp, bossId: st.boss ?? f.boss };
}
export function finishFestBoss(state, setup, result, now = liveNow()) {
  const f = currentFest(now);
  if (!f || !setup || setup.event !== f.id) return null;
  if (setup.boss14) return finishEventBoss(state, setup, result, now); // v10.23 lot C-2
  const rec = ensure(state, f);
  if (rec.boss.day !== setup.day) return null;
  const damage = Math.max(0, Math.floor(result.damage));
  const record = damage > (rec.boss.best ?? 0);
  rec.boss.best = Math.max(rec.boss.best ?? 0, damage);
  rec.boss.today = (rec.boss.today ?? 0) + damage;
  rec.boss.tiers = Math.max(rec.boss.tiers ?? 0, result.tiers ?? 0);
  const coins = earn(rec, (R.boss.coinsBase + R.boss.coinsPerTier * (result.tiers ?? 0)) * mult(f, 'coinMult'));
  return { damage, coins, record, best: rec.boss.best, tiers: result.tiers ?? 0 };
}

function seedOf(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

// ---- Grande fête : la Brèche (mode de la fête) ---------------------------------------------------------------------
// Course de 10 paliers. Entre deux paliers gagnés : 1 bénédiction parmi 3 (gardée jusqu'à la fin de la course).
// Un palier perdu coûte un cœur (3 au départ) ; sans cœur, la course s'arrête. La monnaie de chaque palier est gagnée
// tout de suite (rien n'est perdu à la défaite). 2 entrées par jour, 6 au plus en réserve.
const RF = () => R.rift;
// v10.23 lot D-1 : la Brèche est aussi le mode « Faille dimensionnelle » de l'événement secondaire (jours 15 à 28) quand le
// mois l'a choisi (secondaryMode 'rift'). Enregistrement : celui de la feuille du secondaire (rien de partagé avec le grand).
const riftHere = (f) => grandLike(f) || (f?.kind === 'light' && f.secondaryMode === 'rift' && Boolean(SECONDARY_MODES.rift?.ready));
function week2Note(f, rec, key) { // progrès des missions « Semaine 2 » (data/event-tower.js), compté une seule fois ici
  if (f.kind !== 'light') return;
  rec.fest.week2 ??= { p: { floors: 0, runs: 0 }, claimed: [] };
  rec.fest.week2.p[key] = (rec.fest.week2.p[key] ?? 0) + 1;
}
// fin v10.23 lot D-1
function riftRec(rec, now) {
  const today = dayKey(now);
  rec.fest.rift ??= { stock: RF().perDay, refill: today, run: null, best: 0, firsts: [] };
  const r = rec.fest.rift;
  if (!r.refill) r.refill = today; // v10.30 : date vide (sauvegarde) → stock NaN → Brèche infinie
  if (!Number.isFinite(r.stock)) r.stock = 0;
  if (r.refill !== today) {
    const days = Math.max(1, Math.round((new Date(`${today}T12:00:00`) - new Date(`${r.refill}T12:00:00`)) / DAY));
    r.stock = Math.min(RF().maxStock, r.stock + RF().perDay * days);
    r.refill = today;
  }
  return r;
}
const blessSum = (run, key) => (run?.blessings ?? []).reduce((s, b) => s + (RIFT_BLESSINGS[b]?.[key] ?? 0), 0);
export const riftFloorLevel = (state, n) => {
  const best = Math.max(1, state.records?.bestStage ?? 1, state.maxStage ?? 1);
  return Math.max(1, Math.round(best * (RF().scale.from + RF().scale.per * n)));
};
export const riftSeconds = (run) => Math.max(10, RF().fightSeconds + blessSum(run, 'secs'));
export const riftDamageMult = (run) => 1 + blessSum(run, 'dmg');
export const riftCoins = (f, run, n) => Math.round((RF().coins.base + RF().coins.per * n) * (1 + blessSum(run, 'coins')) * mult(f, 'coinMult'));

export function riftStatus(state, now = liveNow()) {
  const f = currentFest(now);
  if (!riftHere(f) /* v10.23 lot D-1 */) return null;
  const r = riftRec(ensure(state, f), now);
  return { open: playing(f), stock: r.stock, maxStock: RF().maxStock, perDay: RF().perDay, run: r.run, best: r.best, firsts: r.firsts, floors: RF().floors };
}
export function startRift(state, now = liveNow()) {
  const f = currentFest(now);
  if (!playing(f) || !riftHere(f) /* v10.23 lot D-1 */) return null;
  const r = riftRec(ensure(state, f), now);
  if (r.run || r.stock <= 0) return null;
  r.stock -= 1;
  r.run = { floor: 1, hearts: RF().hearts, blessings: [], offer: null, coins: 0, seed: seedOf(`${f.id}#${dayKey(now)}#${r.stock}#${r.best}`) };
  return r.run;
}
function endRun(r) {
  const cleared = r.run.floor - (r.run.offer ? 0 : 1);
  r.best = Math.max(r.best, Math.min(RF().floors, cleared));
  const out = { cleared: Math.min(RF().floors, cleared), coins: r.run.coins };
  r.run = null;
  return out;
}
// Offre de bénédictions après le palier n : 3 différentes, tirées de la graine de la course.
export function riftOffer(seed, n) {
  const ids = Object.keys(RIFT_BLESSINGS);
  let h = (seed ^ Math.imul(n + 1, 2654435761)) >>> 0;
  const out = [];
  while (out.length < 3) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const id = ids[h % ids.length];
    if (!out.includes(id)) out.push(id);
  }
  return out;
}
// Combat du palier en cours. `power` = { dps, hpOf(stage) }.
export function riftFight(state, power, now = liveNow()) {
  const f = currentFest(now);
  if (!riftHere(f) /* v10.23 lot D-1 */) return { error: 'closed' };
  if (!playing(f)) return { error: 'pause' };
  const rec = ensure(state, f);
  const r = riftRec(rec, now);
  const run = r.run;
  if (!run || run.offer) return { error: 'state' };
  const n = run.floor;
  const hp = power.hpOf(riftFloorLevel(state, n));
  const dealt = power.dps * riftSeconds(run) * riftDamageMult(run);
  if (dealt < hp) {
    run.hearts -= 1;
    const out = { won: false, floor: n, dealt, hp, hearts: run.hearts };
    if (run.hearts <= 0) { out.end = endRun(r); week2Note(f, rec, 'runs'); } // v10.23 lot D-1
    return out;
  }
  const coins = earn(rec, riftCoins(f, run, n));
  run.coins += coins;
  week2Note(f, rec, 'floors'); // v10.23 lot D-1
  const out = { won: true, floor: n, dealt, hp, coins };
  const bonus = RF().firstClear[n];
  if (bonus && !r.firsts.includes(n)) { r.firsts.push(n); out.given = grantReward(state, bonus); }
  if (n >= RF().floors) { run.floor = n + 1; out.end = endRun(r); week2Note(f, rec, 'runs'); return out; } // v10.23 lot D-1 : week2Note
  run.offer = riftOffer(run.seed, n);
  return out;
}
export function riftPick(state, id, now = liveNow()) {
  const f = currentFest(now);
  if (!playing(f) || !riftHere(f) /* v10.23 lot D-1 */) return null;
  const r = riftRec(ensure(state, f), now);
  const run = r.run;
  if (!run?.offer?.includes(id)) return null;
  run.blessings.push(id);
  run.hearts += RIFT_BLESSINGS[id].hearts ?? 0;
  run.offer = null;
  run.floor += 1;
  return run;
}
export function riftQuit(state, now = liveNow()) {
  const f = currentFest(now);
  if (!riftHere(f) /* v10.23 lot D-1 */) return null;
  const rec = ensure(state, f); // v10.23 lot D-1
  const r = riftRec(rec, now);
  if (r.run) week2Note(f, rec, 'runs'); // v10.23 lot D-1
  return r.run ? endRun(r) : null;
}

// ---- Petite fête : sentier (héros et familier gratuits) ----------------------------------------------------------
export function festPath(state, now = liveNow()) {
  const f = currentFest(now);
  if (!f || f.kind !== 'light') return [];
  const rec = ensure(state, f);
  return LIGHT_PATH.map((s, i) => ({ ...s, index: i, reached: rec.fest.earned >= s.at, claimed: rec.fest.steps.includes(`p${i}`) }));
}

const unitOf = (id) => UNITS.find((c) => c.id === id);
// Un exemplaire d'un compagnon (héros allié ou familier) : nouveau, une étoile de plus, ou sa conversion au maximum.
export function giveCopy(state, id) {
  const c = unitOf(id);
  if (!c || !state.companions?.owned) return null;
  const kind = c.kind === 'ally' ? 'hero' : 'pet';
  const owned = state.companions.owned;
  if (owned[id]?.trial) delete owned[id];
  const got = addCopy(owned, c, kind, TIER_OF[kind][c.rarity], () => ({ stars: 1, level: 1 }));
  const given = got.overflow ? grantReward(state, got.overflow) : {};
  return { id, name: c.name, isNew: got.isNew, stars: got.stars, given };
}

// Récupère une récompense atteinte : 's<i>' (jalon d'invocation) ou 'p<i>' (étape du sentier).
export function claimFestStep(state, key, now = liveNow()) {
  const f = currentFest(now);
  if (!f) return null;
  const rec = ensure(state, f);
  const i = Number(String(key).slice(1));
  const list = key[0] === 's' ? festSummonSteps(state, now) : key[0] === 'p' ? festPath(state, now) : [];
  const s = list[i];
  if (!s || !s.reached || s.claimed) return null;
  rec.fest.steps.push(`${key[0]}${i}`);
  const out = { given: s.give ? grantReward(state, s.give) : {}, units: [] };
  if (s.hero) out.units.push(giveCopy(state, f.hero));
  if (s.pet) out.units.push(giveCopy(state, f.pet));
  out.units = out.units.filter(Boolean);
  for (const u of out.units) for (const [k, v] of Object.entries(u.given)) out.given[k] = (out.given[k] ?? 0) + v;
  return out;
}
export function festReady(state, now = liveNow()) {
  const f = currentFest(now);
  if (!f) return 0;
  const steps = [...festSummonSteps(state, now), ...festPath(state, now)].filter((s) => s.reached && !s.claimed).length;
  if (f.kind === 'aurora') { // v10.22 (intégration) : missions et Brèche du Festival = ses modes (core/aurora-modes.js)
    const am = auroraMissions(state, now);
    const ar = auroraRiftStatus(state, now);
    return steps + (am ? [...am.daily, ...am.event].filter((x) => x.ready).length : 0) + (ar && !ar.run && ar.stock > 0 ? 1 : 0);
  }
  const m = festMissions(state, now);
  const rift = riftStatus(state, now);
  // v10.23 lot C-5 : missions des 5 onglets, sauf celles du mode secondaire (déjà dans secondaryReadyCount, lot D-1)
  return steps + festMissionList(m).filter((x) => x.ready && !x.d1).length + (rift?.open && rift.stock > 0 && !rift.run ? 1 : 0)
    + secondaryReadyCount(state, now); // v10.23 lot D-1 : missions « Semaine 2 », paliers et ascension de la Tour
}
export function claimFestSteps(state, now = liveNow()) {
  const keys = [...festSummonSteps(state, now).map((s) => ({ s, k: `s${s.index}` })), ...festPath(state, now).map((s) => ({ s, k: `p${s.index}` }))]
    .filter(({ s }) => s.reached && !s.claimed).map(({ k }) => k);
  const out = { given: {}, units: [] };
  for (const k of keys) {
    const r = claimFestStep(state, k, now);
    if (!r) continue;
    for (const [a, v] of Object.entries(r.given)) out.given[a] = (out.given[a] ?? 0) + v;
    out.units.push(...r.units);
  }
  return keys.length ? out : null;
}

// ---- Boutique -----------------------------------------------------------------------------------------------------
export function festShop(state, now = liveNow()) {
  const f = currentFest(now);
  if (!f) return [];
  const rec = ensure(state, f);
  if (f.kind === 'aurora') return auroraShopItems(state, rec, f, now); // v10.22 : boutique en deux semaines
  const m = mult(f, 'shopStockMult');
  // v10.23 lot C-5 : boutique du fichier de saison d'abord ; copie du héros gratuit (1 seule, grantFreeHeroCopy 'shop').
  const list = (f.kind === 'grand' && f.shop) || FEST_SHOPS[f.kind];
  return list.filter((i) => i.copy !== 'freeHero' || f.freeHero).map((i) => {
    const free = i.copy === 'freeHero';
    const stock = free ? 1 : Math.floor(i.stock * m);
    let bought = free && rec.fest.hero?.got?.includes('shop') ? 1 : rec.bought[i.id] ?? 0;
    if (i.give?.ssrFragment && monthFragmentRec(state, f, rec).fragment) bought = stock; // v10.23 : fragment Légendaire 1 par mois au plus
    const unit = i.copy === 'hero' ? f.hero : i.copy === 'pet' ? f.pet : free ? f.freeHero : null;
    return { ...i, unit, stock, bought, left: Math.max(0, stock - bought), can: rec.coins >= i.price && bought < stock };
  });
}
export function buyFest(state, id, now = liveNow()) {
  const f = currentFest(now);
  const item = festShop(state, now).find((i) => i.id === id);
  if (!f || !item?.can) return null;
  const rec = ensure(state, f);
  if (item.copy === 'freeHero') { // v10.23 lot C-5 : copie « boutique » du héros gratuit, une seule fois
    const u = grantFreeHeroCopy(state, f, 'shop');
    if (!u) return null;
    rec.coins -= item.price;
    rec.bought[id] = (rec.bought[id] ?? 0) + 1;
    return { given: u.given ?? {}, units: [u] };
  }
  rec.coins -= item.price;
  rec.bought[id] = (rec.bought[id] ?? 0) + 1;
  if (item.look) { rec.fest.aurora.looks.push(item.look); return { given: {}, units: [], look: item.look }; } // v10.22 : cosmétique du Festival
  if (item.unit) { const u = giveCopy(state, item.unit); return { given: u?.given ?? {}, units: u ? [u] : [] }; }
  if (item.give?.ssrFragment) monthFragmentRec(state, f, rec).fragment = true; // v10.23 : drapeau du mois partagé
  return { given: grantReward(state, item.give), units: [] };
}

// v10.22 : boutique du Festival des Aurores. Chaque article appartient à sa semaine : la semaine 1 ferme le 21/12 à 0 h, la
// semaine 2 est visible dès le début, verrouillée jusqu'au 21/12. Les Aurores (rec.coins) ne dépendent pas de la semaine :
// celles qui ne sont pas dépensées passent à la semaine suivante. Une copie dont le compagnon n'existe pas (encore) est grisée.
function auroraShopItems(state, rec, f, now) {
  const week = auroraWeek(now);
  const m = mult(f, 'shopStockMult');
  return AURORA_FEST.shop.map((i) => {
    const w = AURORA_FEST.weeks.find((x) => x.n === i.week);
    const stock = Math.max(1, Math.floor(i.stock * m));
    const bought = rec.bought[i.id] ?? 0;
    const unit = i.copy ?? null;
    const missing = Boolean(unit && !unitOf(unit));
    const owned = Boolean(i.look && rec.fest.aurora?.looks.includes(i.look));
    const open = week === i.week;
    const status = open ? 'open' : week < i.week ? 'soon' : 'closed';
    const left = owned ? 0 : Math.max(0, stock - bought);
    return { ...i, unit, missing, stock, bought, left, status, open, opensAt: dayStart(w.from), closesAt: dayEnd(w.to),
      can: open && !missing && left > 0 && rec.coins >= i.price };
  });
}

// ---- Fin de l'échange : monnaie restante → éclats -----------------------------------------------------------------
// Appelée au chargement et au rafraîchissement : toute fête terminée (date de fin passée) est soldée une fois.
export function settleFests(state, now = liveNow()) {
  const events = state.economy?.events ?? {};
  let shards = 0;
  for (const [id, rec] of Object.entries(events)) {
    const fr = rec?.fest;
    if (!fr || fr.settled || !(fr.until > 0) || now < fr.until) continue;
    fr.settled = true;
    if (id === AURORA_ID) { settleAurora(state, rec); continue; } // v10.22 : les Aurores deviennent de l'or
    if (rec.coins > 0 && carryToSecondary(state, id, rec, now)) continue; // v10.23 : une seule monnaie pour le mois
    if (rec.coins > 0) { shards += rec.coins * R.leftoverShards; rec.coins = 0; }
  }
  if (shards > 0) grantReward(state, { shards });
  return shards;
}


// v10.23 (B) : une seule monnaie pour le mois (image 05) : à la fin du grand événement (le 15 à 0 h), sa monnaie restante passe
// à l'événement secondaire du même mois quand les deux portent la même monnaie (fichier data/seasons/AAAA-MM.js) ; elle se
// dépense dans la boutique du secondaire et ce qui reste à la fin du mois devient des éclats. Sinon : éclats tout de suite.
// Le report ne fait pas avancer le sentier du secondaire (`fest.earned` inchangé). Renvoie le montant reporté (0 : rien).
function carryToSecondary(state, id, rec, now) {
  const m = /^fest-(\d{4}-\d{2})-g$/.exec(id);
  if (!m) return 0;
  const g = festSheet(`${m[1]}-g`);
  const l = festSheet(`${m[1]}-l`);
  if (!g || !l || g.currency !== l.currency || now >= l.end) return 0;
  const coins = rec.coins;
  ensure(state, l).coins += coins;
  rec.coins = 0;
  rec.fest.carried = coins;
  return coins;
}

// v10.22 : fin du Festival des Aurores (27/12 à minuit) : chaque Aurore restante vaut l'or de `leftoverGoldKills` monstres de
// l'étape record. Renvoie l'or versé (aussi gardé dans fest.aurora.gold pour l'annonce).
export function auroraGoldFor(state, coins) {
  const best = Math.max(1, state.records?.bestStage ?? 1, state.maxStage ?? 1);
  return Math.max(0, Math.floor(coins)) * AURORA_FEST.leftoverGoldKills * killGoldAt(best);
}
function settleAurora(state, rec) {
  const coins = rec.coins;
  rec.coins = 0;
  if (!(coins > 0)) return 0;
  const gold = auroraGoldFor(state, coins);
  grantReward(state, { gold });
  rec.fest.aurora ??= { free: [], prem: [], premium: false, gifts: [], looks: [], gold: 0 };
  rec.fest.aurora.gold = gold;
  rec.fest.aurora.converted = coins;
  return gold;
}

// ---- v10.39 : plaisir de jeu et économie de l'événement ---------------------------------------------------------------
// 1) OR QUI SUIT LA PROGRESSION. Les récompenses d'or de l'événement (20 000 pour 10 % du World Boss, 50 000 à la vague
// 10 de Survie) ne valaient rien en fin de jeu. Chaque montant fixe devient un PLANCHER : le joueur reçoit au moins
// `minutesPer10k` minutes de son gain d'or actuel par tranche de 10 000 (FEST_RULES.gold, data/fest.js), dans la même
// unité que les autres récompenses d'or du jeu (« ennemis de l'étape » : Roue du jour, Rencontres, Aurores), avec les
// bonus d'or réels du héros (Butin d'or, Renaissances, bâtiments : stats.js goldPct et goldMult). Calcul instantané.
// Or gagné en une minute de chasse à l'étape actuelle de la partie (maxStage), avec les bonus d'or du héros.
export function festGoldPerMinute(state) {
  const stage = Math.max(1, state?.maxStage ?? 1);
  let bonus = 1;
  try { const st = computeHeroStats(state); bonus = (1 + (st.goldPct ?? 0) / 100) * (st.goldMult ?? 1); } catch { bonus = 1; }
  const v = R.gold.killsPerMinute * referenceKillGold(levelForStage(stage)) * (Number.isFinite(bonus) && bonus > 0 ? bonus : 1);
  return Number.isFinite(v) ? Math.max(0, v) : 0;
}
// Minutes d'or que vaut un montant fixe de l'événement (20 000 → 30 min avec 15 min par tranche de 10 000).
export const festGoldMinutes = (gold) => Math.round((Math.max(0, gold) / 10000) * R.gold.minutesPer10k * 10) / 10;
// Or réellement versé pour un montant fixe : le plus grand des deux (le montant fixe reste un plancher pour les débutants).
export function festGoldFor(state, gold) {
  if (!(gold > 0)) return 0;
  const v = Math.max(Math.floor(gold), Math.floor(festGoldMinutes(gold) * festGoldPerMinute(state)));
  return Math.min(v, 1e300);
}
// Récompense `give` avec son or mis à l'échelle (copie ; inchangée sans or). Sert aux missions de l'événement et à la
// Survie (core/event-survival.js) : la liste montre le même montant que celui qui est versé.
export function festScaleGive(state, give) {
  if (!give || !(give.gold > 0)) return give;
  return { ...give, gold: festGoldFor(state, give.gold) };
}
// Pour une ligne de mission : { give } mis à l'échelle, `goldMinutes` (minutes d'or annoncées) et `goldBase` (plancher).
function festGoldOf(state, give) {
  if (!give || !(give.gold > 0)) return {};
  return { give: festScaleGive(state, give), goldMinutes: festGoldMinutes(give.gold), goldBase: give.gold };
}

// 2) RÉSUMÉ DU JOUR (en haut du hub) : ce qui reste à faire aujourd'hui ; chaque élément mène à son onglet.
// → null hors fête, Festival des Aurores ou échange ; sinon { items, done, text } :
//   items : [{ id, tab, n, of, label }] dans l'ordre boss, Survie, Brèche, Défis, missions (seulement ce qui reste) ;
//   done  : true quand il ne reste rien (le hub affiche alors « Tout est fait pour aujourd'hui ✓ ») ;
//   text  : « Aujourd'hui : 2/3 essais de boss · 1 Survie · 3 missions à récupérer ».
// `tab` : onglet du hub (data-action="fest-hub-tab" data-value=tab). Petite fête : Brèche du secondaire et missions.
const plural = (n, one, many) => (n > 1 ? many : one);
export function festToday(state, now = liveNow()) {
  const f = currentFest(now);
  if (!f || f.kind === 'aurora' || !playing(f)) return null;
  const items = [];
  const add = (id, tab, n, of, label) => { if (n > 0) items.push({ id, tab, n, of, label }); };
  if (f.kind === 'grand') {
    const wb = sv0(() => festBossStatus(state, now));
    if (wb?.open && wb.left > 0) add('boss', 'boss', wb.left, wb.perDay, `${wb.left}/${wb.perDay} ${plural(wb.left, 'essai', 'essais')} de boss`);
    const sv = sv0(() => survivalStatus(state, now));
    if (sv?.open) {
      if (sv.run) add('survival', 'survival', 1, 1, 'Survie en cours');
      else add('survival', 'survival', sv.triesLeft, sv.triesMax, `${sv.triesLeft} Survie`);
    }
  }
  const rift = riftHere(f) ? sv0(() => riftStatus(state, now)) : null;
  const riftTab = f.kind === 'light' ? 'secondary' : 'rift';
  if (rift?.open) {
    if (rift.run) add('rift', riftTab, 1, 1, 'Brèche en cours');
    else add('rift', riftTab, rift.stock, rift.maxStock, `${rift.stock} ${plural(rift.stock, 'entrée', 'entrées')} de Brèche`);
  }
  if (f.kind === 'grand') {
    const ch = sv0(() => challengeStatus(state, now));
    // Défi ouvert et jamais tenté (un défi raté une fois ne revient pas chaque jour dans le résumé).
    const todo = (ch?.list ?? []).filter((c) => c.open && !c.done && !(c.best > 0)).length;
    add('challenges', 'challenges', todo, ch?.list?.length ?? 0, `${todo} ${plural(todo, 'nouveau défi', 'nouveaux défis')}`);
  }
  const ready = festMissionList(sv0(() => festMissions(state, now))).filter((x) => x.ready && !x.d1).length;
  add('missions', 'missions', ready, ready, `${ready} ${plural(ready, 'mission', 'missions')} à récupérer`);
  const done = items.length === 0;
  return { items, done, text: done ? 'Tout est fait pour aujourd\'hui ✓' : `Aujourd'hui : ${items.map((i) => i.label).join(' · ')}` };
}

// 4) BRÈCHE AUX COULEURS DU MOIS : ses gardiens sont les monstres de la région du mois (celle de l'Expédition et du World
// Boss : data/grand-bosses.js `zone`). Paliers impairs : 2 monstres, pairs : 3, en rotation dans la liste de la région ;
// dernier palier : le grand boss de la région (son boss de rang le plus fort). → [{ sprite, id, name, boss }]
// (sprite : clé d'image ; id : clé de data/enemies.js). Région inconnue : l'ancienne Brèche (créatures du néant).
// v10.39 : la petite fête (Faille du secondaire) n'a ni boss ni région à elle : elle prend celles du grand événement du même mois.
export function riftHostOf(f) { return f?.kind === 'light' && !f.boss && !Number.isInteger(f.zone) ? festMonth(f.index)?.grand ?? f : f; }
export function riftZoneOf(f0) {
  const f = riftHostOf(f0);
  if (!f) return null;
  let id = null;
  try { id = f.boss ? grandBoss(f.boss)?.zone : null; } catch { id = null; }
  if (!id && Number.isInteger(f.zone)) id = ZONES[f.zone]?.id ?? null;
  return ZONES.find((z) => z.id === id) ?? null;
}
const voidFoe = (id, boss = false) => ({ sprite: id, id, name: (BOSSES[id] ?? ENEMIES[id])?.name ?? 'Gardien du néant', boss });
const voidFoes = (floor, floors) => (floor >= floors ? [voidFoe('boss_void_emperor', true)]
  : (floor % 2 ? ['hard_void_knight', 'ash_wraith'] : ['ash_wraith', 'hard_void_knight', 'ash_wraith']).map((id) => voidFoe(id)));
export function riftFoesOf(f, floor, floors = RF().floors) {
  const z = riftZoneOf(f);
  const pool = (z?.enemies ?? []).filter((id) => ENEMIES[id]?.sprite && id !== 'ogre');
  if (!z || pool.length < 2) return voidFoes(floor, floors);
  if (floor >= floors) {
    const big = ['hard', 'mid', 'mini'].map((k) => z.tierBosses?.[k]).find((id) => id && BOSSES[id]?.sprite);
    return big ? [{ sprite: BOSSES[big].sprite, id: big, name: BOSSES[big].name, boss: true }] : voidFoes(floor, floors);
  }
  return Array.from({ length: floor % 2 ? 2 : 3 }, (_, i) => {
    const id = pool[(floor - 1 + i) % pool.length];
    return { sprite: ENEMIES[id].sprite, id, name: ENEMIES[id].name, boss: false };
  });
}
// Combat du palier en cours, sans rien changer (mêmes calculs que riftFight) : { floor, floors, level, seconds, need,
// have, win, hearts, foes, zone } ou null (pas de course, ou bénédiction à choisir). Sert à montrer la Brèche comme
// l'Expédition (ui/fest-battle.js) : même scène, même moteur, décor de la région du mois.
export function riftPreview(state, power, now = liveNow()) {
  const f = currentFest(now);
  if (!riftHere(f) || !(power?.dps >= 0)) return null;
  const r = riftRec(ensure(state, f), now);
  const run = r.run;
  if (!run || run.offer) return null;
  const n = run.floor;
  const level = riftFloorLevel(state, n);
  const need = power.hpOf(level);
  const have = power.dps * riftSeconds(run) * riftDamageMult(run);
  return { floor: n, floors: RF().floors, level, seconds: riftSeconds(run), need, have, win: have >= need, hearts: run.hearts,
    foes: riftFoesOf(f, n, RF().floors), zone: riftZoneOf(f)?.id ?? null };
}

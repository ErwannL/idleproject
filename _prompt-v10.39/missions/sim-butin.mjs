// v10.37 : « compte test » d'équilibrage. Une partie neuve, jouée avec le vrai moteur et les vraies actions du jeu.
//  Phase 1 : les premières heures en continu (le joueur suit le Sceau, finit les mini-quêtes, apprend ses talents).
//  Phase 2 : N jours de jeu en connexions courtes (gains hors ligne entre deux), comme un joueur régulier.
// Mesures : étape, monde, niveau, puissance ; temps entre deux records (sensation de gagner) ; chaque fois que le jeu
// PROPOSE la Renaissance (Sceau, Mentor, fenêtre « Comment devenir plus fort ») et chaque Renaissance faite ; missions
// du jour et de la semaine finies à chaque connexion, avancée de la piste du mois.
// Le joueur renaît quand le Sceau le lui dit (c'est ce que fait un débutant).
// Usage : node tools/sim-compte.mjs [--hours 4] [--days 30] [--per 2] [--session 20] [--seed 1] [--json f] [--quiet]
import { writeFileSync } from 'node:fs';
import { createNewState } from '../src/core/state.js';
import { changeStage, createCombat, cycleForStage, step, zoneIndexForStage } from '../src/core/combat.js';
import { guideDay, nextAction, companionToPlace } from '../src/core/guide.js';
import { mentorTips } from '../src/core/mentor.js';
import { claimables } from '../src/core/claimables.js';
import { claimAchievement } from '../src/core/achievements.js';
import { claimLogin, claimMission, claimMissionBonus, claimTrackTier, refreshMissions, missionStatus, openMissions, trackPct } from '../src/core/missions.js';
import { MISSION_PERIODS } from '../src/data/missions.js';
import { buyUpgradeBulk } from '../src/core/economy.js';
import { summon } from '../src/core/gacha.js';
import { equipBest, recycleUseless, sweepInventory, sortLootBag, lootBagKeepBestChoices } from '../src/core/inventory.js';
import { upgradeCompanion, toggleCompanion } from '../src/core/companions.js';
import { distributeSkillPoints } from '../src/core/skills.js';
import { buyTalentsCheapest, canRebirth, performRebirth, rebirthBlocked, rebirthMult, rebirthWorth } from '../src/core/rebirth.js';
import { advanceUnlocks, isUnlocked } from '../src/core/unlock-quests.js';
import { applyOfflineRewards, computeOfflineRewards } from '../src/core/offline.js';
import { computeHeroStats } from '../src/core/stats.js';
import { Rng } from '../src/core/rng.js';
import { BALANCE } from '../src/data/balance.js';
import { DUNGEONS } from '../src/data/dungeons.js';
import { canSweepDungeon, sweepDungeon, startDungeon, unlockedDifficulties } from '../src/core/dungeon.js';
import { SLOTS } from '../src/data/items.js';
import { fuseItems } from '../src/core/forge.js';
import { isUpgrade } from '../src/core/inventory.js';
import { reinforce, expeditions, bastion } from '../tools/sim-lib.mjs';
import { bastionOf, bastionLevel } from '../src/core/bastion.js';

// Réglages à l'essai sans toucher balance.js : EARLY_START=0.5 EARLY_UNTIL=60 node tools/sim-compte.mjs …
if (process.env.EARLY_START) BALANCE.enemyScaling.campaign.early = { until: Number(process.env.EARLY_UNTIL ?? 60), start: Number(process.env.EARLY_START) };
if (process.env.GATES) { const { WORLD_GATES } = await import('../src/core/seals.js'); for (const k of Object.keys(WORLD_GATES)) delete WORLD_GATES[k]; Object.assign(WORLD_GATES, JSON.parse(process.env.GATES)); }
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const HOURS = Number(opt('--hours', 4));
const DAYS = Number(opt('--days', 30));
const PER = Number(opt('--per', 2));
const SESSION = Number(opt('--session', 20));
const SEED = Number(opt('--seed', 1));
const JSON_OUT = opt('--json', null);
const QUIET = args.includes('--quiet');
const T0 = Date.UTC(2026, 11, 7, 8); // un lundi, 8 h
const MIDNIGHT = Date.UTC(2026, 11, 7, 0);
const dt = BALANCE.simulation.tickSeconds;

const state = createNewState(T0, SEED);
state.unlocks = { done: [], base: { ...state.records } };
const rng = new Rng(SEED * 97);
let world = createCombat(state);
const best = () => Math.max(state.maxStage ?? 1, state.records?.bestStage ?? 1);
const worldOf = (st) => cycleForStage(Math.max(1, st)) * 12 + zoneIndexForStage(st) + 1;
const CLAIM = {
  login: () => claimLogin(state), mission: (c) => claimMission(state, c.period, c.id), missionBonus: (c) => claimMissionBonus(state, c.period),
  track: () => claimTrackTier(state), achievement: (c) => claimAchievement(state, c.id),
};

const log = [];
const L = { drops: [], wev: [], high: [], equips: [], offline: [], upAt: (it) => { try { return isUpgrade(state, it); } catch { return false; } } };
const _equip = equipBest;

const rebirths = [];
const proposals = { sceau: 0, mentor: 0, wall: 0, sceauMinutes: new Set(), mentorMinutes: new Set() };
let playSec = 0;
let dayNow = 1;
const evCount = {}; // temps de jeu actif (hors ligne non compris)
const records = []; // [playSec, étape] à chaque nouveau record de la run en cours
let lastRecordStage = 0;

function look(now) {
  refreshMissions(state, now);
  const unl = advanceUnlocks(state);
  if (unl) log.push(`${fmtT(playSec)} déblocage : ${unl.label}`);
  sweepInventory(state);
  if (isUnlocked(state, 'talents') && state.fragments > 0) buyTalentsCheapest(state);
  const claims = claimables(state, now).filter((c) => CLAIM[c.kind]);
  const q = (id) => isUnlocked(state, id);
  const visible = { upgrades: true, skills: q('skills'), summon: q('summon'), forge: q('forge'), dungeons: q('dungeons'), tree: q('talents'), tower: q('challenges') };
  const a = nextAction(state, { claims, visible, now });
  // Ce que le jeu propose : la minute compte une fois (le Sceau reste affiché).
  const minute = Math.floor(playSec / 60);
  const mentorRebirth = mentorTips(state, { wall: true })[0]?.id === 'rebirth';
  if (mentorRebirth) proposals.mentorMinutes.add(minute);
  if (canRebirth(state) && rebirthWorth(state)) proposals.wall += 0; // fenêtre « mur » : comptée au blocage (voir step)
  // Au mur, le Mentor met la Renaissance en premier conseil (seulement quand elle est rentable) : le joueur la suit.
  if (mentorRebirth && a?.id !== 'claim' && canRebirth(state) && !rebirthBlocked(state)) { doRebirth('mentor'); return; }
  if (!a) return;
  if (a.content) guideDay(state, now).done.push(a.id);
  switch (a.id) {
    case 'claim': for (const c of claims) CLAIM[c.kind](c); break;
    case 'equip': { const p0 = computeHeroStats(state).combatPower; equipBest(state); L.equips.push({ t: playSec, gain: computeHeroStats(state).combatPower / p0 - 1, by: 'guide' }); break; }
    case 'lootbag': sortLootBag(state, lootBagKeepBestChoices(state)); equipBest(state); break;
    case 'place': toggleCompanion(state, a.value); break;
    case 'skills': distributeSkillPoints(state); break;
    case 'summon': { const n = state.gems >= BALANCE.summon.tenPullGemCost ? 10 : 1; summon(state, rng, n, 'gems', BALANCE, 'ally'); for (let i = 0; i < 3; i++) { const c = companionToPlace(state); if (!c) break; toggleCompanion(state, c.id); } break; }
    case 'upgrade': buyUpgradeBulk(state, a.value, a.amount ?? '1'); break;
    case 'level': upgradeCompanion(state, a.value); break;
    case 'recycle': recycleUseless(state); break;
    case 'retry': if (state.bossRetry) { const r = state.bossRetry; state.bossRetry = null; changeStage(state, world, r.stage); } break;
    case 'advance': state.autoAdvance = true; break;
    case 'gate':
    case 'rebirth': {
      proposals.sceauMinutes.add(minute);
      if (canRebirth(state) && !rebirthBlocked(state)) doRebirth(a.id === 'gate' ? 'sceau de monde' : 'Sceau');
      break;
    }
    default: break;
  }
}

function doRebirth(why) {
  const from = best(), mult = rebirthMult(state), worth = rebirthWorth(state);
  const got = performRebirth(state);
  if (got <= 0) return;
  rebirths.push({ t: playSec, day: dayNow, stage: from, mult, worth, fragments: got, why });
  log.push(`${fmtT(playSec)} J${dayNow} RENAISSANCE n°${rebirths.length} à l'étape ${from} (${why}, ×${mult.toFixed(2)}, ${worth ? 'rentable' : 'PAS rentable selon le jeu'}, +${got} fragments)`);
  world = createCombat(state);
  lastRecordStage = 0;
}

function play(seconds, from) {
  const every = Math.round(5 / dt);
  for (let i = 0, n = Math.round(seconds / dt); i < n; i++) {
    step(state, world, dt, rng);
    for (const e of world.events) { if (e.type === 'drop') { L.drops.push({ t: playSec, r: e.item.rarity, up: L.upAt(e.item), rec: e.autoRecycled, bag: e.bagged }); } else if (e.type === 'worldEvent') L.wev.push({ t: playSec, k: e.eventType }); else if (e.type === 'highRarity') L.high.push({ t: playSec, r: e.rarity }); }
    if (process.env.SIM_EVENTS) for (const e of world.events) evCount[e.type] = (evCount[e.type] ?? 0) + 1;
    world.events.length = 0;
    playSec += dt;
    if (state.maxStage > lastRecordStage) { lastRecordStage = state.maxStage; records.push([playSec, state.maxStage, rebirths.length]); }
    if (i % every === 0) look(from + i * dt * 1000);
  }
}

function fmtT(s) { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h} h ${String(m).padStart(2, '0')}`; }
const snap = (label) => ({ label, bastion: bastionOf(state) ? bastionLevel(state) : 0, playMin: Math.round(playSec / 60), stage: best(), run: state.maxStage, world: worldOf(best()), level: state.level, power: computeHeroStats(state).combatPower, rebirths: rebirths.length, gems: state.gems, fragments: state.fragments, unlocked: [...(state.unlocks?.done ?? [])] });

// Ce qu'un joueur régulier fait en se connectant : donjons avec ses clés, renforcement, expéditions, fusions.
const simLike = { state, rng, reserve: 0, spent: { upgrades: 0, builds: 0, orders: 0, research: 0 }, extra: {}, purse: 0, share: 0.3, prefer: 'équilibre', log: [], day: 0, gained: {} };
function chores(now) {
  if (isUnlocked(state, 'dungeons')) {
    for (let k = 0; k < 6 && state.keys > 0; k++) {
      const d = [...DUNGEONS].reverse().find((x) => state.maxStage >= x.unlockStage);
      if (!d) break;
      const diffs = unlockedDifficulties(state, d.id);
      const diff = [...diffs].reverse().find((x) => canSweepDungeon(state, d.id, x));
      if (diff) { sweepDungeon(state, d.id, rng, { difficulty: diff }); continue; }
      if (!startDungeon(state, d.id, 'any', 'gold', 'easy')) break;
      world = createCombat(state);
      for (let i = 0, n = Math.round(300 / dt); i < n && state.dungeon; i++) { step(state, world, dt, rng); world.events.length = 0; playSec += dt; }
      if (state.dungeon) state.dungeon = null;
      world = createCombat(state);
    }
  }
  if (isUnlocked(state, 'forge')) {
    reinforce(simLike);
    for (const slot of Object.keys(SLOTS)) for (const r of ['common', 'rare', 'epic', 'legendary']) for (let k = 0; k < 3; k++) { const n = state.inventory.filter((i) => i.slot === slot && i.rarity === r && !i.locked).length; if (n < 3 || !fuseItems(state, slot, r, rng)) break; }
    equipBest(state);
  }
  try { expeditions(simLike, now); } catch { /* expéditions fermées */ }
  if (process.env.SIM_BASTION) { const aside = Math.floor(state.gold * simLike.share); state.gold -= aside; simLike.purse += aside; bastion(simLike, now); } // SIM_BASTION=1 : le Bastion prend 30 % de l'or (et des éclats)
}

// ---------- Phase 1 : premières heures en continu ----------
const early = [];
const firstWorld = {};
for (let m = 0; m < HOURS * 60; m += 1) {
  play(60, T0 + m * 60000);
  if ((m + 1) % 10 === 0) chores(T0 + (m + 1) * 60000);
  const s = snap(`${m + 1} min`);
  if (!firstWorld[s.world]) firstWorld[s.world] = m + 1;
  if ((m + 1) % 10 === 0) early.push(s);
}
// Records par tranche de 30 min (sensation de gagner) : nombre d'étapes nouvelles et plus longue attente sans record.
function cadence(from, to) {
  const rs = records.filter(([t]) => t > from && t <= to);
  let longest = 0, prev = from;
  for (const [t] of rs) { longest = Math.max(longest, t - prev); prev = t; }
  longest = Math.max(longest, to - prev);
  return { newStages: rs.length, longestWaitMin: Math.round(longest / 60) };
}
const cad = [];
for (let a = 0; a < HOURS * 3600; a += 1800) cad.push({ from: a / 60, ...cadence(a, a + 1800) });
const phase1 = { snaps: early, firstWorld, cadence: cad, rebirths: [...rebirths], sceauMin: proposals.sceauMinutes.size, mentorMin: proposals.mentorMinutes.size };

// ---------- Phase 2 : jours en connexions courtes ----------
const days = [];
let last = T0 + HOURS * 3600000;
const hours = PER === 1 ? [19] : PER === 2 ? [8, 19] : [8, 12, 16, 20];
proposals.sceauMinutes.clear(); proposals.mentorMinutes.clear();
const startDay = Math.ceil((HOURS * 3600000) / 86400000);
for (let d = startDay; d < startDay + DAYS; d++) {
  const sess = [];
  dayNow = d + 1; simLike.day = d + 1;
  for (const h of hours) {
    const now = MIDNIGHT + (d * 24 + h) * 3600000;
    if (now <= last) continue;
    refreshMissions(state, now); // comme le jeu (v10.37) : les missions passent au jour du retour avant les gains hors ligne
    const off = computeOfflineRewards(state, last, now, rng);
    const offR = applyOfflineRewards(state, off);
    const pOff = computeHeroStats(state).combatPower;
    L.offline.push({ d: d + 1, h, hoursAway: Math.round(off.countedSeconds / 360) / 10, items: off.items.map((i) => i.rarity), up: off.items.filter((i) => L.upAt(i)).length, excess: off.excessDrops, gold: offR.totalGold, kills: off.kills, gems: off.gems });
    world = createCombat(state);
    sortLootBag(state); equipBest(state);
    L.offline.at(-1).gainEquip = computeHeroStats(state).combatPower / pOff - 1;
    const pc = computeHeroStats(state).combatPower; chores(now); L.offline.at(-1).gainChores = computeHeroStats(state).combatPower / pc - 1;
    const k0 = { kills: state.records.kills, bosses: state.records.bossesDefeated, recycled: state.records.recycled ?? 0, summons: state.records.summons ?? 0, items: state.records.itemsFound ?? 0 };
    const rb = rebirths.length, sc = proposals.sceauMinutes.size, me = proposals.mentorMinutes.size, st0 = best();
    if (process.env.SIM_DEBUG) console.log('  debug', JSON.stringify({ d: d + 1, h, stage: state.stage, max: state.maxStage, auto: state.autoAdvance, retry: state.bossRetry, farm: state.farmBoss, dungeon: Boolean(state.dungeon), tower: Boolean(state.tower), ch: Boolean(state.challenge), enemies: world.enemies?.length, hp: world.hero?.hp, next: nextAction(state, { now })?.id }));
    for (const k of Object.keys(evCount)) delete evCount[k];
    play(SESSION * 60, now);
    if (process.env.SIM_EVENTS) console.log('  events', d + 1, h, state.stage, JSON.stringify(evCount), 'enemies', world.enemies.map((e) => `${e.boss ? 'B' : 'e'}${Math.round(e.hp)}`).join(','), 'heroDead', world.hero?.dead, world.hero?.hp);
    last = now + SESSION * 60000;
    const mis = (pid) => { const p = MISSION_PERIODS.find((x) => x.id === pid); const open = openMissions(state, p); return { done: open.filter((m) => missionStatus(state, pid, m).done).length, of: open.length, missing: open.filter((m) => !missionStatus(state, pid, m).done).map((m) => m.label) }; };
    const act = Object.fromEntries(Object.entries(k0).map(([k, v]) => [k, ({ kills: state.records.kills, bosses: state.records.bossesDefeated, recycled: state.records.recycled ?? 0, summons: state.records.summons ?? 0, items: state.records.itemsFound ?? 0 })[k] - v]));
    sess.push({ h, act, gainedStages: best() - st0, rebirth: rebirths.length - rb, sceau: proposals.sceauMinutes.size - sc, mentor: proposals.mentorMinutes.size - me, daily: mis('daily'), weekly: mis('weekly') });
  }
  const s = snap(`J${d + 1}`);
  s.track = Math.round(trackPct(state));
  s.sessions = sess;
  days.push(s);
  if (!QUIET) console.log(`J${String(d + 1).padStart(3)} étape ${s.stage} (monde ${s.world}) run ${s.run} niv ${s.level} P ${s.power.toExponential(2)} Ren ${s.rebirths} · Bastion ${s.bastion} · quotidien ${sess.map((x) => `${x.daily.done}/${x.daily.of}`).join(' ')} · semaine ${sess.at(-1)?.weekly.done}/${sess.at(-1)?.weekly.of} · piste ${s.track} % · Sceau→Renaître ${sess.reduce((a, x) => a + x.sceau, 0)} min`);
}

const out = { L, seed: SEED, hours: HOURS, days: DAYS, per: PER, session: SESSION, phase1, phase2: days, rebirths, log };
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(out, null, 1));
if (!QUIET) {
  console.log('\n--- Phase 1 ---');
  for (const s of early) console.log(`${String(s.playMin).padStart(4)} min · étape ${s.stage} (monde ${s.world}) · niv ${s.level} · P ${s.power.toExponential(2)} · Ren ${s.rebirths}`);
  console.log('Premier passage dans chaque monde (min) :', JSON.stringify(firstWorld));
  console.log('Cadence :', cad.map((c) => `${c.from}′ +${c.newStages} (attente max ${c.longestWaitMin}′)`).join(' | '));
  console.log(`Sceau « Renaître » affiché ${phase1.sceauMin} min, Mentor ${phase1.mentorMin} min`);
  console.log(log.join('\n'));
}
if (process.env.SIM_DEBUG) {
  const { rebirthReward, fragmentsSpent, rebirthAdviceOpen } = await import('../src/core/rebirth.js');
  console.log('fin', JSON.stringify({ worth: rebirthWorth(state), can: canRebirth(state), mult: rebirthMult(state), reward: rebirthReward(state), frag: state.fragments, spent: fragmentsSpent(state), stuckH: ((state.playSeconds ?? 0) - (state.recordAt ?? 0)) / 3600, play: state.playSeconds / 3600, recordAt: state.recordAt / 3600, advice: rebirthAdviceOpen(state), next: nextAction(state, {})?.id }));
}
if (process.env.FARMTEST) {
  const { isBossStage } = await import('../src/core/combat.js');
  const top = state.maxStage;
  for (const back of [0, 2, 5, 10, 15, 20, 30]) {
    let st = top - back; if (isBossStage(st)) st -= 1;
    const c = structuredClone(state); c.autoAdvance = false; c.stage = st; c.dungeon = null; c.tower = null; c.challenge = null;
    const w = createCombat(c); w.recordEvents = false; const r = new Rng(5);
    for (let i = 0, n = Math.round(300 / dt); i < n; i++) step(c, w, dt, r);
    console.log(`stage ${st} (−${back}) kills/min ${(w.counters.kills / 5).toFixed(1)} gold/min ${(w.counters.gold / 5).toExponential(2)} drops/h ${(w.counters.drops * 12).toFixed(1)}`);
  }
}
if (process.env.GEAR) {
  const { levelForStage } = await import('../src/core/combat.js');
  const { generateItem } = await import('../src/core/loot.js');
  console.log('stage', state.maxStage, 'drop level', levelForStage(state.maxStage));
  for (const [slot, it] of Object.entries(state.equipment)) if (it) console.log(slot, it.rarity, 'lv', it.level, 'up', it.upgrades, it.set ?? '');
  const r = new Rng(9); const cnt = {}; let ups = 0;
  for (let i = 0; i < 2000; i++) { const it = generateItem(state, r, { level: levelForStage(state.maxStage), weights: BALANCE.loot.dropRarityWeights }); const u = isUpgrade(state, it); if (u) { ups++; cnt[it.rarity] = (cnt[it.rarity] ?? 0) + 1; } }
  console.log('fresh drops that are upgrades: ', (ups / 20).toFixed(1), '%', JSON.stringify(cnt));
}

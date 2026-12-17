// v10.37 : « compte test » d'équilibrage. Une partie neuve, jouée avec le vrai moteur et les vraies actions du jeu.
//  Phase 1 : les premières heures en continu (le joueur suit le Sceau, finit les mini-quêtes, apprend ses talents).
//  Phase 2 : N jours de jeu en connexions courtes (gains hors ligne entre deux), comme un joueur régulier.
// Mesures : étape, monde, niveau, puissance ; temps entre deux records (sensation de gagner) ; chaque fois que le jeu
// PROPOSE la Renaissance (Sceau, Mentor, fenêtre « Comment devenir plus fort ») et chaque Renaissance faite ; missions
// du jour et de la semaine finies à chaque connexion, avancée de la piste du mois.
// Le joueur renaît quand le Sceau le lui dit (c'est ce que fait un débutant).
// Usage : node tools/sim-butin.mjs [--hours 4] [--days 30] [--per 2] [--session 20] [--seed 1] [--json f] [--quiet]
// v10.42 (audit v10.41, lot L1) : version « audit » de tools/sim-butin.mjs. SPEND=1 : le joueur dépense tickets et gemmes à
// chaque connexion ; GEMTRACE=1 : chaque source de gemmes est comptée. Une seule commande pour les 3 profils × N graines :
//   node tools/sim-audit.mjs --profiles occasionnel,regulier,tres-actif --seeds 1,2,3 --days 180 [--fast] [--out docs/mesures/<nom>] (sans --out : docs/mesures/essai-<date>/mesure.*, la mesure versionnée n'est jamais écrasée)
// (un processus par profil et par graine, quatre en parallèle ; écrit <out>.json et <out>.md). Un seul jeu : --per 2 --session 20 --seed 1 --days 30 --audit-json f.
// --fast : même moteur de combat (même pas de 0,05 s, mêmes tirages) ; on saute seulement les relevés de confort (améliorations
// par objet, détail des missions) qui ne touchent jamais à la partie. Voir docs/mesures/v10.42-avant.md pour la vérification à ±5 %.
// v10.39 (envie de revenir) : même partie que tools/sim-compte.mjs (mêmes lignes « J… étape … »), plus le relevé du butin :
// résumé « Butin (v10.39) » à la fin (améliorations par session des jours 2 à 14, monstres par minute au mur, retours hors
// ligne, garanties tenues, départs et essais de la Chasse intelligente). GEAR=1 : équipement porté et part des objets neufs
// meilleurs ; FARMTEST=1 : rendement par étape sous le record ; HUNTLOG=10-11 : journal de la chasse des jours 10 à 11.
import { simClock } from '../tools/sim-clock.mjs'; // v10.40 : la date du jeu suit la partie simulée (doit rester le premier import)
import { writeFileSync } from 'node:fs';
import { createNewState } from '../src/core/state.js';
import { changeStage, createCombat, cycleForStage, step, zoneIndexForStage } from '../src/core/combat.js';
import { guideDay, nextAction, companionToPlace } from '../src/core/guide.js';
import { mentorTips } from '../src/core/mentor.js';
import { claimables } from '../src/core/claimables.js';
import { claimAchievement } from '../src/core/achievements.js';
import { claimLogin, claimMission, claimMissionBonus, claimTrackTier, refreshMissions, missionStatus, openMissions, trackPct, trackMissions } from '../src/core/missions.js';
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

// v10.39 : GUARANTEE_MIN=20 → garantie d'amélioration après 20 min (au lieu de 30) ; SMART_HUNT=0 → Chasse intelligente coupée.
if (process.env.GUARANTEE_MIN) { const { UPGRADE_GUARANTEE } = await import('../src/core/inventory.js'); UPGRADE_GUARANTEE.seconds = Number(process.env.GUARANTEE_MIN) * 60; }
// Réglages à l'essai sans toucher balance.js : EARLY_START=0.5 EARLY_UNTIL=60 node tools/sim-compte.mjs …
if (process.env.EARLY_START) BALANCE.enemyScaling.campaign.early = { until: Number(process.env.EARLY_UNTIL ?? 80), start: Number(process.env.EARLY_START), pow: Number(process.env.EARLY_POW ?? 1) };
if (process.env.GATES) { const { WORLD_GATES } = await import('../src/core/seals.js'); for (const k of Object.keys(WORLD_GATES)) delete WORLD_GATES[k]; Object.assign(WORLD_GATES, JSON.parse(process.env.GATES)); }
if (process.env.STUCK_MIN) { const { REBIRTH } = await import('../src/data/rebirth.js'); REBIRTH.stuckSeconds = REBIRTH.stuckSecondsNext = Number(process.env.STUCK_MIN) * 60; } // v10.45 : « rentable » après N min de jeu sans record (au lieu de 8 h puis 4 h)
if (process.env.STUCK_DAYS !== undefined) { const { REBIRTH } = await import('../src/data/rebirth.js'); REBIRTH.stuckDays = Number(process.env.STUCK_DAYS); } // v10.48.4 (0 = sans la règle des jours réels)
if (process.env.GATE_RULE === 'worth') { const { WORLD_GATE_RULE } = await import('../src/core/seals.js'); WORLD_GATE_RULE.onlyWhenWorth = true; } // v10.45 : porte fermée seulement si la Renaissance est rentable
// v10.48 (audit v10.47, lot 4 étape A) : variantes d'économie à l'essai, sans toucher aux données du jeu (objets modifiés en mémoire) :
//   EXP_GEMS_PER_HOUR=3 EXP_GEMS_POWER=0 EXP_GEMS_TICKET=0 EXP_GEMS_AFFINITY=0 : gemmes d'expédition fixes par heure ;
//   DUP_REFUND=0.5 : gemmes des héros en double (au-delà de 6 exemplaires) × 0,5 (0 = plus de gemmes : V3, utilité hors gemmes) ;
//   LOGIN_TICKETS=0.5 / MISSION_TICKETS=0.5 : tickets de héros (limités et permanents) de connexion et de missions × facteur
//   (par jour, plafonds et paliers du mois ; les tickets de familier ne changent pas) ; BOSS_TICKETS=… pareil pour le boss du jour.
{
  const env = process.env, num = (k) => (env[k] === undefined || env[k] === '' ? null : Number(env[k]));
  if (['EXP_GEMS_PER_HOUR', 'EXP_GEMS_POWER', 'EXP_GEMS_TICKET', 'EXP_GEMS_AFFINITY'].some((k) => env[k] !== undefined)) {
    const { EXPEDITION_GEMS } = await import('../src/core/expeditions.js');
    if (num('EXP_GEMS_PER_HOUR') !== null) EXPEDITION_GEMS.perHour = num('EXP_GEMS_PER_HOUR');
    for (const [k, key] of [['EXP_GEMS_POWER', 'power'], ['EXP_GEMS_TICKET', 'ticket'], ['EXP_GEMS_AFFINITY', 'affinity']]) if (env[k] !== undefined) EXPEDITION_GEMS[key] = env[k] !== '0';
  }
  if (num('DUP_REFUND') !== null) { const { COPIES } = await import('../src/data/economy.js'); for (const r of Object.values(COPIES.overflow.hero)) if (r.gems) r.gems = Math.round(r.gems * num('DUP_REFUND')); }
  const HERO_TICKETS = ['ticketLimited', 'ticketPermanent'];
  const scaleIncome = (ids, f) => import('../src/data/economy.js').then(({ INCOME }) => {
    for (const id of ids) { const src = INCOME[id]; if (!src) continue;
      for (const part of [src.each, src.cap]) if (part) for (const t of HERO_TICKETS) if (part[t]) part[t] = Math.round(part[t] * f);
      for (const st of src.steps ?? []) for (const t of HERO_TICKETS) if (st.give?.[t]) st.give[t] = Math.round(st.give[t] * f);
      if (src.alternate && src.cap) for (const t of HERO_TICKETS) if (src.cap[t]) src.cap[t] = Math.round(src.cap[t] * f); }
  });
  if (num('LOGIN_TICKETS') !== null) await scaleIncome(['loginDaily', 'loginMilestones'], num('LOGIN_TICKETS'));
  if (num('MISSION_TICKETS') !== null) await scaleIncome(['missionsDaily', 'missionsMilestones'], num('MISSION_TICKETS'));
  if (num('BOSS_TICKETS') !== null) await scaleIncome(['bossDaily'], num('BOSS_TICKETS'));
}
// v10.48 (lot 4 étape A, n° 5) : profils payants. PAYER=petit : Pass mensuel + Bénédiction (≈ 15 €/mois) ;
// PAYER=gros : tout ce que les limites mensuelles permettent + 1 « Gemmes Premium » (≈ 470 €/mois), sans bonus de 1er achat.
// Achat au 1er jour de la phase 2 puis tous les 30 jours ; gains quotidiens (Bénédiction) à la 1re connexion du jour.
// v10.48 (lot 3, n° 6 et 7) : courbe de difficulté à l'essai (core/combat.js paceHp, campaignHp), sans toucher aux données :
//   (valeurs retenues dans data/balance.js : pace.soft 150:210:1, campaign.keepAfterCycle ; PACE_* / CAMPAIGN_KEEP pour d'autres essais)
//   PACE_SOFT=160:210:1.05 → ×1,05 par niveau au lieu de ×1,1 des niveaux 160 à 210 (mur des mondes 9 et 10) ;
//   PACE_CYCLE=1.05 → le rythme continue à ×1,05 par niveau au-delà du 1er cycle ; CAMPAIGN_KEEP=1 → le surcroît de PV de la
//   campagne reste au 2e cycle (avant : il retombait à ×1).
{
  const { BALANCE: B } = await import('../src/data/balance.js');
  const pace = B.enemyScaling.pace;
  if (process.env.PACE_SOFT) { const [from, to, rate] = process.env.PACE_SOFT.split(':').map(Number); pace.soft = { from, to, rate }; }
  if (process.env.REBIRTH_RUSH) { if (Number(process.env.REBIRTH_RUSH) > 1) B.rebirthRush = { mult: Number(process.env.REBIRTH_RUSH) }; else delete B.rebirthRush; } // v10.48.4
  if (process.env.HARD_HP) B.stages.tiers.hard.hpAfterCycle = Number(process.env.HARD_HP); // v10.48.4 : PV des boss de l'étape 15 dès le 2e cycle
  if (process.env.PACE_CYCLE) pace.cycleRate = Number(process.env.PACE_CYCLE);
  if (process.env.CAMPAIGN_KEEP === '1') B.enemyScaling.campaign.keepAfterCycle = true;
  // v10.48 : CURVE=1047 → courbe v10.47 pour toutes les parties (référence) ; CURVE=1048 → nouvelle courbe pour toutes.
  if (process.env.CURVE) B.enemyScaling.curveAll = process.env.CURVE === '1048';
  else if (process.env.CAMPAIGN_KEEP === '0') delete B.enemyScaling.campaign.keepAfterCycle;
}
const PAYER = process.env.PAYER ?? '';
const { PRODUCTS: SHOP_PRODUCTS } = await import('../src/data/economy.js');
const PAYER_BUYS = PAYER === 'petit' ? [['sub_pass', 1], ['sub_blessing', 1]]
  : PAYER === 'gros' ? [...SHOP_PRODUCTS.filter((p) => p.limit).map((p) => [p.id, p.limit]), ['crystal_premium', 1]] : [];
export const PAYER_EUROS = PAYER_BUYS.reduce((a, [id, n]) => a + (SHOP_PRODUCTS.find((p) => p.id === id)?.price ?? 0) * n, 0) / 100;
const { grantReward: payerGrantReward } = await import('../src/core/rewards.js');
let payerSubDays = 0, payerDay0 = null;
// v10.48 (V4) : PLAY_BONUS=13 PLAY_BONUS_DAYS=60 → 13 gemmes par minute de session jouée, les 60 premiers jours (bonus de début
// lié au temps de jeu : écarte le régulier et le très actif de l'occasionnel au départ). Simulation seulement.
const PLAY_BONUS = Number(process.env.PLAY_BONUS ?? 0), PLAY_BONUS_DAYS = Number(process.env.PLAY_BONUS_DAYS ?? 60);
function playBonusGrant(state, day, minutes) { if (PLAY_BONUS > 0 && day <= PLAY_BONUS_DAYS) state.gems += Math.round(PLAY_BONUS * minutes); }
function payerGrant(state, day) { // nom gardé : GEMTRACE range ces gemmes dans « Achats (boutique) »
  if (!PAYER_BUYS.length) return;
  payerDay0 ??= day;
  if ((day - payerDay0) % 30 === 0) { for (const [id, n] of PAYER_BUYS) { const p = SHOP_PRODUCTS.find((x) => x.id === id); for (let i = 0; i < n; i++) payerGrantReward(state, p.give); if (p.daily) payerSubDays = p.days ?? 30; } }
  if (payerSubDays > 0) { for (const [id] of PAYER_BUYS) { const p = SHOP_PRODUCTS.find((x) => x.id === id); if (p?.daily) payerGrantReward(state, p.daily); } payerSubDays -= 1; }
}
const args = process.argv.slice(2);
if (args.includes('--profiles')) { const { runAudit } = await import('./lib-sim-audit.mjs'); await runAudit(args); process.exit(0); }
if (args.includes('--audit-json')) { process.env.SPEND ??= '1'; process.env.GEMTRACE ??= '1'; }
const FAST = args.includes('--fast');
const TICK_MULT = FAST ? Math.max(1, Number(args.includes('--tick-mult') ? args[args.indexOf('--tick-mult') + 1] : 2)) : 1; // --fast : pas de 0,1 s au lieu de 0,05 s (--tick-mult 2, même code de combat) ; le regard du joueur reste toutes les 5 s (--look-every 5, réglable) ; --tick-mult 1 redonne exactement le mode normal
const LOOK_EVERY = FAST ? Math.max(5, Number(args.includes('--look-every') ? args[args.indexOf('--look-every') + 1] : 5)) : 5; // secondes de jeu entre deux « regards » du joueur (Sceau, réclamations, équipement)
const AUDIT_JSON = args.includes('--audit-json') ? args[args.indexOf('--audit-json') + 1] : null;
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const HOURS = Number(opt('--hours', 4));
const DAYS = Number(opt('--days', 30));
const PER = Number(opt('--per', 2));
const SESSION = Number(opt('--session', 20));
const SEED = Number(opt('--seed', 1));
const JSON_OUT = opt('--json', null);
import { COPIES } from '../src/data/economy.js';
import { groupGemSources } from './lib-sim-audit.mjs';
const CMP = await import('../src/data/companions.js');

import { walletAmount as __wa } from '../src/core/wallet.js';
const ECO = { pulls: { limited: 0, permanent: 0, pet: 0 }, ssr: [], gemsSpent: 0 };
function ecoSnap() {
  const own = Object.entries(state.companions?.owned ?? {}).filter(([, v]) => !v.trial);
  const { COMPANIONS } = CMP;
  const r = (id) => COMPANIONS.find((c) => c.id === id) ?? {};
  const heroes = own.filter(([id]) => r(id).kind === 'ally' || !r(id).kind && id.startsWith('ally'));
  const by = {}; for (const [id, v] of own) { const c = r(id); const k = (c.kind === 'ally' ? 'H' : 'P') + ':' + (c.rarity ?? '?'); by[k] = (by[k] ?? 0) + 1; }
  const maxed = { H: 0, P: 0 }, legend = { H: 0, P: 0 };
  for (const [id, v] of own) { const c = r(id); const lim = id.startsWith('limited_'); const k = c.kind === 'ally' || lim ? 'H' : 'P'; if ((v.stars ?? 1) >= COPIES.max) maxed[k]++; if (c.rarity === 'legendary' || lim) legend[k]++; } // les héros limités (limited_N) ne sont pas dans data/companions.js : ce sont des héros Légendaires
  return { maxed, legend, gemSrc: globalThis.__GEM ? groupGemSources(globalThis.__GEM) : null, gems: state.gems, tl: __wa(state,'ticketLimited'), tp: __wa(state,'ticketPermanent'), tpet: __wa(state,'ticketPet'), frag: __wa(state,'ssrFragment'), shards: state.shards, keys: state.keys, owned: by, pulls: { ...ECO.pulls }, summonTotal: state.summon?.total ?? 0 };
}
function spendAll() {
  if (!process.env.SPEND) return;
  if (!isUnlocked(state, 'summon')) return;
  const pull = (pool, cur, n) => { const res = summon(state, rng, n, cur, BALANCE, pool); if (!res) return false; ECO.pulls[pool] += res.length; for (const x of res) if (x.tier === 'SSR') ECO.ssr.push({ d: dayNow, pool, id: x.id, featured: x.featured, isNew: x.isNew }); return true; };
  for (const [pool, cur] of [['limited','ticketLimited'],['permanent','ticketPermanent'],['pet','ticketPet']]) { while (__wa(state, cur) >= 10 && pull(pool, cur, 10)); while (__wa(state, cur) >= 1 && pull(pool, cur, 1)); }
  const keep = Number(process.env.GEMKEEP ?? 0);
  while (state.gems - keep >= BALANCE.summon.tenPullGemCost) { const g = state.gems; if (!pull('limited', 'gems', 10)) break; ECO.gemsSpent += g - state.gems; }
  for (let i = 0; i < 3; i++) { const c = companionToPlace(state); if (!c) break; toggleCompanion(state, c.id); }
}

const QUIET = args.includes('--quiet');
const T0 = Date.UTC(2026, 11, 7, 8); // un lundi, 8 h
simClock.set(T0);
const MIDNIGHT = Date.UTC(2026, 11, 7, 0);
const dt = BALANCE.simulation.tickSeconds * TICK_MULT;

const state = createNewState(T0, SEED);
if (process.env.SMART_HUNT === '0') state.ui.smartHunt = false;
if (process.env.GEMTRACE) {
  globalThis.__GEM = {};
  let g = state.gems;
  // v10.48 (lot 4 étape A), essai seulement : GEM_FLAT=0.4 → gemmes « fixes » × 0,4 (piste du mois, missions et leurs bonus,
  // connexion, succès : missions.js, achievements.js) ; GEM_PLAY=0.6 → gemmes « au temps de jeu » × 0,6 (combat, boss, donjons,
  // hors ligne…). Jamais les expéditions ni les doublons (EXP_GEMS_*, DUP_REFUND), ni les achats (PAYER).
  const GEM_FLAT = Number(process.env.GEM_FLAT ?? 1), GEM_PLAY = Number(process.env.GEM_PLAY ?? 1);
  const COMBAT_REF = Number(process.env.COMBAT_GEM_REF ?? 0), COMBAT_FLOOR = Number(process.env.COMBAT_GEM_FLOOR ?? 0.25);
  Object.defineProperty(state, 'gems', { enumerable: true, configurable: true, get() { return g; }, set(v) { let d = v - g;
    if (d > 0 && (GEM_FLAT !== 1 || GEM_PLAY !== 1)) { const stk = new Error().stack;
      if (!/payerGrant|playBonusGrant|expeditions\.js|gacha\.js/.test(stk)) { d = Math.round(d * (/missions\.js|achievements\.js/.test(stk) ? GEM_FLAT : GEM_PLAY)); v = g + d; } }
    // v10.48 (V4) : COMBAT_GEM_REF=250 COMBAT_GEM_FLOOR=0.25 → gemmes du combat (combat.js, powers.js) × clamp(250 / record, 0,25, 1).
    if (d > 0 && COMBAT_REF > 0 && /\/(combat|powers)\.js/.test(new Error().stack.split('\n')[2] ?? '')) { d = Math.round(d * Math.min(1, Math.max(COMBAT_FLOOR, COMBAT_REF / Math.max(1, state.maxStage ?? 1)))); v = g + d; }
    if (d > 0) { const st = new Error().stack.split('\n').slice(2, 5).map((l) => l.trim().replace(/^at /, '').replace(/\(?.*\/src\//, '').replace(/\)$/, '')).join(' < '); __GEM[st] = (__GEM[st] ?? 0) + d; } g = v; } });
}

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
const L = { drops: [], wev: [], high: [], equips: [], offline: [], sessions: [], guar: [], hunt: [], upAt: (it) => { if (FAST) return false; try { return isUpgrade(state, it); } catch { return false; } } };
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
  const every = Math.max(1, Math.round(LOOK_EVERY / dt));
  for (let i = 0, n = Math.round(seconds / dt); i < n; i++) {
    simClock.set(from + i * dt * 1000);
    step(state, world, dt, rng);
    for (const e of world.events) { if (e.type === 'drop') { L.drops.push({ t: playSec, r: e.item.rarity, up: L.upAt(e.item), rec: e.autoRecycled, bag: e.bagged }); } else if (e.type === 'worldEvent') L.wev.push({ t: playSec, k: e.eventType }); else if (e.type === 'highRarity') L.high.push({ t: playSec, r: e.rarity }); else if (e.type === 'guaranteedUpgrade') L.guar.push(playSec); else if (e.type.startsWith('smartHunt')) L.hunt.push({ t: playSec, d: dayNow, k: e.type, stage: e.stage ?? e.record, kills: e.kills, st: state.stage, max: state.maxStage }); else if (process.env.HUNTLOG && (e.type === 'heroDeath' || e.type === 'unlock')) L.hunt.push({ t: playSec, d: dayNow, k: e.type, stage: e.from ?? e.stage }); }
    if (process.env.SIM_EVENTS) for (const e of world.events) evCount[e.type] = (evCount[e.type] ?? 0) + 1;
    world.events.length = 0;
    playSec += dt;
    if (state.maxStage > lastRecordStage) { lastRecordStage = state.maxStage; records.push([playSec, state.maxStage, rebirths.length]); }
    if (i % every === 0) look(from + i * dt * 1000);
  }
}

function fmtT(s) { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h} h ${String(m).padStart(2, '0')}`; }
const snap = (label) => ({ eco: ecoSnap(), label, bastion: bastionOf(state) ? bastionLevel(state) : 0, playMin: Math.round(playSec / 60), stage: best(), run: state.maxStage, world: worldOf(best()), level: state.level, power: computeHeroStats(state).combatPower, rebirths: rebirths.length, gems: state.gems, fragments: state.fragments, unlocked: [...(state.unlocks?.done ?? [])] });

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
    for (const slot of Object.keys(SLOTS)) for (const r of ['common', 'rare', 'epic', 'legendary']) for (let k = 0; k < 3; k++) { const n = state.inventory.filter((i) => i.slot === slot && i.rarity === r && !i.locked).length; if (n < 3 || !fuseItems(state, slot, r, rng)) break; trackMissions(state, 'upgrades', 1); } // v10.40 : comme « Fusionner tout » dans le jeu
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
  if ((m + 1) % 10 === 0) { simClock.set(T0 + (m + 1) * 60000); chores(T0 + (m + 1) * 60000); }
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
  let paidToday = false;
  for (const h of hours) {
    const now = MIDNIGHT + (d * 24 + h) * 3600000;
    if (now <= last) continue;
    simClock.set(now);
    if (!paidToday) { payerGrant(state, d + 1); paidToday = true; } // v10.48 : profils payants (PAYER)
    refreshMissions(state, now); // comme le jeu (v10.37) : les missions passent au jour du retour avant les gains hors ligne
    const off = computeOfflineRewards(state, last, now, rng);
    const offR = applyOfflineRewards(state, off);
    const pOff = computeHeroStats(state).combatPower;
    L.offline.push({ d: d + 1, h, hoursAway: Math.round(off.countedSeconds / 360) / 10, items: off.items.map((i) => i.rarity), up: off.items.filter((i) => L.upAt(i)).length, excess: off.excessDrops, gold: offR.totalGold, kills: off.kills, gems: off.gems });
    world = createCombat(state);
    sortLootBag(state); equipBest(state);
    L.offline.at(-1).gainEquip = computeHeroStats(state).combatPower / pOff - 1;
    spendAll();
    const pc = computeHeroStats(state).combatPower; chores(now); L.offline.at(-1).gainChores = computeHeroStats(state).combatPower / pc - 1;
    const k0 = { kills: state.records.kills, bosses: state.records.bossesDefeated, recycled: state.records.recycled ?? 0, summons: state.records.summons ?? 0, items: state.records.itemsFound ?? 0 };
    const rb = rebirths.length, sc = proposals.sceauMinutes.size, me = proposals.mentorMinutes.size, st0 = best();
    if (process.env.SIM_DEBUG) console.log('  debug', JSON.stringify({ d: d + 1, h, stage: state.stage, max: state.maxStage, auto: state.autoAdvance, retry: state.bossRetry, farm: state.farmBoss, dungeon: Boolean(state.dungeon), tower: Boolean(state.tower), ch: Boolean(state.challenge), enemies: world.enemies?.length, hp: world.hero?.hp, next: nextAction(state, { now })?.id }));
    for (const k of Object.keys(evCount)) delete evCount[k];
    const t0s = playSec, kills0 = state.records.kills, gold0 = state.records.goldEarned ?? 0;
    play(SESSION * 60, now);
    playBonusGrant(state, d + 1, SESSION); // v10.48 (V4)
    L.sessions.push({ d: d + 1, h, t0: playSec - SESSION * 60, t1: playSec, t0s, kills: state.records.kills - kills0, gold: (state.records.goldEarned ?? 0) - gold0, stage: state.stage, record: state.maxStage, hunt: state.smartHunt?.phase ?? null });
    if (process.env.SIM_EVENTS) console.log('  events', d + 1, h, state.stage, JSON.stringify(evCount), 'enemies', world.enemies.map((e) => `${e.boss ? 'B' : 'e'}${Math.round(e.hp)}`).join(','), 'heroDead', world.hero?.dead, world.hero?.hp);
    last = now + SESSION * 60000;
    const mis = (pid) => { if (FAST) return { done: 0, of: 0, missing: [], progress: {} }; const p = MISSION_PERIODS.find((x) => x.id === pid); const open = openMissions(state, p); return { done: open.filter((m) => missionStatus(state, pid, m).done).length, of: open.length, missing: open.filter((m) => !missionStatus(state, pid, m).done).map((m) => m.label), progress: Object.fromEntries(open.map((m) => [m.id, `${missionStatus(state, pid, m).progress}/${m.target}`])) }; };
    const act = Object.fromEntries(Object.entries(k0).map(([k, v]) => [k, ({ kills: state.records.kills, bosses: state.records.bossesDefeated, recycled: state.records.recycled ?? 0, summons: state.records.summons ?? 0, items: state.records.itemsFound ?? 0 })[k] - v]));
    sess.push({ h, act, gainedStages: best() - st0, rebirth: rebirths.length - rb, sceau: proposals.sceauMinutes.size - sc, mentor: proposals.mentorMinutes.size - me, daily: mis('daily'), weekly: mis('weekly') });
  }
  const s = snap(`J${d + 1}`);
  s.track = FAST ? 0 : Math.round(trackPct(state));
  s.sessions = sess;
  days.push(s);
  if (!QUIET) console.log(`J${String(d + 1).padStart(3)} étape ${s.stage} (monde ${s.world}) run ${s.run} niv ${s.level} P ${s.power.toExponential(2)} Ren ${s.rebirths} · Bastion ${s.bastion} · quotidien ${sess.map((x) => `${x.daily.done}/${x.daily.of}`).join(' ')} · semaine ${sess.at(-1)?.weekly.done}/${sess.at(-1)?.weekly.of} · piste ${s.track} % · Sceau→Renaître ${sess.reduce((a, x) => a + x.sceau, 0)} min`);
}

if (process.env.DUMP_STATE) writeFileSync(process.env.DUMP_STATE, JSON.stringify(state)); // v10.48 : état final, pour sonder un mur (tools/audit-v1048)
if (globalThis.__GEM) console.log('GEMSRC', JSON.stringify(Object.entries(__GEM).sort((a,b)=>b[1]-a[1]).slice(0,25), null, 0));
console.log('ECO', JSON.stringify({ final: ecoSnap(), ECO, gemsByDay: days.map((d) => [d.label, d.eco.gems, d.eco.tl, d.eco.tp, d.eco.tpet, d.eco.summonTotal]) }));
const out = { L, seed: SEED, hours: HOURS, days: DAYS, per: PER, session: SESSION, phase1, phase2: days, rebirths, log };
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(out, null, 1));
if (AUDIT_JSON) writeFileSync(AUDIT_JSON, JSON.stringify({ seed: SEED, per: PER, session: SESSION, days: DAYS, fast: FAST, tickMult: TICK_MULT, lookEvery: LOOK_EVERY, ssr: ECO.ssr, gemsSpent: ECO.gemsSpent, rebirths: rebirths.map((x) => ({ day: x.day, stage: x.stage, worth: x.worth, mult: x.mult })), snaps: days.map((d) => ({ label: d.label, stage: d.stage, world: d.world, level: d.level, power: d.power, rebirths: d.rebirths, eco: d.eco })) }));
if (!QUIET && !FAST) {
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

// v10.39 (envie de revenir) : résumé du butin et du rythme au mur.
if (!FAST && !QUIET) {
  const H1 = HOURS * 3600;
  const ups = (a, b) => L.drops.filter((x) => x.t >= a && x.t < b);
  const bucket = (a, b) => { const r = ups(a * 60, b * 60); return `${a}–${b} min : ${r.length} objets, ${r.filter((x) => x.up).length} améliorations`; };
  console.log('\n--- Butin (v10.39) ---');
  console.log('Phase 1 :', [bucket(0, 30), bucket(30, 60), bucket(60, 150), bucket(150, HOURS * 60)].join(' | '));
  const sum = (from, to) => {
    const ss = L.sessions.filter((x) => x.d >= from && x.d <= to);
    let drops = 0, up = 0, offUp = 0, offItems = 0;
    for (const x of ss) { const r = L.drops.filter((y) => y.t >= x.t0 && y.t < x.t1); drops += r.length; up += r.filter((y) => y.up).length; }
    for (const o of L.offline.filter((x) => x.d >= from && x.d <= to)) { offUp += o.up; offItems += o.items.length; }
    const kpm = ss.map((x) => x.kills / SESSION);
    return { n: ss.length, drops, up, offUp, offItems, kpmMin: Math.min(...kpm), kpmAvg: kpm.reduce((a, b) => a + b, 0) / Math.max(1, kpm.length), farm: ss.filter((x) => x.hunt === 'farm').length };
  };
  const a = sum(2, 14), w = sum(6, Math.min(14, HOURS / 24 + DAYS + 1));
  const inS = (t) => L.sessions.some((x) => x.d >= 2 && x.d <= 14 && t >= x.t0 && t < x.t1);
  console.log(`Garanties tenues : ${L.guar.length} en tout, ${L.guar.filter(inS).length} pendant les sessions des jours 2 à 14 ; chasse : ${L.hunt.filter((x) => x.k === 'smartHuntStart').length} départs, ${L.hunt.filter((x) => x.k === 'smartHuntRetry').length} essais, ${L.hunt.filter((x) => x.k === 'smartHuntEnd').length} records battus pendant un essai`);
  console.log(`Jours 2 à 14 : ${a.n} sessions, ${a.drops} objets en session dont ${a.up} améliorations (${(a.up / Math.max(1, a.n)).toFixed(2)} par session) ; retours hors ligne : ${a.offItems} objets dont ${a.offUp} améliorations ; total ${((a.up + a.offUp) / Math.max(1, a.n)).toFixed(2)} amélioration(s) par session`);
  console.log(`Au mur (jours 6 à 14) : ${w.kpmAvg.toFixed(1)} monstres/min en moyenne (min ${w.kpmMin.toFixed(1)}), sessions finies en chasse : ${w.farm}/${w.n}`);
  const offs = L.offline.filter((x) => x.d >= 2 && x.d <= 14);
  console.log('Retours hors ligne (j2–14) :', offs.map((o) => `J${o.d} ${o.h}h ${o.items.length} obj/${o.up}▲ ${o.kills} monstres`).join(' · '));
  const last = L.sessions.filter((x) => x.d <= 15).slice(-6);
  console.log('Dernières sessions :', last.map((x) => `J${x.d} ${x.h}h ${x.kills} monstres étape ${x.stage}/${x.record} ${x.hunt ?? ''}`).join(' · '));
}

if (process.env.HUNTLOG) { const [a, b] = process.env.HUNTLOG.split('-').map(Number); for (const x of L.hunt.filter((y) => y.d >= a && y.d <= (b || a))) console.log(`J${x.d} ${(x.t / 60).toFixed(1)} min ${x.k} étape ${x.stage}${x.kills !== undefined ? ` kills ${x.kills}` : ''}${x.max ? ` (${x.st}/${x.max})` : ''}`); }

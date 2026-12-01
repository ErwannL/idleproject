// v9.2.9 : World Boss de l'Expédition des Anciens — un vrai combat (60 s) avec le moteur de la campagne.
// Le combat tourne sur une COPIE de l'état du joueur (rien de ce qui s'y passe n'est gardé : ni or, ni objets, ni
// missions) avec le mode `worldBossRun` de core/combat.js : héros, compagnons et familier frappent avec leurs vraies
// statistiques et compétences ; le boss est immortel pour le moteur, et ce module tient sa barre de PV « virtuelle » :
//   - PV du boss du jour (fixés à la première tentative du jour, d'après la puissance mesurée de l'équipe) ;
//   - 3 phases par paliers de PV (75 / 50 / 25 %) : attaque spéciale, boss plus rapide et plus fort, changement visuel ;
//   - barre vidée : le boss se relève (« Éveil »), barre pleine, phases remises à zéro, il frappe plus fort ;
//   - paliers de récompense : 25 / 50 / 75 / 100 % de la barre pendant la tentative.
// Le hasard vient d'une graine (jour + numéro de tentative) : même équipe, même graine → même score. C'est ce qui
// permettra à un serveur de recalculer une tentative (voir « Coopératif » plus bas).
//
// Coopératif (pas encore fait, à brancher plus tard) :
//   1. serveur : PV du boss PARTAGÉS par tous les joueurs (somme des dégâts du jour de chacun), remis à zéro chaque jour ;
//      `bossHpForDay()` serait remplacé par la valeur du serveur, `progress()` lirait les dégâts cumulés de tous ;
//   2. envoi du score : `attemptReport()` donne { event, day, attempt, seed, damage, team, power } ; le serveur peut le
//      vérifier en rejouant la tentative (graine + instantané des stats) ou au moins le borner par la puissance ;
//   3. classement du jour et de l'événement (dégâts cumulés par joueur), récompenses de paliers COMMUNS (paliers de PV
//      du boss partagé atteints par la communauté) en plus des paliers personnels ;
//   4. interface : la carte World Boss affiche déjà « dégâts du jour » et « record » ; il restera la barre commune et
//      le classement (panneau Classement existant).
import { GRAND_BOSSES, grandBoss } from '../data/grand-bosses.js'; // v9.7.1 (lot 7)
import { EVENTS } from '../data/economy.js';
import { BOSSES } from '../data/enemies.js';
import { ZONES } from '../data/zones.js';
import { Rng } from './rng.js';
import { createCombat, step } from './combat.js';
import { computeHeroStats } from './stats.js';
import { equippedCompanions } from './companions.js';

const DT = 1 / 60;

// Réglages du combat (le nombre de tentatives et les écus restent dans data/economy.js : EVENTS.grand.worldBoss).
// v9.7.1 (lot 7) : fiche du Colosse dans data/grand-bosses.js (moteur commun des grands boss).
export const WORLD_BOSS = GRAND_BOSSES.colossus.fight;

// Écus d'une tentative : base + un bonus par palier atteint (au plus = l'ancien forfait, l'économie ne bouge pas).
export function attemptCoins(tiersReached) {
  const total = EVENTS.grand.worldBoss.coinsPerAttempt;
  const per = Math.floor(total / 2 / WORLD_BOSS.tiers.length);
  return total - per * WORLD_BOSS.tiers.length + per * tiersReached;
}

export function bossZone(type = WORLD_BOSS.boss) {
  const i = ZONES.findIndex((z) => !z.gauntlet && (z.bosses.includes(type) || Object.values(z.tierBosses ?? {}).includes(type)));
  return i >= 0 ? i : 0;
}

// Copie de travail de l'état (le combat la modifie : or, expérience, missions… tout est jeté à la fin).
function cloneState(state) {
  return typeof structuredClone === 'function' ? structuredClone(state) : JSON.parse(JSON.stringify(state));
}

// Graine d'une tentative (jour + numéro) : reproductible.
export function attemptSeed(dayKey, attempt) {
  let h = 2166136261;
  for (const ch of `${dayKey}#${attempt}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

// Un combat. setup = { seed, maxHp (PV du boss du jour ; 0 = mesure), day, attempt }.
export class WorldBossFight {
  constructor(state, setup = {}) {
    this.setup = setup;
    this.bossId = GRAND_BOSSES[setup.bossId] ? setup.bossId : 'colossus'; // v9.7.1 (lot 7) : fiche du grand boss
    this.cfg = setup.seconds ? { ...grandBoss(this.bossId).fight, seconds: setup.seconds } : grandBoss(this.bossId).fight;
    this.state = cloneState(state);
    const s = this.state;
    // Mode du combat : rien d'autre en cours, compétences automatiques (le héros se bat avec tout ce qu'il a).
    Object.assign(s, { dungeon: null, tower: null, challenge: null, worldRun: null, skillAuto: true });
    s.ui = { ...(s.ui ?? {}), focus: false };
    const stats = computeHeroStats(s);
    const tz = grandBoss(this.bossId).zone; // v9.11 (2) : un Titan combat dans le décor de son élément
    const zone = tz && ZONES.some((z) => z.id === tz) ? ZONES.findIndex((z) => z.id === tz) : bossZone();
    s.worldBossRun = {
      boss: this.cfg.boss, zone, level: Math.max(1, s.records?.bestStage ?? s.maxStage ?? s.stage ?? 1),
      bossDamage: stats.maxHp * this.cfg.hitPct, damage: 0, falls: 0,
    };
    this.run = s.worldBossRun;
    this.world = createCombat(s);
    this.world.bossDelay = 0.6;
    this.world.hero.walking = true;
    this.rng = new Rng(setup.seed ?? 1);
    this.time = 0;
    this.maxHp = setup.maxHp > 0 ? setup.maxHp : 0; // 0 : combat de mesure (aucune phase)
    this.phase = 0; // phases passées dans la barre en cours
    this.layer = 0; // Éveils (barres vidées)
    this.out = []; // événements propres au World Boss : { type: 'phase' | 'awaken', ... } (lus par la scène)
    this.team = equippedCompanions(s).map((c) => c.id);
    this.nextAbility = this.cfg.abilityFirst; // v9.3.0 : prochaine attaque propre (temps de la tentative)
    this.abilityCount = 0;
    this.interrupts = 0; // v10.24 : Prières interrompues
    this.headHits = 0; // v10.24 : coups à la tête pendant l'Éclipse
    this.lastSpecial = -99;
  }

  get boss() { return this.world.enemies.find((e) => e.worldBoss) ?? null; }
  get damage() { return this.run.damage; }
  get done() { return this.time >= this.cfg.seconds; }
  get timeLeft() { return Math.max(0, this.cfg.seconds - this.time); }

  // Barre en cours : PV restants (0..1), Éveils, phases.
  progress() {
    if (!this.maxHp) return { frac: 1, layer: 0, phase: 0, cleared: 0 };
    const cleared = this.run.damage / this.maxHp;
    const layer = Math.floor(cleared);
    return { frac: 1 - (cleared - layer), layer, phase: this.phase, cleared };
  }

  // Un pas de 1/60 s : moteur de combat, puis règles du World Boss (phases, Éveil, coups du boss).
  tick() {
    if (this.done) return;
    this.time += DT;
    const before = this.run.damage;
    step(this.state, this.world, DT, this.rng);
    if (this.dive) this.run.damage = before; // v10.24.1 : Plongée : rien ne l'atteint sous la glace (brûlures comprises)
    // v10.22 : point faible d'une phase (Glacéris : l'œil s'ouvre, ×2 dégâts pendant 3 s).
    if (this.weak && this.time < this.weak.until) this.run.damage += (this.run.damage - before) * (this.weak.mul - 1);
    // v10.27.0 (C) : équipe ralentie (Chant des profondeurs de Narvalorn) : elle inflige `pct` de dégâts en moins.
    if (this.slow && this.time < this.slow.until) this.run.damage -= (this.run.damage - before) * this.slow.pct;
    this.mechanics(before);
    const boss = this.boss;
    if (!boss) return;
    if (!boss.wbInit) {
      boss.wbInit = true;
      boss.attackInterval = this.cfg.attackInterval;
      boss.attackTimer = Math.min(boss.attackTimer, this.cfg.attackInterval);
      boss.baseDamage = boss.damage;
      boss.sizeMul = this.cfg.sizeMul;
      boss.wbPhase = 0;
    }
    boss.age = 0; // pas de rage du moteur : les phases font monter la pression
    if (!this.maxHp) return;
    const p = this.progress();
    if (p.layer > this.layer) {
      this.layer = p.layer;
      this.phase = 0;
      this.applyPhase(boss);
      this.out.push({ type: 'awaken', layer: this.layer, time: this.time });
      this.lastSpecial = this.time;
    }
    while (this.phase < this.cfg.phases.length && p.frac <= this.cfg.phases[this.phase].at) {
      const ph = this.cfg.phases[this.phase];
      this.phase += 1;
      this.applyPhase(boss);
      // Attaque spéciale : un grand coup sur le héros (jamais mortel seul : 1 PV au moins).
      const stats = this.world.heroStats;
      const hit = stats.maxHp * ph.hit * (this.cfg.awaken ** this.layer);
      const hero = this.world.hero;
      // v10.24.1 : Plongée (`dive`) : il disparaît `seconds` (non ciblable), le coup tombe quand il jaillit (mechanics).
      if (ph.dive) { this.dive = { until: this.time + ph.dive.seconds, hit, id: ph.id, name: ph.name }; boss.hidden = true; }
      else if (!hero.dead) hero.hp = Math.max(1, hero.hp - hit);
      if (ph.weak) this.weak = { mul: ph.weak.mul, until: this.time + ph.weak.seconds };
      if (ph.head) this.headWindow = { until: this.time + ph.head.seconds, next: this.time }; // v10.24 : Éclipse
      this.out.push({ type: 'phase', phase: this.phase, id: ph.id, name: ph.name, damage: hit, time: this.time, enemyId: boss.id, ...(ph.dive ? { dive: ph.dive.seconds } : {}) });
      this.lastSpecial = this.time;
    }
    this.ability(boss);
  }

  // v9.3.0 : attaque propre du Colosse (jet de pierre, rayon des yeux) quand son heure est venue.
  ability(boss) {
    if (this.time < this.nextAbility || this.dive) return;
    if (this.time - this.lastSpecial < this.cfg.abilityGap) { this.nextAbility = this.lastSpecial + this.cfg.abilityGap; return; }
    const ab = pickAbility(this.phase, this.abilityCount, this.cfg);
    this.abilityCount += 1;
    this.nextAbility = this.time + this.cfg.abilityEvery[Math.min(this.phase, this.cfg.abilityEvery.length - 1)];
    this.lastSpecial = this.time;
    const hit = this.world.heroStats.maxHp * ab.hit * (this.cfg.awaken ** this.layer) * (1 + 0.1 * this.phase);
    const hero = this.world.hero;
    // v10.24 : attaque à interrompre (Prière de Sylvamante) : le coup tombe à la fin de la charge (mechanics).
    if (ab.interrupt) { this.charge = { ab, hit, until: this.time + ab.interrupt.seconds, from: this.run.damage, start: this.time }; this.out.push({ type: 'ability', id: ab.id, name: ab.name, phase: this.phase, damage: hit, time: this.time, enemyId: boss.id, charge: ab.interrupt.seconds }); return; }
    if (!hero.dead) hero.hp = Math.max(1, hero.hp - hit);
    // v10.24.1 : Rugissement d'Ignarok (`stun`) : l'équipe ne frappe plus pendant `stun` s (core/combat.js, stunUntil).
    if (ab.stun) this.world.stunUntil = this.world.time + ab.stun;
    // v10.27.0 (C) : `slow` (Chant des profondeurs) : l'équipe frappe moins vite pendant `seconds` (le moteur commun garde
    // ses cadences : l'effet est appliqué aux dégâts de l'équipe, dans tick) ; la scène ralentit aussi ses gestes.
    if (ab.slow) { this.slow = { until: this.time + ab.slow.seconds, pct: ab.slow.pct }; this.world.slowUntil = this.world.time + ab.slow.seconds; }
    this.out.push({ type: 'ability', id: ab.id, name: ab.name, phase: this.phase, damage: hit, time: this.time, enemyId: boss.id, ...(ab.stun ? { stun: ab.stun } : {}), ...(ab.slow ? { slow: ab.slow.seconds } : {}) });
  }

  // v10.24 (§ 1) : mécaniques des World Boss du mois, comptées pour les missions (core/event-boss.js trackBossMechanics).
  //   Prière (`interrupt`) : interrompue si l'équipe inflige pendant la charge au moins `share` de ce qu'elle inflige en
  //   moyenne sur une durée égale depuis le début de l'essai ; interrompue, le coup ne fait que `left` de ses dégâts.
  //   Éclipse (`head`) : pendant `seconds`, chaque pas où l'équipe touche compte comme un coup à la tête (au plus 1 par 0,25 s).
  mechanics(before) {
    const c = this.charge;
    if (c && this.time >= c.until) {
      this.charge = null;
      const rate = c.from / Math.max(DT, c.start);
      const dealt = this.run.damage - c.from;
      const broken = dealt >= rate * (c.until - c.start) * c.ab.interrupt.share;
      if (broken) this.interrupts += 1;
      const hero = this.world.hero;
      const hit = c.hit * (broken ? c.ab.interrupt.left : 1);
      if (!hero.dead) hero.hp = Math.max(1, hero.hp - hit);
      this.out.push({ type: broken ? 'interrupted' : 'chargeHit', id: c.ab.id, name: c.ab.name, damage: hit, time: this.time, enemyId: this.boss?.id });
    }
    const d = this.dive;
    if (d && this.time >= d.until) {
      this.dive = null;
      if (this.boss) this.boss.hidden = false;
      const hero = this.world.hero;
      if (!hero.dead) hero.hp = Math.max(1, hero.hp - d.hit);
      this.out.push({ type: 'diveHit', id: d.id, name: d.name, damage: d.hit, time: this.time, enemyId: this.boss?.id });
    }
    const h = this.headWindow;
    if (h && this.time < h.until && this.run.damage > before && this.time >= h.next) { this.headHits += 1; h.next = this.time + 0.25; }
  }

  applyPhase(boss) {
    const ph = this.cfg.phases[this.phase - 1];
    const awaken = this.cfg.awaken ** this.layer;
    boss.wbPhase = this.phase;
    boss.wbLayer = this.layer;
    boss.damage = boss.baseDamage * (ph?.power ?? 1) * awaken;
    boss.attackInterval = this.cfg.attackInterval / (ph?.speed ?? 1);
    boss.sizeMul = this.cfg.sizeMul + 0.15 * this.phase;
  }

  // Tout le combat d'un coup (« Passer », « Réduire les animations », mesure, tests).
  finish() {
    while (!this.done) this.tick();
    return this.result();
  }

  result() {
    const cleared = this.maxHp ? this.run.damage / this.maxHp : 0;
    const tiers = this.cfg.tiers.filter((t) => cleared >= t).length;
    return { damage: Math.floor(this.run.damage), cleared, tiers, layer: this.layer, phase: this.phase, falls: this.run.falls, team: this.team,
      ...(this.cfg.abilities.some((a) => a.interrupt) ? { interrupts: this.interrupts } : {}), // v10.24 : Prière de Sylvamante
      ...(this.cfg.phases.some((p) => p.head) ? { headHits: this.headHits } : {}) }; // v10.24 : Éclipse de Nyxapode
  }
}

// v9.3.0 : attaque propre choisie (n-ième de la tentative) : alternance parmi celles permises à cette phase.
// v10.16 : une attaque peut partager le tour d'une autre (`slot` : rang de celle-ci dans `abilities`) — les Titans ont
// 3 attaques, la 3e prend un tour sur deux de la 2e (même part de PV) : le rythme et les dégâts ne changent pas.
export function pickAbility(phase, n, cfg = WORLD_BOSS) {
  const ok = cfg.abilities.filter((a) => phase >= a.from);
  const slots = [];
  for (const a of ok) {
    const k = a.slot ?? cfg.abilities.indexOf(a);
    let s = slots.find((x) => x.k === k);
    if (!s) slots.push((s = { k, list: [] }));
    s.list.push(a);
  }
  const s = slots[n % slots.length];
  return s.list[Math.floor(n / slots.length) % s.list.length];
}

// PV du boss du jour : 60 s de combat mesurées (graine fixe) × hpFactor. Joueur sans équipe : au moins 1.
export function bossHpForDay(state) {
  const probe = new WorldBossFight(state, { seed: 7, maxHp: 0 }).finish();
  return Math.max(1, Math.round(probe.damage * WORLD_BOSS.hpFactor));
}

// Rapport d'une tentative (pour un futur serveur coopératif : voir l'en-tête).
export function attemptReport(eventId, setup, result, state) {
  return {
    event: eventId, day: setup.day, attempt: setup.attempt, seed: setup.seed, damage: result.damage,
    team: result.team, power: Math.round(computeHeroStats(state).combatPower ?? 0),
  };
}

export const worldBossName = () => WORLD_BOSS.name;
export const worldBossDef = () => BOSSES[WORLD_BOSS.boss];

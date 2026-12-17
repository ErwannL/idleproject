// v10.27.0 (B, D) : combat de l'Expédition et des Défis de la grande fête, montré à l'écran.
// Comme le World Boss (world-boss-scene.js), rien n'est redessiné ici : le VRAI moteur de combat (core/combat.js) tourne
// sur une copie de l'état du joueur (héros, compagnons et familier frappent avec leurs vraies compétences et leurs
// gestes), et un SceneRenderer (scene.js, le rendu de la campagne) le dessine, sur le décor de la région de la Carte.
// Le gardien est un monstre de glace du monde de la fête (loup des glaces, gluant de glace, yéti ; un boss de rang aux
// étapes 10, 20 et 30). Pour le moteur il est immortel ; sa barre de vie suit le calcul de la fête (core/fest.js
// festFightPreview, core/event-challenges.js challengePreview) : PV = force demandée, dégâts = force de l'équipe sur la
// durée, au même rythme. L'issue (victoire, étoiles, récompense) est donc exactement celle de festFight : rien de ce
// qui se passe dans cette copie n'est gardé.
import { SceneRenderer } from './scene.js';
import { BG } from './bg.js';
import { BALANCE } from '../data/balance.js';
import { ZONES } from '../data/zones.js';
import { BOSSES, ENEMIES } from '../data/enemies.js';
import { COMPANIONS } from '../data/companions.js';
import { Rng } from '../core/rng.js';
import { createCombat, enemyStats, step } from '../core/combat.js';
import { computeHeroStats } from '../core/stats.js';
import { ensureAnimExtras } from './anim-lazy.js';

export const STEP = 1 / 60;
// Un gardien qui tombe au premier coup reste au moins ce temps à l'écran (le temps d'un échange de coups) ; le chrono
// et les étoiles, eux, viennent du calcul de la fête.
export const MIN_SHOW = 2.4;
// Pause après la chute du gardien (le héros fête la victoire) avant le bilan.
export const OUTRO = 1.1;
export const PRELUDE_EACH = 0.8; // v10.31 K : la vague se bat visiblement (0,8 s par monstre)

// Gardiens : monstres ordinaires du monde de la fête, en rotation ; étapes 10, 20, 30 : ses boss de rang (mini, moyen, dur).
export function festGuardian(zoneId, n, { boss = null } = {}) {
  const z = ZONES.find((x) => x.id === zoneId) ?? ZONES.find((x) => x.id === 'mountains') ?? ZONES[0];
  const tiers = ['mini', 'mid', 'hard'].map((k) => z.tierBosses?.[k]).filter((id) => id && BOSSES[id]);
  const big = boss ?? (n % 10 === 0 ? Math.min(2, Math.max(0, n / 10 - 1)) : null);
  if (big !== null && tiers.length) {
    const type = tiers[Math.min(tiers.length - 1, big)];
    return { type, boss: true, name: BOSSES[type].name, rank: ['Mini-boss', 'Boss', 'Grand boss'][Math.min(2, big)] };
  }
  const pool = (z.enemies ?? []).filter((id) => ENEMIES[id] && id !== 'ogre');
  const type = pool.length ? pool[(n - 1) % pool.length] : 'slime';
  return { type, boss: false, name: ENEMIES[type]?.name ?? 'Gardien', rank: 'Gardien' };
}

const clone = (s) => (typeof structuredClone === 'function' ? structuredClone(s) : JSON.parse(JSON.stringify(s)));

// Un combat. spec = { type, boss, zone (index de ZONES), level, seconds, need, have, seed, wave }.
// v10.28.0 B : `wave` = petite vague de 2 à 4 monstres (types `waveTypes`) avant le gardien. Elle tombe pendant un court
// prélude (PRELUDE_EACH par monstre) qui ne compte pas dans le chrono : le chrono et les étoiles restent ceux du gardien.
export class FestBattleSim {
  constructor(state, spec) {
    this.spec = spec;
    const s = clone(state);
    Object.assign(s, { dungeon: null, tower: null, challenge: null, worldRun: null, skillAuto: true });
    s.ui = { ...(s.ui ?? {}), focus: false };
    const stats = computeHeroStats(s);
    // Mode « World Boss » du moteur : une seule cible, pas de vague, rien de la campagne (morts, étoiles, butin noté).
    s.worldBossRun = { boss: spec.type, zone: spec.zone, level: spec.level, bossDamage: 0, damage: 0, falls: 0 };
    this.state = s;
    this.world = createCombat(s);
    this.world.hero.walking = false;
    this.rng = new Rng(spec.seed ?? 1);
    const W = BALANCE.world;
    const st = enemyStats(Math.max(1, spec.level), spec.type, spec.boss);
    const stop = W.heroX + W.meleeOffset + st.range;
    const e = {
      id: this.world.nextEnemyId++, type: spec.type, boss: spec.boss, elite: false, x: stop + 26, hp: 1e300, maxHp: 1e300,
      // coups visibles sur l'équipe, jamais mortels (le calcul de la fête ne compte pas les PV du héros)
      damage: Math.max(1, stats.maxHp * 0.035), gold: 0, speed: Math.max(18, st.speed), attackInterval: st.attackInterval, attackTimer: st.attackInterval,
      behavior: null, range: st.range, engaged: false, age: 0, berserk: false, summons: [], trait: null, festGuardian: true,
    };
    e.prevX = e.x;
    // v10.28.0 B : vague d'avant-garde (immortelle pour le moteur, elle tombe au rythme du prélude), gardien derrière elle.
    const types = (spec.waveTypes ?? []).filter(Boolean);
    const nWave = types.length ? Math.max(0, Math.min(4, spec.wave ?? 0)) : 0;
    this.wave = [];
    for (let i = 0; i < nWave; i++) {
      const t = types[i % types.length];
      const ws = enemyStats(Math.max(1, spec.level), t, false);
      const m = { ...e, id: this.world.nextEnemyId++, type: t, boss: false, x: stop + 14 + i * 26, damage: Math.max(1, stats.maxHp * 0.02), speed: Math.max(18, ws.speed), attackInterval: ws.attackInterval, attackTimer: ws.attackInterval * (1 + i * 0.3), range: ws.range, festGuardian: false, festWave: true, summons: [] };
      m.prevX = m.x;
      this.world.enemies.push(m);
      this.wave.push(m);
    }
    if (nWave) { e.x = Math.min(W.spawnX + 20, stop + 40 + nWave * 26); e.prevX = e.x; } // v10.31 K : le gardien reste à l'écran derrière sa vague (visible aussi sur téléphone)
    this.prelude = nWave * PRELUDE_EACH;
    this.preT = 0;
    this.world.enemies.push(e);
    this.guard = e;
    this.time = 0;
    this.seconds = spec.seconds;
    this.need = Math.max(1, spec.need);
    this.have = Math.max(0, spec.have);
    this.win = this.have >= this.need;
    this.realKill = this.win ? (this.seconds * this.need) / Math.max(1e-300, this.have) : null; // instant réel de la chute
    this.killAt = this.win ? Math.min(this.seconds, Math.max(MIN_SHOW, this.realKill)) : Infinity; // instant montré
    this.killed = false;
    this.events = []; // événements propres (lus par la scène) : { type: 'kill' }
  }

  // Dégâts montrés à l'instant t (barre de vie du gardien).
  get dealt() {
    if (this.win) return this.time >= this.killAt ? this.need : Math.min(this.need, (this.need * this.time) / this.killAt); // v10.39 : exactement 0 PV à la chute (arrondi)
    return (this.have * Math.min(this.time, this.seconds)) / this.seconds;
  }
  get frac() { return Math.max(0, 1 - this.dealt / this.need); }
  get timeLeft() { return Math.max(0, this.seconds - Math.min(this.time, this.killed ? this.killAt : this.seconds)); }
  get fought() { return this.killed ? this.killAt : Math.min(this.time, this.seconds); }
  get done() { return this.killed ? this.time >= this.killAt + OUTRO : this.time >= this.seconds; }

  tick() {
    if (this.done) return;
    if (this.preT < this.prelude) { // v10.28.0 B : la vague tombe, monstre après monstre ; le chrono du gardien attend
      this.preT += STEP;
      step(this.state, this.world, STEP, this.rng);
      const hero = this.world.hero;
      if (hero.dead || hero.hp <= 0) Object.assign(hero, { dead: false, hp: this.world.heroStats.maxHp, respawnTimer: 0 });
      const due = Math.min(this.wave.length, Math.floor(this.preT / PRELUDE_EACH + 1e-9));
      for (let i = 0; i < due; i++) this.dropWave(this.wave[i]);
      return;
    }
    this.time += STEP;
    if (this.killed) { this.world.time += STEP; return; }
    step(this.state, this.world, STEP, this.rng);
    const hero = this.world.hero;
    if (hero.dead || hero.hp <= 0) Object.assign(hero, { dead: false, hp: this.world.heroStats.maxHp, respawnTimer: 0 }); // le héros ne tombe pas ici
    if (this.time >= this.killAt) this.kill();
  }

  kill() {
    if (this.killed) return;
    this.killed = true;
    const e = this.guard;
    const w = this.world;
    w.events.push({ type: 'kill', time: w.time, enemyId: e.id, kind: e.type, boss: e.boss, elite: false, gold: 0, x: e.x });
    if (e.boss) w.events.push({ type: 'bossDefeated', time: w.time, enemyId: e.id, x: e.x });
    w.enemies = w.enemies.filter((x) => x !== e);
    w.hero.walking = false;
    this.events.push({ type: 'kill' });
  }

  get inPrelude() { return this.preT < this.prelude; }
  dropWave(m) {
    if (!m || m.dropped) return;
    m.dropped = true;
    const w = this.world;
    w.events.push({ type: 'kill', time: w.time, enemyId: m.id, kind: m.type, boss: false, elite: false, gold: 0, x: m.x });
    w.enemies = w.enemies.filter((x) => x !== m);
  }

  // Fin immédiate (Passer, Échap, « Réduire les animations ») : même issue, sans attendre.
  finish() {
    for (const m of this.wave) this.dropWave(m);
    this.preT = this.prelude;
    if (this.win) { this.time = Math.max(this.time, this.killAt); this.kill(); this.time = this.killAt + OUTRO; }
    else this.time = this.seconds;
  }
}

// Décor : l'image de la région (960×200) en fond, à l'échelle entière la plus proche, sol de l'image sur la ligne des pieds.
const IMG = {};
function picture(url) {
  if (!url || typeof Image === 'undefined') return null;
  if (!IMG[url]) { const im = new Image(); im.src = url; IMG[url] = im; }
  const im = IMG[url];
  return im.complete && im.naturalWidth ? im : null;
}
export function preloadFestBattle(urls = []) { for (const u of urls) picture(u); }

// v10.28 (B) : les 3 mondes de l'Expédition du Grand Gel, en vrais décors à calques (comme les mondes du jeu), au lieu
// de la bande de carte (960×200) agrandie ×2 à ×4. Calques recolorés depuis assets/bg (tools : recolor), à remplacer
// par des dessins propres (LISTE PixelLab, partie B du prompt 10.28).
const L = (file, factor, y, anchor = 'ground', extra = {}) => ({ file, factor, anchor, y, front: false, ...extra });
export const EXP_WORLDS = [
  { id: 'exp1', name: 'Avant-poste gelé', sky: ['#141a44', '#28357a', '#4d63b4', '#9fb4e6'], ground: '#141c30',
    layers: [L('mountains_clouds.png', 0.03, 4, 'top', { drift: 3 }), L('mountains_far.png', 0.05, -148), L('mountains_pines.png', 0.4, -108), L('mountains_near.png', 0.7, -62), L('mountains_ground.png', 1, -8), { file: 'mountains_front.png', factor: 1.25, anchor: 'ground', y: 7, front: true }] },
  { id: 'exp2', name: 'Forêt de sapins', sky: ['#4f6e9c', '#7896c0', '#a9c2e0', '#dbe8f6'], ground: '#0c1a22',
    layers: [L('mountains_clouds.png', 0.03, 4, 'top', { drift: 2 }), L('exp2_far.png', 0.07, -320), L('exp2_trees.png', 0.42, -320), L('exp2_near.png', 0.7, -62), L('mountains_ground.png', 1, -8), { file: 'mountains_front.png', factor: 1.25, anchor: 'ground', y: 7, front: true }] },
  { id: 'exp3', name: 'Sanctuaire de glace', sky: ['#060b26', '#11245a', '#1f4f8e', '#3f8cc4'], ground: '#0a1230',
    aurora: true, // v10.28.0 B : nuit étoilée avec aurore animée (FestBattleScene.drawAurora)
    layers: [L('exp3_far.png', 0.05, -148), L('exp3_ruins.png', 0.2, -126), L('exp3_pools.png', 0.3, -130), L('exp3_near.png', 0.7, -62), L('exp3_ground.png', 1, -8), { file: 'mountains_front.png', factor: 1.25, anchor: 'ground', y: 7, front: true }] },
];
for (const w of EXP_WORLDS) BG[w.id] = { sky: w.sky, ground: w.ground, layers: w.layers };
export const EXP_WORLD_BY_ID = Object.fromEntries(EXP_WORLDS.map((w) => [w.id, w]));
const SNOW_ZONE = ZONES.find((z) => z.id === 'mountains');

export class FestBattleScene {
  // opts = { calm, art (url du décor), ground (part de la hauteur de l'image où posent les pieds), phone }
  constructor(canvas, sim, { calm = false, art = null, ground = 0.86, phone = false, world = null } = {}) {
    ensureAnimExtras(); // v10.31 (E5) : animations supplémentaires chargées à l'ouverture de l'écran
    this.canvas = canvas;
    this.sim = sim;
    this.art = art;
    this.world = world; // v10.28 (B)
    this.ground = ground;
    this.r = new SceneRenderer(canvas);
    this.r.calm = calm;
    this.r.groundLift = phone ? 0.84 : 0.88;
    this.r.zoom = phone ? 0.85 : 1;
    // v10.31 K : les gardiens de rang (étapes 10, 20, 30) sont nettement plus grands que les monstres de la vague.
    const rankK = { 'Mini-boss': 1.6, Boss: 1.8, 'Grand boss': 2 }[sim.spec?.rank] ?? 1;
    if (rankK > 1) {
      const look = this.r.enemyLook.bind(this.r);
      this.r.enemyLook = (...a) => { const l = look(...a); return a[1] && a[0] === sim.spec.type ? { ...l, scale: l.scale * rankK } : l; };
    }
    this.allyBeat = 0.5;
    this.scaleK = 1;
    this.shownDealt = 0;
    const back = this.r.drawBackground.bind(this.r);
    this.r.drawBackground = (ctx, zone, scroll, front = false) => {
      if (this.world) { // v10.28 (B) : monde de l'Expédition (calques + neige qui tombe), défilement continu
        back(ctx, { ...zone, id: this.world }, scroll + (this.walk ?? 0), front);
        if (!front && EXP_WORLD_BY_ID[this.world]?.aurora) this.drawAurora(ctx); // v10.28.0 B : aurore du Sanctuaire de glace
        this.r.drawAmbient(ctx, SNOW_ZONE, scroll + (this.walk ?? 0), front);
        return;
      }
      const im = picture(this.art);
      if (!im) { back(ctx, zone, scroll, front); return; }
      if (front) { this.r.drawAmbient(ctx, zone, scroll, true); return; }
      this.drawArt(ctx, im);
      this.r.drawAmbient(ctx, zone, scroll, false);
    };
  }

  drawArt(ctx, im) {
    const r = this.r;
    const k = r.k || 1;
    const gy = im.naturalHeight * this.ground;
    // Échelle entière en pixels d'écran (pixels nets) qui couvre toute la scène, sol de l'image sur la ligne des pieds.
    const need = Math.max(r.width / im.naturalWidth, (r.groundY + 2) / gy, (r.height - r.groundY) / Math.max(1, im.naturalHeight - gy - 7));
    const s = Math.ceil(need * k - 1e-6) / k;
    const w = im.naturalWidth * s;
    const h = im.naturalHeight * s;
    const x = Math.round(((r.width - w) / 2) * k) / k;
    const y = Math.round((r.groundY + 1 - gy * s) * k) / k;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0b1124';
    ctx.fillRect(0, 0, r.width, r.height);
    ctx.drawImage(im, x, y, w, h);
    // Sous l'image : la dernière bande du sol prolongée, assombrie.
    const bottom = y + h;
    if (bottom < r.height) {
      const sy = Math.min(im.naturalHeight - 4, Math.round(gy) + 4);
      ctx.drawImage(im, 0, sy, im.naturalWidth, 3, x, bottom - 0.5, w, r.height - bottom + 1);
      const g = ctx.createLinearGradient(0, bottom, 0, r.height);
      g.addColorStop(0, 'rgba(8,12,26,0.15)');
      g.addColorStop(1, 'rgba(8,12,26,0.7)');
      ctx.fillStyle = g;
      ctx.fillRect(0, bottom - 1, r.width, r.height - bottom + 2);
    }
    ctx.restore();
  }

  // v10.28.0 B : aurore (Sanctuaire de glace) : 3 voiles verts et violets qui ondulent dans le haut du ciel, derrière les
  // ruines. Image fixe avec « Réduire les animations ».
  drawAurora(ctx) {
    const r = this.r;
    const W = r.width, H = Math.max(40, r.groundY * 0.55);
    const t = r.calm ? 0 : (r.time ?? 0);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bands = [['rgba(80,255,170,', 0.22, 0.18, 0.7], ['rgba(120,200,255,', 0.16, 0.3, 1.1], ['rgba(190,120,255,', 0.12, 0.42, 0.5]];
    for (const [c, a, y0, sp] of bands) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, `${c}0)`); g.addColorStop(y0, `${c}${a})`); g.addColorStop(Math.min(1, y0 + 0.35), `${c}0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) ctx.lineTo(x, H * (0.15 + 0.12 * Math.sin(x / 70 + t * sp) + 0.06 * Math.sin(x / 23 - t * sp * 1.7)));
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  resize(w, h) { this.r.resize(w, h); }

  // Événements du moteur → renderer. Les chiffres des coups portés au gardien sont ramenés à l'échelle de sa barre
  // (dégâts montrés / dégâts du moteur), pour que les nombres à l'écran collent aux PV affichés.
  frame(dt) {
    const { sim, r } = this;
    const world = sim.world;
    const engine = Object.values(world.counters?.damage ?? {}).reduce((a, b) => a + b, 0);
    if (engine > 0 && sim.dealt > 0) this.scaleK = sim.dealt / engine;
    const gid = sim.guard.id;
    for (const e of world.events) {
      let ev = e;
      if (e.enemyId === gid && typeof e.damage === 'number' && e.type !== 'heroHit') ev = { ...e, damage: Math.max(1, e.damage * this.scaleK) };
      r.handleEvent(ev, world);
    }
    world.events.length = 0;
    // L'équipe frappe à tour de rôle (un pas en avant, coup, retour), comme face au World Boss.
    this.allyBeat -= dt;
    if (!sim.killed && this.allyBeat <= 0 && !r.focus && world.enemies.some((x) => x.engaged)) {
      const team = (sim.state.companions?.equipped ?? []).map((id) => COMPANIONS.find((c) => c.id === id)).filter((c) => c?.kind === 'ally');
      if (team.length) {
        const c = team[(this.allyTurn = ((this.allyTurn ?? -1) + 1) % team.length)];
        if (!r.allyAnims?.get(c.id)) r.allyGesture(c, world, BALANCE.world.heroX * 1.5);
      }
      this.allyBeat = 0.6 + Math.random() * 0.3;
    }
    const g = sim.guard;
    const keep = [g.hp, g.maxHp];
    g.maxHp = 1000;
    g.hp = Math.max(1, 1000 * sim.frac);
    r.render(sim.state, world, dt);
    [g.hp, g.maxHp] = keep;
  }

  settle(n = 30) { for (let i = 0; i < n; i++) this.frame(STEP); }
}

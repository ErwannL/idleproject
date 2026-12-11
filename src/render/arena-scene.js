// v10.2 (P6) : l'Arène se joue sur une carte, comme l'histoire. Le combat est calculé par core/arena-cards.js
// (fightBoard : positions, ciblage par rôle, sorts, jauge d'ultime) ; ici, on le REJOUE avec le vrai moteur de rendu
// du combat (SceneRenderer, comme render/showcase-scene.js) : décor et parallaxe du monde de l'élément de l'étage,
// compagnons de la formation à gauche (l'avant au plus près des ennemis), vrais monstres du monde à droite, et pour
// chaque événement le geste et l'effet de la campagne (companionBasic, companionSkill, kill…). Rien n'est redessiné.
import { BALANCE } from '../data/balance.js';
import { ZONES } from '../data/zones.js';
import { arenaZoneIndex } from '../core/arena-cards.js'; // v10.3.1 : une seule règle pour le monde d'un étage
import { BOSSES, ENEMIES } from '../data/enemies.js';
import { enemyStats, zoneStartStage } from '../core/combat.js';
import { SceneRenderer } from './scene.js';
import { vfx } from './vfx.js';
import { equippedCompanions } from '../core/companions.js';
import { ELEMENTS, unitElement } from '../core/elements.js';
import { spriteCanvas } from './pixel.js';
import { SPRITES } from './sprites.js';
import { BOSS_MINIONS, BOSS_TRAITS, TRAITS } from '../core/boss-traits.js';
import { WorldBossScene } from './world-boss-scene.js';
import { COMPANION_ROLES } from '../data/synergies.js';
import { ensureAnimExtras } from './anim-lazy.js';

const W = BALANCE.world;
export const ARENA_STEP = 1 / 60;
// v10.3.1 (6.2) : deux rangs en profondeur. « Derrière » : en retrait (plus loin de l'adversaire), plus haut, ×0,9 ;
// dessiné AVANT « Devant ». Valeurs en pixels du jeu (avant le zoom de la scène).
export const BACK_SCALE = 0.9;
export const BACK_LIFT = 14;
const ALLY_OVERLAP = 12; // l'arrière chevauche le dernier de l'avant de 12 px (30 sur téléphone, où la place manque)
export const isBackAlly = (pos) => pos >= 3;
export const isBackFoe = (pos) => pos % 10 >= 3;
// Files des monstres sur deux rangs : chaque rang est une file (même règle que la campagne) ; l'arrière, plus haut et
// plus petit, prend la suite du dernier de l'avant en le chevauchant un peu (on voit les deux). Sans avant
// vivant, l'arrière avance et devient l'avant. Entrée : [{ pos, boss, range }] dans l'ordre ; sortie : stop et rang.
export function foeRows(list) {
  const P = (e) => e.pos ?? e.arenaPos ?? 0;
  const ord = (a, b) => Math.abs((P(a) % 3) - 1) - Math.abs((P(b) % 3) - 1);
  let front = list.filter((e) => !isBackFoe(P(e))).sort(ord), back = list.filter((e) => isBackFoe(P(e))).sort(ord);
  if (!front.length) [front, back] = [back, []];
  const out = new Map();
  let prev = null;
  for (const e of front) { const stop = prev ? prev.stop + W.enemyGap * (e.boss || prev.boss ? 2 : 1) : W.heroX + W.meleeOffset + e.range; out.set(e, { stop, back: false }); prev = { stop, boss: e.boss }; }
  // L'arrière commence derrière le dernier de l'avant (plus loin derrière un boss), un peu plus serré qu'une file.
  const last = front.at(-1);
  prev = last ? { stop: out.get(last).stop + W.enemyGap * (last.boss ? 1 : -0.4), boss: last.boss } : null;
  for (const e of back) { const stop = prev ? prev.stop + W.enemyGap * (e.boss || prev.boss ? 2 : 1) : W.heroX + W.meleeOffset + e.range; out.set(e, { stop, back: true }); prev = { stop, boss: e.boss }; }
  return out;
}

// v10.3 (audit) : type que le moteur de rendu connaît pour une carte ennemie — son monstre, ou le boss du monde pour
// un boss d'étage et pour un gardien (qui n'est pas un monstre de la campagne). Toujours un type existant.
export function arenaEngineType(card, zoneIndex) {
  const zone = ZONES[zoneIndex] ?? ZONES[0];
  let type = card.enemyId ?? (card.boss ? zone.bosses?.[0] : zone.enemies[0]);
  let boss = Boolean(card.boss);
  if (boss && !BOSSES[type]) { boss = Boolean(BOSSES[zone.bosses?.[0]]); type = boss ? zone.bosses[0] : zone.enemies[0]; }
  if (!boss && !ENEMIES[type]) type = zone.enemies[0];
  return { type, boss };
}
export const arenaZoneOf = (run) => zoneIndexOf(run.setup.cards[0]?.element ?? 'green', run.floor ?? 1);

// v10.3.1 : même règle que les cartes (core/arena-cards.js) — le décor est toujours le monde du boss affiché.
const zoneIndexOf = (el, f) => arenaZoneIndex(el, f);
// v10.3 (audit) : illustration propre à une carte (« file:assets/… », les gardiens), dessinée par cette scène.
export const arenaArtOf = (card) => (String(card?.sprite ?? '').startsWith('file:') ? card.sprite.slice(5) : null);
const ART_HEIGHT = 100; // hauteur dans la scène (pixels du monde) : la taille d'un boss de fin de monde
const ART = new Map();
// Image réduite une fois (lissée : l'illustration fait 256 px), avec le cadre réel du personnage (pieds, tête, flancs).
function artCanvas(url) {
  if (!url || typeof Image === 'undefined' || typeof document === 'undefined') return null;
  let a = ART.get(url);
  if (!a) { a = { im: new Image(), pic: null }; a.im.src = url; ART.set(url, a); }
  if (a.pic || !a.im.complete || !a.im.naturalWidth) return a.pic;
  const k = ART_HEIGHT / a.im.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(a.im.naturalWidth * k); canvas.height = ART_HEIGHT;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(a.im, 0, 0, canvas.width, canvas.height);
  let top = canvas.height, foot = 0, left = canvas.width, right = 0;
  try {
    const d = c.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) if (d[(y * canvas.width + x) * 4 + 3] > 40) { top = Math.min(top, y); foot = Math.max(foot, y + 1); left = Math.min(left, x); right = Math.max(right, x + 1); }
  } catch { /* image hors origine : cadre entier */ }
  if (foot <= top) { top = 0; foot = canvas.height; left = 0; right = canvas.width; }
  a.pic = { canvas, top, foot, left, right };
  return a.pic;
}

// v10.3.1 (6.2) : boss d'étage et gardiens jouent leur mécanique. Celle d'un boss d'étage est celle de son boss de
// campagne (BOSS_TRAITS) ; les gardiens (défense ×1,3, « très solides ») ont la Carapace.
export function arenaTraitOf(card) {
  if (!card?.boss) return null;
  const trait = card.guardian ? 'armored' : BOSS_TRAITS[card.enemyId];
  return TRAITS[trait] ? trait : null;
}
// Événements horodatés `mechanic` tirés du combat : fightBoard ne modélise pas ces mécaniques, elles sont JOUÉES à
// l'écran (comme la campagne les montre) sans rien changer au combat ni à son issue. Actions : intro (nom de la
// mécanique), summon (serviteurs), escalate (Fournaise qui monte), enrage (Désespoir sous 50 %), shellBreak (Carapace
// usée après ses coups), pulse (Marée, Miroir, Gel, Bouclier d'élément : rappel régulier).
export function arenaMechanics(run) {
  const out = [];
  const waves = [{ t: 0, cards: run.setup?.cards ?? [] }, ...run.events.filter((e) => e.kind === 'wave' && e.cards).map((e) => ({ t: e.t, cards: e.cards }))];
  for (const w of waves) for (const c of w.cards) {
    const trait = arenaTraitOf(c);
    if (!trait) continue;
    const T = TRAITS[trait];
    const end = run.events.find((e) => e.kind === 'fall' && e.side === 'foe' && e.pos === c.pos && e.t >= w.t)?.t ?? run.seconds ?? 0;
    const at = (t, action, extra = {}) => { if (t < end) out.push({ t: Math.round(t * 100) / 100, kind: 'mechanic', trait, pos: c.pos, action, ...extra }); };
    const hits = run.events.filter((e) => e.t >= w.t && e.side === 'ally' && e.to === c.pos && e.d > 0);
    at(w.t + 0.3, 'intro');
    if (trait === 'summoner' || trait === 'swarm') for (let t = w.t + T.every / 2; t < end; t += T.every) at(t, 'summon', { minion: BOSS_MINIONS[c.enemyId] ?? T.minion, count: Math.min(T.count, 3) });
    else if (trait === 'escalate') {
      for (let k = 3; ; k += 3) { const mult = Math.min(T.maxDamage, 1 + (T.stepPct / 100) * k); at(w.t + k * T.stepSeconds, 'escalate', { mult }); if (mult >= T.maxDamage || w.t + k * T.stepSeconds >= end) break; }
    } else if (trait === 'desperate') {
      let hp = c.maxHp;
      for (const e of hits) { hp -= e.d; if (hp < c.maxHp * T.below) { at(e.t, 'enrage'); break; } }
    } else if (trait === 'armored') {
      const need = Math.ceil(T.shell / T.wear);
      if (hits[need - 1]) at(hits[need - 1].t, 'shellBreak');
    } else for (let t = w.t + 4; t < end; t += 5) at(t, 'pulse');
  }
  return out.sort((a, b) => a.t - b.t);
}

export class ArenaScene {
  // run : résultat de playFloor (team = cartes alliées avec pos, setup.cards = cartes ennemies, events horodatés).
  constructor(canvas, run, real) {
    ensureAnimExtras(); // v10.31 (E5) : animations supplémentaires chargées à l'ouverture de l'écran
    this.canvas = canvas;
    this.run = run;
    this.real = real;
    this.css = { w: 640, h: 360 };
    this.t = 0;
    this.fired = 0;
    this.zone = arenaZoneOf(run);
    // Ordre d'affichage : l'avant (cases 0-2) puis l'arrière ; dans chaque rang, la colonne du centre au plus près.
    const order = [...run.team].sort((a, b) => (isBackAlly(a.pos) ? 1 : 0) - (isBackAlly(b.pos) ? 1 : 0) || Math.abs((a.pos % 3) - 1) - Math.abs((b.pos % 3) - 1));
    this.allyAt = new Map(run.team.map((c) => [c.pos, c]));
    // v10.3.1 : rang de chaque compagnon (cartes « Derrière » de la formation).
    this.backIds = new Set(run.team.filter((c) => isBackAlly(c.pos)).map((c) => c.id));
    this.state = {
      ...real,
      ui: { ...(real.ui ?? {}), focus: false },
      stage: zoneStartStage(this.zone) + 1,
      dungeon: null, tower: null, challenge: null, worldRun: null,
      rushes: { ...(real.rushes ?? {}), active: {} },
      companions: { ...real.companions, equipped: order.map((c) => c.id) },
      equipment: { ...real.equipment },
    };
    this.r = new SceneRenderer(canvas);
    this.r.soloUnit = true; // pas de héros : l'équipe de cartes seule
    this.installRows();
    this.world = {
      time: 0, enemies: [], hero: { hp: 1, dead: false, walking: false, respawnTimer: 0 }, heroStats: {}, scroll: 0, prevScroll: 0, alpha: 1,
      buffs: { cry: 0, cryPct: 0, shield: 0, shieldPct: 0 }, events: [], attackCount: 0, counters: { damage: {} },
    };
    this.fit(); // cadrage : le plus grand zoom qui montre toute la mêlée (au plus ×1,6)
    this.nextId = 1;
    this.foeAt = new Map();
    // v10.3 (audit) : les cartes à illustration propre (gardiens) sont dessinées ici, dans le calque des ennemis,
    // à la place du boss du moteur (même principe que render/world-boss-scene.js) ; un gardien vaincu s'efface.
    this.fading = [];
    this.hp = { ally: new Map(run.team.map((c) => [c.pos, c.maxHp])), foe: new Map() };
    this.spawn(run.setup.cards);
    this.gauge = new Map(run.team.map((c) => [c.pos, 0]));
    this.down = new Set();
    this.downIds = new Set();
    this.fallAt = new Map();
    this.lastAct = new Map();
    this.mech = arenaMechanics(run);
    this.mechAt = 0;
    this.mechPlayed = [];
    this.minions = [];
  }

  // v10.3.1 (6.2) : le moteur de rendu apprend les deux rangs, sans changer scene.js. Trois méthodes de l'instance sont
  // remplacées : teamLayout (deux files de cases, l'arrière en retrait), drawCompanions (arrière puis avant, l'arrière
  // plus haut et ×0,9 ; un compagnon vaincu couché et grisé à sa case) et drawEnemies (même chose côté monstres).
  installRows() { this.installAllyRows(); this.installFoeRows(); }
  installAllyRows() {
    const r = this.r;
    const baseLayout = SceneRenderer.prototype.teamLayout, baseAlly = SceneRenderer.prototype.drawAlly, basePet = SceneRenderer.prototype.drawPet;
    r.teamLayout = (state) => {
      const ids = state.companions.equipped;
      const sub = (list) => baseLayout.call(r, { ...state, companions: { ...state.companions, equipped: list } });
      const front = sub(ids.filter((id) => !this.backIds.has(id)));
      if (!this.backIds.size) return front;
      const back = sub(ids.filter((id) => this.backIds.has(id)));
      // L'arrière commence derrière le dernier de l'avant, en le chevauchant un peu (il est plus haut : on voit les deux).
      const lap = r.tall ? 30 : ALLY_OVERLAP;
      const dx = front.slots.size ? front.left - sub([]).left + lap : -lap;
      const slots = new Map(front.slots);
      for (const [id, s] of back.slots) slots.set(id, { x: s.x + dx, cx: s.cx + dx, back: true });
      return { slots, left: Math.min(front.left, back.left + dx) };
    };
    r.drawPet = () => {}; // dessinés ci-dessous, à leur rang
    r.drawCompanions = (ctx, state, world) => {
      r.state = state;
      if (world.hero.dead) return;
      const team = equippedCompanions(state);
      const allies = team.filter((c) => c.kind === 'ally');
      for (const back of [true, false]) {
        const row = team.filter((c) => this.backIds.has(c.id) === back && r.layout?.slots.get(c.id))
          .sort((a, b) => r.layout.slots.get(a.id).cx - r.layout.slots.get(b.id).cx); // du plus loin au plus proche
        for (const c of row) {
          const cx = r.layout.slots.get(c.id).cx;
          ctx.save();
          if (back) this.depth(ctx, cx, 1);
          if (this.downIds.has(c.id)) this.drawFallen(ctx, c, cx);
          else if (c.kind === 'ally') baseAlly.call(r, ctx, world, c, allies.indexOf(c));
          else basePet.call(r, ctx, world, c);
          ctx.restore();
        }
      }
    };
  }
  installFoeRows() {
    const r = this.r;
    const draw = r.drawEnemies.bind(r);
    r.drawEnemies = (ctx, world, dt) => {
      this.viewT = ctx.getTransform?.() ?? null;
      const all = world.enemies;
      const one = (e) => { if (e.arenaArt) this.drawArt(ctx, e, dt); else { world.enemies = [e]; draw(ctx, world, dt); } };
      const alpha = Math.min(1, world.alpha ?? 1);
      // L'arrière d'abord (le plus loin en premier), puis l'avant ; chacun de droite à gauche.
      for (const e of [...all].sort((a, b) => (b.depth ?? 0) - (a.depth ?? 0) || b.x - a.x)) {
        const d = e.depth ?? 0;
        if (d < 0.01) { one(e); continue; }
        const cx = r.wx((e.prevX ?? e.x) + (e.x - (e.prevX ?? e.x)) * alpha);
        ctx.save(); this.depth(ctx, cx, d); one(e); ctx.restore();
        this.unproject(r.enemyFx.get(e.id), cx, d);
      }
      world.enemies = all;
      this.fading = this.fading.filter((g) => (g.life -= dt) > 0);
      for (const g of this.fading) { const d = g.e.depth ?? 0; const cx = r.wx(g.e.x); ctx.save(); if (d >= 0.01) this.depth(ctx, cx, d); this.drawArt(ctx, g.e, dt, g.life / g.max); ctx.restore(); }
    };
  }
  // Repère du rang arrière autour des pieds d'un personnage (x = cx) : plus haut de BACK_LIFT, ×0,9. d : 0 (avant) à 1.
  depth(ctx, cx, d) {
    const G = this.r.groundY + 1, k = 1 - (1 - BACK_SCALE) * d;
    ctx.translate(cx, G - BACK_LIFT * d); ctx.scale(k, k); ctx.translate(-cx, -G);
  }
  // Géométrie relevée pendant le dessin (projectiles, impacts, nom) ramenée dans le repère de la scène.
  unproject(fx, cx, d) {
    if (!fx || fx.sx == null) return;
    const G = this.r.groundY + 1, k = 1 - (1 - BACK_SCALE) * d;
    fx.sx = cx + (fx.sx - cx) * k; fx.sw *= k; fx.sy = G - BACK_LIFT * d + (fx.sy - G) * k; fx.sh *= k;
    if (fx.edge != null) fx.edge = cx + (fx.edge - cx) * k;
  }
  // v10.3.1 : compagnon vaincu — il bascule en arrière (0,45 s), se couche au sol, grisé, et reste sur la carte.
  drawFallen(ctx, c, cx) {
    this.fallenDrawn = (this.fallenDrawn ?? 0) + 1; // lu par tools/e2e-1031-arena.mjs
    const r = this.r;
    const img = spriteCanvas(c.sprite);
    const sc = SPRITES[c.sprite]?.scale ?? 1;
    const w = img.width * sc, h = img.height * sc;
    const k0 = r.focus ? 1 : Math.min(1, (r.time - (this.fallAt.get(c.id) ?? -9)) / 0.45);
    const k = 1 - (1 - k0) ** 2;
    const G = r.groundY + 1;
    r.drawShadow(ctx, cx - h * 0.35 * k, Math.max(10, w * 0.5 + h * 0.3 * k));
    ctx.translate(Math.round(cx), Math.round(G - (w / 2) * k * 0.8));
    ctx.rotate((-Math.PI / 2) * k); // tête vers l'arrière, loin des monstres
    ctx.globalAlpha = 0.92;
    ctx.filter = 'grayscale(1) brightness(0.72)';
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.filter = 'none';
  }

  // Ennemis : avant puis arrière, chacun avec son vrai type de monstre (ou de boss). Une nouvelle vague (Survie) remplace la précédente.
  // v10.3 (audit) : un gardien (étages 25, 50, 75, 100) n'est pas un monstre de la campagne : il n'a pas de type. Il prend
  // ici, pour le moteur, la place du boss du monde, et son illustration est dessinée par cette scène.
  resolve(c) {
    const { type, boss } = arenaEngineType(c, this.zone);
    const s = enemyStats(1, type, boss);
    return { type, boss, range: s.range, speed: Math.max(30, s.speed * 1.6) };
  }
  // File des ennemis d'une vague sur deux rangs (foeRows) : la place d'arrêt de chacun.
  queue(cards) {
    const items = cards.map((c) => ({ c, pos: c.pos, ...this.resolve(c) }));
    const rows = foeRows(items);
    return items.map((q) => ({ ...q, ...rows.get(q) })).sort((a, b) => (a.back ? 1 : 0) - (b.back ? 1 : 0) || a.stop - b.stop);
  }
  // Bord droit (pixels du monde) du dernier monstre d'une vague arrêtée.
  rightOf(cards) {
    const hx = this.r.wx(W.heroX);
    return this.queue(cards).reduce((m, q) => Math.max(m, Math.max(this.r.wx(q.stop), hx + (q.boss ? 60 : 26)) + (q.boss ? 48 : 20)), hx + 24);
  }
  spawn(cards) {
    for (const q of this.queue(cards)) {
      const c = q.c;
      // v10.3 (audit) : les monstres entrent par le bord droit et sont en place en moins d'une seconde (le premier coup part à 1 s).
      const e = { id: this.nextId++, type: q.type, boss: q.boss, elite: false, x: q.stop + Math.min(q.speed * 0.8, 70), hp: c.maxHp, maxHp: c.maxHp, damage: 1, gold: 0,
        speed: q.speed, range: q.range, engaged: false, age: 0, summons: [], arenaPos: c.pos, arenaName: c.name, arenaArt: arenaArtOf(c), arenaBoss: Boolean(c.boss),
        depth: q.back ? 1 : 0, stop: q.stop, trait: arenaTraitOf(c), mech: arenaTraitOf(c) };
      e.prevX = e.x;
      this.world.enemies.push(e);
      this.foeAt.set(c.pos, e);
      this.hp.foe.set(c.pos, c.maxHp);
    }
  }

  // v10.3 (audit) : cadrage — le plus grand zoom qui montre toute la mêlée (formation à gauche, monstres à droite), vue
  // centrée dessus ; si l'écran est vraiment trop étroit, ce sont les monstres qui restent visibles.
  span() {
    let left = this.r.wx(W.heroX) - 40;
    try {
      const lay = this.r.teamLayout(this.state);
      left = lay.left - 8; // marge : un familier volant ou un geste dépasse un peu de sa case
      // v10.3.1 : téléphone compris, toute la formation est cadrée (deux rangs : elle est plus courte qu'une file).
    } catch { /* avant la première image */ }
    this.leftMin = Math.min(this.leftMin ?? left, left);
    return { left: this.leftMin, right: this.rightMax };
  }
  frameShift() {
    const { left, right } = this.span();
    const total = right - left, m = 8, w = this.r.width;
    return w >= total + 2 * m ? (w - total) / 2 - left : w - m - right;
  }
  fit() {
    const waves = [this.run.setup.cards, ...this.run.events.filter((e) => e.kind === 'wave' && e.cards).map((e) => e.cards)];
    for (const z of [1.6, 1.4, 1.2, 1.05, 0.9, 0.78, 0.66]) {
      this.r.zoom = z;
      this.r.resize(this.css.w, this.css.h);
      this.rightMax = Math.max(...waves.map((cs) => this.rightOf(cs)));
      const { left, right } = this.span();
      if (this.r.width >= right - left + 16) break;
    }
    this.r.fixedShift = this.frameShift();
  }

  // Illustration d'un gardien : à la place du boss du moteur, pieds sur le sol, respiration, élan quand il frappe,
  // éclair quand il est touché ; la géométrie (fx.sx…) est tenue à jour pour que projectiles et impacts le visent.
  drawArt(ctx, e, dt, fade = 1) {
    const r = this.r;
    const pic = artCanvas(e.arenaArt);
    const fx = r.enemyFxFor(e.id);
    for (const k of ['hit', 'lunge']) fx[k] = Math.max(0, (fx[k] ?? 0) - dt);
    fx.knock = (fx.knock ?? 0) * Math.exp(-dt * 14);
    fx.appear = Math.min(1, (fx.appear ?? 0) + dt * 3);
    if (!pic) return;
    const alpha = Math.min(1, this.world.alpha ?? 1);
    const cx = r.wx((e.prevX ?? e.x) + (e.x - (e.prevX ?? e.x)) * alpha) + 10;
    const w = pic.canvas.width, h = pic.canvas.height;
    const breathe = r.focus ? 0 : Math.round(Math.sin(r.time * 2.2 + e.id) * 1);
    const x = Math.round(cx - w / 2 - (fx.lunge > 0 ? 6 * Math.sin((1 - fx.lunge / 0.22) * Math.PI) : 0) + (fx.knock > 0.5 ? fx.knock : 0));
    const y = Math.round(r.groundY + 1 - pic.foot + breathe + (1 - fade) * 10);
    ctx.save();
    ctx.globalAlpha = fx.appear * fade;
    r.drawShadow(ctx, cx, w * 0.5);
    if (fx.hit > 0 || fade < 1) ctx.filter = `brightness(${fade < 1 ? 1 + (1 - fade) * 2 : 1.9})`;
    ctx.drawImage(pic.canvas, x, y);
    ctx.restore();
    const box = { sx: x + pic.left, sy: y + pic.top, sw: pic.right - pic.left, sh: pic.foot - pic.top };
    Object.assign(fx, box, { seen: r.time, edge: box.sx + 4, landed: true, img: pic.canvas, vis: { key: null, img: pic.canvas, x, y, w, h } });
  }

  resize(w, h) { this.css = { w, h }; this.leftMin = undefined; this.fit(); }
  get done() { return this.fired >= this.run.events.length && this.t >= (this.run.seconds ?? 0); }
  nextEvent() { return this.run.events[this.fired] ?? null; }

  // v10.3.1 : « quiet » (Passer) : les événements restants mettent la scène à jour sans geste ni effet (plus d'avalanche
  // d'effets à la fin) ; les vaincus se couchent, les vainqueurs restent debout.
  emit(type, data) { if (!this.quiet) this.r.handleEvent({ type, time: this.world.time, ...data }, this.world); }
  vfx(name, x, y, o) { if (!this.quiet) vfx(this.r, name, x, y, o); }

  // Repère réel de la scène (décalage de la vue, échelle du canevas), relevé pendant le dessin → pixels CSS.
  toCss(x, y) {
    const T = this.viewT ?? { a: 1, d: 1, e: 0, f: 0 };
    const kx = this.css.w / Math.max(1, this.canvas.width), ky = this.css.h / Math.max(1, this.canvas.height);
    return { x: (T.a * x + T.e) * kx, y: (T.d * y + T.f) * ky };
  }
  // v10.3 (audit) : où sont les monstres à l'écran (pixels CSS de la scène) — l'interface y pose leur nom, et la barre
  // de vie du boss ou du gardien en haut. `x` : centre du monstre ; `foot` : ligne du sol ; `back` : rang arrière.
  marks() {
    const r = this.r;
    return this.world.enemies.map((e) => {
      const fx = r.enemyFx.get(e.id);
      const seen = fx?.sx != null && fx.seen != null;
      const p = this.toCss(seen ? fx.sx + fx.sw / 2 : r.wx(e.x), r.groundY + 1);
      const top = seen ? this.toCss(0, fx.sy).y : null;
      return { pos: e.arenaPos, name: e.arenaName ?? '', boss: Boolean(e.arenaBoss), mech: e.mech ?? null, minion: Boolean(e.minion), back: (e.depth ?? 0) > 0.5, hp: Math.max(0, e.hp) / Math.max(1, e.maxHp), x: p.x, foot: p.y, feet: this.toCss(0, r.groundY + 1 - BACK_LIFT * (e.depth ?? 0)).y, top,
        h: seen ? fx.sh * (this.viewT?.d ?? 1) * (this.css.h / Math.max(1, this.canvas.height)) : 0, seen: seen && p.x < this.css.w - 8 };
    });
  }
  // v10.3.1 : où sont les compagnons (pixels CSS) : centre, pieds, rang, vaincu.
  allyMarks() {
    const r = this.r;
    return this.run.team.map((c) => {
      const s = r.layout?.slots.get(c.id);
      const back = isBackAlly(c.pos);
      const p = this.toCss(s?.cx ?? 0, r.groundY + 1 - (back ? BACK_LIFT : 0));
      return { pos: c.pos, id: c.id, back, down: this.down.has(c.pos), x: p.x, foot: p.y, k: back ? BACK_SCALE : 1, placed: Boolean(s) };
    });
  }
  // Couleur d'un compagnon (celle de son élément, comme la bulle de sort de la campagne).
  colorOf(c) { return ELEMENTS[unitElement(c?.id)]?.color ?? c?.fx ?? '#ffd23f'; }

  // Un événement de fightBoard → geste et effet de la campagne.
  play(e) {
    const ally = e.side === 'ally';
    const card = ally ? this.allyAt.get(e.from) : null;
    const tgtFoe = ally ? this.foeAt.get(e.to) : null;
    const gain = (pos, v) => this.gauge.set(pos, Math.min(100, (this.gauge.get(pos) ?? 0) + v));
    if (['hit', 'skill', 'splash', 'ulthit'].includes(e.kind)) {
      if (ally) {
        if (e.kind === 'hit' && card) { this.emit('companionBasic', { companionId: card.id, kind: 'hit', enemyId: tgtFoe?.id }); gain(e.from, 12); this.lastAct.set(e.from, 'hit'); }
        if (e.kind === 'skill' && card) { const i = Math.max(0, (card.skills ?? []).findIndex((s) => !s.ultimate)); this.emit('companionSkill', { companionId: card.id, skill: i, skillType: card.skill?.type ?? 'hit', ultimate: false }); this.lastAct.set(e.from, 'skill'); }
        if (tgtFoe) {
          if (tgtFoe.boss && this.minions.length && e.kind !== 'splash') this.clearMinion();
          tgtFoe.hp = Math.max(0, tgtFoe.hp - e.d);
          this.hp.foe.set(e.to, tgtFoe.hp);
          this.emit('enemyHit', { enemyId: tgtFoe.id, damage: e.d, x: tgtFoe.x, boss: tgtFoe.boss, source: e.kind === 'hit' ? 'companion' : 'skill', crit: e.crit, elem: e.elem });
        }
      } else {
        // Un monstre frappe une carte : son élan, l'impact et le chiffre sur le compagnon touché.
        const foe = this.foeAt.get(e.from);
        const victim = this.allyAt.get(e.to);
        if (foe) { const fx = this.r.enemyFxFor(foe.id); fx.lunge = 0.22; }
        if (victim) {
          this.hp.ally.set(e.to, Math.max(0, (this.hp.ally.get(e.to) ?? 0) - e.d));
          gain(e.to, 8);
          const slot = this.r.layout?.slots.get(victim.id);
          const x = slot?.cx ?? 60, up = isBackAlly(e.to) ? BACK_LIFT : 0;
          this.vfx('hit_blunt', x + 4, this.r.groundY - 18 - up, { size: 0.7, flip: true });
          if (!this.quiet) this.r.addText(String(Math.max(1, Math.round(e.d))), x, this.r.groundY - 44 - up, '#ff6a6a', '#ffd0d0', false, null);
        }
      }
    } else if (e.kind === 'ult' && card) {
      const i = Math.max(0, (card.skills ?? []).findIndex((s) => s.ultimate));
      this.gauge.set(e.from, 0);
      this.emit('companionSkill', { companionId: card.id, skill: i, skillType: e.type === 'heal' ? 'heal' : e.type === 'shield' ? 'shield' : e.type === 'burst' ? 'burst' : 'hit', ultimate: true });
      this.ultAt = { pos: e.from, t: this.t };
    } else if ((e.kind === 'heal' || e.kind === 'shield') && card) {
      const i = Math.max(0, (card.skills ?? []).findIndex((s) => !s.ultimate));
      this.emit('companionSkill', { companionId: card.id, skill: i, skillType: e.kind, ultimate: false });
      if (e.kind === 'heal' && e.to != null) this.hp.ally.set(e.to, Math.min(this.allyAt.get(e.to)?.maxHp ?? 0, (this.hp.ally.get(e.to) ?? 0) + (this.allyAt.get(e.to)?.maxHp ?? 0) * 0.2));
    } else if (e.kind === 'wave' && e.cards) {
      this.world.enemies = [];
      this.waveN = e.n;
      this.spawn(e.cards);
    } else if (e.kind === 'fall') {
      if (e.side === 'foe') {
        const foe = this.foeAt.get(e.pos);
        if (foe && this.world.enemies.includes(foe)) {
          if (foe.arenaArt) {
            // Gardien vaincu : son illustration s'efface dans un éclat (pas la chute dessinée du boss du monde).
            const fx = this.r.enemyFxFor(foe.id);
            this.fading.push({ e: foe, life: 0.9, max: 0.9 });
            this.vfx('death_soul', (fx.sx ?? this.r.wx(foe.x)) + (fx.sw ?? 0) / 2, this.r.groundY - 30, { size: 1.6 });
            if (!this.r.focus) this.r.shake = Math.max(this.r.shake ?? 0, 3);
          } else this.emit('kill', { enemyId: foe.id, kind: foe.type, boss: foe.boss, elite: false, gold: 0, x: foe.x });
          this.world.enemies = this.world.enemies.filter((x) => x !== foe);
          if (foe.boss) while (this.minions.length) this.clearMinion(true);
        }
      } else {
        // v10.3.1 : le compagnon vaincu se couche, grisé, à sa place (il ne disparaît plus dans un effet).
        const c = this.allyAt.get(e.pos);
        if (c) {
          const slot = this.r.layout?.slots.get(c.id);
          this.down.add(e.pos);
          this.downIds.add(c.id);
          this.fallAt.set(c.id, this.r.time);
          this.r.allyAnims?.delete?.(c.id);
          if (!this.r.focus && slot) this.r.dust(slot.cx - 8, 3);
        }
      }
    }
  }

  // v10.3.1 : une mécanique de boss à l'écran — bulle de son nom (sa couleur), geste dessiné du boss, effet.
  playMechanic(m) {
    this.mechPlayed.push(m);
    const boss = this.foeAt.get(m.pos);
    if (this.quiet || !boss || !this.world.enemies.includes(boss)) return;
    const r = this.r, T = TRAITS[m.trait];
    const fx = r.enemyFxFor(boss.id);
    const cx = fx.sx != null ? fx.sx + fx.sw / 2 : r.wx(boss.x);
    const top = fx.sy != null ? fx.sy : r.groundY - 60;
    const say = (text) => {
      const half = Math.min(r.width / 2 - 2, text.length * 1.6 + 4);
      r.pushCallout({ kind: 'callout', text, x: Math.max(half, Math.min(r.width - half, cx)), y: Math.max(16, top - 10), color: T.color, life: 1.5, max: 1.5, half });
    };
    const ring = (rad = 22) => r.effects.push({ kind: 'ring', x: cx, y: r.groundY - 24, color: T.color, life: 0.7, max: 0.7, r: rad });
    if (m.action === 'intro') { say(T.name); ring(); fx.skill = 0.6; }
    else if (m.action === 'summon') { this.summonMinions(boss, m.minion, m.count); say(T.name); }
    else if (m.action === 'escalate') { say(`${T.name} ×${m.mult.toFixed(1).replace('.', ',')}`); fx.skill = 0.6; ring(18); }
    else if (m.action === 'enrage') { this.emit('bossEnrage', { enemyId: boss.id, kind: boss.type }); say(`${T.name} !`); ring(28); if (!r.focus) r.shake = Math.max(r.shake ?? 0, 2); }
    else if (m.action === 'shellBreak') { boss.trait = null; say('Carapace brisée'); r.burst(cx, r.groundY - 30, T.color, 16, 50); }
    else { say(T.name); ring(); }
  }
  // Serviteurs d'une Invocatrice ou d'une Nuée : ils surgissent devant le boss et tombent sous les coups suivants de
  // l'équipe (le combat calculé ne les compte pas : ils sont joués, pas simulés).
  summonMinions(boss, type, count) {
    for (let i = 0; i < count; i++) {
      const e = { id: this.nextId++, type, boss: false, elite: false, x: boss.x - 12 - i * 7, hp: 1, maxHp: 1, damage: 1, gold: 0, speed: 0, range: 16,
        engaged: false, queued: true, age: 0, summons: [], minion: true, depth: 0, born: this.t, arenaName: '' };
      e.prevX = e.x;
      this.world.enemies.push(e);
      this.minions.push(e);
    }
    this.emit('bossSummon', { enemyId: boss.id, kind: type, master: boss.type, x: boss.x - 14 });
  }
  // Un coup de l'équipe sur un boss qui a des serviteurs depuis plus d'une seconde : un serviteur tombe.
  clearMinion(force = false) {
    const m = this.minions.find((x) => force || this.t - x.born > 1.2);
    if (!m) return;
    this.minions = this.minions.filter((x) => x !== m);
    this.emit('kill', { enemyId: m.id, kind: m.type, boss: false, elite: false, gold: 0, x: m.x });
    this.world.enemies = this.world.enemies.filter((x) => x !== m);
  }

  // Monstres : chacun rejoint sa place dans son rang (foeRows) ; quand l'avant est tombé, l'arrière avance.
  moveFoes(dt) {
    const world = this.world;
    const rows = foeRows(world.enemies.filter((e) => !e.minion));
    let lead = null;
    for (const e of world.enemies) { const r = rows.get(e); if (r && !r.back && (!lead || r.stop < rows.get(lead).stop)) lead = e; }
    for (const e of world.enemies) {
      const row = rows.get(e);
      e.prevX = e.x;
      if (!row) { e.queued = true; continue; } // serviteur invoqué : il reste où il est apparu
      e.stop = row.stop;
      e.x = Math.max(row.stop, e.x - e.speed * dt);
      const at = e.x <= row.stop + 0.01;
      e.engaged = at && e === lead;
      e.queued = at && !e.engaged;
      if (e.engaged) e.age += dt;
      const want = row.back ? 1 : 0;
      e.depth = (e.depth ?? want) + (want - (e.depth ?? want)) * Math.min(1, dt * 5);
    }
  }

  // v10.3.1 (6.2) : ultime — zoom léger de 0,4 s sur le compagnon et flash à sa couleur AVANT l'effet (l'événement
  // part à la fin du zoom), puis retour en 0,3 s. Renvoie null hors d'un ultime ; sinon le point visé (pixels CSS de la
  // scène), l'échelle du zoom (1 → 1,08) et l'opacité du flash (0 → 0,45 sur la fin du zoom).
  static ULT_LEAD = 0.4;
  ultFocus() {
    const now = this.t - 1;
    if (!this.ultNext || this.ultNext.t + 0.35 < now) {
      this.ultNext = null;
      for (let i = this.fired; i < this.run.events.length; i++) {
        const e = this.run.events[i];
        if (e.t - ArenaScene.ULT_LEAD > now) break;
        if (e.kind === 'ult' && e.side === 'ally' && this.allyAt.get(e.from) && !this.down.has(e.from)) { this.ultNext = e; break; }
      }
    }
    const e = this.ultNext;
    if (!e) return null;
    const k = (now - (e.t - ArenaScene.ULT_LEAD)) / ArenaScene.ULT_LEAD; // 0 → 1 pendant le zoom, au-delà : retour
    if (k < 0) return null;
    const ease = (x) => x * x * (3 - 2 * x);
    const zoom = k <= 1 ? ease(k) : Math.max(0, 1 - (k - 1) / 0.75);
    const flash = k < 0.6 ? 0 : k <= 1 ? (k - 0.6) / 0.4 : Math.max(0, 1 - (k - 1) / 0.35);
    const card = this.allyAt.get(e.from);
    const m = this.allyMarks().find((a) => a.pos === e.from);
    return { pos: e.from, x: m?.x ?? this.css.w / 3, y: (m?.foot ?? this.css.h * 0.7) - 30, scale: 1 + 0.08 * zoom, flash: 0.45 * flash, color: this.colorOf(card) };
  }

  // Avance d'un pas : les monstres s'avancent (deux rangs), puis les événements du combat.
  step(dt, { hold = false } = {}) {
    const world = this.world;
    world.time += dt;
    world.prevScroll = world.scroll;
    this.moveFoes(dt);
    // Les monstres arrivent avant le premier coup (1 s), puis le combat se rejoue à son rythme.
    if (!hold) this.t += dt;
    const t = this.t - 1;
    while (!hold && this.fired < this.run.events.length && this.run.events[this.fired].t <= t) this.play(this.run.events[this.fired++]);
    while (!hold && this.mechAt < this.mech.length && this.mech[this.mechAt].t <= t) this.playMechanic(this.mech[this.mechAt++]);
    const want = this.frameShift();
    this.r.fixedShift += (want - this.r.fixedShift) * Math.min(1, dt * 4);
    this.r.render(this.state, world, dt);
  }
}

// v10.3.1 (6.2) : le Boss commun passe aussi par ArenaScene. C'est un combat en temps réel (core/world-boss.js ›
// WorldBossFight : ses règles, son chrono, ses phases, son score) : le moteur et le Colosse dessiné restent ceux de
// render/world-boss-scene.js, mais l'équipe est posée et dessinée comme dans l'Arène — deux rangs en profondeur
// (gardiens et combattants devant ; mages, archers, soutiens, assassins et familiers derrière, plus haut, ×0,9), les
// mêmes gestes et effets de sorts (événements du vrai moteur), le boss en grand avec sa barre en haut (ui/arena-boss.js).
const FRONT_ROLES = new Set(['guardian', 'berserker']);
export function bossBackIds(team) {
  const back = team.filter((c) => c.kind !== 'ally' || !FRONT_ROLES.has(COMPANION_ROLES[c.id])).map((c) => c.id);
  // Personne devant (que des mages…) : le premier compagnon tient l'avant, comme le placement auto de l'Arène.
  const allies = team.filter((c) => c.kind === 'ally');
  if (allies.length && allies.every((c) => back.includes(c.id))) back.splice(back.indexOf(allies[0].id), 1);
  return new Set(back);
}
export class ArenaBossScene {
  constructor(canvas, fight, { calm = false } = {}) {
    ensureAnimExtras(); // v10.31 (E5) : animations supplémentaires chargées à l'ouverture de l'écran
    this.kind = 'boss';
    this.canvas = canvas;
    this.fight = fight;
    this.wb = new WorldBossScene(canvas, fight, { calm });
    this.r = this.wb.r;
    this.css = { w: 640, h: 360 };
    this.backIds = bossBackIds(equippedCompanions(fight.state));
    this.downIds = new Set();
    this.fallAt = new Map();
    this.installAllyRows();
  }
  // Téléphone (portrait) : comme l'écran du World Boss, la scène est rendue en 400 px logiques (×3) puis réduite à la
  // largeur de l'écran — sinon le Colosse sort du champ.
  resize(w, h) {
    this.css = { w, h };
    const c = this.canvas;
    if (w < 560 && h > w * 0.9) {
      // Hauteur plafonnée (1120 px pour 400 px logiques de large) : plus haute, la scène zoomerait et le Colosse sortirait à
      // droite. Elle est posée en bas de la zone (le ciel du décor remplit le haut).
      const vw = 1200, k = w / vw, vh = Math.min(1120, Math.round(h / k));
      this.wb.resize(vw, vh);
      c.style.transformOrigin = '0 0';
      c.style.transform = `scale(${k})`;
      c.style.top = `${Math.max(0, Math.round(h - vh * k))}px`;
      this.cssK = k;
      this.cssTop = Math.max(0, Math.round(h - vh * k));
    } else {
      this.wb.resize(w, h);
      c.style.transform = '';
      c.style.top = '';
      this.cssK = 1;
      this.cssTop = 0;
    }
  }
  frame(dt) { this.wb.frame(dt); }
  settle(n) { this.wb.settle(n); }
  // Où sont les membres de l'équipe à l'écran (pixels CSS de la scène) : centre, pieds, rang.
  allyMarks() {
    const r = this.r;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const k = (r.k / dpr) * (this.cssK ?? 1);
    const shift = Number.isFinite(r.fixedShift) ? Math.round(r.fixedShift) : Math.round(r.viewShift ?? 0);
    return equippedCompanions(this.fight.state).map((c) => {
      const s = r.layout?.slots.get(c.id);
      const back = this.backIds.has(c.id);
      return { id: c.id, back, x: ((s?.cx ?? 0) + shift) * k, foot: (this.cssTop ?? 0) + (r.groundY + 1 - (back ? BACK_LIFT : 0)) * k, k: back ? BACK_SCALE : 1, placed: Boolean(s), down: false };
    });
  }
}
for (const m of ['installAllyRows', 'depth', 'drawFallen']) ArenaBossScene.prototype[m] = ArenaScene.prototype[m];

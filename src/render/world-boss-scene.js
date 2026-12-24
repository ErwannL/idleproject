// v9.2.9 : scène du World Boss. Comme la vitrine (showcase-scene.js), rien n'est redessiné ici : un SceneRenderer
// (scene.js, le vrai rendu du combat) dessine le monde, le héros, l'équipe, le familier et tous les effets ; il reçoit
// les événements du VRAI moteur de combat (core/combat.js via core/world-boss.js).
// Le boss, lui, est DÉDIÉ : le Colosse des Anciens (PixelLab, assets/world-boss/colossus_*.png : repos, attaque,
// séisme, braises, coup reçu, transformation, fureur, forme de phase 3, chute). Il est dessiné ici, à la place du
// boss du moteur, dans le calque des ennemis (méthode drawEnemies du renderer enveloppée pour CETTE scène seulement) :
// héros, équipe et effets restent devant lui.
// « Réduire les animations » : renderer calme (pas de secousses, effets sobres) ; l'interface (ui/world-boss.js)
// joue alors la tentative d'un coup et ne montre qu'une image fixe.
import { SceneRenderer, WORLD_SCALE } from './scene.js';
import { BALANCE } from '../data/balance.js';
import { formatNumber } from '../core/format.js';
import { vfx, drawVfxFrame } from './vfx.js';
import { WORLD_BOSS } from '../core/world-boss.js';
import { GRAND_BOSSES, grandBoss } from '../data/grand-bosses.js';
import { COMPANIONS } from '../data/companions.js'; // v9.7.1 (lot 7)
import { TITAN_SKILLS, drawTitanBack, drawTitanFront, drawTitanOver, teamTransform } from './titan-skills.js'; // v10.16 : compétences des Titans
import { AURORA_SKILLS, drawAuroraBack, drawAuroraFront } from './aurora-skills.js'; // v10.22 (3.3) : boss du Festival des Aurores
import { EVENT_SKILLS, EVENT_SKILL_HITS, crystalBurst } from './event-boss-skills.js'; // v10.27.0 (C) : World Boss du mois
import { ensureAnimExtras } from './anim-lazy.js';

// Décalage à l'écran du boss géant (unités du monde de la simulation).
const BOSS_OFFSET = 34;
// v10.27.0 (C) : charge (`art.throwAs: 'charge'`) : image de `throw` où elle part, inclinaison et pas en avant maximaux.
export const CHARGE_FROM = 3;
export const CHARGE_MAX_TILT = 0.6;
export const CHARGE_TIP_HEIGHT = 64; // px de scène au-dessus du sol
export const CHARGE_HIT_HEIGHT = 66; // hauteur (px de scène) où la corne touche le héros grandi (le casque)
export const CHARGE_MAX_SINK = 24;
export const CHARGE_MAX_LUNGE = 260;
const ease3 = (u) => 1 - (1 - u) ** 3;

// v9.7.1 (lot 7) : planches, ancrages (yeux, main) et couleurs du rayon lus dans la fiche du grand boss
// (data/grand-bosses.js) : un nouveau Titan ne demande aucune modification de cette scène.
export const COLOSSUS_ANIMS = GRAND_BOSSES.colossus.art.anims;
export const COLOSSUS_EYES = GRAND_BOSSES.colossus.art.eyes;

// Image d'une animation à l'instant t (s) : durées par image (`durs`) ou cadence fixe (`fps`). -1 : terminée.
export function animFrameAt(a, t) {
  if (!a.durs) { const k = Math.floor(t * a.fps); return k >= a.n ? -1 : k; }
  let acc = 0;
  for (let i = 0; i < a.n; i++) { acc += a.durs[i]; if (t < acc) return i; }
  return -1;
}
export const animLength = (a) => (a.durs ? a.durs.reduce((x, y) => x + y, 0) : a.n / a.fps);

// v10.15 : un grand boss d'une autre forme (Léviathan, Hydre…) n'a pas forcément toutes les planches du Colosse.
// Une animation absente prend la suivante de cette chaîne (ex. `beam3` → `beam` → `attack`) ; `idle` et `attack`
// suffisent pour qu'un boss joue tout le combat.
export const ANIM_FALLBACK = {
  idle3: 'idle', attack3: 'attack', hurt3: 'hurt', hurt: 'idle',
  throw3: 'throw', throw: 'attack', beam3: 'beam', beam: 'attack',
  quake: 'attack', embers: 'attack', fury: 'idle3', transform: 'hurt', death: 'hurt', rise: 'idle',
};
export function resolveAnim(art, name) {
  let n = name;
  for (let i = 0; i < 8 && n && !art.anims[n]; i++) n = ANIM_FALLBACK[n];
  return n && art.anims[n] ? n : 'idle';
}
// v10.15 : repères d'une planche (pixels de l'image source). Par défaut ceux du Colosse (images de 128 px).
export function artLook(art) {
  const s = art.frame / 128;
  return {
    box: art.box ?? [8 * s, 6 * s, 112 * s, 116 * s], // silhouette visible : x, y, largeur, hauteur
    shadow: art.shadow ?? 44 * s, // demi-largeur de l'ombre au sol
    debris: art.debris === undefined ? '#6e665a' : art.debris, // cailloux qui tombent au repos (null : aucun)
    debrisAt: art.debrisAt ?? [[30 * s, 40 * s], [92 * s, 40 * s]],
    projectile: { vfx: 'wb_boulder', tint: null, tint3: '#ff6a2a', size: 2.6, spin: 9, dust: ['#7d7466', '#4e5a4c'], ...art.projectile },
  };
}
const IMAGES = {};
function sheet(art, name) {
  if (typeof Image === 'undefined') return null;
  const url = `${art.dir}/${art.prefix}${name}.png`;
  if (!IMAGES[url]) { const im = new Image(); im.src = url; IMAGES[url] = im; }
  const im = IMAGES[url];
  return im.complete && im.naturalWidth ? im : null;
}
// v10.28.0 A : les planches de la forme de colère (`*3`) ne sont chargées qu'à la 2e phase (`rage`) : 12 planches de 256 px
// = 32 Mo décodés dès l'ouverture sur téléphone, pour une forme qui n'arrive qu'à la phase 3.
export const isRageAnim = (k) => /3$/.test(k);
export function preloadColossus(art = GRAND_BOSSES.colossus.art, rage = false) {
  for (const [k, a] of Object.entries(art.anims)) if (rage || !isRageAnim(k)) sheet(art, a.src ?? k);
}

// Couleurs de l'aura selon la phase (0 = avant la première phase).
export const PHASE_COLORS = ['#ffb347', '#ff8a3d', '#ff5a3d', '#ff2a4a'];

// v10.16 (1.6 bis) : taille du héros face aux grands boss (affichage seulement).
export const HERO_SCALE_VS_GIANT = 1.4;

// v10.18 (4.2) : cadrage d'un grand boss d'après la largeur réelle de sa silhouette (`box` : x, largeur, en px de
// l'image) : le bord droit du corps reste à `margin` px d'écran au moins du bord du canvas ; si le boss, ramené à
// gauche, passerait sur l'équipe (`minLeft`), il est un peu réduit (jamais sous 70 % du zoom prévu).
// Unités : px de la scène ; `screen` = px d'écran par px de scène. Renvoie { x, k }.
export const GIANT_RIGHT_MARGIN = 8;
export function fitGiant({ x, k, box, sceneRight, minLeft = -Infinity, screen = 1, margin = GIANT_RIGHT_MARGIN }) {
  const [bx, , bw] = box;
  const right = sceneRight - Math.ceil(margin / (screen || 1));
  let kk = k;
  let xx = Math.min(x, Math.floor(right - (bx + bw) * kk));
  if (xx + bx * kk < minLeft) {
    kk = Math.max(k * 0.7, Math.min(k, (right - minLeft) / bw));
    xx = Math.min(x, Math.floor(right - (bx + bw) * kk));
  }
  return { x: xx, k: kk };
}

// v10.22 (3.3) : téléphone, boss du Festival : bord droit du corps à `margin` px d'écran du bord, bord gauche du corps
// jamais avant `heroRight` (moitié du héros grandi ×1,4 + marge). Renvoie { x, k }.
export const PHONE_HERO_CLEAR = 40; // v10.22 (intégration) : 26 → 40 (scène du téléphone plus large : la tête d'Aurorax ne touche plus le héros)
export function fitFestival({ k, box, sceneRight, heroRight, screen = 1, margin = GIANT_RIGHT_MARGIN }) {
  const [bx, , bw] = box;
  const right = sceneRight - Math.ceil(margin / (screen || 1));
  const kk = Math.max(0.1, Math.min(k, (right - heroRight) / bw));
  return { x: Math.floor(right - (bx + bw) * kk), k: kk };
}

// v10.24 (§ 1) : boss COLOSSAL (taille 2,2 à 2,6 : les World Boss du mois). Il peut dépasser à droite et en haut de la
// scène ; on cadre sur la TÊTE (`head`, px de l'image) : la tête reste dans l'écran (`top` px sous le haut), le bord gauche
// du corps ne passe jamais devant le héros (`heroRight`). Téléphone : le corps commence au tiers gauche de la scène au plus
// tôt (le boss occupe les deux tiers droits, derrière la ligne du héros). Le boss n'est réduit que si la tête sortirait par
// le haut ou si le corps ne tiendrait pas entre le héros et le bord droit (au moins 45 % de son corps visible).
// v10.24.2 : `crest` (px de l'image, ex. le dard d'Ignarok au sommet de la queue) reste à `crestTop` px sous le haut :
// en 1366×768 la scène est basse, le dard passait sous la barre de vie.
export const CREST_TOP = 48;
export function fitColossal({ k, box, head, sceneRight, sceneLeft = 0, heroRight, groundY, foot, phone = false, top = 20, crest = null, crestTop = CREST_TOP }) {
  const [bx, , bw] = box;
  const [hx, hy] = head;
  let kk = k;
  // la tête dans l'écran : groundY - (foot - hy) * k >= top
  if (foot - hy > 0) kk = Math.min(kk, Math.max(0.1, (groundY - top) / (foot - hy)));
  if (crest && foot - crest[1] > 0) kk = Math.min(kk, Math.max(0.1, (groundY - crestTop) / (foot - crest[1])));
  const left = Math.max(heroRight, phone ? sceneLeft + (sceneRight - sceneLeft) / 3 : heroRight);
  // assez de corps visible : au moins 45 % de la largeur du corps avant le bord droit
  kk = Math.min(kk, Math.max(0.1, (sceneRight - left) / (bw * 0.45)));
  // la tête ne dépasse jamais à droite
  kk = Math.min(kk, Math.max(0.1, (sceneRight - 8 - left) / Math.max(1, hx - bx + 12)));
  return { x: Math.floor(left - bx * kk), k: kk };
}

export class WorldBossScene {
  constructor(canvas, fight, { calm = false } = {}) {
    ensureAnimExtras(); // v10.31 (E5) : animations supplémentaires chargées à l'ouverture de l'écran
    this.canvas = canvas;
    this.fight = fight;
    this.r = new SceneRenderer(canvas);
    this.r.calm = calm;
    this.r.bigBoss = true;
    this.r.heroScale = HERO_SCALE_VS_GIANT; // v10.16 (1.6 bis) : l'équipe se place d'après le héros grandi
    this.r.groundLift = 0.8; // v9.11 (2) : boss et équipe plus bas, l'écran est rempli // v9.11 (2) : effets limités (render/vfx.js)
    this.allyBeat = 0.6;
    this.pebbleAt = 1;
    this.seen = 0;
    this.auraAt = 0;
    this.flashEnd = 0;
    this.clock = 0;
    this.noFlashUntil = 0;
    this.anim = null; // animation ponctuelle en cours : { name, t, then }
    this.hurtAt = -9;
    this.appear = 0;
    this.art = grandBoss(fight.bossId).art; // v9.7.1 (lot 7) : fiche du grand boss
    this.look = artLook(this.art); // v10.15 : repères propres à la planche (silhouette, ombre, projectile)
    preloadColossus(this.art);
    // Le boss du moteur n'est pas dessiné par le renderer : le Colosse prend sa place dans le même calque.
    const draw = this.r.drawEnemies.bind(this.r);
    this.r.drawEnemies = (ctx, world, dt) => {
      const boss = this.fight.boss;
      if (!boss) { draw(ctx, world, dt); return; }
      const all = world.enemies;
      world.enemies = all.filter((e) => e !== boss);
      draw(ctx, world, dt);
      world.enemies = all;
      drawTitanBack(this, ctx); drawAuroraBack(this, ctx); // v10.16 : ambiance des phases des Titans, effets derrière le boss
      this.drawColossus(ctx, boss, dt);
      drawTitanFront(this, ctx); drawAuroraFront(this, ctx); // v10.16 : silhouette propre au Titan
    };
    // v10.16 : poussée (jet d'eau, faille) et tour sur lui-même (siphon) appliqués au dessin du héros et de l'équipe.
    for (const [m, hero] of [['drawHero', true], ['drawCompanions', false], ['drawPet', false]]) {
      const f = this.r[m].bind(this.r);
      this.r[m] = (ctx, ...rest) => {
        const on = teamTransform(this, ctx, hero);
        // v10.16 (1.6 bis) : face à un grand boss, le héros est grandi ×1,4 (ancré à ses pieds) pour rester visible.
        const big = hero && HERO_SCALE_VS_GIANT !== 1;
        if (big) { const x = this.heroX(), y = this.r.groundY; ctx.save(); ctx.translate(x, y); ctx.scale(HERO_SCALE_VS_GIANT, HERO_SCALE_VS_GIANT); ctx.translate(-x, -y); }
        f(ctx, ...rest);
        if (big) ctx.restore();
        if (on) ctx.restore();
      };
    }
    // v9.3.0 : rocher en vol et faisceau des yeux dessinés par-dessus les personnages, dans le calque des effets.
    this.attacks = []; // { kind: 'boulder' | 'beam', ... }
    const effects = this.r.drawEffects.bind(this.r);
    this.r.drawEffects = (ctx, dt) => { effects(ctx, dt); this.drawAttacks(ctx, dt); drawTitanOver(this, ctx, dt); };
  }

  // Animation ponctuelle (attaque, phase…), puis retour au repos (ou à `then`).
  play(name, then = null) {
    if (this.r.focus) return; // « Réduire les animations » : poses fixes
    this.interrupt();
    if (this.attacks.some((x) => x.kind === 'charge')) { this.attacks = this.attacks.filter((x) => x.kind !== 'charge'); this.titanDx = 0; this.titanTilt = 0; this.titanDy = 0; } // v10.27.0 : charge coupée
    this.anim = { name: resolveAnim(this.art, name), t: 0, then }; // v10.15 : planche absente → la plus proche
  }

  // v9.3.0 : une attaque propre coupée avant son coup (chute du Colosse…) frappe quand même : dégâts affichés.
  interrupt() {
    const a = this.anim;
    if (a?.ev && !a.fired) { a.fired = true; this.heroHurt(a.ev, 0, 5); }
    this.attacks = this.attacks.filter((x) => x.kind !== 'beam');
  }

  get scale() { return (1.15 + 0.06 * this.fight.phase) * (this.art.scale ?? 1) * (this.art.unit ?? 1) * (this.titanGrow ?? 1); } // v10.24 : `unit` (planches de 256 px : 0,5) // v10.16 : titanGrow (Ronces : +10 %) // v10.15 : `art.scale` réduit un géant très large

  drawColossus(ctx, boss, dt) {
    if (this.r.feelStats) this.r.feelStats.frames++; // v10.16 : mesure (le grand boss n'a pas de flash blanc par coup)
    const r = this.r;
    this.appear = Math.min(1, this.appear + dt * 1.5);
    const phase3 = this.fight.phase >= (this.art.phase3At ?? 3);
    if (!this.rageLoaded && this.fight.phase >= Math.max(1, (this.art.phase3At ?? 3) - 1)) { this.rageLoaded = true; preloadColossus(this.art, true); } // v10.28.0 A
    let name = resolveAnim(this.art, phase3 ? 'idle3' : 'idle');
    let i = 0;
    if (this.anim) {
      const a = this.art.anims[this.anim.name];
      this.anim.t += dt;
      const k = animFrameAt(a, this.anim.t);
      if (k < 0) {
        const then = this.anim.then;
        this.interrupt();
        this.anim = then ? { name: resolveAnim(this.art, then), t: 0, then: null } : null;
      } else { name = this.anim.name; i = a.reverse ? a.n - 1 - k : k; }
    }
    let breathe = 0;
    if (!this.anim || name === 'idle' || name === 'idle3') { // repos
      const a = this.art.anims[name];
      // v9.11 (2) : repos à 11 images/s au moins, avec une respiration (le corps monte et descend doucement).
      i = r.focus ? 0 : Math.floor(r.time * Math.max(11, a.fps)) % a.n;
      breathe = r.focus ? 0 : Math.sin(r.time * 2.2) * 1.6;
    }
    let a = this.art.anims[name];
    let im = sheet(this.art, a.src ?? name);
    // v10.28.0 A : planche de colère pas encore décodée (chargée à la 2e phase) : la forme normale le temps d'une image.
    if (!im && isRageAnim(name) && this.art.anims[ANIM_FALLBACK[name]]) { const b = this.art.anims[ANIM_FALLBACK[name]]; const im2 = sheet(this.art, b.src ?? ANIM_FALLBACK[name]); if (im2) { a = b; im = im2; i %= b.n; } }
    let k = this.scale;
    let x = Math.round(r.wx(boss.x) + 14 + (this.titanDx ?? 0) - ((this.phone ? this.art.dxPhone : this.art.dx) ?? 0) * k - this.art.frame * k / 2); // v10.15 : `dx` (px de l'image) ramène un géant large vers la gauche (PC) ; sur téléphone, la scène est plus large (410 px logiques) : `dxPhone`, 0 par défaut
    // v10.15 : un géant à grande planche ne dépasse jamais du cadre à droite. v10.18 (4.2) : tous les grands boss (le
    // Colosse, l'Ombre et les 7 Titans aussi), d'après la largeur réelle du corps, avec 8 px d'écran de marge.
    if (this.art.exactSheets) { const [bx, , bw] = this.look.box; const shift = Number.isFinite(r.fixedShift) ? Math.round(r.fixedShift) : Math.round(r.viewShift ?? 0); x = Math.min(x, Math.floor(r.width - shift - 2 - (bx + bw) * k)); } // géants (bien cadrés) : inchangés
    else {
      const shift = Number.isFinite(r.fixedShift) ? Math.round(r.fixedShift) : Math.round(r.viewShift ?? 0); // le calque est décalé de `shift`
      const cw = r.ctx?.canvas?.getBoundingClientRect?.().width; // largeur affichée (le canvas peut être mis à l'échelle en CSS)
      const screen = cw > 0 && r.width > 0 ? cw / r.width : 1;
      // Le corps peut venir jusqu'au héros, comme les 8 géants (bien cadrés), mais pas au-delà de son centre moins 12 px.
      const minLeft = this.heroX() - 12;
      ({ x, k } = fitGiant({ x, k, box: this.look.box, sceneRight: r.width - shift, minLeft, screen }));
      // v10.22 (3.3) : boss du Festival des Aurores sur téléphone : ancré au bord droit, jamais sur le héros (il est
      // réduit autant qu'il le faut, sans plancher : le héros reste toujours visible).
      if (this.art.colossal && this.art.head) ({ x, k } = fitColossal({ k, box: this.look.box, head: this.art.head, sceneRight: r.width - shift, sceneLeft: -shift, heroRight: this.heroX() + PHONE_HERO_CLEAR, groundY: r.groundY, foot: this.art.foot, phone: this.phone, top: this.phone ? 6 : 26, crest: this.art.crest }));
      else if (this.art.festival && this.phone) ({ x, k } = fitFestival({ k, box: this.look.box, sceneRight: r.width - shift, heroRight: this.heroX() + PHONE_HERO_CLEAR, screen }));
      if (this.art.colossal && this.titanDx) x += Math.round(this.titanDx); // v10.27.0 : charge (Corne de cristal) : le cadrage colossal remplaçait x
    }
    const w = this.art.frame * k;
    const cx = x + w / 2;
    const y = Math.round(r.groundY + 1 - this.art.foot * k + breathe + (r.focus ? 0 : (this.titanDy ?? 0))); // v10.27.0 : `titanDy` (charge : il s'enfonce)
    // Ombre au sol, puis le Colosse (pieds sur la ligne du sol).
    ctx.save();
    ctx.globalAlpha = 0.35 * this.appear;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx, r.groundY + 1, this.look.shadow * k, 6 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = this.appear * (this.titanAlpha ?? 1); // v10.16 : Pas du néant (il disparaît en fumée)
    if (this.art.filter) ctx.filter = this.art.filter; // teinte d'une fiche (boss d'essai)
    // v10.27.0 (C) : inclinaison (`titanTilt`, rad : > 0 = la tête plonge vers l'avant) autour d'un pivot au sol
    // (`art.marks.pivot`, px de l'image) ; ce qui passerait sous le sol est coupé (il plonge dans la banquise).
    const tilt = r.focus ? 0 : (this.titanTilt ?? 0);
    const pv = tilt ? [x + (this.art.marks?.pivot?.[0] ?? this.art.frame * 0.8) * k, y + (this.art.marks?.pivot?.[1] ?? this.art.foot) * k] : null;
    if (tilt) {
      ctx.beginPath(); ctx.rect(-4 * r.width, -4 * r.height, 9 * r.width, r.groundY + 2 + 4 * r.height); ctx.clip();
      ctx.translate(pv[0], pv[1]); ctx.rotate(-tilt); ctx.translate(-pv[0], -pv[1]);
    }
    if (im) ctx.drawImage(im, i * this.art.frame, 0, this.art.frame, this.art.frame, x, y, w, w);
    ctx.filter = 'none';
    ctx.restore();
    // v9.3.0 : image dessinée (pour caler le rocher et le faisceau sur la main et les yeux), déclencheurs des attaques.
    this.drawn = { name, i, x, y, k, tilt, pv };
    // v9.11 (2) : au repos, les yeux luisent et des cailloux tombent des épaules.
    if (!r.focus && (name === 'idle' || name === 'idle3')) {
      const eye = this.art.eyes?.beam?.[0];
      if (eye) {
        const glow = 0.35 + 0.25 * Math.sin(r.time * 3.1);
        const col = this.art.beamColors.beam[0];
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const [ex, ey] of [[eye[0], eye[1]], [eye[2], eye[3]]]) {
          const px = x + (ex + 0.5) * k, py = y + (ey + 0.5) * k;
          const g = ctx.createRadialGradient(px, py, 0, px, py, 5 * k);
          g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = glow; ctx.fillStyle = g; ctx.fillRect(px - 6 * k, py - 6 * k, 12 * k, 12 * k);
        }
        ctx.restore();
      }
      this.pebbleAt -= dt;
      if (this.pebbleAt <= 0 && this.look.debris) { // v10.15 : couleur et points de chute propres au boss
        this.pebbleAt = 0.7 + Math.random() * 0.9;
        const [sx, sy] = this.look.debrisAt[Math.floor(Math.random() * this.look.debrisAt.length)];
        r.effects.push({ kind: 'particle', x: x + sx * k, y: y + sy * k, vx: (Math.random() - 0.5) * 8, vy: 4, life: 0.9, max: 0.9, color: this.look.debris, size: 2, gravity: 160 });
      }
    }
    if (this.anim?.ev && this.anim.name === name) this.attackStep(name, i);
    // Repères pour les effets du renderer (coups, projectiles, chiffres) : la silhouette visible du Colosse.
    const fx = r.enemyFxFor(boss.id);
    const [bx, by, bw, bh] = this.look.box;
    Object.assign(fx, { sx: x + bx * k, sy: y + by * k, sw: bw * k, sh: bh * k, seen: r.time, edge: x + (bx + 10) * k, landed: true, appear: 1, hit: 0 });
  }

  // v9.3.0 : pixel (px, py) de l'image source du Colosse → écran (d'après la dernière image dessinée).
  at(px, py) {
    const d = this.drawn;
    if (!d) return [0, 0];
    const sx = d.x + px * d.k, sy = d.y + py * d.k;
    if (!d.tilt) return [sx, sy];
    // v10.27.0 : planche inclinée (rotation de −tilt autour du pivot)
    const c = Math.cos(-d.tilt), s = Math.sin(-d.tilt), dx = sx - d.pv[0], dy = sy - d.pv[1];
    return [d.pv[0] + dx * c - dy * s, d.pv[1] + dx * s + dy * c];
  }

  // Yeux sur l'image dessinée (animations du rayon seulement).
  eyes() {
    const d = this.drawn;
    const e = d && this.art.eyes?.[d.name]?.[d.i];
    return e ? [this.at(e[0] + 0.5, e[1] + 0.5), this.at(e[2] + 0.5, e[3] + 0.5)] : null;
  }

  heroX() { return BALANCE.world.heroX * WORLD_SCALE; }

  // Dégâts d'une attaque reçus par le héros (chiffre, choc, secousse).
  heroHurt(ev, delay = 0, shake = 6) {
    const r = this.r;
    const heroX = this.heroX();
    r.later(delay, () => {
      r.hero.hurt = 0.3;
      r.teamHurt = r.time + 0.3; // v9.11 (2) : l'équipe tremble
      // v10.16 : sur téléphone, choc plus petit et posé devant le héros (il ne le cache plus).
      vfx(r, 'hit_blunt', heroX + (r.tall ? 16 : 8), r.groundY - 20, { size: r.tall ? 0.8 : 1.3, flip: true, alpha: r.tall ? 0.75 : 1 });
      r.addText(formatNumber(Math.round(ev.damage)), heroX - 4, r.groundY - 54, '#ff5a5a', '#ffd0d0', true);
      r.shake = Math.max(r.shake, shake);
    });
  }

  // Images clés des attaques propres : le rocher quitte la main, le faisceau s'allume.
  // v10.27.0 (C) : `art.throwAs` règle ce que fait la planche `throw` : 'boulder' (défaut : le rocher du Colosse et
  // le projectile propre des géants), 'charge' (Narvalorn : il charge corne en avant, puis recule), 'none' (l'effet
  // est dessiné ailleurs : render/event-boss-skills.js).
  attackStep(name, i) {
    const a = this.art.anims[name];
    const an = this.anim;
    const throwAs = this.art.throwAs ?? 'boulder';
    if (a.release !== undefined && throwAs === 'none') return;
    if (a.release !== undefined && throwAs === 'charge') {
      if (i >= CHARGE_FROM && !an.charging) { an.charging = true; this.attacks.push(this.chargePlan(an.ev, a, an.t)); }
      return;
    }
    if (a.release !== undefined && i >= a.release && !an.fired) {
      an.fired = true;
      const [hx, hy] = this.at(...(this.art.hands?.[name] ?? this.art.hands?.throw ?? [16, 34]));
      const tx = this.heroX() - 14;
      this.r.teamBrace = this.r.time + 0.9; // v9.11 (2) : l'équipe se protège du rocher
      this.attacks.push({ kind: 'boulder', ev: an.ev, x0: hx, y0: hy, x1: tx, y1: this.r.groundY - 6, t: 0, dur: 0.62, arc: 70 + Math.max(0, hy - this.r.groundY + 90) * 0.2, fire: name === 'throw3' });
    }
    if (a.fire && i >= a.fire[0] && !an.fired) {
      an.fired = true;
      const end = a.durs.slice(0, a.fire[1] + 1).reduce((x, y) => x + y, 0);
      this.attacks.push({ kind: 'beam', ev: an.ev, name, t: 0, dur: end - an.t, hit: false, puff: 0, burn: 0 });
      this.r.shake = Math.max(this.r.shake, 3);
    }
  }

  drawAttacks(ctx, dt) {
    const r = this.r;
    const d = this.drawn;
    // Charge lumineuse dans les yeux (avant le faisceau) : lueur posée sur chaque œil, image par image.
    const ca = d && this.art.anims[d.name]?.charge;
    if (ca && !this.anim?.quiet && this.anim?.name === d.name && d.i >= ca[0] - 1 && d.i <= ca[1] + 1) {
      const e = this.eyes();
      const p = Math.min(1, Math.max(0.2, (this.anim.t - 0.2) / 0.5));
      const fi = Math.floor(r.time * 14) % 8;
      for (const [ex, ey] of e) drawVfxFrame(ctx, 'wb_eye_charge', fi, ex, ey, { size: 0.5 + p * 0.9, tint: d.name === 'beam3' ? '#ff8a2a' : null, alpha: 0.9 });
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [ex, ey] of e) {
        const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 6 + p * 8);
        const bc = this.art.beamColors[d.name] ?? this.art.beamColors.beam;
        g.addColorStop(0, bc[2]);
        g.addColorStop(0.4, bc[0]);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.5 + 0.4 * p;
        ctx.fillRect(ex - 16, ey - 16, 32, 32);
      }
      ctx.restore();
    }
    for (const at of this.attacks) {
      at.t += dt;
      if (at.kind === 'boulder') this.drawBoulder(ctx, at);
      else if (at.kind === 'charge') this.drawCharge(at);
      else this.drawBeam(ctx, at, dt);
    }
    this.attacks = this.attacks.filter((at) => at.t < at.dur);
  }

  // v10.27.0 (C) : charge (Corne de cristal). Calculée à l'image CHARGE_FROM de `throw` : l'inclinaison qui amène la
  // pointe de la corne (`art.marks.horn`) à hauteur de poitrine du héros, et le pas en avant qui la pose sur lui.
  // Déroulé : recul (élan) → charge, tête plongeante → contact à l'image `release` (éclats de cristal, secousse, coup)
  // → il recule à sa place.
  chargePlan(ev, a, t0) {
    const d = this.drawn, r = this.r, G = r.groundY, hx = this.heroX();
    const horn = this.art.marks?.horn ?? this.art.hands?.throw ?? [16, 22];
    const pvp = this.art.marks?.pivot ?? [this.art.frame * 0.8, this.art.foot];
    const tip = [d.x + horn[0] * d.k, d.y + horn[1] * d.k], pv = [d.x + pvp[0] * d.k, d.y + pvp[1] * d.k];
    const dx = tip[0] - pv[0], dy = tip[1] - pv[1];
    const want = G - CHARGE_TIP_HEIGHT; // hauteur de la tête du héros grandi : la corne arrive en biais, au-dessus de lui (visible)
    let tilt = 0, best = Infinity;
    for (let th = 0; th <= CHARGE_MAX_TILT + 1e-9; th += 0.01) { // rotation de −th : y = pv.y + dx·sin(−th) + dy·cos(th)
      const yy = pv[1] - dx * Math.sin(th) + dy * Math.cos(th);
      if (Math.abs(yy - want) < best) { best = Math.abs(yy - want); tilt = th; }
    }
    const rot = ([px, py]) => { const ex = d.x + px * d.k - pv[0], ey = d.y + py * d.k - pv[1]; return [pv[0] + ex * Math.cos(tilt) + ey * Math.sin(tilt), pv[1] - ex * Math.sin(tilt) + ey * Math.cos(tilt)]; };
    const t1 = rot(horn), b1 = rot(this.art.marks?.hornBase ?? horn);
    const lunge = Math.max(-CHARGE_MAX_LUNGE, Math.min(0, hx + 16 - t1[0])); // pointe sur l'avant du héros
    // La corne, presque à l'horizontale, passerait au-dessus du casque : il s'enfonce d'autant dans la banquise
    // (ce qui passe sous le sol est coupé) pour qu'elle frappe le héros à hauteur de poitrine.
    const xh = hx - lunge;
    const yh = b1[0] === t1[0] ? t1[1] : t1[1] + (b1[1] - t1[1]) * Math.max(0, Math.min(1, (xh - t1[0]) / (b1[0] - t1[0])));
    const sink = Math.max(0, Math.min(CHARGE_MAX_SINK, G - CHARGE_HIT_HEIGHT - yh));
    const hitAt = Math.max(0.3, a.durs.slice(0, a.release).reduce((x, y) => x + y, 0) - t0);
    return { kind: 'charge', ev, t: 0, hitAt, dur: hitAt + 0.62, tilt, lunge, sink, hit: false };
  }
  drawCharge(at) {
    const r = this.r;
    const u = at.t;
    const BACK = 0.16; // élan
    let k; // 0 = place, 1 = contact ; < 0 : recul d'élan
    if (u < BACK) k = -0.06 * Math.sin((Math.PI * u) / BACK);
    else if (u < at.hitAt) { const v = (u - BACK) / (at.hitAt - BACK); k = v * v * v; } // il accélère
    else if (u < at.hitAt + 0.1) k = 1;
    else k = 1 - ease3(Math.min(1, (u - at.hitAt - 0.1) / (at.dur - at.hitAt - 0.1)));
    this.titanDx = at.lunge * k;
    this.titanDy = at.sink * Math.max(0, k);
    this.titanTilt = k < 0 ? -0.04 * Math.sin((Math.PI * u) / BACK) : at.tilt * k;
    if (!r.focus && u > BACK && u < at.hitAt && Math.random() < 0.7) { // éclats de givre qui filent derrière la corne
      const [x, y] = this.at(...(this.art.marks?.horn ?? [16, 22]));
      r.burst(x + 6, y, '#d8f2ff', 1, 30);
    }
    if (!at.hit && u >= at.hitAt) {
      at.hit = true;
      if (this.anim) this.anim.fired = true;
      const [x, y] = this.at(...(this.art.marks?.horn ?? [16, 22]));
      crystalBurst(this, this.heroX() + 10, Math.max(y, r.groundY - CHARGE_HIT_HEIGHT)); // éclats sur le héros, là où la corne le touche
      if (x < this.heroX() - 14) crystalBurst(this, x, y, true); // et un peu à la pointe
      if (!r.calm) r.shake = Math.max(r.shake, 10);
      r.hitstop = Math.max(r.hitstop ?? 0, 0.07);
      this.heroHurt(at.ev, 0, r.calm ? 0 : 9);
    }
    if (u + 1 / 60 >= at.dur) { this.titanDx = 0; this.titanTilt = 0; this.titanDy = 0; }
  }

  // Rocher en arc : il tourne, son ombre grandit au sol ; à l'arrivée, impact, débris, poussière, secousse.
  drawBoulder(ctx, at) {
    const r = this.r;
    const u = Math.min(1, at.t / at.dur);
    const x = at.x0 + (at.x1 - at.x0) * u;
    const y = at.y0 + (at.y1 - at.y0) * u * u - at.arc * Math.sin(Math.PI * u) * (1 - 0.35 * u);
    ctx.save();
    ctx.globalAlpha = 0.15 + 0.35 * u;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(at.x1, r.groundY + 1, 6 + 12 * u, 2 + 2 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const pj = this.look.projectile; // v10.15 : projectile propre au boss (rocher, bulle d'acide, glaçon…)
    drawVfxFrame(ctx, pj.vfx, Math.floor(at.t * 16) % 6, x, y, { size: pj.size, tint: at.fire ? pj.tint3 : pj.tint, rot: at.t * -pj.spin });
    if (at.fire && Math.random() < 0.6) r.burst(x, y, pj.tint3 ?? '#ff8a3d', 1, 12);
    if (u >= 1 && !at.landed) {
      at.landed = true;
      at.dur = at.t; // le rocher disparaît : il s'est brisé
      const G = r.groundY;
      vfx(r, 'wb_rock_impact', at.x1, G - 4, { size: 1.6 });
      vfx(r, 'wb_rock_dust', at.x1, G - 6, { size: 1.5, delay: 0.08 });
      vfx(r, 'mut_stomp', at.x1, G, { size: 1.5 });
      vfx(r, 'dust_land', at.x1 - 30, G, { size: 1.4, delay: 0.1 });
      vfx(r, 'dust_land', at.x1 + 30, G, { size: 1.4, delay: 0.1, flip: true });
      r.burst(at.x1, G - 8, pj.dust[0], 22, 90);
      r.burst(at.x1, G - 8, pj.dust[1], 14, 70);
      if (at.fire) r.burst(at.x1, G - 10, '#ff7a2a', 16, 80);
      r.effects.push({ kind: 'flash', life: 0.12, max: 0.12, color: '#ffffff' });
      r.hitstop = Math.max(r.hitstop ?? 0, 0.06);
      r.shake = Math.max(r.shake, 8);
      this.heroHurt(at.ev, 0.02, 8);
    }
  }

  // Faisceau des yeux : un seul rayon parti du milieu des yeux (v9.7.1), qui touche le sol et balaient l'équipe,
  // d'au-devant du héros jusque derrière le dernier compagnon ; brûlure au sol, éclats, secousse continue.
  drawBeam(ctx, at, dt) {
    const r = this.r;
    const e = this.eyes();
    if (!e || this.anim?.name !== at.name) { at.dur = 0; return; }
    const u = Math.min(1, at.t / at.dur);
    const heroX = this.heroX();
    const from = heroX + 70;
    const to = heroX - 70;
    const tx = from + (to - from) * u;
    const ty = r.groundY - 2;
    const [c0, c1, c2] = this.art.beamColors[at.name] ?? this.art.beamColors.beam;
    const fade = Math.min(1, at.t * 10, (at.dur - at.t) * 8);
    const wob = 1 + 0.25 * Math.sin(r.time * 60);
    const mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const [w, c, al] of [[11, c0, 0.28], [6, c1, 0.6], [2.2, c2, 1]]) {
      ctx.strokeStyle = c;
      ctx.globalAlpha = al * fade;
      ctx.lineWidth = w * wob;
      ctx.beginPath();
      // v9.7.1 (lot D) : un seul faisceau, parti du milieu des deux yeux (avant : un trait par œil, deux rayons visibles).
      ctx.moveTo(mx, my); ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    // Éclat sur les yeux.
    for (const [ex, ey] of e) {
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 9);
      g.addColorStop(0, c2); g.addColorStop(0.5, c0); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.globalAlpha = fade; ctx.fillRect(ex - 10, ey - 10, 20, 20);
    }
    ctx.restore();
    at.puff -= dt;
    at.burn -= dt;
    if (at.puff <= 0) {
      at.puff = 0.1;
      // v10.16 : le nuage blanc d'impact du souffle ne passe plus sur le héros (il cachait le héros sur téléphone) :
      // aucun nuage à moins de 22 px de lui, plus petit et plus léger sur téléphone.
      if (Math.abs(tx - heroX) > 22) vfx(r, 'wb_beam_flash', tx, ty - 4, { size: r.tall ? 0.7 : 1.1, alpha: r.tall ? 0.4 : 1, tint: at.name === 'beam3' ? '#ff7a2a' : null });
      r.burst(tx, ty - 3, c1, r.tall ? 3 : 5, 55);
    }
    if (at.burn <= 0) {
      at.burn = 0.14;
      vfx(r, 'wb_beam_burn', tx, ty + 2, { size: 0.9, tint: at.name === 'beam3' ? '#ff6a1a' : null });
    }
    r.shake = Math.max(r.shake, 2.5);
    if (!at.hit && tx <= heroX + 6) {
      at.hit = true;
      this.heroHurt(at.ev, 0, 6);
      r.effects.push({ kind: 'flash', life: 0.1, max: 0.1, color: c1 });
    }
  }

  resize(w, h) { this.r.resize(w, h); }

  // Position à l'écran du boss (pixels logiques de la scène), d'après sa dernière image dessinée.
  bossBox() {
    const b = this.fight.boss;
    const fx = b && this.r.enemyFx.get(b.id);
    if (!fx?.sw) return null;
    return { x: fx.sx + fx.sw / 2, y: fx.sy + fx.sh * 0.45, top: fx.sy, w: fx.sw, h: fx.sh, foot: this.r.groundY };
  }

  // Un pas d'affichage : événements du moteur → renderer ; événements du World Boss → effets ; puis dessin.
  frame(dt) {
    const { fight, r } = this;
    const world = fight.world;
    const boss = fight.boss;
    this.clock += dt;
    // Le boss géant déborde vers la gauche de son point d'appui : à l'écran il se tient un peu plus loin (le moteur,
    // lui, garde sa vraie position ; les événements qui le visent sont décalés d'autant).
    const off = boss ? BOSS_OFFSET : 0;
    if (boss) { boss.x += off; boss.prevX = (boss.prevX ?? boss.x) + off; }
    for (const e of world.events) {
      if (off && e.enemyId === boss.id && e.x !== undefined) e.x += off;
      if (off && e.targets) for (const t of e.targets) if (t.id === boss.id) t.x += off;
      r.handleEvent(e, world);
      if (boss && !this.anim) {
        if (e.type === 'enemyWindup' && e.enemyId === boss.id) this.play(this.fight.phase >= (this.art.phase3At ?? 3) ? 'attack3' : 'attack');
        else if (e.type === 'heroAttack' && e.crit && e.enemyId === boss.id && this.clock - this.hurtAt > 2.5) { this.hurtAt = this.clock; this.play(this.fight.phase >= (this.art.phase3At ?? 3) ? 'hurt3' : 'hurt'); }
      }
    }
    world.events.length = 0;
    // v9.11 (2) : l'équipe frappe à tour de rôle (un pas en avant, coup, retour) au lieu de rester figée.
    this.allyBeat -= dt * (world.time < (world.slowUntil ?? -1) ? 0.5 : 1); // v10.27.0 : Chant des profondeurs (équipe ralentie)
    const stunned = world.time < (world.stunUntil ?? -1); // v10.24.1 : Rugissement d'Ignarok (l'équipe ne bouge plus)
    if (boss && this.allyBeat <= 0 && !r.focus && !stunned) {
      const team = (fight.state.companions?.equipped ?? []).map((id) => COMPANIONS.find((c) => c.id === id)).filter((c) => c?.kind === 'ally');
      if (team.length) {
        const c = team[(this.allyTurn = ((this.allyTurn ?? -1) + 1) % team.length)];
        if (!r.allyAnims?.get(c.id)) r.allyGesture(c, world, BALANCE.world.heroX * WORLD_SCALE);
      }
      this.allyBeat = 0.55 + Math.random() * 0.3;
    }
    while (this.seen < fight.out.length) this.special(fight.out[this.seen++]);
    this.diveFrame(dt);
    this.aura(dt);
    // Barre du boss dans la scène : PV virtuels de la barre en cours (le moteur, lui, le garde immortel).
    const keep = boss ? [boss.hp, boss.maxHp] : null;
    if (boss) { boss.maxHp = 1000; boss.hp = Math.max(1, 1000 * fight.progress().frac); }
    r.render(fight.state, world, dt);
    if (boss) { [boss.hp, boss.maxHp] = keep; boss.x -= off; boss.prevX -= off; }
  }

  // Quelques images sans combat (fin de tentative, image fixe) : les effets retombent, le boss respire.
  settle(n = 30) {
    for (let i = 0; i < n; i++) this.frame(1 / 60);
  }

  // v10.24.1 : Plongée de Narvalorn : il s'efface sous la glace tant qu'elle dure (remous au sol), puis réapparaît.
  diveFrame(dt) {
    const fight = this.fight;
    if (!fight.dive && this.diveAlpha === undefined) return;
    const to = fight.dive ? 0 : 1;
    this.diveAlpha = (this.diveAlpha ?? 1) + (to - (this.diveAlpha ?? 1)) * Math.min(1, dt * 10);
    this.titanAlpha = this.diveAlpha;
    if (!fight.dive && this.diveAlpha > 0.98) { this.titanAlpha = 1; this.diveAlpha = undefined; return; }
    if (fight.dive && !this.r.focus) {
      this.rippleAt = (this.rippleAt ?? 0) - dt;
      if (this.rippleAt <= 0) {
        this.rippleAt = 0.18;
        const box = this.bossBox();
        const x = (box?.x ?? this.r.width * 0.7) - (box?.w ?? 120) * (0.4 - Math.random() * 0.8);
        this.r.burst(x, this.r.groundY - 2, this.art.beamColors?.beam?.[1] ?? '#d8f2ff', 4, 40);
      }
    }
  }

  // v10.24.1 : équipe étourdie (Rugissement d'Ignarok) : étoiles au-dessus du héros et de chaque compagnon.
  stunTeam(seconds) {
    const r = this.r;
    const heroX = this.heroX();
    const xs = [heroX, ...[...(r.layout?.slots.values() ?? [])].map((sl) => sl.cx)];
    // (vfx() espace un même effet de 0,25 s contre un grand boss : une étoile par personnage, toutes en même temps)
    for (const x of xs) { if (r.vfxLast) delete r.vfxLast.stun_stars; vfx(r, 'stun_stars', x, r.groundY - 44, { life: seconds, loop: true, top: true, size: r.tall ? 1.5 : 2 }); }
    r.addText('Étourdis !', heroX - 30, r.groundY - 74, '#ffe14a', '#fff6c8', true);
    r.teamHurt = r.time + 0.3;
  }

  aura(dt) {
    const box = this.bossBox();
    const phase = this.fight.phase;
    if (!box || phase === 0) return;
    this.auraAt -= dt;
    if (this.auraAt > 0) return;
    this.auraAt = this.r.focus ? 2.5 : 1.1 - phase * 0.2;
    const color = PHASE_COLORS[phase];
    vfx(this.r, phase >= 3 ? 'boss_rage' : 'buff_aura', box.x, box.foot, { tint: color, size: 1.4 + phase * 0.35, alpha: 0.55 });
    if (phase >= 2) this.r.burst(box.x, box.top + box.h * 0.3, color, 4 + phase * 2, 40);
  }

  // v10.16 : image du boss affichée (doubles des Reflets du Titan de la Lune).
  frameImage() {
    const d = this.drawn;
    const a = d && this.art.anims[d.name];
    const im = a && sheet(this.art, a.src ?? d.name);
    return im ? { im, i: d.i, frame: this.art.frame, x: d.x, y: d.y, w: this.art.frame * d.k } : null;
  }

  // Attaques spéciales des phases et Éveil.
  special(ev) {
    const r = this.r;
    const box = this.bossBox() ?? { x: r.width * 0.7, y: r.groundY - 50, top: r.groundY - 100, w: 80, h: 100, foot: r.groundY };
    // v10.16 : compétence propre d'un Titan (render/titan-skills.js) ; « Réduire les animations » : seulement le coup reçu.
    // v10.24 : Prière de Sylvamante (charge) : coup déjà joué par la planche `beam` ; interrompue, le boss recule.
    if (ev.type === 'chargeHit') { if (!r.focus && EVENT_SKILL_HITS[ev.id]) EVENT_SKILL_HITS[ev.id](this, ev, false); else if (EVENT_SKILL_HITS[ev.id]) this.heroHurt(ev, 0, 0); return; } // v10.27.0 : le coup de la Prière tombe ici
    // v10.24.1 : Narvalorn jaillit de sous la glace : gerbe d'eau et de glace, coup de la Plongée sur le héros.
    if (ev.type === 'diveHit') {
      const heroX = BALANCE.world.heroX * WORLD_SCALE;
      if (!r.focus) {
        this.play('attack3');
        vfx(r, 'hit_ice', heroX + 30, r.groundY - 10, { size: 1.8 });
        r.burst(box.x, r.groundY - 6, '#d8f2ff', 30, 110);
        r.burst(heroX + 20, r.groundY - 6, '#7ec8ff', 20, 90);
        r.effects.push({ kind: 'flash', life: 0.12, max: 0.12, color: '#d8f2ff' });
        r.addText('Il jaillit !', box.x, box.top + 20, '#7ec8ff', '#e8f6ff', true);
      }
      this.heroHurt(ev, 0.1, 8);
      return;
    }
    if (ev.type === 'interrupted') {
      if (!r.focus) this.play(this.fight.phase >= (this.art.phase3At ?? 3) ? 'hurt3' : 'hurt');
      if (!r.focus && EVENT_SKILL_HITS[ev.id]) EVENT_SKILL_HITS[ev.id](this, ev, true); // v10.27.0 : la lumière vole en éclats
      r.addText('Interrompu !', box.x, box.top + 20, '#9be36d', '#eaffd8', true);
      return;
    }
    const own = ev.type !== 'awaken' && (TITAN_SKILLS[ev.id] ?? AURORA_SKILLS[ev.id] ?? EVENT_SKILLS[ev.id]); // v10.22 : boss du Festival ; v10.27.0 : World Boss du mois
    if (own) { if (r.focus) this.heroHurt(ev, 0.3, 0); else own(this, ev, box); return; }
    const heroX = BALANCE.world.heroX * WORLD_SCALE;
    const hurt = (delay) => r.later(delay, () => {
      r.hero.hurt = 0.3;
      vfx(r, 'hit_blunt', heroX + 8, r.groundY - 20, { size: 1.3, flip: true });
      r.addText(formatNumber(Math.round(ev.damage)), heroX - 4, r.groundY - 54, '#ff5a5a', '#ffd0d0', true);
      r.shake = Math.max(r.shake, 5);
    });
    const color = PHASE_COLORS[ev.phase ?? 3];
    if (ev.type === 'ability' && ev.stun) this.stunTeam(ev.stun);
    if (ev.type === 'ability') {
      // v9.3.0 : jet de pierre / rayon des yeux. Animations réduites : seulement le coup reçu.
      if (r.focus) { this.heroHurt(ev, 0.3, 0); return; }
      const p3 = this.fight.phase >= (this.art.phase3At ?? 3);
      const own = this.art.abilityAnim?.[ev.id]; // v10.24 : World Boss du mois (1re attaque = attack, 2e = throw, 3e = beam)
      if (own === 'attack') { this.play(p3 ? 'attack3' : 'attack'); this.heroHurt(ev, 0.45, 6); return; }
      this.play((own ? own === 'throw' : ev.id === 'boulder') ? (p3 ? 'throw3' : 'throw') : (p3 ? 'beam3' : 'beam'));
      this.anim.ev = ev;
      if (ev.id === 'eyebeam') vfx(r, 'boss_rage', box.x, box.foot, { size: 1.6, tint: p3 ? '#ff7a2a' : (this.art.beamColors?.beam?.[0] ?? '#5ff6ff'), alpha: 0.6 });
      return;
    }
    if (ev.type === 'awaken') {
      this.play('death', 'rise'); // chute du Colosse, puis il se relève
      vfx(r, 'boss_explode', box.x, box.y, { size: 2.2 });
      r.later(0.5, () => vfx(r, 'boss_appear', box.x, box.foot + 2, { size: 2 }));
      r.effects.push({ kind: 'beam', x: Math.round(box.x), color: '#ffd23f', life: 1.2, max: 1.2, wide: true });
      r.burst(box.x, box.y, '#ffd23f', 30, 80);
      r.shake = Math.max(r.shake, 6);
      return;
    }
    vfx(r, 'boss_rage', box.x, box.foot, { size: 2.4, tint: color });
    r.burst(box.x, box.top + 10, color, 24, 70);
    const phaseAnim = this.art.phaseAnim?.[ev.id]; // v10.24 : 66 % = transform, 33 % = forme de colère (*3)
    if (ev.dive) {
      // v10.24.1 : Plongée : il s'enfonce sous la glace (le coup viendra quand il jaillit : diveHit).
      if (!r.focus) { vfx(r, 'boss_appear', box.x, box.foot + 2, { size: 2, tint: '#7ec8ff' }); r.burst(box.x, r.groundY - 4, '#d8f2ff', 26, 90); }
      r.addText('Sous la glace !', box.x, box.top + 20, '#7ec8ff', '#e8f6ff', true);
    } else if (phaseAnim) {
      this.play(phaseAnim);
      r.later(0.4, () => r.effects.push({ kind: 'beam', x: heroX, color, life: 0.9, max: 0.9, wide: true }));
      hurt(1.0);
    } else if (ev.id === 'quake') {
      // Séisme : le Colosse frappe le sol des deux poings, l'onde court jusqu'au héros.
      this.play('quake');
      for (let i = 0; i < 5; i++) {
        const x = box.x - (box.x - heroX) * (i / 4);
        r.later(0.15 + i * 0.09, () => { vfx(r, 'mut_stomp', x, r.groundY, { size: 1.6 }); vfx(r, 'dust_land', x, r.groundY, { size: 1.5 }); });
      }
      hurt(0.6);
    } else if (ev.id === 'meteors') {
      // Pluie de braises : il lève les bras, les runes s'embrasent, les météores tombent sur toute l'équipe.
      this.play('embers');
      for (let i = 0; i < 6; i++) r.later(0.5 + i * 0.12, () => vfx(r, 'sk_meteor', heroX - 40 + i * 22, r.groundY, { size: 1.2, tint: color }));
      hurt(1.1);
    } else {
      // Fureur : le Colosse se fissure et s'embrase (transformation), rugit, puis colonne de feu sur le héros.
      this.play('transform', 'fury');
      r.later(1.3, () => r.effects.push({ kind: 'beam', x: heroX, color: '#ff2a4a', life: 1, max: 1, wide: true }));
      r.later(1.4, () => vfx(r, 'sk_hellfire', heroX + 6, r.groundY, { size: 1.6 }));
      hurt(1.5);
    }
  }
}

export const worldBossSeconds = () => WORLD_BOSS.seconds;

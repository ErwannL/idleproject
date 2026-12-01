// v10.27.0 (partie C) : attaques et phases des 4 World Boss du mois (data/grand-bosses.js, EVENT_BOSSES) : Narvalorn
// (janvier), Ignarok (février), Sylvamante (mars), Nyxapode (avril). Chaque attaque a SON effet, dessiné en code dans le
// canvas en pixel art (blocs de 1 à 3 px de scène, jamais de dégradé flou), jamais le rocher générique (`wb_boulder`).
// Même modèle que les Titans (render/titan-skills.js, TITAN_KIT) : geste pris dans la planche, effet propre, coup reçu
// au bon instant (dégâts inchangés : seul l'affichage est ici). Registre { id → (scene, ev, box) }, lu par
// render/world-boss-scene.js. « Réduire les animations » : la scène ne passe pas ici (seulement le coup reçu).
// La Plongée de Narvalorn (33 %) reste dans world-boss-scene.js (diveFrame, diveHit) : elle n'a pas d'entrée ici.
// La Corne de cristal se joue dans la scène (`art.throwAs: 'charge'`, attackStep) : l'entrée ici lance la planche.
import { vfx } from './vfx.js';
import { TITAN_KIT } from './titan-skills.js';

const { add, ring, strike, tintFlash, gesture, screen, boxOf, heroX, backX, teamXs, rnd, clamp01, ease, TAU } = TITAN_KIT;

// ---------- briques pixel ----------
const P = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
// Sur téléphone, la scène (410 px logiques) est réduite ×0,24 : les petits éclats sont grossis d'autant.
const big = (scene) => (scene.phone ? 1.5 : 1);
const p3 = (scene) => scene.fight.phase >= (scene.art.phase3At ?? 3);
// Geste de la planche (forme de colère *3 après la 2e phase, quand la planche existe).
const move = (scene, name, then = null) => gesture(scene, ['attack', 'throw', 'beam', 'hurt'].includes(name) && p3(scene) ? `${name}3` : name, then);
// Repère de la planche (`art.marks`, px de l'image) → écran ; repli : centre du boss.
const mark = (scene, name, fb = null) => {
  const m = scene.art.marks?.[name] ?? fb;
  if (m && scene.drawn) return scene.at(m[0], m[1]);
  const b = boxOf(scene);
  return [b.x, b.y];
};
const shake = (r, v) => { if (!r.calm) r.shake = Math.max(r.shake, v); };

// Éclats carrés (pixels pleins), avec gravité ; ils s'arrêtent au sol.
function shards(scene, x, y, { n = 12, colors, speed = 70, up = 40, gravity = 260, life = 0.7, size = 2, delay = 0, dir = 0, spread = Math.PI, layer = 'over' }) {
  const G = scene.r.groundY;
  const s = Math.max(1, Math.round(size * big(scene)));
  const parts = Array.from({ length: n }, (_, i) => {
    const a = dir - spread / 2 + Math.random() * spread;
    const v = speed * (0.4 + Math.random() * 0.8);
    return { vx: -Math.cos(a) * v, vy: -Math.abs(Math.sin(a)) * v - up * Math.random(), c: colors[i % colors.length], s: s + (Math.random() < 0.3 ? 1 : 0) };
  });
  add(scene, { delay, dur: life, layer, draw: (ctx, u, f) => {
    const t = f.t;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - u) * 3);
    for (const p of parts) P(ctx, x + p.vx * t, Math.min(G - p.s, y + p.vy * t + 0.5 * gravity * t * t), p.s, p.s, p.c);
    ctx.restore();
  } });
}
// Arc de pixels (centre cx, cy ; rayons rx, ry ; angles a0..a1), points de `s` px.
function pixArc(ctx, cx, cy, rx, ry, a0, a1, s, c) {
  const n = Math.max(6, Math.round((Math.abs(a1 - a0) * Math.max(rx, ry)) / s));
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); P(ctx, cx + Math.cos(a) * rx - s / 2, cy + Math.sin(a) * ry - s / 2, s, s, c); }
}
// Trait de pixels (x0, y0) → (x1, y1), de `w` px.
function pixLine(ctx, x0, y0, x1, y1, w, c, upto = 1) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, w * 0.7)));
  for (let i = 0; i <= Math.round(n * upto); i++) P(ctx, x0 + (x1 - x0) * (i / n) - w / 2, y0 + (y1 - y0) * (i / n) - w / 2, w, w, c);
}
// Petit motif (lignes de caractères ; '.' vide), à l'échelle `s`.
function sprite(ctx, rows, pal, x, y, s = 1) {
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const c = pal[rows[j][i]]; if (c) P(ctx, x + i * s, y + j * s, s, s, c); }
}
// Glaçon (pointe en bas), dard (pointe en bas) : motifs pixel.
const ICICLE = ['.www.', 'wllbw', 'wllb.', '.llb.', '.lb..', '.lb..', '.l...', '.l...', '.w...'];
const ICICLE_PAL = { w: '#ffffff', l: '#bfe8ff', b: '#5fa8e8' };
const DART = ['.o.', 'kok', 'kok', 'kkk', 'kok', '.k.', '.k.', '.y.'];
const DART_PAL = { k: '#1a1222', o: '#ff6a3d', y: '#ffd27a' };
const NOTE = ['..bb', '..bw', '..b.', '..b.', 'bbb.', 'bbb.'];
const NOTE_PAL = { b: '#5fb8ff', w: '#ffffff' };

// ====================================================================================================================
// NARVALORN, la Baleine-Banquise (Eau)
// ====================================================================================================================
const FOAM = '#ffffff';
const SEA = ['#1d5fae', '#3d8fe0', '#8fd4ff'];

// Coup de queue : la queue s'abat (image 6 de la planche `attack`), gerbe d'eau au point d'impact, puis une VAGUE
// part de ce point et déferle sur l'équipe de droite à gauche ; elle touche le héros à son arrivée (écume, éclaboussures).
const TAIL_SLAM = 0.37; // image 6 à 16 i/s
export const WAVE_SPEED = 210; // px de scène par seconde
function narvTail(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX();
  move(scene, 'attack');
  const [ix] = mark(scene, 'tail', [30, 236]);
  const x0 = Math.max(ix, hx + 40);
  const x1 = backX(scene) - 40;
  const dur = (x0 - x1) / WAVE_SPEED;
  const H = Math.round(40 * big(scene));
  const L = Math.round(96 * big(scene));
  r.later(TAIL_SLAM, () => {
    shake(r, 6);
    shards(scene, ix, G - 4, { n: 26, colors: [FOAM, '#d8f2ff', SEA[1]], speed: 90, up: 70, size: 2, life: 0.8 });
    vfx(r, 'dust_land', ix, G, { size: 1.3, tint: '#d8f2ff' });
  });
  // Gerbe verticale au point d'impact.
  add(scene, { delay: TAIL_SLAM, dur: 0.45, draw: (ctx, u) => {
    const h = 46 * big(scene) * Math.sin(Math.PI * Math.min(1, u * 1.4));
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3);
    for (let i = -4; i <= 4; i += 2) {
      const hh = h * (1 - Math.abs(i) / 6) + rnd(-2, 2);
      P(ctx, ix + i * 2, G - hh, 3, hh, i % 4 ? SEA[2] : FOAM);
    }
    ctx.restore();
  } });
  const spray = [];
  const passed = new Set();
  const xs = teamXs(scene);
  add(scene, { delay: TAIL_SLAM + 0.04, dur: dur + 0.35, draw: (ctx, u, f) => {
    const t = f.t;
    const k = clamp01(t / dur);
    const xf = x0 + (x1 - x0) * k; // front de la vague
    const grow = Math.min(1, t * 6) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.35) : 1);
    ctx.save();
    ctx.globalAlpha = 0.95;
    let crestTop = G;
    for (let d = 0; d <= L; d += 2) {
      const s = d / L;
      const prof = s < 0.14 ? 0.6 + 0.4 * (s / 0.14) : (1 - (s - 0.14) / 0.86) ** 1.25;
      const h = Math.round(H * prof * grow + Math.sin(d * 0.35 + r.time * 14) * 1.2 * grow);
      if (h <= 1) continue;
      const x = xf + d, top = G - h;
      if (d < 8) crestTop = Math.min(crestTop, top);
      P(ctx, x, top, 2, h + 3, SEA[0]);
      P(ctx, x, top, 2, Math.max(2, Math.round(h * 0.55)), SEA[1]);
      P(ctx, x, top, 2, 3, SEA[2]);
      if (d < 26 || ((d / 2 + Math.floor(r.time * 18)) % 5 === 0)) P(ctx, x, top - 1, 2, 2, FOAM);
      if ((d / 2 + Math.floor(r.time * 10)) % 7 === 0) P(ctx, x, top + 5 + (d % 5), 2, 1, SEA[2]); // reflets
    }
    // Lèvre de la crête qui s'enroule vers l'avant (vers la gauche) et écume du front.
    if (grow > 0.2) {
      for (let i = 0; i < 6; i++) P(ctx, xf - i - 2, crestTop + Math.round(i * i * 0.35), 2, 2, i < 4 ? FOAM : SEA[2]);
      for (let y = crestTop + 3; y < G; y += 3) P(ctx, xf - 1 + ((y + Math.floor(r.time * 20)) % 2), y, 2, 2, FOAM);
    }
    // Éclaboussures du sommet (gouttes qui partent vers l'avant).
    if (grow > 0.3 && !r.focus) for (let i = 0; i < 2; i++) spray.push({ x: xf + rnd(0, 10), y: crestTop, vx: -rnd(40, 110), vy: -rnd(30, 80), t: 0 });
    for (const p of spray) { p.t += 1 / 60; P(ctx, p.x + p.vx * p.t, p.y + p.vy * p.t + 200 * p.t * p.t, 2, 2, p.t < 0.15 ? FOAM : SEA[2]); }
    for (let i = spray.length - 1; i >= 0; i--) if (spray[i].t > 0.4) spray.splice(i, 1);
    // Traînée d'écume au sol derrière la vague.
    ctx.globalAlpha = 0.7 * grow;
    for (let x = xf + L; x < x0; x += 5) P(ctx, x + (Math.floor(r.time * 8 + x) % 3), G - 1, 3, 1, FOAM);
    ctx.restore();
    // La vague atteint chaque membre de l'équipe : éclaboussure (et le coup pour le héros, à son arrivée).
    for (const mx of xs) if (!passed.has(mx) && xf <= mx + 6) {
      passed.add(mx);
      shards(scene, mx, G - 10, { n: 10, colors: [FOAM, SEA[2]], speed: 60, up: 60, size: 2, life: 0.5 });
      if (mx !== hx) tintFlash(scene, mx, '#5fb8ff');
    }
  } });
  strike(scene, ev, TAIL_SLAM + 0.04 + (x0 - (hx + 6)) / WAVE_SPEED, { shake: 7, flash: '#3d8fe0' });
}

// Corne de cristal : charge (planche `throw`, réglage `art.throwAs: 'charge'` lu par WorldBossScene.attackStep).
function narvHorn(scene, ev) {
  scene.play(p3(scene) ? 'throw3' : 'throw');
  if (scene.anim) scene.anim.ev = ev;
}

// Éclats de cristal au contact de la corne (appelé par la scène).
export function crystalBurst(scene, x, y, small = false) {
  const r = scene.r;
  if (small) { shards(scene, x, y, { n: 8, colors: ['#ffffff', '#bff4ff', '#7ec8ff'], speed: 70, up: 30, size: 2, life: 0.5, spread: TAU }); return; }
  shards(scene, x, y, { n: 22, colors: ['#ffffff', '#bff4ff', '#7ec8ff', '#4aa8ff'], speed: 120, up: 50, size: 3, life: 0.8, dir: 0, spread: TAU });
  // Grands éclats en losange qui partent en étoile.
  const rays = Array.from({ length: 7 }, (_, i) => ({ a: (i / 7) * TAU + rnd(-0.2, 0.2), L: rnd(14, 24) * big(scene) }));
  add(scene, { dur: 0.3, draw: (ctx, u) => {
    ctx.save(); ctx.globalAlpha = 1 - u;
    for (const ray of rays) {
      const d = ray.L * ease(u);
      const cx = x + Math.cos(ray.a) * d, cy = y + Math.sin(ray.a) * d;
      P(ctx, cx - 1, cy - 3, 3, 7, '#bff4ff'); P(ctx, cx - 2, cy - 1, 5, 3, '#bff4ff'); P(ctx, cx, cy - 2, 1, 5, '#ffffff');
    }
    ctx.restore();
  } });
  vfx(r, 'hit_ice', x, y, { size: 1.4 });
}

// Jet d'évent gelé : un jet vertical sort de l'évent (images 5 à 8 de la planche `beam`), monte jusqu'en haut de
// l'écran et s'y fige en nuage de givre ; puis une pluie de glaçons tombe du haut de l'écran sur toute l'équipe.
const SPOUT_AT = 0.72; // image 5 de `beam`
const ICICLE_AT = 1.25;
const ICICLE_FALL = 0.36;
const CLOUD_Y = 50; // sous la barre de vie du boss (PC : ≈ 44 px de scène)
function narvSpout(scene, ev) {
  const r = scene.r, G = r.groundY;
  move(scene, 'beam');
  const [bx0, by0] = mark(scene, 'blowhole', [120, 82]);
  const bx = Math.round(bx0), by = Math.round(by0);
  const W = Math.round(4 * big(scene));
  add(scene, { delay: SPOUT_AT, dur: 1.05, draw: (ctx, u, f) => {
    const t = f.t;
    const top = by - (by + 12) * ease(clamp01(t / 0.28));
    const fade = t > 0.75 ? 1 - (t - 0.75) / 0.3 : 1;
    const bottom = t > 0.75 ? by - (by - top) * (1 - fade) : by;
    ctx.save(); ctx.globalAlpha = 0.95;
    P(ctx, bx - W - 2, top, (W + 2) * 2, bottom - top, '#7ec8ff');
    P(ctx, bx - W, top, W * 2, bottom - top, '#d8f2ff');
    P(ctx, bx - 1, top, 2, bottom - top, '#ffffff');
    for (let y = bottom - ((t * 260) % 8); y > top; y -= 8) P(ctx, bx - W - 2 + ((y >> 3) % 2) * 2, y, (W + 1) * 2, 2, '#bfe8ff'); // eau qui monte
    for (let i = 0; i < 5; i++) { // gerbe au pied du jet
      const a = (i / 4) * Math.PI;
      P(ctx, bx + Math.cos(a) * (W + 4 + (t * 40) % 6) - 1, by - Math.sin(a) * 4 - 1, 2, 2, '#ffffff');
    }
    ctx.restore();
  } });
  // Nuage de givre en haut de l'écran, qui s'étend vers l'équipe.
  const xs = teamXs(scene);
  const left = Math.min(...xs) - 30;
  add(scene, { delay: SPOUT_AT + 0.25, dur: 1.4, draw: (ctx, u) => {
    const spread = ease(clamp01(u * 2.2));
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3) * 0.9;
    const x1 = bx - (bx - left) * spread;
    for (let x = x1; x < bx + 10; x += 4) {
      const y = CLOUD_Y + Math.sin(x * 0.21 + r.time * 3) * 2;
      P(ctx, x, y, 4, 3, '#e8f6ff'); P(ctx, x + 1, y + 3, 2, 2, '#9fd4ff');
      if ((x >> 2) % 3 === 0) P(ctx, x + 2, y - 2, 2, 2, '#ffffff');
    }
    ctx.restore();
  } });
  // Glaçons : un par membre de l'équipe, puis d'autres entre eux.
  const targets = [...xs.map((x) => ({ x, hit: true })), ...xs.map((x) => ({ x: x + rnd(-18, 18), hit: false }))];
  targets.forEach((tg, i) => {
    const delay = ICICLE_AT + (i % xs.length) * 0.06 + (tg.hit ? 0 : 0.2 + rnd(0, 0.15));
    const s = big(scene) * (tg.hit ? 2 : 1.4);
    if (tg.hit) ring(scene, tg.x, '#bfe8ff', { delay: delay - 0.35, dur: 0.35 + ICICLE_FALL, rad: 9 });
    add(scene, { delay, dur: ICICLE_FALL, draw: (ctx, u) => {
      const y = CLOUD_Y + (G - 18 * s - CLOUD_Y) * u * u;
      sprite(ctx, ICICLE, ICICLE_PAL, tg.x - 2.5 * s, y, s);
    }, end: () => {
      shards(scene, tg.x, G - 3, { n: tg.hit ? 9 : 5, colors: ['#ffffff', '#bfe8ff', '#7ec8ff'], speed: 60, up: 30, size: 2, life: 0.5 });
      if (tg.hit && tg.x !== heroX()) tintFlash(scene, tg.x, '#7ec8ff');
    } });
  });
  strike(scene, ev, ICICLE_AT + ICICLE_FALL, { shake: 6, flash: '#7ec8ff' });
}

// Chant des profondeurs (nouvelle attaque) : il se balance et chante ; des ondes bleues partent de sa gueule et
// passent sur l'équipe ; l'équipe est RALENTIE 3 s (core/world-boss.js : `slow`, dégâts de l'équipe −30 %).
export const SONG_SPEED = 170;
function narvSong(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX();
  const seconds = ev.slow ?? 3;
  // Balancement (inclinaison légère de la planche au repos), pas de geste de planche.
  add(scene, { dur: 1.6, layer: 'back', draw: (ctx, u) => { scene.titanTilt = Math.sin(u * Math.PI * 3) * 0.045 * Math.sin(Math.PI * u); }, end: () => { scene.titanTilt = 0; } });
  const [ox, oy] = mark(scene, 'mouth', [34, 128]);
  const reach = ox - (backX(scene) - 24);
  for (let w = 0; w < 5; w++) {
    add(scene, { delay: 0.25 + w * 0.22, dur: reach / SONG_SPEED, draw: (ctx, u) => {
      const R = reach * u;
      const x = ox - R;
      const half = Math.min((G - oy) / 2 + 12, 10 + R * 0.6); // l'onde grandit en s'éloignant
      const mid = oy + Math.min((G - 10 - oy) / 2, R * 0.5);
      ctx.save(); ctx.globalAlpha = Math.min(1, u * 6, (1 - u) * 4) * 0.9;
      const s = Math.round(3 * big(scene));
      for (let y = -half; y <= half; y += 2) {
        const bow = (y / half) ** 2 * 18;
        P(ctx, x + bow, mid + y, s, 2, '#2f7fd8');
        P(ctx, x + bow + s, mid + y, 2, 2, '#bfe8ff');
        if (Math.abs(y) < half * 0.7) P(ctx, x + bow + s + 5, mid + y, 2, 2, '#5fb8ff');
      }
      ctx.restore();
    } });
  }
  // Notes qui flottent devant sa gueule.
  for (let i = 0; i < 4; i++) add(scene, { delay: 0.2 + i * 0.3, dur: 1.1, draw: (ctx, u) => {
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3);
    sprite(ctx, NOTE, NOTE_PAL, ox - 14 - u * 40 - i * 6, oy - 12 - u * 22 + Math.sin(u * 9 + i) * 3, Math.round(2 * big(scene)));
    ctx.restore();
  } });
  const hitAt = 0.25 + (ox - hx) / SONG_SPEED;
  strike(scene, ev, hitAt, { shake: 3, flash: '#3d8fe0' });
  r.later(hitAt, () => r.addText('Ralentis !', hx - 30, G - 78, '#7ec8ff', '#e8f6ff', true));
  // Ralentissement visible : anneaux bleus aux pieds et traînées lentes, pendant toute sa durée.
  for (const mx of teamXs(scene)) add(scene, { delay: hitAt, dur: seconds, layer: 'back', draw: (ctx, u, f) => {
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 6, f.t * 6) * 0.85;
    const ph = (f.t * 1.2) % 1; // anneau lent qui s'élargit
    pixArc(ctx, mx, G, 8 + ph * 10, 2.5 + ph * 3, 0, TAU, 2, ph < 0.5 ? '#2f7fd8' : '#7ec8ff');
    pixArc(ctx, mx, G, 5, 1.5, 0, TAU, 2, '#bfe8ff');
    for (let i = 0; i < 3; i++) P(ctx, mx + 10 + ((f.t * 14 + i * 7) % 18), G - 14 - i * 12, 6, 2, '#5fb8ff'); // traînées lentes
    if (Math.floor(f.t * 2) % 2 === 0) sprite(ctx, ['b.b.b', '.b.b.'], { b: '#5fb8ff' }, mx - 5, G - 90, 2); // ondes au-dessus de la tête
    ctx.restore();
  } });
}

// Iceberg (nouvelle attaque) : il se secoue ; l'iceberg sur son dos lâche un bloc de glace qui tombe en arc et
// écrase le héros de devant, puis éclate.
const ICE_BLOCK = [
  '..oooooooooo..',
  '.owwwwwwwwwwo.',
  'owwwwwwwwwwwso',
  'olllllllllllso',
  'olwlllllllllso',
  'olwllllllbllso',
  'olllllllllllso',
  'olllllbllllsso',
  'ollllllllllsso',
  'osllllllllssso',
  '.osssssssssso.',
  '..oooooooooo..',
];
const ICE_PAL = { o: '#24507e', w: '#ffffff', l: '#bfe8ff', s: '#6fb4ec', b: '#e8f8ff' };
const BLOCK_AT = 0.3, BLOCK_FLY = 0.62;
function narvIceberg(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX();
  move(scene, 'hurt');
  const [x0, y0] = mark(scene, 'iceberg', [160, 100]);
  const s = Math.round(3 * big(scene));
  const bw = ICE_BLOCK[0].length * s, bh = ICE_BLOCK.length * s;
  r.later(BLOCK_AT - 0.05, () => shards(scene, x0, y0, { n: 10, colors: ['#ffffff', '#bfe8ff'], speed: 40, up: 30, size: 2, life: 0.5 }));
  ring(scene, hx, '#bfe8ff', { delay: BLOCK_AT, dur: BLOCK_FLY, rad: 14 });
  add(scene, { delay: BLOCK_AT, dur: BLOCK_FLY, draw: (ctx, u) => {
    const x = x0 + (hx - x0) * u;
    const yb = y0 + (G - y0) * u * u - 50 * Math.sin(Math.PI * u); // bas du bloc
    ctx.save();
    ctx.translate(Math.round(x), Math.round(yb - bh / 2));
    ctx.rotate(-u * 0.9);
    sprite(ctx, ICE_BLOCK, ICE_PAL, -bw / 2, -bh / 2, s);
    ctx.restore();
  } });
  // Le bloc écrase le héros : il reste planté un instant, tassé, puis éclate.
  const land = BLOCK_AT + BLOCK_FLY;
  add(scene, { delay: land, dur: 0.28, draw: (ctx, u) => {
    const sq = 1 - 0.18 * Math.sin(Math.PI * Math.min(1, u * 2));
    ctx.save();
    ctx.translate(Math.round(hx), G);
    ctx.scale(1 + (1 - sq) * 0.6, sq);
    sprite(ctx, ICE_BLOCK, ICE_PAL, -bw / 2, -bh, s);
    ctx.restore();
  }, end: () => {
    shards(scene, hx, G - bh / 2, { n: 18, colors: ['#ffffff', '#bfe8ff', '#6fb4ec', '#24507e'], speed: 110, up: 60, size: 3, life: 0.8, spread: TAU });
    vfx(r, 'dust_land', hx - 16, G, { size: 1.4, tint: '#e8f6ff' });
    vfx(r, 'dust_land', hx + 16, G, { size: 1.4, tint: '#e8f6ff', flip: true });
  } });
  r.later(land, () => { shake(r, 9); vfx(r, 'hit_ice', hx, G - 20, { size: 1.6 }); });
  strike(scene, ev, land, { shake: 9, stop: 0.08, flash: '#7ec8ff' });
}

// La banquise se brise (phase 66 %) : il se fissure (planche `transform`) ; des fissures courent du boss jusque
// derrière l'équipe, des plaques de glace se soulèvent, l'eau gicle ; les fissures restent au sol jusqu'à la fin.
function narvBreakIce(scene, ev, box) {
  const r = scene.r, G = r.groundY;
  move(scene, 'transform');
  const xA = Math.round(box.x - box.w * 0.35), xB = backX(scene) - 24;
  const cracks = [0, 1, 2].map((j) => {
    const pts = [];
    let y = G - 2 + j * 2;
    for (let x = xA; x >= xB; x -= 6) { y = Math.max(G - 3, Math.min(G + 4, y + Math.round(rnd(-2, 2)))); pts.push([x, y]); }
    const branches = [];
    for (let i = 3; i < pts.length; i += 5 + j) branches.push({ i, pts: [pts[i], [pts[i][0] - 4, pts[i][1] - 3 - j], [pts[i][0] - 9, pts[i][1] - 4 - j]] });
    return { pts, branches };
  });
  const OPEN = 0.55, DELAY = 0.6;
  const drawCracks = (ctx, k, alpha) => {
    ctx.save(); ctx.globalAlpha = alpha;
    for (const c of cracks) {
      const n = Math.round(c.pts.length * k);
      for (let i = 1; i < n; i++) { const [xa, ya] = c.pts[i - 1], [xb2, yb2] = c.pts[i]; pixLine(ctx, xa, ya, xb2, yb2, 3, '#0e2f58'); P(ctx, xb2 - 1, yb2 - 2, 4, 1, '#8fe4ff'); }
      for (const b of c.branches) if (b.i < n) for (let i = 1; i < b.pts.length; i++) pixLine(ctx, ...b.pts[i - 1], ...b.pts[i], 2, '#1d4f86');
    }
    ctx.restore();
  };
  // Pendant la phase : devant l'équipe (bien visibles) ; ensuite, une cicatrice plus pâle reste sous ses pieds.
  add(scene, { delay: DELAY, dur: 2.2, draw: (ctx, u, f) => drawCracks(ctx, clamp01(f.t / OPEN), 1) });
  add(scene, { delay: DELAY + 2.2, dur: 600, layer: 'back', draw: (ctx) => drawCracks(ctx, 1, 0.6) });
  // Plaques soulevées et jets d'eau aux pieds de l'équipe.
  const spots = [...teamXs(scene), xA - (xA - heroX()) * 0.5];
  spots.forEach((x, i) => {
    const d = DELAY + OPEN * clamp01((xA - x) / Math.max(1, xA - xB));
    add(scene, { delay: d, dur: 0.6, draw: (ctx, u) => {
      const h = Math.round(5 * Math.sin(Math.PI * u) * big(scene));
      ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 4);
      for (let j = 0; j < 10; j++) P(ctx, x - 12 + j * 2, G - 1 - h - Math.round(j * 0.4), 2, 2, j % 3 ? '#e8f6ff' : '#bfe8ff');
      const jet = Math.round(16 * Math.sin(Math.PI * Math.min(1, u * 1.5)) * big(scene));
      P(ctx, x + 6, G - jet, 2, jet, '#7ec8ff'); P(ctx, x + 7, G - jet, 1, jet, '#ffffff');
      ctx.restore();
    } });
    r.later(d, () => { shards(scene, x, G - 4, { n: 7, colors: ['#ffffff', '#bfe8ff', '#3d8fe0'], speed: 50, up: 50, size: 2, life: 0.55 }); if (i === 0) shake(r, 6); });
  });
  strike(scene, ev, DELAY + OPEN * 0.8, { shake: 7, flash: '#7ec8ff' });
}

// ====================================================================================================================
// IGNAROK, la Manticore des Cendres (Feu)
// ====================================================================================================================
const EMBER = ['#ffd27a', '#ff9a3d', '#ff6a3d', '#c83a1a'];
// Griffes de braise : la patte lacère le héros (image 5 de `attack`) : 3 griffures droites et brûlantes, braises.
function ignaClaws(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX();
  move(scene, 'attack');
  const T = 0.32, s = big(scene);
  add(scene, { delay: T, dur: 0.5, draw: (ctx, u) => {
    const draw = clamp01(u * 5);
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 2.5);
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * 9 * s;
      pixLine(ctx, hx + 22 * s + dx, G - 66 * s, hx - 14 * s + dx, G - 10 * s, Math.round(3 * s), '#ff6a3d', draw);
      pixLine(ctx, hx + 22 * s + dx, G - 66 * s, hx - 14 * s + dx, G - 10 * s, Math.round(1 * s) || 1, '#ffe9a8', draw);
    }
    ctx.restore();
  } });
  r.later(T + 0.05, () => shards(scene, hx, G - 36, { n: 16, colors: EMBER, speed: 80, up: 60, size: 2, life: 0.7, spread: TAU }));
  strike(scene, ev, T + 0.04, { shake: 6, flash: '#ff6a3d' });
}
// Dard d'obsidienne : la queue de scorpion frappe (images 8-9 de `throw`) : le dard noir file du sommet de la queue
// jusqu'au héros ; feu lent : petites flammes sur le héros pendant 2 s.
function ignaSting(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX();
  move(scene, 'throw');
  const [x0, y0] = mark(scene, 'crest', [144, 27]);
  const T0 = 0.62, T1 = 0.95, s = Math.round(2 * big(scene));
  add(scene, { delay: T0, dur: T1 - T0, draw: (ctx, u) => {
    const x = x0 + (hx + 4 - x0) * u * u, y = y0 + (G - 40 - y0) * u * u;
    const a = Math.atan2(G - 40 - y0, hx + 4 - x0) - Math.PI / 2;
    ctx.save();
    for (let i = 1; i <= 4; i++) P(ctx, x - (hx + 4 - x0) * 0.04 * i * u, y - (G - 40 - y0) * 0.04 * i * u, s, s, EMBER[i - 1]); // traînée
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(a);
    sprite(ctx, DART, DART_PAL, -1.5 * s, -8 * s, s);
    ctx.restore();
  } });
  r.later(T1, () => { shards(scene, hx, G - 40, { n: 12, colors: ['#1a1222', '#ff6a3d', '#ffd27a'], speed: 70, up: 40, size: 2, life: 0.6, spread: TAU }); vfx(r, 'hit_fire', hx, G - 30, { size: 1.2 }); });
  add(scene, { delay: T1, dur: 2, draw: (ctx, u, f) => { // feu lent
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 4);
    for (let i = 0; i < 4; i++) {
      const ph = (f.t * 2.2 + i * 0.25) % 1;
      const fx = hx - 10 + i * 6 + Math.sin(f.t * 8 + i) * 2, fy = G - 12 - ph * 46;
      P(ctx, fx, fy, 3, 3, ph < 0.4 ? '#ffd27a' : ph < 0.7 ? '#ff6a3d' : '#7a2a1a');
    }
    ctx.restore();
  } });
  strike(scene, ev, T1, { shake: 6, flash: '#ff6a3d' });
}
// Rugissement : gueule ouverte (images 5 à 8 de `beam`) : anneaux de choc orange qui partent de la gueule et
// balaient l'équipe ; la poussière se soulève ; l'équipe est étourdie (stun).
function ignaRoar(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX();
  move(scene, 'beam');
  const [ox, oy] = mark(scene, 'mouth', [22, 124]);
  const T = 0.72, reach = ox - backX(scene) + 30, sp = 260;
  for (let w = 0; w < 4; w++) add(scene, { delay: T + w * 0.14, dur: reach / sp, draw: (ctx, u) => {
    const R = reach * u;
    ctx.save(); ctx.globalAlpha = (1 - u) * 0.95;
    pixArc(ctx, ox, oy + R * 0.35, R, R * 0.75, Math.PI * 0.62, Math.PI * 1.32, Math.round(3 * big(scene)), w % 2 ? '#ffc890' : '#ff6a3d');
    ctx.restore();
  } });
  for (let i = 0; i < 6; i++) { const x = ox - (ox - backX(scene)) * (i / 5); r.later(T + (ox - x) / sp, () => vfx(r, 'dust_land', x, G, { size: 1.1 })); }
  const hit = T + (ox - hx) / sp;
  r.later(T, () => shake(r, 5));
  r.later(hit, () => { if (ev.stun) scene.stunTeam(ev.stun); });
  strike(scene, ev, hit, { shake: 5, flash: '#ff6a3d' });
}
// La crinière s'embrase (66 %) : la crinière flambe (flammes pixel qui montent), braises tout autour.
function ignaMane(scene, ev) {
  const r = scene.r;
  move(scene, 'transform');
  add(scene, { delay: 0.3, dur: 1.6, draw: (ctx, u, f) => {
    const [mx, my] = mark(scene, 'mane', [52, 104]);
    const k = scene.drawn?.k ?? 1;
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3, f.t * 5);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      const ph = (f.t * 2.6 + i * 0.37) % 1;
      const rr = (26 + ph * 22) * k;
      P(ctx, mx + Math.cos(a) * rr, my + Math.sin(a) * rr * 0.9 - ph * 10, 5, 5, EMBER[Math.floor(ph * 4)]);
    }
    ctx.restore();
  } });
  r.later(0.5, () => { const [mx, my] = mark(scene, 'mane', [52, 104]); shards(scene, mx, my, { n: 30, colors: EMBER, speed: 110, up: 80, size: 2, life: 0.9, spread: TAU }); shake(r, 5); });
  strike(scene, ev, 1.0, { shake: 6, flash: '#ff6a3d' });
}
// Pluie de dards (33 %) : des dizaines de dards d'obsidienne tombent du haut de l'écran sur l'équipe.
function ignaDarts(scene, ev) {
  const r = scene.r, G = r.groundY;
  move(scene, 'attack');
  const xs = teamXs(scene), s = Math.round(3 * big(scene));
  for (let i = 0; i < 16; i++) {
    const x = i < xs.length ? xs[i] : rnd(Math.min(...xs) - 20, heroX() + 30);
    const d = 0.5 + i * 0.05;
    add(scene, { delay: d, dur: 0.34, draw: (ctx, u) => sprite(ctx, DART, DART_PAL, x - 1.5 * s, 40 + (G - 8 * s - 40) * u * u, s), end: () => shards(scene, x, G - 2, { n: 4, colors: EMBER, speed: 40, up: 30, size: 2, life: 0.4 }) });
  }
  strike(scene, ev, 0.84, { shake: 7, flash: '#ff6a3d' });
}

// ====================================================================================================================
// SYLVAMANTE, la Mante Reine des Ronces (Plante)
// ====================================================================================================================
const THORN = ['#2e6a2a', '#63d98a', '#9be36d', '#c83a3a'];
function thornStroke(ctx, x0, y0, x1, y1, s, upto) {
  pixLine(ctx, x0, y0, x1, y1, Math.round(3 * s), '#2e6a2a', upto);
  pixLine(ctx, x0, y0, x1, y1, Math.round(1 * s) || 1, '#9be36d', upto);
  const n = 6;
  for (let i = 1; i < n * upto; i++) { const k = i / n; P(ctx, x0 + (x1 - x0) * k + 2 * s, y0 + (y1 - y0) * k - 2 * s, Math.round(2 * s), Math.round(2 * s), '#c83a3a'); } // épines
}
// Faux de ronces : deux faux frappent coup sur coup : deux traits d'épines croisés sur le héros (X), 2 × ½ coup.
function manteScythes(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX(), s = big(scene);
  move(scene, 'attack');
  [[0.3, 1], [0.5, -1]].forEach(([T, dir]) => {
    add(scene, { delay: T, dur: 0.42, draw: (ctx, u) => {
      ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 2.5);
      thornStroke(ctx, hx + 26 * s * dir, G - 70 * s, hx - 20 * s * dir, G - 6 * s, s, clamp01(u * 5));
      ctx.restore();
    } });
    r.later(T + 0.04, () => shards(scene, hx, G - 34, { n: 10, colors: THORN, speed: 70, up: 40, size: 2, life: 0.5, spread: TAU }));
    strike(scene, ev, T + 0.04, { shake: 4, flash: '#63d98a', part: 0.5 });
  });
}
// Nuée d'essaim : des insectes sortent de sous ses ailes, filent vers l'équipe et tournent autour de chacun.
function manteSwarm(scene, ev) {
  const r = scene.r, G = r.groundY, xs = teamXs(scene);
  move(scene, 'throw');
  const [sx, sy] = mark(scene, 'wings', [120, 60]);
  const bugs = Array.from({ length: 36 }, (_, i) => ({ tx: xs[i % xs.length], ty: G - rnd(12, 56), d: rnd(0, 0.35), ph: rnd(0, TAU), rad: rnd(6, 16) }));
  const s = Math.round(3 * big(scene));
  add(scene, { delay: 0.35, dur: 1.6, draw: (ctx, u, f) => {
    ctx.save();
    for (const b of bugs) {
      const t = f.t - b.d;
      if (t < 0) continue;
      const fly = clamp01(t / 0.6);
      const ex = b.tx + Math.cos(b.ph + t * 9) * b.rad, ey = b.ty + Math.sin(b.ph * 2 + t * 13) * b.rad * 0.5;
      const x = sx + (ex - sx) * ease(fly) + Math.sin(t * 20 + b.ph) * 6 * (1 - fly);
      const y = sy + (ey - sy) * ease(fly) - Math.sin(Math.PI * fly) * 20;
      ctx.globalAlpha = Math.min(1, (1.6 - f.t) * 3);
      P(ctx, x - 1, y - 1, s + 2, s + 1, '#e0ffb0'); // liseré clair : lisible sur la forêt
      P(ctx, x, y, s, s, '#1e2a12');
      P(ctx, x, y - 2, 2, 1, Math.floor(r.time * 30 + b.ph) % 2 ? '#e0ffb0' : '#9be36d'); // ailes qui battent
    }
    ctx.restore();
  } });
  for (const x of xs) if (x !== heroX()) tintFlash(scene, x, '#63d98a', 1.0);
  strike(scene, ev, 1.0, { shake: 4, flash: '#63d98a' });
}
// Prière : elle joint ses faux ; une lumière d'ambre grandit entre elles pendant la charge (1,5 s) et un cercle
// d'alerte se resserre sous le héros. Le coup (ou l'interruption) vient ensuite : EVENT_SKILL_HITS.
function mantePrayer(scene, ev) {
  move(scene, 'beam');
  const sec = ev.charge ?? 1.5;
  ring(scene, heroX(), '#ffd27a', { dur: sec, rad: 16 });
  add(scene, { dur: sec, draw: (ctx, u, f) => {
    const [x, y] = mark(scene, 'hand', [58, 110]);
    const R = (3 + u * 9) * big(scene);
    ctx.save(); ctx.globalAlpha = 0.9;
    P(ctx, x - R / 2, y - R, R, R * 2, '#ffd27a'); P(ctx, x - R, y - R / 2, R * 2, R, '#ffd27a'); P(ctx, x - R / 4, y - R / 2, R / 2, R, '#ffffff');
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + f.t * 2; P(ctx, x + Math.cos(a) * R * 2, y + Math.sin(a) * R * 2, 2, 2, '#fff3c8'); }
    ctx.restore();
  } });
}
// Coup de la Prière : des ronces jaillissent du sol sous le héros. Interrompue : la lumière vole en éclats.
function mantePrayerHit(scene, ev, broken) {
  const r = scene.r, G = r.groundY, hx = heroX();
  if (broken) {
    const [x, y] = mark(scene, 'hand', [58, 110]);
    shards(scene, x, y, { n: 16, colors: ['#ffd27a', '#9be36d', '#ffffff'], speed: 90, up: 30, size: 2, life: 0.6, spread: TAU });
    scene.heroHurt(ev, 0.1, 2);
    return;
  }
  const s = big(scene);
  add(scene, { dur: 0.7, draw: (ctx, u) => {
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3);
    for (let i = -2; i <= 2; i++) {
      const h = (50 - Math.abs(i) * 12) * s * ease(clamp01(u * 4));
      const x = hx + i * 8 * s;
      for (let y = 0; y < h; y += 2) P(ctx, x - (h - y) / h * 2 * s, G - y, Math.max(2, Math.round((1 - y / h) * 5 * s)), 2, y % 6 ? '#2e6a2a' : '#4a9a3a');
      P(ctx, x - 1, G - h - 2, 2, 3, '#c83a3a');
    }
    ctx.restore();
  } });
  r.later(0.05, () => shards(scene, hx, G - 10, { n: 14, colors: THORN, speed: 80, up: 60, size: 2, life: 0.6 }));
  strike(scene, ev, 0.08, { shake: 8, flash: '#63d98a' });
}
// Les cocons éclosent (66 %) : les cocons sous son ventre s'ouvrent, des larves tombent et rampent vers l'équipe.
function manteHatch(scene, ev, box) {
  const r = scene.r, G = r.groundY;
  move(scene, 'transform');
  const pts = [0, 1, 2, 3, 4].map((i) => [box.x - box.w * 0.15 + i * box.w * 0.08, box.y + box.h * 0.18]);
  const s = Math.round(4 * big(scene));
  pts.forEach(([x, y], i) => {
    r.later(0.5 + i * 0.08, () => shards(scene, x, y, { n: 8, colors: ['#e0ffb0', '#9be36d', '#c8b890'], speed: 50, up: 20, size: 2, life: 0.6 }));
    const tx = heroX() + 10 + i * 6;
    add(scene, { delay: 0.55 + i * 0.08, dur: 1.4, draw: (ctx, u, f) => {
      const fall = clamp01(f.t / 0.35);
      const x2 = fall < 1 ? x : x + (tx - x) * clamp01((f.t - 0.35) / 1.0);
      const y2 = fall < 1 ? y + (G - y) * fall * fall : G;
      ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 4);
      for (let j = 0; j < 3; j++) P(ctx, x2 + j * s + (fall >= 1 && Math.floor(f.t * 10 + j) % 2 ? 0 : 1), y2 - s - (j === 1 && Math.floor(f.t * 10) % 2 ? 1 : 0), s, s, j ? '#c8e890' : '#4a6a2a');
      ctx.restore();
    } });
  });
  strike(scene, ev, 1.1, { shake: 6, flash: '#63d98a' });
}
// Danse des faux (33 %) : elle tournoie ; deux traits d'épines horizontaux balaient toute l'équipe, feuilles mortes.
function manteDance(scene, ev) {
  const r = scene.r, G = r.groundY, s = big(scene);
  move(scene, 'attack');
  const xR = heroX() + 60, xL = backX(scene) - 20;
  [[0.35, 30], [0.6, 52]].forEach(([T, hgt]) => add(scene, { delay: T, dur: 0.45, draw: (ctx, u) => {
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3);
    thornStroke(ctx, xR, G - hgt * s, xR + (xL - xR) * ease(clamp01(u * 2)), G - hgt * s + 6, s, 1);
    ctx.restore();
  } }));
  for (let i = 0; i < 14; i++) add(scene, { delay: 0.5 + i * 0.05, dur: 1.2, draw: (ctx, u) => {
    const x = xL + (xR - xL) * ((i * 37) % 100) / 100 + Math.sin(u * 8 + i) * 6, y = G - 70 + u * 68;
    P(ctx, x, y, 3, 2, i % 2 ? '#d8a040' : '#a86a2a');
  } });
  strike(scene, ev, 0.62, { shake: 7, flash: '#63d98a' });
}

// ====================================================================================================================
// NYXAPODE, le Mille-Pattes du Néant (Ombre)
// ====================================================================================================================
const VOIDC = ['#2a0f44', '#6a2aa8', '#b04dff', '#e0a8ff'];
const star = (ctx, x, y, c = '#ffffff') => { P(ctx, x, y - 1, 1, 3, c); P(ctx, x - 1, y, 3, 1, c); };
// Morsure du vide : deux mandibules (dessus, dessous) se referment sur le héros.
function nyxBite(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX(), s = big(scene);
  move(scene, 'attack');
  const T = 0.4;
  add(scene, { delay: 0.12, dur: 0.6, draw: (ctx, u, f) => {
    const close = ease(clamp01((f.t) / (T - 0.12)));
    const gap = (34 - 30 * close) * s;
    const cy = G - 34 * s;
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3, f.t * 8);
    for (const sg of [-1, 1]) {
      for (let i = 0; i < 9; i++) { // croc recourbé : un arc de pixels
        const a = (i / 8) * Math.PI * 0.6;
        const x = hx + 30 * s - Math.sin(a) * 34 * s, y = cy + sg * (gap - Math.cos(a) * 10 * s - i * 0.5);
        P(ctx, x - 1, y - 1, Math.round(4 * s) + 2, Math.round(3 * s) + 2, '#e0a8ff'); P(ctx, x, y, Math.round(4 * s), Math.round(3 * s), i > 6 ? '#ffffff' : '#3a1660');
        P(ctx, x + 1, y + (sg < 0 ? 2 : 0), 2, 1, '#b04dff');
      }
    }
    ctx.restore();
  } });
  r.later(T, () => { shards(scene, hx, G - 34, { n: 14, colors: [...VOIDC.slice(2), '#ffffff'], speed: 80, up: 30, size: 2, life: 0.6, spread: TAU }); });
  strike(scene, ev, T, { shake: 6, flash: '#b04dff' });
}
// Anneaux : son corps d'anneaux étoilés traverse l'écran, de droite à gauche, au ras du sol, à travers l'équipe.
function nyxRings(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX(), s = big(scene);
  move(scene, 'throw');
  const xR = boxOf(scene).x, xL = backX(scene) - 60, sp = 330, R = Math.round(15 * s);
  for (let i = 0; i < 5; i++) add(scene, { delay: 0.45 + i * 0.11, dur: (xR - xL) / sp, draw: (ctx, u, f) => {
    const x = xR + (xL - xR) * u, y = G - R - 1;
    ctx.save();
    pixArc(ctx, x, y, R + 1, R + 1, 0, TAU, 2, '#e0a8ff');
    pixArc(ctx, x, y, R, R, 0, TAU, Math.round(3 * s), '#2a0f44');
    pixArc(ctx, x, y, R - 3 * s, R - 3 * s, 0, TAU, 2, '#6a2aa8');
    for (let k = 0; k < 3; k++) { const a = f.t * -9 + k * 2.1; star(ctx, Math.round(x + Math.cos(a) * R * 0.45), Math.round(y + Math.sin(a) * R * 0.45), k ? '#e0a8ff' : '#ffffff'); }
    ctx.restore();
  } });
  const hit = 0.45 + (xR - hx) / sp;
  for (const x of teamXs(scene)) if (x !== hx) tintFlash(scene, x, '#b04dff', 0.45 + (xR - x) / sp);
  strike(scene, ev, hit, { shake: 6, flash: '#b04dff' });
}
// Venin d'étoiles : gueule ouverte (images 5 à 8 de `beam`) : il crache des boules de venin étoilé en arc sur toute la
// zone ; des flaques violettes bouillonnent sous l'équipe.
function nyxVenom(scene, ev) {
  const r = scene.r, G = r.groundY, xs = teamXs(scene), s = Math.round(3 * big(scene));
  move(scene, 'beam');
  const [ox, oy] = mark(scene, 'mouth', [34, 112]);
  const spots = [...xs, ...xs.map((x) => x + 14)];
  spots.forEach((tx, i) => {
    const d = 0.75 + i * 0.07, fly = 0.45;
    add(scene, { delay: d, dur: fly, draw: (ctx, u) => {
      const x = ox + (tx - ox) * u, y = oy + (G - 4 - oy) * u * u - 40 * Math.sin(Math.PI * u);
      P(ctx, x - s - 1, y - s - 1, s * 2 + 2, s * 2 + 2, '#e0a8ff'); P(ctx, x - s, y - s, s * 2, s * 2, '#8a3ad8'); star(ctx, Math.round(x), Math.round(y));
    }, end: () => shards(scene, tx, G - 3, { n: 5, colors: VOIDC.slice(1), speed: 40, up: 30, size: 2, life: 0.4 }) });
    add(scene, { delay: d + fly, dur: 1.8, layer: 'back', draw: (ctx, u, f) => {
      ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3);
      for (let j = -6; j <= 6; j++) P(ctx, tx + j * 2, G - 2 + (Math.abs(j) > 4 ? 1 : 0), 2, 3, Math.abs(j) < 4 ? '#c070ff' : '#6a2aa8');
      const b = (f.t * 2 + i * 0.3) % 1;
      P(ctx, tx - 3 + (i % 3) * 3, G - 3 - b * 6, 2, 2, '#e0a8ff');
      if (Math.floor(f.t * 6 + i) % 3 === 0) star(ctx, tx + 4, G - 3);
      ctx.restore();
    } });
  });
  strike(scene, ev, 0.75 + 0.45, { shake: 5, flash: '#b04dff' });
}
// Il s'enroule (66 %) : un anneau d'étoiles tourne autour de lui : ses anneaux le protègent.
function nyxCoil(scene, ev, box) {
  move(scene, 'transform');
  add(scene, { delay: 0.3, dur: 2.4, draw: (ctx, u, f) => {
    const b = boxOf(scene);
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3, f.t * 4) * 0.9;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU + f.t * 1.8;
      const x = b.x + Math.cos(a) * b.w * 0.45, y = b.y + Math.sin(a) * b.h * 0.35;
      if (i % 4 === 0) star(ctx, Math.round(x), Math.round(y), '#ffffff'); else P(ctx, x, y, 5, 5, i % 2 ? '#b04dff' : '#6a2aa8');
    }
    ctx.restore();
  } });
  strike(scene, ev, 1.0, { shake: 5, flash: '#b04dff' });
}
// Éclipse (33 %) : l'écran devient noir pendant 6 s, sauf un halo sur sa tête, marquée d'une cible : il faut viser la tête.
function nyxEclipse(scene, ev) {
  const r = scene.r;
  const sec = scene.fight.cfg.phases.find((p) => p.id === ev.id)?.head?.seconds ?? 6;
  add(scene, { delay: 0.2, dur: sec, draw: (ctx, u, f) => {
    const [hx, hy] = mark(scene, 'head', [40, 95]);
    const a = Math.min(1, f.t * 3, (1 - u) * sec * 2) * 0.72;
    const R = 34 * (scene.drawn?.k ?? 1);
    // Le trou suit la tête : coordonnées du calque (décalé, secoué) → écran.
    const m0 = ctx.getTransform();
    const sx = hx + m0.e / (m0.a || 1), sy = hy + m0.f / (m0.d || 1);
    screen(ctx, r, (w, h) => {
      ctx.globalAlpha = a; ctx.fillStyle = '#08020f';
      ctx.beginPath(); ctx.rect(0, 0, w, h);
      ctx.arc(sx, sy, R, 0, TAU, true); ctx.fill();
    });
    // Cible clignotante sur la tête.
    if (Math.floor(f.t * 4) % 2 === 0) {
      ctx.save(); ctx.globalAlpha = 0.95;
      pixArc(ctx, hx, hy, 10, 10, 0, TAU, 2, '#ffe14a');
      P(ctx, hx - 16, hy - 1, 8, 2, '#ffe14a'); P(ctx, hx + 8, hy - 1, 8, 2, '#ffe14a'); P(ctx, hx - 1, hy - 16, 2, 8, '#ffe14a'); P(ctx, hx - 1, hy + 8, 2, 8, '#ffe14a');
      ctx.restore();
    }
  } });
  r.later(0.4, () => r.addText('Vise la tête !', heroX() - 30, r.groundY - 80, '#ffe14a', '#fff6c8', true));
  strike(scene, ev, 0.8, { shake: 5, flash: '#2a0f44' });
}

// Registre : chaque attaque et chaque phase des 4 World Boss du mois (sauf la Plongée, jouée par la scène).
export const EVENT_SKILLS = {
  narv_tail: narvTail, narv_horn: narvHorn, narv_spout: narvSpout, narv_song: narvSong, narv_iceberg: narvIceberg, narv_breakice: narvBreakIce,
  igna_claws: ignaClaws, igna_sting: ignaSting, igna_roar: ignaRoar, igna_mane: ignaMane, igna_darts: ignaDarts,
  mante_scythes: manteScythes, mante_swarm: manteSwarm, mante_prayer: mantePrayer, mante_hatch: manteHatch, mante_dance: manteDance,
  nyx_bite: nyxBite, nyx_rings: nyxRings, nyx_venom: nyxVenom, nyx_coil: nyxCoil, nyx_eclipse: nyxEclipse,
};
// Fin d'une attaque à charge (Prière) : (scene, ev, interrompue ?).
export const EVENT_SKILL_HITS = { mante_prayer: mantePrayerHit };
// Phases jouées ailleurs (la scène) : la Plongée.
export const EVENT_SCENE_PHASES = ['narv_dive'];

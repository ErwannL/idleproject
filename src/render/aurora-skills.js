// v10.22 (3.3) : compétences des 4 world boss du Festival des Aurores (data/grand-bosses.js, AURORA_BOSSES : 3 attaques
// et 2 phases chacun). Même modèle que les Titans (render/titan-skills.js) et mêmes briques (TITAN_KIT) : annonce, geste
// pris dans la planche, effet propre dessiné en code, coup reçu au bon instant. Registre { id → (scene, ev, box) },
// fusionné avec celui des Titans dans render/world-boss-scene.js. « Réduire les animations » : seulement le coup reçu.
// Les phases changent la scène jusqu'à la fin (neige, lanternes, œil ouvert, aurores). Les planches sont pour l'instant
// des silhouettes : les détails lumineux (yeux, lanternes, œil du kraken, cristaux) sont dessinés ici, par-dessus.
// Pas d'arc en croissant ni d'effet fx_slash* (règle des Titans, v10.16).
import { vfx } from './vfx.js';
import { TITAN_KIT } from './titan-skills.js';

const { add, announce, ring, crack, strike, tintFlash, gesture, lob, puddle, ambient, since, screen, st, boxOf, heroX, backX, teamXs, rnd, clamp01, ease, TAU } = TITAN_KIT;

// Point de la planche (pixels de l'image de 128 px) → écran, d'après l'image affichée ; repli : centre du boss.
const at = (scene, px, py) => (scene.drawn ? scene.at(px, py) : [boxOf(scene).x, boxOf(scene).y]);
const isAurora = (scene) => Boolean(scene.art?.festival);

// ---------- GRIMGEL (Mammouth-Forteresse, Eau) ----------
const ICE = '#7ec8ff';
function grimgelCharge(scene, ev) {
  const r = scene.r, G = r.groundY;
  announce(scene, ev, ICE, 0.6);
  gesture(scene, 'attack');
  // Il baisse la tête et fonce de quelques pas (décalage d'affichage), le sol tremble jusqu'à l'équipe.
  add(scene, { delay: 0.4, dur: 0.7, layer: 'back', draw: (ctx, u) => { scene.titanDx = -36 * Math.sin(Math.PI * u); }, end: () => { scene.titanDx = 0; } });
  const b = boxOf(scene);
  for (let i = 0; i < 6; i++) {
    const x = b.x - b.w * 0.4 - (b.x - b.w * 0.4 - heroX()) * (i / 5);
    r.later(0.45 + i * 0.08, () => { vfx(r, 'dust_land', x, G, { size: 1.3 }); r.burst(x, G - 3, '#e8f6ff', 5, 50); r.shake = Math.max(r.shake, 4); });
  }
  strike(scene, ev, 0.9, { flash: ICE, shake: 8 });
}
function grimgelArrows(scene, ev) {
  const r = scene.r, G = r.groundY;
  announce(scene, ev, '#ffb46a', 0.6);
  gesture(scene, 'attack');
  const xs = teamXs(scene);
  for (let i = 0; i < 9; i++) {
    const tx = xs[i % xs.length] + rnd(-14, 14);
    const [fx, fy] = at(scene, 55 + (i % 3) * 15, 30);
    if (i < xs.length) ring(scene, tx, '#ffb46a', { delay: 0.1, dur: 0.6, rad: 10 });
    lob(scene, { delay: 0.35 + i * 0.07, dur: 0.55, x0: fx, y0: fy, x1: tx, y1: G - 4, arc: 70, draw: (ctx, x, y, u) => {
      const a = Math.atan2((G - 4 - fy) * 2 * u - 70 * Math.PI * Math.cos(Math.PI * u), tx - fx);
      ctx.save(); ctx.strokeStyle = '#e8d8b8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 8, y - Math.sin(a) * 8); ctx.lineTo(x, y); ctx.stroke();
      ctx.restore();
    }, onLand: () => r.burst(tx, G - 2, '#c8b890', 4, 40) });
  }
  strike(scene, ev, 1.0, { flash: '#ffb46a' });
}
function grimgelTusks(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX();
  announce(scene, ev, '#e8f0ff', 0.6);
  ring(scene, hx, '#e8f0ff', { dur: 0.6, rad: 14 });
  gesture(scene, 'attack');
  // Deux défenses pâles qui remontent en diagonale devant le héros (traits droits, pas d'arc).
  add(scene, { delay: 0.6, dur: 0.35, draw: (ctx, u) => {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const [dx, w] of [[6, 7], [16, 5]]) {
      ctx.globalAlpha = 1 - u; ctx.strokeStyle = '#dfe8f6'; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(hx + dx + 30, G); ctx.lineTo(hx + dx - 10 * ease(u), G - 50 * ease(u)); ctx.stroke();
    }
    ctx.restore();
  } });
  r.later(0.65, () => { vfx(r, 'hit_blunt', hx + 8, G - 24, { size: 1.4, flip: true }); r.burst(hx, G - 20, '#e8f6ff', 14, 80); });
  strike(scene, ev, 0.65, { flash: ICE, stop: 0.08 });
}
function grimgelCollapse(scene, ev) {
  const r = scene.r, G = r.groundY;
  announce(scene, ev, '#c9b89a', 0.8);
  gesture(scene, 'hurt');
  ambient(scene, 'ruin');
  for (let i = 0; i < 12; i++) {
    const [fx, fy] = at(scene, 55 + rnd(0, 50), 20 + rnd(0, 20));
    const tx = rnd(backX(scene) - 10, boxOf(scene).x);
    lob(scene, { delay: 0.3 + i * 0.09, dur: 0.6, x0: fx, y0: fy, x1: tx, y1: G - 3, arc: 30, draw: (ctx, x, y, u) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(u * 6 + i); ctx.fillStyle = i % 2 ? '#5a5466' : '#3c3848'; ctx.fillRect(-4, -3, 8, 6); ctx.restore();
    }, onLand: () => { vfx(r, 'dust_land', tx, G, { size: 1 }); r.shake = Math.max(r.shake, 3); } });
  }
  strike(scene, ev, 1.3, { flash: '#c9b89a', shake: 8 });
}
function grimgelAvalanche(scene, ev) {
  const r = scene.r, G = r.groundY;
  announce(scene, ev, '#ffffff', 0.8);
  gesture(scene, 'attack');
  ambient(scene, 'snow');
  const x0 = boxOf(scene).x, x1 = backX(scene) - 60;
  add(scene, { delay: 0.6, dur: 1.3, draw: (ctx, u) => {
    const x = x0 + (x1 - x0) * ease(u);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - u) * 3) * 0.85;
    ctx.fillStyle = '#eef6ff';
    ctx.beginPath(); ctx.moveTo(x, G + 2);
    for (let k = 0; k <= 10; k++) ctx.lineTo(x + k * 9, G - 34 - Math.sin(k * 1.7 + r.time * 8) * 6 + k * 2);
    ctx.lineTo(x + 100, G + 2); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (Math.random() < 0.7) r.burst(x + rnd(0, 20), G - rnd(5, 30), '#ffffff', 2, 60);
  } });
  strike(scene, ev, 0.6 + 1.3 * clamp01((x0 - heroX()) / (x0 - x1)) * 0.7, { flash: '#bfe6ff', shake: 9, stop: 0.08 });
}

// ---------- BRASKO (Ogre aux lanternes, Feu) ----------
const LANTERN = '#ff9a3d';
function giftBox(ctx, x, y, s, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = '#c0304a'; ctx.fillRect(-s, -s, s * 2, s * 2);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(-s, -1, s * 2, 2); ctx.fillRect(-1, -s, 2, s * 2);
  ctx.restore();
}
function confetti(r, x, y) {
  for (const c of ['#ff5a3d', '#ffd23f', '#7be36a', '#7ec8ff']) r.burst(x, y, c, 6, 90);
  vfx(r, 'hit_fire', x, y, { size: 1.3 });
}
function braskoGift(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX();
  announce(scene, ev, '#ff5a7a', 0.6);
  gesture(scene, 'attack');
  const [fx] = at(scene, 16, 100);
  add(scene, { delay: 0.45, dur: 0.6, draw: (ctx, u) => giftBox(ctx, fx + (hx + 10 - fx) * u, G - 6, 5, -u * 10), end: () => { confetti(r, hx + 10, G - 10); r.shake = Math.max(r.shake, 6); } });
  strike(scene, ev, 1.05, { flash: LANTERN });
}
function braskoLantern(scene, ev) {
  const r = scene.r, G = r.groundY, tx = heroX() + 4;
  announce(scene, ev, LANTERN, 0.6);
  ring(scene, tx, LANTERN, { dur: 0.8, rad: 13 });
  gesture(scene, 'attack');
  const [fx, fy] = at(scene, 14, 96);
  lob(scene, { delay: 0.4, dur: 0.6, x0: fx, y0: fy, x1: tx, y1: G - 6, arc: 60, draw: (ctx, x, y) => {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, 10); g.addColorStop(0, '#fff0b0'); g.addColorStop(0.4, LANTERN); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 10, y - 10, 20, 20); ctx.restore();
    ctx.fillStyle = '#3a2418'; ctx.fillRect(x - 3, y - 4, 6, 8); ctx.fillStyle = '#ffd890'; ctx.fillRect(x - 2, y - 2, 4, 4);
  }, onLand: () => { vfx(r, 'hit_fire', tx, G - 8, { size: 1.5 }); puddle(scene, tx, LANTERN, 2.5, 16); r.burst(tx, G - 6, LANTERN, 16, 80); } });
  strike(scene, ev, 1.0, { flash: LANTERN });
}
function braskoRoar(scene, ev) {
  const r = scene.r;
  announce(scene, ev, '#ffd890', 0.6);
  gesture(scene, 'attack');
  add(scene, { delay: 0.4, dur: 0.9, draw: (ctx, u) => {
    const [x, y] = at(scene, 30, 52);
    ctx.save(); ctx.strokeStyle = '#ffe0b0'; ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const v = clamp01(u * 1.4 - k * 0.2);
      if (v <= 0) continue;
      ctx.globalAlpha = (1 - v) * 0.8;
      ctx.beginPath(); ctx.ellipse(x, y, 10 + v * 120, 6 + v * 60, 0, 0, TAU); ctx.stroke(); // cercles complets
    }
    ctx.restore();
  } });
  r.later(0.45, () => { r.teamBrace = r.time + 1; r.shake = Math.max(r.shake, 7); });
  strike(scene, ev, 0.7, { flash: '#ffb46a', shake: 7 });
}
function braskoLights(scene, ev) {
  const r = scene.r;
  announce(scene, ev, LANTERN, 0.8);
  gesture(scene, 'attack');
  ambient(scene, 'lanterns');
  vfx(r, 'boss_rage', boxOf(scene).x, r.groundY, { size: 2.2, tint: LANTERN });
  r.later(1, () => vfx(r, 'hit_fire', heroX(), r.groundY - 10, { size: 1.4 }));
  strike(scene, ev, 1.1, { flash: LANTERN, stop: 0.08 });
}
function braskoSack(scene, ev) {
  const r = scene.r, G = r.groundY;
  announce(scene, ev, '#ff5a7a', 0.8);
  gesture(scene, 'attack');
  const xs = teamXs(scene);
  for (let i = 0; i < 8; i++) {
    const tx = xs[i % xs.length] + rnd(-16, 16);
    const [fx, fy] = at(scene, 96, 20);
    lob(scene, { delay: 0.4 + i * 0.1, dur: 0.7, x0: fx, y0: fy, x1: tx, y1: G - 6, arc: 90, draw: (ctx, x, y, u) => giftBox(ctx, x, y, 4, u * 8), onLand: () => confetti(r, tx, G - 8) });
  }
  strike(scene, ev, 1.3, { flash: '#ff5a3d', shake: 9, stop: 0.08 });
}

// ---------- GLACÉRIS (Kraken des glaces, Eau) ----------
const DEEP = '#4aa8ff';
function tentacle(ctx, x0, y0, x1, y1, bend, w, color = '#1a1f33') {
  const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2 - Math.abs(bend);
  ctx.save(); ctx.strokeStyle = color; ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    ctx.lineWidth = w * (1 - k * 0.3);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
  }
  ctx.strokeStyle = '#5a7ab8'; ctx.lineWidth = 1; ctx.globalAlpha = 0.6;
  ctx.beginPath(); ctx.moveTo(x0, y0 - w / 2); ctx.quadraticCurveTo(mx, my - w / 2, x1, y1 - w / 4); ctx.stroke();
  ctx.restore();
}
function glacerisWhip(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX();
  announce(scene, ev, DEEP, 0.6);
  ring(scene, hx, DEEP, { dur: 0.7, rad: 13 });
  gesture(scene, 'attack');
  add(scene, { delay: 0.2, dur: 0.75, draw: (ctx, u) => {
    const [x0, y0] = at(scene, 56, 108);
    const k = u < 0.6 ? ease(u / 0.6) : 1;
    tentacle(ctx, x0, y0, x0 + (hx + 6 - x0) * k, (G - 90) + (G - 4 - (G - 90)) * k, -30 * (1 - k), 12);
  } });
  r.later(0.67, () => { crack(scene, hx - 24, hx + 24, DEEP); r.burst(hx, G - 4, '#bff0ff', 16, 80); vfx(r, 'hit_blunt', hx + 8, G - 18, { size: 1.3, flip: true }); });
  strike(scene, ev, 0.67, { flash: DEEP, shake: 8 });
}
function glacerisInk(scene, ev) {
  const r = scene.r, G = r.groundY;
  announce(scene, ev, '#9fb8ff', 0.6);
  gesture(scene, 'attack');
  const xs = teamXs(scene);
  add(scene, { delay: 0.5, dur: 0.6, draw: (ctx, u) => {
    const [x0, y0] = at(scene, 66, 64);
    const tx = xs[0] + (Math.min(...xs) - 10 - xs[0]) * u;
    ctx.save(); ctx.lineCap = 'round';
    for (const [w, c, a] of [[10, '#0a0c18', 0.85], [4, '#3a4a78', 0.9]]) { ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(tx, G - 10); ctx.stroke(); }
    ctx.restore();
  } });
  // L'encre gèle en cristaux sur l'équipe.
  xs.forEach((x, i) => add(scene, { delay: 0.8 + i * 0.08, dur: 1.4, draw: (ctx, u) => {
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.fillStyle = '#bff0ff';
    for (let k = 0; k < 4; k++) { const cx = x - 9 + k * 6, cy = G - 4 - (k % 2) * 8; ctx.beginPath(); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 3, cy); ctx.lineTo(cx, cy + 3); ctx.lineTo(cx - 3, cy); ctx.fill(); }
    ctx.restore();
  } }));
  strike(scene, ev, 0.9, { flash: '#3a4a78' });
}
function glacerisBreak(scene, ev) {
  const r = scene.r, G = r.groundY;
  announce(scene, ev, DEEP, 0.6);
  gesture(scene, 'attack');
  const xs = [heroX() + 10, backX(scene) + 26];
  xs.forEach((x, i) => {
    crack(scene, x - 16, x + 16, DEEP, { delay: 0.2 + i * 0.15, dur: 1.2 });
    add(scene, { delay: 0.7 + i * 0.15, dur: 0.8, draw: (ctx, u) => {
      const h = 70 * Math.sin(Math.PI * Math.min(1, u * 1.3));
      tentacle(ctx, x, G + 2, x + 8 * Math.sin(u * 9), G - h, 6, 10);
    } });
    r.later(0.72 + i * 0.15, () => { r.burst(x, G - 6, '#dff6ff', 14, 90); vfx(r, 'dust_land', x, G, { size: 1.2 }); r.shake = Math.max(r.shake, 6); });
  });
  strike(scene, ev, 0.75, { flash: DEEP, shake: 7 });
}
function glacerisEye(scene, ev) {
  const r = scene.r;
  announce(scene, ev, '#ffe27a', 0.8);
  gesture(scene, 'hurt');
  ambient(scene, 'eye');
  // Point faible : 3 s de dégâts ×2 (core/world-boss.js) ; repère au-dessus de l'œil.
  add(scene, { delay: 0.3, dur: 3, draw: (ctx, u) => {
    const [x, y] = at(scene, 70, 62);
    ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 4); ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 1.5;
    const s = 16 + Math.sin(r.time * 10) * 2;
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.stroke();
    ctx.font = '800 8px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe27a'; ctx.fillText('×2', x, y - s - 3);
    ctx.restore();
  } });
  strike(scene, ev, 0.9, { flash: '#ffe27a' });
}
function glacerisVortex(scene, ev) {
  const r = scene.r;
  announce(scene, ev, DEEP, 0.8);
  gesture(scene, 'attack');
  ambient(scene, 'vortex');
  const s = st(scene);
  r.later(0.6, () => { s.pushTo = 10; });
  r.later(2.2, () => { s.pushTo = 0; });
  strike(scene, ev, 1.4, { flash: DEEP, shake: 8, stop: 0.08 });
}

// ---------- AURORAX (Dragon des Aurores, Lumière) ----------
const AUR = ['#5affb4', '#8cffd2', '#b07bff', '#ff8ad8'];
function auroraxBreath(scene, ev) {
  const r = scene.r, G = r.groundY;
  announce(scene, ev, AUR[1], 0.7);
  gesture(scene, 'attack');
  const from = heroX() + 60, to = backX(scene) - 10;
  add(scene, { delay: 0.55, dur: 0.9, draw: (ctx, u) => {
    const [mx, my] = at(scene, 8, 68);
    const tx = from + (to - from) * u;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const fade = Math.min(1, u * 8, (1 - u) * 6);
    [[16, AUR[2], 0.3], [9, AUR[0], 0.5], [3, '#f0fff8', 0.9]].forEach(([w, c, a]) => {
      ctx.globalAlpha = a * fade; ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo((mx + tx) / 2, my - 20, tx, G - 6); ctx.stroke();
    });
    ctx.restore();
    if (Math.random() < 0.5) r.burst(tx, G - 4, AUR[(Math.random() * 3) | 0], 3, 50);
  } });
  strike(scene, ev, 0.55 + 0.9 * clamp01((from - heroX()) / (from - to)), { flash: AUR[0] });
}
function star(ctx, x, y, s, c) {
  ctx.fillStyle = c;
  ctx.beginPath();
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU - Math.PI / 2, rr = k % 2 ? s * 0.4 : s; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.fill();
}
function auroraxStars(scene, ev) {
  const r = scene.r, G = r.groundY;
  announce(scene, ev, '#e0fff4', 0.6);
  gesture(scene, 'attack');
  const xs = [heroX() + 30, heroX() + 8, heroX() - 10, backX(scene) + 30, backX(scene) + 8, backX(scene) - 10, heroX() + 50];
  xs.forEach((x, i) => {
    const t0 = 0.2 + i * 0.16;
    ring(scene, x, AUR[i % 3], { delay: t0, dur: 0.5, rad: 9 });
    add(scene, { delay: t0 + 0.2, dur: 0.35, draw: (ctx, u) => {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; star(ctx, x, -10 + (G - 4 + 10) * u, 5, AUR[i % 3]); ctx.restore();
    }, end: () => { r.burst(x, G - 4, AUR[i % 3], 10, 70); vfx(r, 'hit_holy', x, G - 6, { size: 1, tint: AUR[i % 3] }); } });
  });
  strike(scene, ev, 0.2 + 2 * 0.16 + 0.55, { flash: AUR[1] });
}
function auroraxClaw(scene, ev) {
  const r = scene.r, G = r.groundY, hx = heroX();
  announce(scene, ev, AUR[1], 0.6);
  ring(scene, hx + 14, AUR[1], { dur: 0.6, rad: 16 });
  gesture(scene, 'attack');
  // Trois éclats de cristal jaillissent du sol devant le héros (triangles droits).
  add(scene, { delay: 0.6, dur: 0.9, draw: (ctx, u) => {
    const h = 46 * ease(Math.min(1, u * 3)) * Math.min(1, (1 - u) * 3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    [[hx + 4, 1], [hx + 16, 1.3], [hx + 28, 0.9]].forEach(([x, k], i) => {
      ctx.globalAlpha = 0.85; ctx.fillStyle = AUR[i % 2 ? 2 : 0];
      ctx.beginPath(); ctx.moveTo(x - 5, G + 1); ctx.lineTo(x + 5, G + 1); ctx.lineTo(x - 2 + i * 2, G - h * k); ctx.fill();
    });
    ctx.restore();
  } });
  r.later(0.65, () => { r.burst(hx + 14, G - 10, AUR[1], 18, 90); vfx(r, 'hit_holy', hx + 8, G - 18, { size: 1.3, tint: AUR[1] }); });
  strike(scene, ev, 0.65, { flash: AUR[2], stop: 0.08 });
}
function auroraxSky(scene, ev) {
  const r = scene.r;
  announce(scene, ev, AUR[2], 0.8);
  gesture(scene, 'attack');
  ambient(scene, 'aurora');
  r.later(1, () => vfx(r, 'sk_divine_light', heroX(), r.groundY, { size: 1, tint: AUR[0], alpha: 0.6 }));
  strike(scene, ev, 1.2, { flash: AUR[2], stop: 0.08 });
}
function auroraxTotal(scene, ev) {
  const r = scene.r, G = r.groundY;
  announce(scene, ev, '#ffffff', 0.9);
  gesture(scene, 'attack');
  ambient(scene, 'aurora');
  ambient(scene, 'total');
  teamXs(scene).forEach((x, i) => add(scene, { delay: 0.9 + i * 0.1, dur: 0.6, draw: (ctx, u) => {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, 0, G);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, AUR[i % 4]); g.addColorStop(1, '#ffffff');
    ctx.globalAlpha = Math.sin(Math.PI * u) * 0.8; ctx.fillStyle = g; ctx.fillRect(x - 8, 0, 16, G);
    ctx.restore();
  }, end: () => { tintFlash(scene, x, AUR[i % 4]); r.burst(x, G - 10, AUR[i % 4], 10, 70); } }));
  strike(scene, ev, 1.2, { flash: AUR[2], shake: 9, stop: 0.12 });
}

export const AURORA_SKILLS = {
  grimgel_charge: grimgelCharge, grimgel_arrows: grimgelArrows, grimgel_tusks: grimgelTusks, grimgel_collapse: grimgelCollapse, grimgel_avalanche: grimgelAvalanche,
  brasko_gift: braskoGift, brasko_lantern: braskoLantern, brasko_roar: braskoRoar, brasko_lights: braskoLights, brasko_sack: braskoSack,
  glaceris_whip: glacerisWhip, glaceris_ink: glacerisInk, glaceris_break: glacerisBreak, glaceris_eye: glacerisEye, glaceris_vortex: glacerisVortex,
  aurorax_breath: auroraxBreath, aurorax_stars: auroraxStars, aurorax_claw: auroraxClaw, aurorax_sky: auroraxSky, aurorax_total: auroraxTotal,
};

// ---------- ambiance des phases (derrière le boss, devant le décor) ----------
export function drawAuroraBack(scene, ctx) {
  if (!isAurora(scene)) return;
  const s = scene.titanFx, r = scene.r, G = r.groundY;
  // Neige légère en permanence (décor du Festival), plus dense après l'Avalanche.
  if (!r.focus) {
    const dense = s?.amb.snow !== undefined;
    screen(ctx, r, (w) => {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < (dense ? 70 : 26); i++) {
        const x = ((i * 53.7 + r.time * (8 + (i % 5) * 3)) % (w + 20)) - 10, y = ((i * 37.3 + r.time * (14 + (i % 4) * 6)) % (G + 10));
        ctx.globalAlpha = 0.5 + (i % 3) * 0.15; ctx.fillRect(x + Math.sin(r.time + i) * 3, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2);
      }
    });
  }
  if (!s || r.focus) return;
  const A = s.amb;
  if (A.lanterns !== undefined) { // la scène rougeoie, des guirlandes de lanternes traversent le ciel
    const u = clamp01(since(scene, 'lanterns') / 1.5);
    screen(ctx, r, (w, h) => {
      ctx.globalAlpha = 0.16 * u; ctx.fillStyle = '#ff6a1a'; ctx.fillRect(0, 0, w, h);
      for (let k = 0; k < 2; k++) {
        ctx.globalAlpha = 0.8 * u; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 6) ctx.lineTo(x, 16 + k * 26 + Math.sin(x * 0.02 + k) * 8);
        ctx.stroke();
        for (let x = 10 + k * 14; x < w; x += 28) {
          const y = 20 + k * 26 + Math.sin(x * 0.02 + k) * 8;
          ctx.globalAlpha = u * (0.7 + 0.3 * Math.sin(r.time * 4 + x));
          ctx.fillStyle = k ? '#ffd23f' : '#ff7a2a'; ctx.fillRect(x - 2, y, 4, 5);
        }
      }
    });
  }
  if (A.vortex !== undefined) { // tourbillon sous la glace, sous l'équipe
    const t = since(scene, 'vortex');
    const u = t < 0.6 ? t / 0.6 : t < 4 ? 1 : Math.max(0.25, 1 - (t - 4) / 2);
    const cx = (heroX() + backX(scene)) / 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      ctx.globalAlpha = 0.35 * u; ctx.strokeStyle = k % 2 ? '#bff0ff' : DEEP; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, G + 1, 14 + k * 12, 3 + k * 2, 0, r.time * (3 - k * 0.5), r.time * (3 - k * 0.5) + Math.PI * 1.4); ctx.stroke();
    }
    ctx.restore();
  }
  if (A.aurora !== undefined) { // rideaux d'aurore qui envahissent le ciel, du vert au violet
    const u = clamp01(since(scene, 'aurora') / 2);
    const strong = A.total !== undefined ? 1.6 : 1;
    screen(ctx, r, (w, h) => {
      ctx.globalAlpha = 0.25 * u * strong; ctx.fillStyle = '#0a1028'; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) {
        const g = ctx.createLinearGradient(0, 0, 0, G * 0.75);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, AUR[k]); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.globalAlpha = 0.18 * u * strong;
        ctx.beginPath(); ctx.moveTo(0, 10 + k * 10);
        for (let x = 0; x <= w; x += 8) ctx.lineTo(x, 10 + k * 12 + Math.sin(x * 0.015 + r.time * (0.6 + k * 0.2) + k) * 14);
        for (let x = w; x >= 0; x -= 8) ctx.lineTo(x, G * 0.6 + Math.sin(x * 0.012 + r.time * 0.5 + k * 2) * 18);
        ctx.fill();
      }
    });
  }
}

// ---------- détails lumineux par-dessus la silhouette ----------
function glow(ctx, x, y, rad, color, a = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  ctx.restore();
}
const FRONT = {
  grimgel: (scene, ctx, k, t) => {
    glow(ctx, ...at(scene, 27, 62), 3 * k, ICE, 0.7 + 0.3 * Math.sin(t * 3));
    if (scene.titanFx?.amb.ruin === undefined) for (const [x, y] of [[61, 44], [77, 44], [98, 21], [98, 31]]) glow(ctx, ...at(scene, x, y), 3 * k, '#ffaa46', 0.5 + 0.2 * Math.sin(t * 5 + x));
  },
  brasko: (scene, ctx, k, t) => {
    const on = scene.titanFx?.amb.lanterns !== undefined ? 1.6 : 1;
    for (let i = 0; i < 5; i++) glow(ctx, ...at(scene, 40 + i * 10, 72), 4 * k * on, LANTERN, 0.6 + 0.3 * Math.sin(t * 4 + i));
    glow(ctx, ...at(scene, 12, 102), 6 * k * on, LANTERN, 0.8);
  },
  glaceris: (scene, ctx, k, t) => {
    const amb = scene.titanFx?.amb;
    const [x, y] = at(scene, 70, 62);
    if (amb?.eye === undefined) { glow(ctx, x, y, 4 * k, '#bff0ff', 0.4 + 0.2 * Math.sin(t * 2)); return; }
    const open = clamp01(since(scene, 'eye') / 0.5);
    ctx.save();
    ctx.fillStyle = '#e8f6ff'; ctx.beginPath(); ctx.ellipse(x, y, 9 * k, 6 * k * open, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(x - 1 * k, y, 3.5 * k * open, 4.5 * k * open, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0a0c18'; ctx.fillRect(x - 1.5 * k, y - 3 * k * open, 1.2 * k, 6 * k * open);
    ctx.restore();
  },
  aurorax: (scene, ctx, k, t) => {
    for (const [x, y, i] of [[42, 50, 0], [50, 52, 1], [58, 58, 2], [74, 60, 3]]) glow(ctx, ...at(scene, x, y), 3.5 * k, AUR[i], 0.5 + 0.3 * Math.sin(t * 3 + i));
    glow(ctx, ...at(scene, 33, 62), 2.5 * k, '#e0fff4', 0.9);
  },
};
export function drawAuroraFront(scene, ctx) {
  const f = isAurora(scene) && scene.drawn && FRONT[scene.fight.bossId];
  if (f) f(scene, ctx, scene.drawn.k, scene.r.focus ? 0 : scene.r.time);
}
export const AURORA_SILHOUETTES = Object.keys(FRONT);

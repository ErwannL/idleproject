// v10.24.4 : COMBAT VISIBLE de la Brèche et de la Survie. Ces deux modes résolvent le combat d'un coup (dégâts × durée
// contre les PV du gardien) : avant, le joueur touchait « Combattre » et voyait seulement le résultat. Ici, le combat
// déjà calculé est montré pendant ≈ 3 s : l'équipe à gauche, le gardien à droite, sa barre de PV qui descend au rythme des
// coups, des chiffres de dégâts, puis « Victoire » ou « Défaite ». Un toucher passe le combat. Rien n'est recalculé :
// la barre finit exactement où le calcul l'a laissée (0 si victoire, sinon 1 − dégâts / PV).
import { escapeHtml, formatNumber, img } from './common.js';
import { reduceMotion } from './prefs.js'; // v10.24.4 : réglage « mouvement réduit » du jeu
import { currentFest, riftFoesOf } from '../core/fest.js'; // v10.39 : Brèche aux monstres de la région du mois

const CSS = `
#app .fs-overlay { position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; background: rgba(5,8,20,.82); padding: 12px; }
#app .fs-card { position: relative; width: min(560px, 100%); border-radius: 16px; overflow: hidden; border: 2px solid var(--fs-accent, #c9a14a);
  background: linear-gradient(180deg, rgba(20,26,58,.96), rgba(9,13,30,.98)); box-shadow: 0 14px 40px rgba(0,0,0,.6); color: #eef2ff; }
#app .fs-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; padding: 12px 16px 4px; }
#app .fs-head b { font-size: 20px; }
#app .fs-head small { font-size: 15px; opacity: .85; }
#app .fs-stage { position: relative; height: 210px; margin: 6px 12px 0; border-radius: 12px; overflow: hidden;
  background: radial-gradient(ellipse at 50% 120%, rgba(255,255,255,.14), transparent 60%), linear-gradient(180deg, #1c2550, #0d1430); }
#app .fs-stage::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 46px; background: linear-gradient(180deg, rgba(255,255,255,.05), rgba(0,0,0,.35)); }
#app .fs-side { position: absolute; bottom: 30px; display: flex; align-items: flex-end; gap: 2px; z-index: 1; }
#app .fs-allies { left: 10px; }
#app .fs-foes { right: 10px; flex-direction: row-reverse; }
#app .fs-side img { width: 64px; height: 64px; object-fit: contain; image-rendering: pixelated; }
#app .fs-allies { max-width: 44%; } #app .fs-foes { max-width: 44%; }
/* v10.24.4 (contrôle) : les deux camps séparés par un vide et une lueur au milieu */
#app .fs-stage::before { content: ''; position: absolute; left: 50%; top: 18%; bottom: 30px; width: 2px; transform: translateX(-50%); background: linear-gradient(180deg, transparent, rgba(255,255,255,.22), transparent); }
#app .fs-allies img + img { margin-left: -14px; }
#app .fs-allies img:first-child { width: 80px; height: 80px; }
#app .fs-allies img:only-child { width: 88px; height: 88px; }
#app .fs-foes img { transform: scaleX(-1); width: 80px; height: 80px; transition: opacity .5s, filter .5s; }
#app .fs-stage.won .fs-foes img { opacity: .15; filter: grayscale(1) brightness(.6); }
#app .fs-foes img + img { margin-right: -16px; }
#app .fs-foes img.fs-boss { width: 132px; height: 132px; }
#app .fs-allies img { animation: fs-bob 0.9s ease-in-out infinite; }
#app .fs-allies img:nth-child(2) { animation-delay: .2s; } #app .fs-allies img:nth-child(3) { animation-delay: .4s; } #app .fs-allies img:nth-child(4) { animation-delay: .6s; }
#app .fs-stage.hit .fs-allies img { animation: fs-lunge .28s ease-out; }
#app .fs-stage.hit .fs-foes img { filter: brightness(2.2) saturate(.4); }
#app .fs-stage.ouch .fs-allies img { filter: brightness(1.8) hue-rotate(-40deg); }
#app .fs-pop { position: absolute; z-index: 2; font: 900 22px/1 system-ui, sans-serif; color: #fff3b0; white-space: nowrap; text-shadow: 0 2px 0 #000, 0 0 6px #000; pointer-events: none; animation: fs-pop .8s ease-out forwards; }
#app .fs-pop.crit { font-size: 26px; color: #ffb347; }
#app .fs-bar { margin: 10px 16px 0; }
#app .fs-bar-top { display: flex; justify-content: space-between; font-size: 15px; margin-bottom: 4px; }
#app .fs-bar-track { height: 16px; border-radius: 8px; background: #2a1420; overflow: hidden; border: 1px solid rgba(255,255,255,.25); }
#app .fs-bar-fill { height: 100%; width: 100%; background: linear-gradient(90deg, #ff5d5d, #ff9a5d); transition: width .25s linear; }
#app .fs-foot { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 16px 14px; min-height: 56px; }
#app .fs-result { font: 900 26px/1.1 system-ui, sans-serif; opacity: 0; transform: scale(.8); transition: opacity .2s, transform .2s; }
#app .fs-result.on { opacity: 1; transform: none; }
#app .fs-result.win { color: #7dff9b; } #app .fs-result.lose { color: #ff8a8a; }
#app .fs-result small { display: block; font-size: 15px; font-weight: 600; color: #dfe6ff; }
#app .fs-skip { min-width: 110px; min-height: 44px; border-radius: 10px; border: 1px solid rgba(255,255,255,.3); background: rgba(255,255,255,.08); color: inherit; font: 700 16px system-ui, sans-serif; }
@keyframes fs-bob { 50% { transform: translateY(-4px); } }
@keyframes fs-lunge { 40% { transform: translateX(14px); } }
@keyframes fs-pop { from { transform: translate(-50%, 0) scale(.7); opacity: 1; } to { transform: translate(-50%, -46px) scale(1); opacity: 0; } }
@media (max-width: 520px) { #app .fs-side img { width: 52px; height: 52px; } #app .fs-allies img:first-child { width: 58px; height: 58px; } #app .fs-allies img:only-child { width: 80px; height: 80px; }
  #app .fs-allies img + img { margin-left: -12px; } #app .fs-foes img { width: 62px; height: 62px; } #app .fs-foes img.fs-boss { width: 112px; height: 112px; } #app .fs-pop { font-size: 19px; } #app .fs-pop.crit { font-size: 22px; } }
@media (prefers-reduced-motion: reduce) { #app .fs-side img, #app .fs-stage.hit .fs-allies img { animation: none; } }
`;
let styled = false;
export function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.appendChild(s);
}

// Sprites des gardiens : Brèche et Survie (meutes, l'Alpha toutes les 10 vagues).
// v10.39 : la Brèche prend les monstres de la région du mois (core/fest.js riftFoesOf : ceux de l'Expédition, le grand boss
// de la région au dernier palier) ; sans région connue, les créatures du néant d'avant. { sprite, id, name, boss }.
export function riftFoes(floor, floors = 10, f = currentFest()) {
  return riftFoesOf(f, floor, floors);
}
export function survivalFoes(wave) {
  if (wave % 10 === 0) return [{ sprite: 'boss_alpha_wolf', boss: true }];
  return Array.from({ length: Math.min(3, 1 + Math.floor((wave - 1) / 4)) }, () => ({ sprite: 'hard_werewolf' }));
}

// Coups du combat : la somme des dégâts affichés vaut exactement ce que la barre perd.
export function fightHits(dealt, hp, count = 8) {
  const lost = Math.min(1, Math.max(0, dealt / Math.max(1, hp)));
  const w = Array.from({ length: count }, (_, i) => 0.8 + ((i * 37) % 9) / 20);
  const sum = w.reduce((a, b) => a + b, 0);
  let left = 1;
  return w.map((x, i) => {
    const share = (lost * x) / sum;
    left = i === count - 1 ? 1 - lost : left - share;
    return { left: Math.max(0, left), damage: Math.min(dealt, hp) * (x / sum), crit: x >= 1.15 };
  });
}

/**
 * Montre un combat déjà résolu. opts : { title, sub, allies: [sprite], foes: [{ sprite, boss }], foeName, dealt, hp, won,
 * loseText, accent }. `done` est appelé à la fin (ou au toucher « Passer »), une seule fois.
 */
let activeClose = null;
export function showFight(ui, opts, done = () => {}) {
  const root = ui?.root ?? (typeof document !== 'undefined' ? document.getElementById('app') : null);
  if (!root) { done(); return null; }
  style();
  // v10.24.4 (relecture) : un combat encore à l'écran se termine proprement (son `done` est appelé) avant le suivant.
  activeClose?.();
  const calm = reduceMotion() || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const hits = fightHits(opts.dealt, opts.hp, calm ? 3 : 8);
  const el = document.createElement('div');
  el.className = 'fs-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', opts.title);
  el.setAttribute('aria-modal', 'true');
  if (/^#[0-9a-f]{6}$/i.test(opts.accent ?? '')) el.style.setProperty('--fs-accent', opts.accent);
  el.innerHTML = `<div class="fs-card"><div class="fs-head"><b>${escapeHtml(opts.title)}</b><small>${escapeHtml(opts.sub ?? '')}</small></div>
    <div class="fs-stage"><div class="fs-side fs-allies">${(opts.allies ?? []).slice(0, 4).map((s) => img(s)).join('')}</div>
      <div class="fs-side fs-foes">${(opts.foes ?? []).map((f) => img(f.sprite, f.boss ? 'fs-boss' : '')).join('')}</div></div>
    <div class="fs-bar"><div class="fs-bar-top"><span>${escapeHtml(opts.foeName ?? 'Gardien')}</span><b class="num fs-pct">100 %</b></div>
      <div class="fs-bar-track"><div class="fs-bar-fill"></div></div></div>
    <div class="fs-foot"><div class="fs-result" aria-live="polite"></div><button type="button" class="fs-skip">Passer</button></div></div>`;
  root.appendChild(el);
  const stage = el.querySelector('.fs-stage');
  const fill = el.querySelector('.fs-bar-fill');
  const pct = el.querySelector('.fs-pct');
  const result = el.querySelector('.fs-result');
  const skip = el.querySelector('.fs-skip');
  const timers = [];
  let ended = false;
  let closed = false;
  const setBar = (left) => { fill.style.width = `${(left * 100).toFixed(1)}%`; pct.textContent = `${Math.round(left * 100)} %`; };
  const close = () => {
    if (closed) return;
    closed = true;
    timers.forEach(clearTimeout);
    document.removeEventListener('keydown', onKey, true);
    if (activeClose === close) activeClose = null;
    el.remove();
    try { back?.focus?.({ preventScroll: true }); } catch { /* nœud disparu */ }
    done();
  };
  const finish = () => {
    if (ended) return;
    ended = true;
    timers.forEach(clearTimeout);
    timers.length = 0;
    setBar(hits.at(-1)?.left ?? (opts.won ? 0 : 1));
    stage.classList.remove('hit');
    stage.classList.add(opts.won ? 'won' : 'ouch');
    result.className = `fs-result on ${opts.won ? 'win' : 'lose'}`;
    result.innerHTML = opts.won ? 'Victoire !' : `Défaite<small>${escapeHtml(opts.loseText ?? '')}</small>`;
    skip.textContent = 'Continuer';
    timers.push(setTimeout(close, calm ? 900 : 1600));
  };
  // Clavier : Échap, Entrée ou Espace passent le combat puis le ferment ; le focus revient ensuite où il était.
  const back = document.activeElement;
  const onKey = (e) => {
    if (!['Escape', 'Enter', ' '].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) { if (ended) close(); else finish(); }
  };
  document.addEventListener('keydown', onKey, true);
  activeClose = close;
  skip.focus({ preventScroll: true });
  skip.addEventListener('click', (e) => { e.stopPropagation(); if (ended) close(); else finish(); });
  el.addEventListener('click', (e) => { if (e.target === el) { if (ended) close(); else finish(); } });
  const step = calm ? 260 : 300;
  hits.forEach((h, i) => {
    timers.push(setTimeout(() => {
      stage.classList.remove('hit');
      void stage.offsetWidth; // relance l'animation du coup
      stage.classList.add('hit');
      setBar(h.left);
      const pop = document.createElement('span');
      pop.className = `fs-pop${h.crit ? ' crit' : ''}`;
      pop.textContent = formatNumber(Math.max(1, Math.round(h.damage)));
      pop.style.left = `${70 + (i % 2) * 8}%`; // à droite, sur les gardiens ; une hauteur par coup pour ne pas se chevaucher
      pop.style.top = `${30 + (i % 4) * 11}%`;
      stage.appendChild(pop);
      timers.push(setTimeout(() => pop.remove(), 800));
    }, 350 + i * step));
  });
  timers.push(setTimeout(finish, 350 + hits.length * step + 250));
  return el;
}

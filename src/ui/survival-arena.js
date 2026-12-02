// v10.31 M : SURVIE SUR UNE VRAIE CARTE. Le compagnon choisi tient le milieu d'une carte (montagnes gelées, 3 plans de décor) ;
// les monstres de la vague arrivent DES DEUX CÔTÉS et marchent vers lui. Numéro de vague en grand, 3 vies en cœurs.
// Rien n'est recalculé : la barre de PV de la vague et le nombre de monstres encore debout suivent le calcul de la Survie
// (core/event-survival.js) ; l'issue montrée (victoire, perte d'une vie) est exactement celle qui a été calculée.
import { escapeHtml, formatNumber, img } from './common.js';
import { fightHits, style as fightStyle } from './fight-show.js';
import { reduceMotion } from './prefs.js';

const CSS = `
#app .sa-map { position: relative; height: 230px; border-radius: 12px; overflow: hidden; border: 2px solid var(--fs-accent, #c9a14a);
  background: url(assets/bg/mountains_far.png) repeat-x 0 56% / auto 62%, url(assets/bg/mountains_pines.png) repeat-x 0 70% / auto 46%, linear-gradient(180deg, #2a66cc 0%, #82baf0 46%, #c6e4fa 60%, #141c30 60%);
  background-size: auto 62%, auto 46%, 100% 100%; image-rendering: pixelated; }
#app .sa-map::before { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 40%; background: url(assets/bg/mountains_ground.png) repeat-x 0 0 / auto 100%, #1d2a44; image-rendering: pixelated; }
#app .sa-map::after { content: ''; position: absolute; left: 50%; bottom: 8%; width: 140px; height: 26px; transform: translateX(-50%); border-radius: 50%; background: radial-gradient(ellipse, rgba(120,200,255,.5), transparent 70%); }
#app .sa-wave { position: absolute; left: 50%; top: 8px; transform: translateX(-50%); z-index: 4; padding: 4px 16px; border-radius: 12px; background: rgba(8,12,30,.88); border: 2px solid var(--fs-accent, #c9a14a);
  font: 900 24px/1.1 system-ui, sans-serif; color: #fff3b0; text-align: center; white-space: nowrap; }
#app .sa-wave small { display: block; font: 600 12px/1.2 system-ui, sans-serif; color: #dfe6ff; }
#app .sa-lives { position: absolute; right: 8px; top: 8px; z-index: 4; display: flex; gap: 3px; padding: 4px 8px; border-radius: 10px; background: rgba(8,12,30,.88); font-size: 22px; line-height: 1; }
#app .sa-lives i { font-style: normal; color: #ff5d7a; } #app .sa-lives i.off { color: #4a3340; }
#app .sa-lives.hurt i.last { animation: sa-break .7s ease-out; }
#app .sa-hero { position: absolute; left: 50%; bottom: 10%; width: 96px; height: 96px; margin-left: -48px; z-index: 2; object-fit: contain; image-rendering: pixelated; animation: sa-bob .9s ease-in-out infinite; }
#app .sa-foe { position: absolute; bottom: 12%; width: 64px; height: 64px; object-fit: contain; image-rendering: pixelated; z-index: 1; transition: left 1.6s linear, opacity .4s, filter .4s; }
#app .sa-foe.r { transform: scaleX(-1); }
#app .sa-foe.boss { width: 104px; height: 104px; }
#app .sa-foe.dead { opacity: 0; filter: brightness(2.4); }
#app .sa-map.hit .sa-hero { animation: sa-lunge .28s ease-out; }
#app .sa-map.ouch .sa-hero { filter: brightness(1.8) hue-rotate(-40deg); }
#app .sa-pop { position: absolute; z-index: 3; font: 900 20px/1 system-ui, sans-serif; color: #fff3b0; text-shadow: 0 2px 0 #000, 0 0 6px #000; pointer-events: none; animation: fs-pop .8s ease-out forwards; }
#app .sa-bar { margin: 8px 0 0; } #app .sa-bar .fs-bar-top { font-size: 14px; display: flex; justify-content: space-between; margin-bottom: 3px; }
#app .sa-static .sa-foe { transition: none; }
#app.m-phone .sa-map { height: 200px; } #app.m-phone .sa-wave { font-size: 20px; padding: 3px 12px; } #app.m-phone .sa-hero { width: 80px; height: 80px; margin-left: -40px; }
#app.m-phone .sa-foe { width: 50px; height: 50px; } #app.m-phone .sa-foe.boss { width: 84px; height: 84px; } #app.m-phone .sa-lives { font-size: 18px; right: 4px; }
@keyframes sa-bob { 50% { transform: translateY(-4px); } }
@keyframes sa-lunge { 40% { transform: translateX(10px); } }
@keyframes sa-break { 30% { transform: scale(1.6); } }
@media (prefers-reduced-motion: reduce) { #app .sa-hero { animation: none; } #app .sa-foe { transition: none; } }
`;
let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.id = 'sa-css';
  s.textContent = CSS;
  document.head.appendChild(s);
}
export const ensureArenaCss = style;

const POOL = ['wolf_ice', 'yeti', 'slime_ice'];
// Monstres d'une vague : de plus en plus nombreux (2 à 10), un gardien toutes les 10 vagues. Moitié à gauche, moitié à droite.
export function waveFoes(wave) {
  const n = Math.min(12, 4 + Math.floor((wave - 1) / 5));
  const list = Array.from({ length: wave % 10 === 0 ? 2 : n }, (_, i) => ({ sprite: POOL[(wave + i) % POOL.length], side: i % 2 ? 'r' : 'l' }));
  if (wave % 10 === 0) list.push({ sprite: wave % 20 === 0 ? 'boss_fallen_knight' : 'boss_alpha_wolf', boss: true, side: 'r' }, { sprite: 'boss_alpha_wolf', boss: true, side: 'l' });
  return list;
}
// Place d'un monstre au repos (en % de la largeur) : les deux camps se font face, le héros est à 50 %.
const restX = (side, k) => (side === 'l' ? 8 + k * 7 : 92 - k * 7);
const stopX = (side, k) => (side === 'l' ? Math.max(3, 33 - k * 10) : Math.min(89, 67 + k * 10));

export const heartsHtml = (hp, max) => `<span class="sa-lives" role="img" aria-label="${hp} vie${hp > 1 ? 's' : ''} sur ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < hp ? '' : 'off'}">${i < hp ? '♥' : '♡'}</i>`).join('')}</span>`;

function foesHtml(foes, { arrive }) {
  const idx = { l: 0, r: 0 };
  return foes.map((f) => {
    const k = idx[f.side]++;
    const x = arrive ? restX(f.side, 0) + (f.side === 'l' ? -30 : 30) : stopX(f.side, k);
    return `<img class="px sa-foe ${f.side}${f.boss ? ' boss' : ''}" data-k="${k}" data-side="${f.side}" style="left:${x}%" src="${img(f.sprite).match(/src="([^"]+)"/)[1]}" alt="">`;
  }).join('');
}

function staticFoes(foes) {
  const idx = { l: 0, r: 0 };
  return foes.map((f) => { const k = idx[f.side]++; const x = f.side === 'l' ? 6 + k * 9 : 84 - k * 9;
    return `<img class="px sa-foe ${f.side}${f.boss ? ' boss' : ''}" style="left:${x}%" src="${img(f.sprite).match(/src="([^"]+)"/)[1]}" alt="">`; }).join('');
}
// Carte seule (onglet Survie pendant un essai) : compagnon au milieu, la prochaine vague qui attend des deux côtés.
export function survivalMapHtml({ sprite, name, wave, maxWave, hp, max }) {
  style();
  return `<div class="sa-static"><div class="sa-map" role="img" aria-label="Carte de la Survie : ${escapeHtml(name)} au milieu, vague ${wave} sur ${maxWave}, ${hp} vie${hp > 1 ? 's' : ''}">
    <div class="sa-wave">Vague ${wave}<small>sur ${maxWave}</small></div>${heartsHtml(hp, max)}
    ${staticFoes(waveFoes(wave).slice(0, 8))}
    ${img(sprite, 'sa-hero')}</div></div>`;
}

let activeClose = null;
/**
 * Combat visible. opts : { unit: {sprite,name}, wave, maxWave, hp, max (vies AVANT le combat), dealt, hpWave, won, lives (après), accent }.
 * `done` est appelé une seule fois à la fin (ou au toucher).
 */
export function playSurvivalFight(ui, opts, done = () => {}) {
  const root = ui?.root ?? (typeof document !== 'undefined' ? document.getElementById('app') : null);
  if (!root) { done(); return null; }
  style(); fightStyle();
  activeClose?.();
  const calm = reduceMotion() || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const foes = waveFoes(opts.wave);
  const hits = fightHits(opts.dealt, opts.hpWave, calm ? 3 : Math.max(4, Math.min(8, foes.length)));
  const el = document.createElement('div');
  el.className = 'fs-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `Survie, vague ${opts.wave}`);
  if (/^#[0-9a-f]{6}$/i.test(opts.accent ?? '')) el.style.setProperty('--fs-accent', opts.accent);
  const lifeBefore = opts.hp;
  el.innerHTML = `<div class="fs-card"><div class="fs-head"><b>Survie · ${escapeHtml(opts.unit.name)}</b><small>${foes.length} monstres</small></div>
    <div style="margin:6px 12px 0"><div class="sa-map"><div class="sa-wave">Vague ${opts.wave}<small>sur ${opts.maxWave}</small></div>${heartsHtml(lifeBefore, opts.max)}
      ${foesHtml(foes, { arrive: true })}${img(opts.unit.sprite, 'sa-hero')}</div></div>
    <div class="fs-bar sa-bar"><div class="fs-bar-top"><span>${opts.wave % 10 === 0 ? 'Gardiens de la vague' : 'Monstres de la vague'}</span><b class="num fs-pct">100 %</b></div>
      <div class="fs-bar-track"><div class="fs-bar-fill"></div></div></div>
    <div class="fs-foot"><div class="fs-result" aria-live="polite"></div><button type="button" class="fs-skip">Passer</button></div></div>`;
  root.appendChild(el);
  const map = el.querySelector('.sa-map');
  const fill = el.querySelector('.fs-bar-fill');
  const pct = el.querySelector('.fs-pct');
  const result = el.querySelector('.fs-result');
  const skip = el.querySelector('.fs-skip');
  const foeEls = [...el.querySelectorAll('.sa-foe')];
  const timers = [];
  let ended = false; let closed = false;
  const setBar = (left) => {
    fill.style.width = `${(left * 100).toFixed(1)}%`; pct.textContent = `${Math.round(left * 100)} %`;
    const alive = Math.ceil(left * foeEls.length - 1e-9);
    foeEls.forEach((f, i) => f.classList.toggle('dead', i >= alive));
  };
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
    timers.forEach(clearTimeout); timers.length = 0;
    map.classList.remove('hit');
    if (opts.won) { setBar(0); } else {
      setBar(hits.at(-1)?.left ?? 1);
      // défaite : les survivants arrivent sur le compagnon et une vie se brise
      foeEls.filter((f) => !f.classList.contains('dead')).forEach((f) => { f.style.left = f.dataset.side === 'l' ? '40%' : '60%'; });
      map.classList.add('ouch');
      el.querySelector('.sa-lives').outerHTML = heartsHtml(Math.max(0, opts.lives ?? lifeBefore - 1), opts.max).replace('sa-lives"', 'sa-lives hurt"');
    }
    result.className = `fs-result on ${opts.won ? 'win' : 'lose'}`;
    result.innerHTML = opts.won ? `Vague ${opts.wave} repoussée !` : `Défaite<small>${escapeHtml(opts.loseText ?? '')}</small>`;
    skip.textContent = 'Continuer';
    timers.push(setTimeout(close, calm ? 900 : 1800));
  };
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
  // Arrivée : à l'étage suivant du navigateur, tous les monstres marchent vers le milieu, des deux côtés.
  const idx = { l: 0, r: 0 };
  timers.push(setTimeout(() => { foeEls.forEach((f) => { const k = idx[f.dataset.side]++; f.style.left = `${stopX(f.dataset.side, k)}%`; }); }, 60));
  const t0 = calm ? 200 : 1700; // le temps de voir les monstres arriver
  const step = calm ? 260 : 320;
  hits.forEach((h, i) => {
    timers.push(setTimeout(() => {
      map.classList.remove('hit'); void map.offsetWidth; map.classList.add('hit');
      setBar(h.left);
      const pop = document.createElement('span');
      pop.className = 'sa-pop';
      pop.textContent = formatNumber(Math.max(1, Math.round(h.damage)));
      pop.style.left = `${(i % 2 ? 60 : 32) + (i % 3) * 3}%`; pop.style.top = `${34 + (i % 4) * 9}%`;
      map.appendChild(pop);
      timers.push(setTimeout(() => pop.remove(), 800));
    }, t0 + i * step));
  });
  timers.push(setTimeout(finish, t0 + hits.length * step + 250));
  return el;
}

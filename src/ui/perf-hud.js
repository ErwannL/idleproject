// v10.34 : compteur de performance caché, pour tester sur un vrai téléphone.
// Allumé seulement par l'adresse ?perf=1, ou 5 appuis sur le numéro de version dans Options.
// Éteint : aucune boucle, aucun minuteur ; un seul écouteur de clic (pour les 5 appuis).
import { GAME_VERSION } from '../version.js';

export const PERF_SCREENS = { '': 'Combat', inventory: 'Équipement', upgrades: 'Améliorations', companions: 'Compagnons', camp: 'Bastion', event: 'Événement' };
const SLOW_MS = 50;
const WINDOW_MS = 10000;
const VISUAL_MAX = 0.15;
const clear = (c) => !c || c === 'transparent' || /,\s*0\)$/.test(c);
export function isVisual(e, cs) {
  if (/^(IMG|SVG|VIDEO|PICTURE)$/i.test(e.tagName)) return true;
  if (cs.cursor === 'pointer' || cs.backgroundImage !== 'none' || !clear(cs.backgroundColor)) return true;
  return ['Top', 'Right', 'Bottom', 'Left'].some((d) => parseFloat(cs[`border${d}Width`]) > 0 && cs[`border${d}Style`] !== 'none' && !clear(cs[`border${d}Color`]));
}
const GAP = 5; // écart minimal (px) avec tout bouton ou texte du jeu

export const perfWanted = (search) => /(?:^|[?&])perf=1(?:&|$)/.test(search ?? '');
export const screenName = (tab) => PERF_SCREENS[tab ?? ''] ?? (tab ? `Autre (${tab})` : 'Combat');

// Modèle de l'appareil, lu dans l'agent utilisateur (Android : « ; SM-G991B Build/ » ; iPhone : « iPhone »).
export function deviceModel(ua = '') {
  const a = ua.match(/Android [\d.]+;\s*([^;)]+?)(?:\s+Build\/|\))/);
  if (a) return `${a[1].trim()} (Android)`;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Windows/.test(ua)) return 'PC Windows';
  if (/Mac OS X/.test(ua)) return 'Mac';
  if (/Linux/.test(ua)) return 'Linux';
  return 'inconnu';
}

// Texte court du rapport. stats : { [écran]: { frames, ms, worst, slow } }.
export function buildReport({ model, width, height, dpr, stats, version = GAME_VERSION }) {
  const lines = [`Ascendrya ${version} — rapport perf`, `Modèle : ${model}`, `Écran : ${width}x${height}`, `Densité : ${dpr}`];
  for (const name of Object.values(PERF_SCREENS)) {
    const s = stats[name];
    lines.push(s && s.frames ? `${name} : ${Math.round(s.frames * 1000 / s.ms)} img/s, pire ${Math.round(s.worst)} ms, >50 ms : ${s.slow}, ${Math.round(s.ms / 1000)} s`
      : `${name} : non visité`);
  }
  for (const [name, s] of Object.entries(stats)) {
    if (!Object.values(PERF_SCREENS).includes(name) && s.frames) lines.push(`${name} : ${Math.round(s.frames * 1000 / s.ms)} img/s, pire ${Math.round(s.worst)} ms, >50 ms : ${s.slow}`);
  }
  return lines.join('\n');
}

const CSS = `#perf-hud{position:fixed;left:2px;top:40%;z-index:2147483000;pointer-events:none;
font:12px/1.3 ui-monospace,Menlo,Consolas,monospace;color:#fff;background:rgba(0,0,0,.6);border-radius:6px;padding:3px 5px;max-width:170px}
#perf-hud.compact .ph-l2,#perf-hud.compact .ph-l3,#perf-hud.mini .ph-txt{display:none}#perf-hud.mini{padding:0;background:none}
#perf-hud.mini.open .ph-txt,#perf-hud.compact.open .ph-l2,#perf-hud.compact.open .ph-l3{display:block}#perf-hud.mini.open{background:rgba(0,0,0,.6);padding:3px 5px}
#perf-hud b{color:#ffd76a;font-weight:600}#perf-hud .bad{color:#ff8a80}
#perf-hud .ph-txt{width:16ch;white-space:nowrap}#perf-hud.compact:not(.open) .ph-txt{width:8ch}#perf-hud .ph-row{display:flex;gap:4px;align-items:flex-start}#perf-hud [data-ph=menu]{font-size:18px;line-height:1;padding:2px 6px}
#perf-hud button{pointer-events:auto;font:12px/1.2 ui-monospace,Menlo,Consolas,monospace;min-width:28px;min-height:28px;padding:4px 6px;border:1px solid #888;border-radius:4px;background:#333;color:#fff;cursor:pointer}
#perf-hud .ph-menu{display:none;flex-direction:column;gap:4px;margin-top:4px}#perf-hud.open .ph-menu{display:flex}`;

// getTab : () => onglet ouvert (ui.tab). Renvoie { start, stop, report, on }.
export function setupPerfHud(getTab, { win = globalThis.window, doc = globalThis.document } = {}) {
  let on = false, raf = 0, last = 0, el = null, paint = 0;
  const recent = []; // [t, durée] sur 10 s
  const stats = {};
  const view = () => screenName(getTab());

  // Place libre : aucun bouton ni texte du jeu sous le compteur (mesuré à chaque changement d'écran, puis chaque seconde).
  let placedFor = '', checkAt = 0, skip = 0, lastCheck = 0;
  const INTER = 'button,a[href],input,select,textarea,[data-action],[role=button],[onclick],summary';
  function obstacles() {
    const W = win.innerWidth, H = win.innerHeight, out = [];
    const add = (r) => { if (r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H) out.push(r); };
    const seen = (e) => !e.closest('#perf-hud') && (e.checkVisibility ? e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true);
    for (const e of doc.querySelectorAll(INTER)) if (seen(e)) add(e.getBoundingClientRect());
    // Cartes, tuiles, icônes, images : tout élément qui se voit (image, fond, cadre) ou qui se touche (curseur main),
    // sauf les grands fonds de page (plus de 15 % de l'écran), qui ne sont pas des objets du jeu.
    const big = W * H * VISUAL_MAX;
    for (const e of doc.body.querySelectorAll('*')) {
      if (e.closest('#perf-hud') || e.tagName === 'CANVAS') continue;
      const r = e.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1 || r.width * r.height > big || r.right <= 0 || r.bottom <= 0 || r.left >= W || r.top >= H) continue;
      if (!seen(e) || !isVisual(e, win.getComputedStyle(e))) continue;
      add(r);
    }
    const walk = doc.createTreeWalker(doc.body, 4 /* texte */);
    const range = doc.createRange();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.nodeValue.trim() || !n.parentElement || !seen(n.parentElement)) continue;
      range.selectNodeContents(n); for (const r of range.getClientRects()) add(r);
    }
    return out;
  }
  const hits = (obs, x, y, w, h) => obs.some((r) => r.left < x + w + GAP && r.right > x - GAP && r.top < y + h + GAP && r.bottom > y - GAP);
  function freeSpots(obs, w, h) {
    const W = win.innerWidth, H = win.innerHeight, xs = [2, W - w - 2], spots = [];
    for (let x = 14; x < W - w - 2; x += 12) xs.push(x);
    for (const x of xs) for (let y = 2; y <= H - h - 2; y += 6) if (!hits(obs, x, y, w, h)) spots.push([x, y]);
    return spots;
  }
  function place(nth = 0) {
    const obs = obstacles();
    for (const tier of ['', 'compact', 'mini']) {
      el.classList.remove('compact', 'mini', 'open'); if (tier) el.classList.add(tier);
      const r = el.getBoundingClientRect();
      const spots = freeSpots(obs, Math.ceil(r.width), Math.ceil(r.height));
      if (spots.length) { const [x, y] = spots[nth % spots.length]; el.style.left = `${x}px`; el.style.top = `${y}px`; el.dataset.tier = tier || 'full'; return true; }
    }
    el.dataset.tier = 'none'; return false;
  }
  function stillFree() {
    if (el.classList.contains('open')) return true;
    const r = el.getBoundingClientRect();
    return !hits(obstacles(), r.left, r.top, r.width, r.height);
  }
  let moves = 0, mo = null;
  // Un message ou un bouton qui apparaît après coup : vérification de la place à l'image suivante.
  const watch = (muts) => { if (muts.some((m) => !el?.contains(m.target))) checkAt = Math.min(checkAt, lastCheck + 300); }; // au plus ~3 fois par seconde

  function frame(t) {
    raf = win.requestAnimationFrame(frame);
    const v = view();
    if (v !== placedFor || t > checkAt) { // mesure : l'image suivante n'est pas comptée
      lastCheck = t;
      if (v !== placedFor) { placedFor = v; moves = 0; draw(t); place(); checkAt = t + 400; }
      else { if (!stillFree()) place(); checkAt = t + 1000; }
      skip = 2;
    }
    if (skip) { skip--; last = t; return; }
    if (last) {
      const d = t - last;
      if (d < 1000) { // onglet en arrière-plan : ignoré
        recent.push([t, d]);
        const s = (stats[view()] ??= { frames: 0, ms: 0, worst: 0, slow: 0 });
        s.frames++; s.ms += d; if (d > s.worst) s.worst = d; if (d > SLOW_MS) s.slow++;
      }
    }
    last = t;
    while (recent.length && recent[0][0] < t - WINDOW_MS) recent.shift();
    if (t - paint > 500) { paint = t; draw(t); }
  }

  function draw(t) {
    if (!el) return;
    const one = recent.filter(([at]) => at >= t - 1000);
    const fps = one.length;
    let worst = 0, slow = 0;
    for (const [, d] of recent) { if (d > worst) worst = d; if (d > SLOW_MS) slow++; }
    el.querySelector('.ph-txt').innerHTML = `<b>${fps}</b> img/s<span class="ph-l2"><br>pire 10 s <span class="${worst > SLOW_MS ? 'bad' : ''}">${Math.round(worst)} ms</span></span><span class="ph-l3"><br>&gt;50 ms : ${slow}<br>${view()}</span>`;
  }

  const report = () => buildReport({ model: deviceModel(win.navigator?.userAgent), width: win.innerWidth, height: win.innerHeight,
    dpr: Math.round((win.devicePixelRatio ?? 1) * 100) / 100, stats });

  async function copy() {
    const text = report();
    const btn = el.querySelector('[data-ph=copy]');
    try { await win.navigator.clipboard.writeText(text); btn.textContent = 'Copié ✓'; }
    catch {
      const ta = doc.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
      doc.body.append(ta); ta.select();
      let ok = false; try { ok = doc.execCommand('copy'); } catch { /* rien */ }
      ta.remove();
      if (!ok) win.prompt('Copiez ce texte :', text);
      btn.textContent = ok ? 'Copié ✓' : 'Copier le rapport';
    }
    win.setTimeout(() => { if (el) { btn.textContent = 'Copier le rapport'; el.classList.remove('open'); } }, 2000);
  }

  function start() {
    if (on) return; on = true;
    if (!doc.getElementById('perf-hud-css')) { const st = doc.createElement('style'); st.id = 'perf-hud-css'; st.textContent = CSS; doc.head.append(st); }
    el = doc.createElement('div'); el.id = 'perf-hud';
    el.innerHTML = '<div class="ph-row"><div class="ph-txt">…</div><button data-ph="menu" aria-label="Menu du compteur">≡</button></div>'
      + '<div class="ph-menu"><button data-ph="copy">Copier le rapport</button><button data-ph="move">Déplacer</button><button data-ph="off">Fermer le compteur</button></div>';
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-ph]'); if (!b) return; e.stopPropagation(); const k = b.dataset.ph;
      if (k === 'menu') el.classList.toggle('open');
      else if (k === 'copy') copy();
      else if (k === 'move') { moves += 37; place(moves); }
      else stop(); });
    doc.body.append(el);
    last = 0; placedFor = ''; raf = win.requestAnimationFrame(frame);
    if (win.MutationObserver) { mo = new win.MutationObserver(watch); mo.observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] }); }
  }
  function stop() {
    if (!on) return; on = false;
    win.cancelAnimationFrame(raf); raf = 0;
    mo?.disconnect(); mo = null; el?.remove(); el = null; recent.length = 0;
  }

  // 5 appuis rapides sur le numéro de version (Options).
  let taps = 0, tapAt = 0;
  doc.addEventListener('click', (e) => {
    if (getTab() !== 'options') return;
    let n = e.target, hit = false;
    for (let i = 0; n && i < 3 && !hit; i++, n = n.parentElement) hit = n.textContent?.trim() === GAME_VERSION;
    if (!hit) return;
    const now = Date.now();
    taps = now - tapAt < 1500 ? taps + 1 : 1; tapAt = now;
    if (taps >= 5) { taps = 0; on ? stop() : start(); }
  }, true);

  if (perfWanted(win.location?.search)) start();
  return { start, stop, report, get on() { return on; } };
}

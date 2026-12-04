// v10.34 : compteur de performance caché, pour tester sur un vrai téléphone.
// Allumé seulement par l'adresse ?perf=1, ou 5 tapes sur le numéro de version dans Options.
// Éteint : aucune boucle, aucun minuteur ; un seul écouteur de clic (pour les 5 tapes).
import { GAME_VERSION } from '../version.js';

export const PERF_SCREENS = { '': 'Combat', inventory: 'Équipement', upgrades: 'Améliorations', companions: 'Compagnons', camp: 'Bastion', event: 'Événement' };
const SLOW_MS = 50;
const WINDOW_MS = 10000;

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

const CSS = `#perf-hud{position:fixed;top:calc(env(safe-area-inset-top,0px) + 4px);left:4px;z-index:2147483000;pointer-events:none;
font:12px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#fff;background:rgba(0,0,0,.72);border-radius:6px;padding:4px 6px;max-width:170px}
#perf-hud b{color:#ffd76a;font-weight:600}#perf-hud .bad{color:#ff8a80}
#perf-hud button{pointer-events:auto;font:12px/1.2 inherit;font-family:inherit;margin-top:3px;padding:4px 6px;border:1px solid #888;border-radius:4px;background:#333;color:#fff;cursor:pointer}
#perf-hud button+button{margin-left:4px}`;

// getTab : () => onglet ouvert (ui.tab). Renvoie { start, stop, report, on }.
export function setupPerfHud(getTab, { win = globalThis.window, doc = globalThis.document } = {}) {
  let on = false, raf = 0, last = 0, el = null, paint = 0;
  const recent = []; // [t, durée] sur 10 s
  const stats = {};
  const view = () => screenName(getTab());

  function frame(t) {
    raf = win.requestAnimationFrame(frame);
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
    const one = recent.filter(([at]) => at >= t - 1000);
    const fps = one.length;
    let worst = 0, slow = 0;
    for (const [, d] of recent) { if (d > worst) worst = d; if (d > SLOW_MS) slow++; }
    el.querySelector('.ph-txt').innerHTML = `<b>${fps}</b> img/s<br>pire 10 s : <span class="${worst > SLOW_MS ? 'bad' : ''}">${Math.round(worst)} ms</span><br>&gt;50 ms : ${slow}<br>${view()}`;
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
    win.setTimeout(() => { if (el) btn.textContent = 'Copier le rapport'; }, 2000);
  }

  function start() {
    if (on) return; on = true;
    if (!doc.getElementById('perf-hud-css')) { const st = doc.createElement('style'); st.id = 'perf-hud-css'; st.textContent = CSS; doc.head.append(st); }
    el = doc.createElement('div'); el.id = 'perf-hud';
    el.innerHTML = '<div class="ph-txt">…</div><button data-ph="copy">Copier le rapport</button><button data-ph="off" aria-label="Fermer le compteur">✕</button>';
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-ph]'); if (!b) return; e.stopPropagation(); b.dataset.ph === 'copy' ? copy() : stop(); });
    doc.body.append(el);
    last = 0; raf = win.requestAnimationFrame(frame);
  }
  function stop() {
    if (!on) return; on = false;
    win.cancelAnimationFrame(raf); raf = 0;
    el?.remove(); el = null; recent.length = 0;
  }

  // 5 tapes rapides sur le numéro de version (Options).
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

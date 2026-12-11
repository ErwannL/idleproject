// v10.28.0 B2 : l'Expédition en PROGRESSION CONTINUE, comme le monde principal.
// « Partir en expédition » ouvre la scène plein cadre et enchaîne les étapes SANS revenir à la Carte : l'équipe marche
// vers la droite (le décor défile), une petite vague de 2 à 4 monstres de glace arrive, puis le gardien de l'étape (vrai
// combat de la 10.27 : FestBattleSim / FestBattleScene). À sa chute : bannière « Étape N », étoiles, monnaie, et on
// repart. Fin d'un monde (étapes 10 et 20) : fondu vers le monde suivant, bannière « Monde 2 · Forêt de sapins » et
// récompense de région. Étapes déjà à 3 étoiles : traversées en marche rapide (×4), sans combat.
// La course s'arrête quand le chrono d'un gardien tombe à 0 (« Défaite : renforce l'équipe »), à la fin de l'étape 30,
// ou quand le joueur touche « Arrêter » : récapitulatif (étapes gagnées, étoiles, monnaie, objets).
// Récompenses : TOUJOURS par l'action habituelle `festFight(n)` (main.js → core/fest.js), une fois par étape gagnée.
// « Réduire les animations » : pas de marche, chaque étape est jouée directement et le récapitulatif montre le résultat.
import { FEST_RULES } from '../data/fest.js';
import { EXPEDITION } from '../data/event-relics.js';
import { expeditionStatus } from '../core/event-expedition.js';
import { festRecord } from '../core/fest.js';
import { FestBattleScene, FestBattleSim, STEP, EXP_WORLDS } from '../render/fest-battle-scene.js';
import { ZONES } from '../data/zones.js';
import { ENEMIES } from '../data/enemies.js';
import { festBattleSpec } from './fest-battle.js';
import { escapeHtml, formatNumber, img } from './common.js';
import { festCoin, festGive } from './panels/event.js';
import { reduceMotion } from './prefs.js';

const PER = FEST_RULES.map.stagesPerRegion;
const TOTAL = FEST_RULES.map.regions * PER;
export const RUN_TIMING = { walk: 1.1, fastWalk: 0.28, banner: 1.4, world: 2.2, walkSpeed: 140 };

let run = null;
export const expRunOpen = () => Boolean(run);

const starsOf = (state) => expeditionStatus(state)?.byStage ?? {};
const worldName = (f, wi) => f.regions?.[wi] ?? EXP_WORLDS[wi]?.name ?? `Monde ${wi + 1}`;
const worldOf = (n) => Math.min(FEST_RULES.map.regions - 1, Math.floor((n - 1) / PER));

// Première étape à faire : la prochaine étape jamais franchie ; une fois les 30 franchies, la première qui n'a pas 3 étoiles.
// null : tout est à 3 étoiles. (Test du grand événement : avant, la course repartait de la 1re étape sans 3 étoiles, donc
// rejouait 20 étapes déjà franchies à chaque fois que la courbe du gardien rend les 3 étoiles difficiles. Rejouer reste possible sur la carte.)
export function runStart(state) {
  const cleared = festRecord(state)?.cleared ?? 0;
  if (cleared < TOTAL) return cleared + 1;
  const by = starsOf(state);
  for (let n = 1; n <= TOTAL; n++) if ((by[n] ?? 0) < 3) return n;
  return null;
}

// Monstres de la vague : ceux du monde de la fête (hors gardien de l'étape), 2 à 4 selon l'étape.
function waveOf(spec, n) {
  const z = ZONES[spec.zone] ?? ZONES.find((x) => x.id === 'mountains');
  const pool = (z?.enemies ?? []).filter((id) => ENEMIES[id] && id !== 'ogre' && id !== spec.guardian.type);
  return { wave: pool.length ? 2 + ((n - 1) % 3) : 0, waveTypes: pool.slice((n - 1) % Math.max(1, pool.length)).concat(pool) };
}

function barHtml(state, n) {
  const by = starsOf(state);
  const cleared = festRecord(state)?.cleared ?? 0;
  const segs = Array.from({ length: FEST_RULES.map.regions }, (_, wi) => {
    const ticks = Array.from({ length: PER }, (_, i) => {
      const k = wi * PER + i + 1;
      const st = k === n ? 'cur' : (by[k] ?? 0) >= 3 ? 'max' : k <= cleared ? 'done' : 'off';
      return `<i class="xr-tick ${st}${k % PER === 0 ? ' boss' : ''}" title="Étape ${k}${by[k] ? ` · ${by[k]}★` : ''}"></i>`;
    }).join('');
    return `<span class="xr-seg${worldOf(n) === wi ? ' on' : ''}"><small>${wi + 1}-${Math.max(1, Math.min(PER, n - wi * PER))}</small><span class="xr-ticks">${ticks}</span></span>`;
  }).join('');
  return `<div class="xr-bar" role="img" aria-label="Étape ${n} sur ${TOTAL}">${segs}</div>`;
}

function hudHtml(f, s) {
  return `<div class="fb-frame xr-frame">
    <header class="fb-head">
      <span class="fb-where"><b class="xr-stage">Étape ${s.n}</b><small class="xr-world">Monde ${worldOf(s.n) + 1} · ${escapeHtml(worldName(f, worldOf(s.n)))}</small></span>
      <span class="fb-foe"><span class="fb-foe-name"><small class="xr-rank">${escapeHtml(s.guardian.rank)}</small><b class="xr-foe">${escapeHtml(s.guardian.name)}</b></span>
        <span class="fb-hp" role="progressbar" aria-label="PV du gardien" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i class="fb-hp-lag"></i><i class="fb-hp-fill"></i><span class="fb-hp-txt num"></span></span></span>
      <span class="fb-time" aria-label="Temps restant">⏱ <b class="num">${Math.ceil(s.seconds)}</b><small>s</small></span>
    </header>
    <div class="xr-barwrap"></div>
    <div class="fb-stage"><canvas class="px fb-canvas" aria-label="Expédition : course continue"></canvas>
      <div class="xr-banner hidden" aria-live="polite"></div><div class="xr-fade"></div>
      <div class="fb-end hidden" role="dialog" aria-modal="true" aria-label="Récapitulatif de l'expédition"></div></div>
    <footer class="fb-foot">
      <span class="fb-track" aria-hidden="true"><i class="fb-track-fill"></i>${EXPEDITION.starCuts.map((c, i) => `<i class="fb-cut" style="left:${c * 100}%"><b>${'★'.repeat(3 - i)}</b></i>`).join('')}</span>
      <span class="fb-rule xr-rule"></span>
      <button type="button" class="m-btn fb-skip xr-stop">Arrêter</button>
    </footer></div>`;
}

const addGiven = (sum, g) => { for (const [k, v] of Object.entries(g ?? {})) if (typeof v === 'number') sum[k] = (sum[k] ?? 0) + v; };

function recapHtml(f, t, why) {
  const title = why === 'lost' ? 'Défaite : renforce l\'équipe' : why === 'end' ? 'Expédition terminée !' : why === 'stars' ? 'Tout est à 3 étoiles' : 'Expédition arrêtée';
  const rows = [
    `<span class="xr-rc"><small>Étapes gagnées</small><b class="num">${t.won}</b></span>`,
    `<span class="xr-rc"><small>Étoiles</small><b class="num">+${t.stars} ★</b></span>`,
    `<span class="xr-rc">${festCoin(f)}<small>${escapeHtml(f.currency ?? '')}</small><b class="num">+${formatNumber(t.coins)}</b></span>`,
  ];
  const gifts = [];
  if (Object.keys(t.given).length) gifts.push(`<span class="fb-gift"><small>Objets</small>${festGive(t.given)}</span>`);
  for (const r of t.relics) gifts.push(`<span class="fb-gift">${img('icon_chest')}<small>Relique : ${escapeHtml(r)}</small></span>`);
  for (const h of t.heroes) gifts.push(`<span class="fb-gift">${img('icon_summon')}<small>${escapeHtml(h)}</small></span>`);
  const log = t.log.length ? `<ol class="xr-log">${t.log.map((l) => `<li class="${l.won ? 'win' : 'lose'}"><b>Étape ${l.n}</b><span>${l.won ? `${'★'.repeat(l.got)}${'☆'.repeat(3 - l.got)}` : 'Défaite'}</span></li>`).join('')}</ol>` : '';
  const btns = why === 'lost' ? '<button type="button" class="m-btn fb-up">Améliorer le héros ›</button><button type="button" class="m-btn-gold fb-close">Retour à la carte</button>'
    : '<button type="button" class="m-btn-gold fb-close">Retour à la carte</button>';
  return `<div class="fb-end-card xr-recap ${why === 'lost' ? 'lose' : 'win'}"><b class="fb-end-title">${title}</b>
    <div class="xr-rcs">${rows.join('')}</div>${gifts.length ? `<div class="fb-gifts">${gifts.join('')}</div>` : ''}${log}<div class="fb-end-btns">${btns}</div></div>`;
}

// Ouvre la course. hooks = { done(totals), upgrade() }. Renvoie { ok } ou { error }.
export function openExpeditionRun(ui, hooks = {}) {
  if (run || typeof document === 'undefined') return { error: 'busy' };
  const state = ui.state;
  const start = runStart(state);
  if (start === null) return { error: 'stars' };
  const first = festBattleSpec(state, { kind: 'stage', n: start });
  if (first.error) return first;
  const f = first.f;
  const root = ui.root ?? document.getElementById('app');
  const calm = reduceMotion();
  const phone = Boolean(root?.classList?.contains('m-phone'));
  const totals = { won: 0, stars: 0, coins: 0, given: {}, relics: [], heroes: [], log: [] };

  const el = document.createElement('div');
  el.className = `fb-overlay fb-kind-stage xr-overlay${calm ? ' fb-calm' : ''}`;
  el.innerHTML = hudHtml(f, first);
  root.appendChild(el);
  if (ui.festHub) { ui.festHub.battle = true; ui.festHub.walk = null; }
  root.querySelector('.fest-hub')?.classList.add('fh-recede');
  const q = (sel) => el.querySelector(sel);
  const canvas = q('.fb-canvas');
  const ctx = { el, phase: 'walk', t: 0, n: start, s: first, sim: null, scene: null, walk: 0, raf: 0, last: 0, acc: 0, lag: 1, ended: false, why: null };
  run = ctx;

  const fit = () => {
    const box = q('.fb-stage');
    ctx.scene?.resize(Math.max(120, box.clientWidth), Math.max(120, box.clientHeight));
    if (ctx.ended || calm) ctx.scene?.frame(0);
  };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
  ro?.observe(q('.fb-stage'));

  // Prépare l'étape n : fiche, vrai combat (avec sa vague), scène du monde de l'étape. fast = déjà à 3 étoiles.
  const prepare = (n) => {
    const s = festBattleSpec(state, { kind: 'stage', n });
    if (s.error) return false;
    const fast = (starsOf(state)[n] ?? 0) >= 3;
    ctx.n = n; ctx.s = s; ctx.fast = fast; ctx.lag = 1;
    ctx.sim = new FestBattleSim(state, { type: s.guardian.type, boss: s.guardian.boss, rank: s.guardian.boss ? s.guardian.rank : null, zone: s.zone, level: s.level, seconds: s.seconds, need: s.need, have: s.have, seed: (Date.now() + n) >>> 0, ...waveOf(s, n) });
    const wid = EXP_WORLDS[worldOf(n)]?.id ?? null;
    ctx.scene = new FestBattleScene(canvas, ctx.sim, { calm, art: s.art, ground: s.ground, phone, world: f.art?.regions ? wid : null });
    ctx.scene.walk = ctx.walk;
    fit();
    // Bandeau du haut : étape, monde, gardien, barre des 30 étapes.
    q('.xr-stage').textContent = `Étape ${n}`;
    q('.xr-world').textContent = `Monde ${worldOf(n) + 1} · ${worldName(f, worldOf(n))}`;
    q('.xr-rank').textContent = fast ? 'Marche rapide' : s.guardian.rank;
    q('.xr-foe').textContent = fast ? 'Étape à 3 étoiles' : s.guardian.name;
    q('.xr-barwrap').innerHTML = barHtml(state, n);
    q('.xr-rule').textContent = fast ? 'Déjà à 3 étoiles : traversée sans combat (×4)'
      : `3 étoiles en moins de ${Math.round(s.seconds * EXPEDITION.starCuts[0])} s · défaite si le chrono tombe à 0`;
    el.classList.toggle('xr-fast', fast);
    el.classList.toggle('xr-boss', Boolean(s.guardian.boss));
    return true;
  };

  const hud = (dt) => {
    const { sim, s } = ctx;
    if (!sim) return;
    const frac = ctx.fast ? 0 : sim.frac;
    ctx.lag = Math.max(frac, ctx.lag - dt * 0.5);
    q('.fb-hp-fill').style.width = `${(frac * 100).toFixed(2)}%`;
    q('.fb-hp-lag').style.width = `${(ctx.lag * 100).toFixed(2)}%`;
    q('.fb-hp').setAttribute('aria-valuenow', String(Math.round(frac * 100)));
    q('.fb-hp-txt').textContent = ctx.fast ? '' : `${formatNumber(Math.max(0, s.need - sim.dealt))} PV`;
    q('.fb-time b').textContent = String(Math.ceil(ctx.fast ? 0 : sim.timeLeft));
    q('.fb-time').classList.toggle('low', !ctx.fast && !sim.killed && sim.timeLeft <= 5);
    q('.fb-track-fill').style.width = `${ctx.fast ? 100 : Math.min(100, (sim.fought / s.seconds) * 100).toFixed(2)}%`;
  };

  const banner = (html, cls = '') => {
    const b = q('.xr-banner');
    b.className = `xr-banner ${cls}`;
    b.innerHTML = html;
    void b.offsetWidth;
    b.classList.add('show');
  };
  const hideBanner = () => q('.xr-banner').classList.add('hidden');

  // Victoire / défaite de l'étape en cours : récompense par festFight, une fois.
  const settle = () => {
    const n = ctx.n;
    const r = ui.actions.festFight(n);
    const won = Boolean(r?.won);
    totals.log.push({ n, won, got: r?.stars?.got ?? 0 });
    if (!won) return { won: false, r };
    totals.won += 1;
    totals.stars += r.stars?.gained ?? 0;
    totals.coins += r.reward?.coins ?? 0;
    addGiven(totals.given, r.reward?.given);
    if (r.relic?.name) totals.relics.push(r.relic.name);
    if (r.hero?.name) totals.heroes.push(`${r.hero.name}${r.hero.isNew ? ' rejoint la troupe' : ` : ${r.hero.stars}★`}`);
    return { won: true, r };
  };

  const finish = (why) => {
    if (ctx.ended) return;
    ctx.ended = true;
    ctx.why = why;
    cancelAnimationFrame(ctx.raf);
    ctx.raf = 0;
    hideBanner();
    q('.xr-stop').classList.add('hidden');
    if (ctx.sim) hud(0);
    const box = q('.fb-end');
    box.innerHTML = recapHtml(f, totals, why);
    box.classList.remove('hidden');
    el.classList.add('fb-ended', why === 'lost' ? 'fb-lost' : 'fb-won');
    box.querySelector('.fb-close')?.addEventListener('click', close);
    box.querySelector('.fb-up')?.addEventListener('click', () => { close(); hooks.upgrade?.(); });
    box.querySelector('.fb-close')?.focus();
  };

  const close = () => {
    if (!ctx.ended) { finish('stop'); return; }
    ro?.disconnect();
    cancelAnimationFrame(ctx.raf);
    el.remove();
    document.removeEventListener('keydown', onKey, true);
    if (run === ctx) run = null;
    root.querySelector('.fest-hub')?.classList.remove('fh-recede');
    if (ui.festHub) ui.festHub.battle = null;
    hooks.done?.(totals);
  };
  const onKey = (ev) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    close();
  };
  document.addEventListener('keydown', onKey, true);
  q('.xr-stop').addEventListener('click', () => finish('stop'));

  // Étape suivante (ou fin). Changement de monde : fondu + bannière du monde, avant la marche.
  const next = () => {
    const n = ctx.n + 1;
    if (n > TOTAL) { finish('end'); return; }
    const newWorld = worldOf(n) !== worldOf(ctx.n);
    if (!prepare(n)) { finish('stop'); return; }
    if (newWorld && !calm) {
      ctx.phase = 'world'; ctx.t = 0;
      el.classList.add('xr-fading');
      banner(`<small>Nouveau monde</small><b>Monde ${worldOf(n) + 1} · ${escapeHtml(worldName(f, worldOf(n)))}</b>`, 'world');
    } else { ctx.phase = 'walk'; ctx.t = 0; }
  };

  // « Réduire les animations » : chaque étape est jouée directement, puis le récapitulatif.
  if (calm) {
    prepare(start);
    let why = 'end';
    for (let n = start; n <= TOTAL; n++) {
      if (n !== ctx.n && !prepare(n)) { why = 'stop'; break; }
      if (ctx.fast) continue;
      ctx.sim.finish();
      const out = settle();
      if (!out.won) { why = 'lost'; break; }
    }
    ctx.scene.frame(0);
    finish(why);
    return { ok: true, ctx };
  }

  prepare(start);
  ctx.phase = 'walk';

  // Une image de la course. dt en secondes (temps réel).
  const advance = (dt) => {
    const { sim, scene } = ctx;
    const w = sim.world;
    ctx.t += dt;
    if (ctx.phase === 'walk' || ctx.phase === 'world') {
      // L'équipe marche, le décor défile ; les monstres de l'étape attendent hors champ.
      const speed = RUN_TIMING.walkSpeed * (ctx.fast ? 4 : 1);
      ctx.walk += speed * dt;
      scene.walk = ctx.walk;
      w.hero.walking = true;
      const keep = w.enemies;
      w.enemies = [];
      scene.frame(dt);
      w.enemies = keep;
      hud(dt);
      if (ctx.phase === 'world' && ctx.t >= RUN_TIMING.world) { el.classList.remove('xr-fading'); hideBanner(); ctx.phase = 'walk'; ctx.t = 0; }
      else if (ctx.phase === 'walk' && ctx.t >= (ctx.fast ? RUN_TIMING.fastWalk : RUN_TIMING.walk)) {
        if (ctx.fast) { next(); return; }
        w.hero.walking = false;
        ctx.phase = 'fight'; ctx.t = 0; ctx.acc = 0;
      }
      return;
    }
    if (ctx.phase === 'fight') {
      ctx.acc += dt;
      let k = 0;
      while (ctx.acc >= STEP && k < 6) { sim.tick(); ctx.acc -= STEP; k += 1; }
      if (k === 6) ctx.acc = 0;
      scene.frame(dt);
      hud(dt);
      if (sim.done) {
        const out = settle();
        if (!out.won) { finish('lost'); return; }
        const r = out.r;
        const got = r.stars?.got ?? 0;
        const coins = r.reward?.coins ? `<span class="xr-b-gift">${festCoin(f)}<b class="num">+${formatNumber(r.reward.coins)}</b></span>` : '';
        const items = r.reward?.given && Object.keys(r.reward.given).length ? `<span class="xr-b-gift">${festGive(r.reward.given)}</span>` : '';
        banner(`<small>${r.replay ? 'Étape rejouée' : 'Étape franchie'}</small><b>Étape ${ctx.n}</b><span class="xr-b-stars">${'★'.repeat(got)}<i>${'★'.repeat(3 - got)}</i></span>${coins}${items}`, ctx.n % PER === 0 ? 'stage boss' : 'stage');
        q('.xr-barwrap').innerHTML = barHtml(state, ctx.n);
        ctx.phase = 'won'; ctx.t = 0;
      }
      return;
    }
    if (ctx.phase === 'won') {
      scene.frame(dt);
      if (ctx.t >= RUN_TIMING.banner) { hideBanner(); next(); }
    }
  };

  // Captures (outils) : images pas à pas, 1/60 s chacune, sans requestAnimationFrame.
  if (typeof window !== 'undefined' && window.__fbManual) {
    window.__xrFrame = (n = 1) => { for (let i = 0; i < n && !ctx.ended; i++) advance(STEP); return { phase: ctx.phase, n: ctx.n, ended: ctx.ended, why: ctx.why }; };
    hud(0);
    return { ok: true, ctx };
  }
  const tick = (ms) => {
    ctx.raf = 0;
    if (!el.isConnected || ctx.ended) return;
    const dt = Math.min(0.1, Math.max(0, (ms - (ctx.last || ms)) / 1000));
    ctx.last = ms;
    if (!document.hidden) advance(dt);
    if (!ctx.ended) ctx.raf = requestAnimationFrame(tick);
  };
  hud(0);
  ctx.raf = requestAnimationFrame(tick);
  return { ok: true, ctx };
}

// Captures et tests : course en cours.
export const expRunInfo = () => (run ? { phase: run.phase, n: run.n, ended: run.ended, why: run.why, fast: Boolean(run.fast) } : null);
if (typeof window !== 'undefined') window.__expRun = expRunInfo;

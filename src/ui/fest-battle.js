// v10.27.0 (B, D) : combat de l'Expédition et des Défis, montré à l'écran (avant : calculé d'un coup, sans rien voir).
// « Combattre » ouvre une scène par-dessus la Carte, qui se met en retrait : le décor de la région, l'équipe du joueur à
// gauche, le gardien à droite (render/fest-battle-scene.js : vrai moteur, vrai rendu), la barre de vie du gardien, le
// compte à rebours et les seuils des étoiles. À la fin : Victoire ou Défaite, étoiles gagnées, récompense.
// L'issue est celle des règles de la fête : la barre suit festFightPreview / challengePreview (mêmes calculs), et la
// récompense est donnée UNE fois, à la fin, par l'action habituelle (main.js festFight / festChallenge : festFight,
// startEventChallenge). Passer, Échap ou fermer en plein combat montrent la fin tout de suite (même issue).
// « Réduire les animations » : pas de combat animé, une image fixe de la scène et le bilan.
import { FEST_RULES } from '../data/fest.js';
import { EXPEDITION } from '../data/event-relics.js';
import { ZONES } from '../data/zones.js';
import { grandBoss } from '../data/grand-bosses.js';
import { currentFest, festFightPreview, festRecord, riftHostOf, riftPreview, riftZoneOf } from '../core/fest.js'; // v10.39 : riftPreview (la Brèche montrée comme l'Expédition)
import { challengePreview, challengeStatus } from '../core/event-challenges.js';
import { towerPreview } from '../core/event-tower.js'; // v10.39 : Tour des Épreuves
import { expeditionStatus } from '../core/event-expedition.js';
import { bossesForStage, enemyStats } from '../core/combat.js';
import { computeHeroStats } from '../core/stats.js';
import { FestBattleScene, FestBattleSim, STEP, festGuardian, preloadFestBattle } from '../render/fest-battle-scene.js';
import { escapeHtml, formatNumber, img } from './common.js';
import { festCoin, festGive } from './panels/event.js';
import { reduceMotion } from './prefs.js';

// Force de l'équipe et PV des gardiens, comme main.js (festFight, festChallenge).
export const festPower = (state) => ({ dps: computeHeroStats(state).dps, hpOf: (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp });
// Sol des 3 images de région (part de la hauteur où posent les pieds).
const REGION_GROUND = [0.86, 0.95, 0.88];
const zoneOf = (f) => { const id = (() => { try { return grandBoss(f.boss)?.zone; } catch { return null; } })(); const i = ZONES.findIndex((z) => z.id === id); return i >= 0 ? i : ZONES.findIndex((z) => z.id === 'mountains'); };
const fmtS = (s) => `${(Math.round(s * 10) / 10).toLocaleString('fr-FR')} s`;
const starRow = (n, cls = '') => `<span class="fb-stars ${cls}" role="img" aria-label="${n} étoile${n > 1 ? 's' : ''} sur 3">${[0, 1, 2].map((i) => `<i class="fb-star${i < n ? ' on' : ''}" style="--i:${i}">★</i>`).join('')}</span>`;

let open = null;
export const festBattleOpen = () => Boolean(open);

// Combat à montrer : { kind: 'stage', n } ou { kind: 'challenge', id }. Renvoie la fiche, ou { error }.
export function festBattleSpec(state, spec, now = undefined) {
  const f = currentFest(now);
  // v10.39 : la Faille de la petite fête (secondaire en mode Brèche) se joue aussi dans cette scène (décor et monstres du mois)
  if (!f || (f.kind !== 'grand' && !(f.kind === 'light' && (spec.kind === 'rift' || spec.kind === 'tower')))) return { error: 'closed' };
  if (f.phase !== 'play') return { error: 'pause' };
  const host = riftHostOf(f); // grand événement du même mois pour la petite fête (région, dessins)
  const per = FEST_RULES.map.stagesPerRegion;
  const zone = zoneOf(host);
  const zoneId = ZONES[zone]?.id;
  const power = festPower(state);
  // v10.39 : combat de la BRÈCHE montré comme celui de l'Expédition : même scène et même moteur, décor de la région du mois
  // (régions 1, 2, 3 de la Carte en montant les paliers), monstres de la région (core/fest.js riftFoesOf) : les premiers
  // tombent en avant-garde, le dernier (ou le grand boss au dernier palier) est le gardien. Issue : celle de riftFight.
  if (spec.kind === 'rift') {
    const p = riftPreview(state, power, now);
    if (!p) return { error: 'state' };
    const main = p.foes.find((x) => x.boss) ?? p.foes[p.foes.length - 1];
    const ri = Math.min(2, Math.floor(((p.floor - 1) * 3) / Math.max(1, p.floors)));
    const zi = ZONES.findIndex((z) => z.id === p.zone);
    const hearts = Math.max(0, p.hearts);
    return { kind: 'rift', floor: p.floor, title: `${f.kind === 'light' ? 'Faille' : 'Brèche'} · palier ${p.floor}/${p.floors}`, sub: host.regions?.[ri] ?? '', region: host.regions?.[ri] ?? '', art: host.art?.regions?.[ri] ?? null, ground: REGION_GROUND[ri],
      guardian: { type: main.id, boss: Boolean(main.boss), name: main.name, rank: main.boss ? 'Boss de la Brèche' : `Gardien du palier ${p.floor}` },
      wave: p.foes.length - 1, waveTypes: p.foes.filter((x) => x !== main).map((x) => x.id), hearts,
      zone: zi >= 0 ? zi : zone, level: p.level, seconds: p.seconds, need: p.need, have: p.have, win: p.win, stars: false, f, host };
  }
  // v10.39 : TOUR DES ÉPREUVES de la petite fête dans la même scène : décor de la région du mois, gardien de l'étage et sa règle.
  // Issue : celle de towerFight (towerPreview fait les mêmes calculs).
  if (spec.kind === 'tower') {
    const p = towerPreview(state, power, now);
    if (!p) return { error: 'state' };
    const ri = Math.min(2, Math.floor(((p.floor - 1) * 3) / Math.max(1, p.floors)));
    const zi = ZONES.findIndex((z) => z.id === riftZoneOf(f)?.id);
    return { kind: 'tower', floor: p.floor, title: `Tour · étage ${p.floor}/${p.floors}`, sub: host.regions?.[ri] ?? '', region: host.regions?.[ri] ?? '', art: host.art?.regions?.[ri] ?? null, ground: REGION_GROUND[ri],
      guardian: { type: p.boss.id, boss: true, name: p.boss.name, rank: `Gardien de l'étage ${p.floor}` }, rule: p.rule,
      zone: zi >= 0 ? zi : zone, level: p.level, seconds: p.seconds, need: p.need, have: p.have, win: p.win, stars: false, f, host };
  }
  if (spec.kind === 'challenge') {
    const st = challengeStatus(state, now);
    const c = st?.list.find((x) => x.id === spec.id);
    if (!c) return { error: 'unknown' };
    if (!c.open) return { error: 'locked' };
    if (c.problem) return { error: 'team', problem: c.problem };
    const p = challengePreview(state, c.id, power, now);
    if (!p) return { error: 'closed' };
    const ri = Math.min(2, Math.floor((c.stage - 1) / per));
    const g = festGuardian(zoneId, c.stage, { boss: c.mods.some((m) => m.instantRage) ? 1 : c.seconds >= 60 ? 2 : null });
    return { kind: 'challenge', id: c.id, title: c.name, sub: c.text, region: f.regions?.[ri] ?? '', art: f.art?.regions?.[ri] ?? null, ground: REGION_GROUND[ri],
      guardian: g, zone, level: c.level, seconds: p.seconds, need: p.need, have: p.have, win: p.win, stars: false, f };
  }
  const n = Number(spec.n);
  const rec = festRecord(state, now);
  if (!(n >= 1) || n > rec.cleared + 1 || n > FEST_RULES.map.regions * per) return { error: 'locked' };
  const p = festFightPreview(state, n, power, now);
  if (!p) return { error: 'closed' };
  const ri = Math.floor((n - 1) / per);
  const before = expeditionStatus(state, now)?.byStage?.[n] ?? 0;
  return { kind: 'stage', n, title: `Étape ${n}`, sub: f.regions?.[ri] ?? '', region: f.regions?.[ri] ?? '', art: f.art?.regions?.[ri] ?? null, ground: REGION_GROUND[ri],
    guardian: festGuardian(zoneId, n), zone, level: Math.max(1, state.records?.bestStage ?? state.maxStage ?? 1), seconds: FEST_RULES.map.fightSeconds,
    need: p.need, have: p.have, win: p.win, stars: true, before, replay: n <= rec.cleared, f };
}

function hudHtml(s) {
  const cuts = s.stars ? EXPEDITION.starCuts.map((c, i) => `<i class="fb-cut" style="left:${c * 100}%"><b>${'★'.repeat(3 - i)}</b></i>`).join('') : '';
  return `<div class="fb-frame">
    <header class="fb-head">
      <span class="fb-where"><b>${escapeHtml(s.title)}</b><small>${escapeHtml(s.kind === 'challenge' ? `Défi · ${s.sub}` : s.region)}</small></span>
      <span class="fb-foe"><span class="fb-foe-name"><small>${escapeHtml(s.guardian.rank)}</small><b>${escapeHtml(s.guardian.name)}</b></span>
        <span class="fb-hp" role="progressbar" aria-label="PV du gardien" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i class="fb-hp-lag"></i><i class="fb-hp-fill"></i><span class="fb-hp-txt num">${formatNumber(s.need)} PV</span></span></span>
      <span class="fb-time" aria-label="Temps restant">⏱ <b class="num">${Math.ceil(s.seconds)}</b><small>s</small></span>
    </header>
    <div class="fb-stage"><canvas class="px fb-canvas" aria-label="Combat contre ${escapeHtml(s.guardian.name)}"></canvas>
      <div class="fb-end hidden" role="dialog" aria-modal="true" aria-label="Bilan du combat"></div></div>
    <footer class="fb-foot">
      <span class="fb-track" aria-hidden="true"><i class="fb-track-fill"></i>${cuts}</span>
      <span class="fb-rule">${s.stars ? `3 étoiles si le gardien tombe en moins de ${Math.round(s.seconds * EXPEDITION.starCuts[0])} s, 2 en moins de ${Math.round(s.seconds * EXPEDITION.starCuts[1])} s` : s.kind === 'rift' ? `Vaincre le gardien en ${Math.round(s.seconds)} s · défaite : −1 cœur (${s.hearts} ${s.hearts > 1 ? 'restants' : 'restant'})` : s.kind === 'tower' ? `<b>${escapeHtml(s.rule.name)}</b> <span>${escapeHtml(s.rule.text)}</span> <span>Défaite : l'ascension s'arrête.</span>` : `Vaincre le gardien en ${Math.round(s.seconds)} s`}</span>
      <button type="button" class="m-btn fb-skip">Passer <small>(Échap)</small></button>
    </footer></div>`;
}

function endHtml(s, sim, r) {
  const f = s.f;
  const won = Boolean(r?.won);
  const lines = [];
  if (r?.error) lines.push(`<p class="fb-end-msg">${escapeHtml(r.problem ?? (r.error === 'pause' ? 'Échange en cours : les combats sont fermés.' : 'Combat impossible pour le moment.'))}</p>`);
  else if (won) lines.push(`<p class="fb-end-msg"><b>${escapeHtml(s.guardian.name)}</b> <span>vaincu en</span> ${(sim.realKill ?? sim.fought) < 1 ? '<b>moins d\'une seconde</b>' : `<b class="num">${fmtS(sim.realKill ?? sim.fought)}</b>`}</p>`); // v10.39 : nom, phrase et durée en morceaux séparés (traduisibles)
  else if (s.kind === 'tower') lines.push(`<p class="fb-end-msg">Gardien trop solide : l'ascension s'arrête.</p><small class="fb-end-sub">PV restants du gardien : <b class="num">${Math.round(sim.frac * 100)} %</b></small>`); // v10.39
  else if (s.kind === 'rift') lines.push(`<p class="fb-end-msg">Il restait <b class="num">${Math.round(sim.frac * 100)} %</b> des PV du gardien. ${r?.end ? 'Plus de cœur : la course s\'arrête.' : `−1 cœur : encore <b class="num">${Math.max(0, r?.hearts ?? 0)}</b> ${(r?.hearts ?? 0) > 1 ? 'cœurs' : 'cœur'}.`}</p>`); // v10.39
  else lines.push(`<p class="fb-end-msg">Il restait <b class="num">${Math.round(sim.frac * 100)} %</b> des PV du gardien. Renforce ton équipe et reviens.</p>`);
  let stars = '';
  if (s.stars && won && !r.error) {
    const got = r.stars?.got ?? 0;
    const best = r.stars?.stars ?? got;
    stars = `${starRow(got, 'big')}<small class="fb-end-sub">${r.stars?.gained ? `+${r.stars.gained} étoile${r.stars.gained > 1 ? 's' : ''}` : best >= 3 ? 'Étape maîtrisée : 3 étoiles' : `Meilleur score : ${best}/3 étoiles`}</small>`;
  }
  const gifts = [];
  if (won && s.kind === 'rift' && r.coins) gifts.push(`<span class="fb-gift">${festCoin(f)}<b class="num">+${formatNumber(r.coins)}</b><small>${escapeHtml(f.currency)}</small></span>`); // v10.39 : Brèche
  if (won && s.kind === 'rift' && r.given && Object.keys(r.given).length) gifts.push(`<span class="fb-gift">${festGive(r.given)}</span><small class="fb-end-sub">Première fois au palier ${r.floor}</small>`);
  if (won && s.kind === 'tower' && r.coins) gifts.push(`<span class="fb-gift">${festCoin(f)}<b class="num">+${formatNumber(r.coins)}</b><small>${escapeHtml(f.currency)}</small></span>`); // v10.39 : Tour
  if (won && r.reward?.coins) gifts.push(`<span class="fb-gift">${festCoin(f)}<b class="num">+${formatNumber(r.reward.coins)}</b><small>${escapeHtml(f.currency)}</small></span>`);
  if (won && r.reward?.given && Object.keys(r.reward.given).length) gifts.push(`<span class="fb-gift">${festGive(r.reward.given)}</span>`);
  if (won && r.relic) gifts.push(`<span class="fb-gift">${img('icon_chest')}<small>Relique : ${escapeHtml(r.relic.name ?? '')}</small></span>`);
  if (won && r.hero) gifts.push(`<span class="fb-gift">${img('icon_summon')}<small>${escapeHtml(r.hero.name ?? '')} ${r.hero.isNew ? 'rejoint la troupe' : `: ${r.hero.stars}★`}</small></span>`);
  if (won && (r.replay || r.again)) gifts.push(`<small class="fb-end-sub">${r.again ? 'Défi déjà réussi : récompense déjà reçue' : 'Étape déjà franchie : pas de monnaie, seulement les étoiles'}</small>`);
  const title = r?.error ? 'Combat annulé' : won ? 'Victoire !' : 'Défaite';
  const btns = won || r?.error || s.kind === 'rift' || s.kind === 'tower' ? '<button type="button" class="m-btn-gold fb-close">Continuer</button>'
    : '<button type="button" class="m-btn fb-up">Améliorer le héros ›</button><button type="button" class="m-btn-gold fb-close">Retour</button>';
  return `<div class="fb-end-card ${won ? 'win' : 'lose'}"><b class="fb-end-title">${title}</b>${stars}${lines.join('')}${gifts.length ? `<div class="fb-gifts">${gifts.join('')}</div>` : ''}<div class="fb-end-btns">${btns}</div></div>`;
}

// Ouvre un combat. hooks = { done(result, spec) } appelé à la fermeture.
export function openFestBattle(ui, spec, hooks = {}) {
  if (open || typeof document === 'undefined') return { error: 'busy' };
  const state = ui.state;
  const s = festBattleSpec(state, spec);
  if (s.error) return s;
  const root = ui.root ?? document.getElementById('app');
  const calm = reduceMotion();
  const phone = Boolean(root?.classList?.contains('m-phone'));
  const sim = new FestBattleSim(state, { type: s.guardian.type, boss: s.guardian.boss, zone: s.zone, level: s.level, seconds: s.seconds, need: s.need, have: s.have, seed: Date.now() >>> 0,
    ...(s.waveTypes?.length ? { wave: s.wave, waveTypes: s.waveTypes } : {}) }); // v10.39 : avant-garde de la Brèche
  preloadFestBattle([s.art]);
  const el = document.createElement('div');
  el.className = `fb-overlay fb-kind-${s.kind}${calm ? ' fb-calm' : ''}`;
  el.innerHTML = hudHtml(s);
  root.appendChild(el);
  if (ui.festHub) { ui.festHub.battle = true; ui.festHub.walk = null; }
  root.querySelector('.fest-hub')?.classList.add('fh-recede');
  const q = (sel) => el.querySelector(sel);
  const canvas = q('.fb-canvas');
  const hostArt = (s.host ?? s.f)?.art?.regions;
  const world = hostArt ? ['exp1', 'exp2', 'exp3'][hostArt.indexOf(s.art)] ?? null : null; // v10.28 (B)
  const scene = new FestBattleScene(canvas, sim, { calm, art: s.art, ground: s.ground, phone, world });
  const ctx = { el, sim, scene, s, raf: 0, acc: 0, last: 0, ended: false, result: null, lag: 1 };
  open = ctx;
  const fit = () => {
    const box = q('.fb-stage');
    const w = Math.max(120, box.clientWidth);
    const h = Math.max(120, box.clientHeight);
    scene.resize(w, h);
    if (ctx.ended || calm) scene.frame(0);
  };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
  ro?.observe(q('.fb-stage'));
  fit();

  const hud = (dt) => {
    const frac = sim.frac;
    ctx.lag = Math.max(frac, ctx.lag - dt * 0.5);
    q('.fb-hp-fill').style.width = `${(frac * 100).toFixed(2)}%`;
    q('.fb-hp-lag').style.width = `${(ctx.lag * 100).toFixed(2)}%`;
    q('.fb-hp').setAttribute('aria-valuenow', String(Math.round(frac * 100)));
    q('.fb-hp-txt').textContent = `${formatNumber(Math.max(0, s.need - sim.dealt))} PV`;
    q('.fb-time b').textContent = String(Math.ceil(sim.timeLeft));
    q('.fb-time').classList.toggle('low', !sim.killed && sim.timeLeft <= 5);
    q('.fb-track-fill').style.width = `${Math.min(100, (sim.fought / s.seconds) * 100).toFixed(2)}%`;
  };

  const end = () => {
    if (ctx.ended) return;
    ctx.ended = true;
    cancelAnimationFrame(ctx.raf);
    ctx.raf = 0;
    // La récompense : une seule fois, par l'action habituelle (mêmes règles que le calcul instantané d'avant).
    const r = s.kind === 'tower' ? ui.actions.eventTowerFight() /* v10.39 */ : s.kind === 'rift' ? ui.actions.riftFight(true) /* v10.39 */ : s.kind === 'challenge' ? ui.actions.festChallenge(s.id) : ui.actions.festFight(s.n);
    ctx.result = r;
    q('.fb-skip').classList.add('hidden');
    hud(0);
    const box = q('.fb-end');
    box.innerHTML = endHtml(s, sim, r ?? { error: 'closed' });
    box.classList.remove('hidden');
    el.classList.add('fb-ended', r?.won ? 'fb-won' : 'fb-lost');
    box.querySelector('.fb-close')?.addEventListener('click', close);
    box.querySelector('.fb-up')?.addEventListener('click', () => { close(); hooks.upgrade?.(); });
    box.querySelector('.fb-close')?.focus();
  };

  const skip = () => {
    if (ctx.ended) return;
    sim.finish();
    sim.world.events.length = 0;
    scene.settle(calm ? 1 : 20);
    end();
  };

  const close = () => {
    if (!ctx.ended) { skip(); return; } // fermer en plein combat : la fin est montrée (même issue)
    ro?.disconnect();
    cancelAnimationFrame(ctx.raf);
    el.remove();
    document.removeEventListener('keydown', onKey, true);
    if (open === ctx) open = null;
    root.querySelector('.fest-hub')?.classList.remove('fh-recede');
    if (ui.festHub) ui.festHub.battle = null;
    hooks.done?.(ctx.result, s);
  };
  const onKey = (ev) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (!ctx.ended) skip(); else close();
  };
  document.addEventListener('keydown', onKey, true);
  q('.fb-skip').addEventListener('click', skip);

  if (calm) { skip(); return { ok: true, ctx }; }

  // Captures (outils) : images pas à pas, 1/60 s chacune, sans requestAnimationFrame.
  if (typeof window !== 'undefined' && window.__fbManual) {
    window.__fbFrame = (n = 1) => {
      for (let i = 0; i < n && !ctx.ended; i++) { sim.tick(); scene.frame(STEP); hud(STEP); if (sim.done) end(); }
      return ctx.ended;
    };
    hud(0);
    return { ok: true, ctx };
  }
  const tick = (ms) => {
    ctx.raf = 0;
    if (!el.isConnected || ctx.ended) return;
    const dt = Math.min(0.1, Math.max(0, (ms - (ctx.last || ms)) / 1000));
    ctx.last = ms;
    if (!document.hidden) {
      ctx.acc += dt;
      let k = 0;
      while (ctx.acc >= STEP && k < 6) { sim.tick(); ctx.acc -= STEP; k += 1; }
      if (k === 6) ctx.acc = 0;
      scene.frame(dt);
      hud(dt);
    }
    if (sim.done) { end(); return; }
    ctx.raf = requestAnimationFrame(tick);
  };
  hud(0);
  ctx.raf = requestAnimationFrame(tick);
  return { ok: true, ctx };
}

// Captures et tests : combat en cours.
export const festBattleInfo = () => (open ? { time: open.sim.time, frac: open.sim.frac, killed: open.sim.killed, ended: open.ended, win: open.sim.win, guardian: open.s.guardian.type } : null);
if (typeof window !== 'undefined') window.__festBattle = festBattleInfo;

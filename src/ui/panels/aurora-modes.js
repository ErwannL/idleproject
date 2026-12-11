// v10.22 (3.5) : écrans des MODES du Festival des Aurores (core/aurora-modes.js) — Brèche, Pêche sur glace, Histoire,
// Missions. Une couche plein cadre (.aurora-mode, au-dessus de la page de l'événement) ; une seule action dorée par écran.
// Branchement (ui.js) : une ligne par action → auroraAction(ui, 'rift' | 'fishing' | 'story' | 'missions', value).
//   data-action="aurora-rift" sans valeur : ouvre l'écran ; data-value="close" : le ferme ; autres valeurs : gestes du mode.
import { AURORA_BLESSINGS, AURORA_FISHING, AURORA_RIFT, AURORA_STORY_RULES } from '../../data/aurora-modes.js';
import {
  auroraBalance, auroraFest, auroraTrialFinish, auroraTrialStart, auroraTrialState, auroraFishAuto, auroraFishBossFinish, auroraFishBossStart, auroraFishCast, auroraFishFight, auroraFishStatus, auroraMissions,
  auroraRiftCoins, auroraRiftFight, auroraRiftPick, auroraRiftQuit, auroraRiftStart, auroraRiftStatus,
  auroraStoryFight, auroraStoryStatus, auroraTrial, claimAuroraAll, claimAuroraMission,
} from '../../core/aurora-modes.js';
import { computeHeroStats } from '../../core/stats.js';
import { UNITS } from '../../data/banners.js';
import { openWorldBoss } from '../world-boss.js';
import { currentFest } from '../../core/fest.js';
import { festCoin } from './event.js'; // v10.22 (intégration) : vrais combats (Glacéris à la pêche, essais de l'Histoire)
import { bossesForStage, enemyStats } from '../../core/combat.js';
import { liveNow } from '../../core/live.js';
import { escapeHtml, formatNumber, img, rewardIcons } from '../common.js';

const MODES = {
  rift: { title: 'Brèche des Aurores', sub: 'Roguelite · 10 vagues · 3 cœurs', accent: '#b98cff' },
  fishing: { title: 'Pêche sur glace', sub: 'Mini-jeu · 5 lignes par jour', accent: '#7fd4ff' },
  story: { title: 'Histoire en 14 épisodes', sub: 'Un épisode par jour · rattrapable', accent: '#f3c13a' },
  missions: { title: 'Missions du Festival', sub: '5 par jour · 10 sur l\'événement', accent: '#7fe0a0' },
};
const power = (state) => ({ dps: computeHeroStats(state).dps, hpOf: (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp });
// v10.22 (intégration) : la même pièce d'Aurore que l'en-tête de la page de l'événement (une seule monnaie).
const coin = (n) => { const f = currentFest(); return `<span class="au-coin">${f?.kind === 'aurora' ? festCoin(f) : '<i aria-hidden="true">✦</i>'}${formatNumber(n)}</span>`; };
const pct = (p, n) => Math.round((100 * Math.min(p, n)) / Math.max(1, n));
const ddmm = (d) => `${String(d.getDate()).padStart(2, '0')}/12`;

// ---- Entrée unique (ui.js) ------------------------------------------------------------------------------------------
export function auroraAction(ui, mode, value = '') {
  if (!MODES[mode]) return;
  if (value === 'close') { closeAurora(ui); return; }
  if (!ui.auroraMode || ui.auroraMode.mode !== mode) ui.auroraMode = { mode, ep: null, last: null, t0: Date.now() };
  if (value) act(ui, mode, String(value));
  renderAurora(ui);
}
export function closeAurora(ui) {
  ui.auroraMode = null;
  ui.root?.querySelector('.aurora-mode')?.remove();
  ui.invalidate?.();
}

function after(ui, msg, color) {
  if (msg) ui.toast?.(msg, color);
  ui.invalidate?.();
}
function act(ui, mode, value) {
  const s = ui.state;
  const m = ui.auroraMode;
  if (mode === 'rift') {
    if (value === 'start') { if (auroraRiftStart(s)) after(ui, 'Brèche ouverte : vague 1', '#c9a8ff'); return; }
    if (value === 'fight') {
      const r = auroraRiftFight(s, power(s));
      if (r.error) return;
      m.last = r;
      after(ui, r.won ? `Vague ${r.floor} franchie : +${r.coins} Aurores` : `Vague ${r.floor} : gardien trop solide`, r.won ? '#7fe0a0' : '#ff8a6a');
      if (r.given && Object.keys(r.given).length) ui.chestReveal?.(r.given, `Brèche des Aurores · vague ${r.floor}`);
      return;
    }
    if (value === 'quit') { const r = auroraRiftQuit(s); if (r) { m.last = { end: r }; after(ui, `Brèche quittée : ${r.cleared} vague(s)`); } return; }
    if (value.startsWith('pick:')) { if (auroraRiftPick(s, value.slice(5))) after(ui, null); }
    return;
  }
  if (mode === 'fishing') {
    if (value === 'cast') {
      const period = AURORA_FISHING.gaugeMs * 2;
      const t = ((Date.now() - m.t0) % period) / AURORA_FISHING.gaugeMs;
      const pos = t <= 1 ? t : 2 - t; // même aller-retour que l'animation CSS
      const r = auroraFishCast(s, pos);
      if (r.error) return;
      m.last = r;
      after(ui, `${r.name} · ${String(r.weight).replace('.', ',')} kg : +${r.coins} Aurores${r.record ? ' · record !' : ''}`, r.quality === 'miss' ? '#ffd27a' : '#7fe0a0');
      return;
    }
    if (value === 'auto') { const r = auroraFishAuto(s); if (r) { m.last = r.lines.at(-1); after(ui, `Pêche auto : ${r.lines.length} lignes, +${r.coins} Aurores`); } return; }
    if (value === 'boss') { // v10.22 (intégration) : le vrai Glacéris (scène du World Boss), en combat court
      const ok = typeof document !== 'undefined' && openWorldBoss(s, {
        start: () => auroraFishBossStart(s, power(s)),
        finish: (setup, res) => {
          const r = auroraFishBossFinish(s, setup, res);
          if (!r) return null;
          after(ui, r.won ? `Glacéris repoussé : +${r.coins} Aurores` : 'Glacéris a filé sous la glace…', r.won ? '#7fe0a0' : '#ff8a6a');
          return { carte: true, won: r.won, title: r.won ? 'Glacéris repoussé !' : 'Glacéris a filé…', damage: r.damage, coins: r.coins, text: r.won ? `Glacéris repoussé sous la glace · +${r.coins} Aurores` : 'Glacéris a filé sous la glace… La prochaine morsure sera la bonne.', once: true };
        },
        left: () => 0, closed: () => renderAurora(ui),
      });
      if (!ok) { const r = auroraFishFight(s, power(s)); if (!r.error) after(ui, r.won ? `Glacéris repoussé : +${r.coins} Aurores` : 'Glacéris a filé sous la glace…', r.won ? '#7fe0a0' : '#ff8a6a'); }
    }
    return;
  }
  if (mode === 'story') {
    if (value.startsWith('ep:')) { m.ep = Number(value.slice(3)); return; }
    if (value === 'fight') {
      const r = auroraStoryFight(s, m.ep, power(s));
      if (r.error) return;
      m.last = r;
      if (r.won) m.ep = null; // épisode suivant
      after(ui, r.won ? `Épisode ${r.n} terminé : +${r.coins} Aurores` : `Épisode ${r.n} : l'ennemi tient bon`, r.won ? '#7fe0a0' : '#ff8a6a');
      if (r.won && (Object.keys(r.given).length || r.trial)) ui.chestReveal?.(r.given, `Épisode ${r.n}`, r.trial ? `Essai de ${r.trial.name} débloqué` : null);
      return;
    }
    if (value.startsWith('trial:')) { // v10.22 (intégration) : le vrai personnage entre dans l'équipe le temps d'un combat
      const hero = value.slice(6);
      const name = UNITS.find((u) => u.id === hero)?.name ?? hero;
      const ok = typeof document !== 'undefined' && openWorldBoss(auroraTrialState(s, hero), {
        start: () => auroraTrialStart(s, hero, power(s)),
        finish: (setup, res) => {
          const r = auroraTrialFinish(s, setup, res);
          if (!r) return null;
          after(ui, r.won ? `Essai de ${name} réussi${r.coins ? ` : +${r.coins} Aurores` : ''}` : `Essai de ${name} : l'ennemi tient bon`);
          return { carte: true, won: r.won, title: r.won ? `Essai de ${name} réussi !` : `Essai de ${name}`, damage: r.damage, coins: r.coins, text: r.won ? `${name} a combattu dans ton équipe${r.coins ? ` · +${r.coins} Aurores` : ''}.` : `${name} a combattu dans ton équipe. Renforce le héros et retente.` };
        },
        left: () => 1, closed: () => renderAurora(ui),
      });
      if (!ok) { const r = auroraTrial(s, hero, power(s)); if (!r.error) after(ui, r.won ? `Essai réussi${r.coins ? ` : +${r.coins} Aurores` : ''}` : 'Essai : l\'ennemi tient bon'); }
    }
    return;
  }
  if (mode === 'missions') {
    if (value === 'all') { const r = claimAuroraAll(s); if (r) { after(ui, `Missions : +${r.coins} Aurores`); if (Object.keys(r.given).length) ui.chestReveal?.(r.given, 'Missions du Festival'); } return; }
    const r = claimAuroraMission(s, value);
    if (r) { after(ui, `Mission réussie : +${r.coins} Aurores`); if (Object.keys(r.given).length) ui.chestReveal?.(r.given, 'Mission du Festival'); }
  }
}

// ---- Rendu ----------------------------------------------------------------------------------------------------------
export function renderAurora(ui) {
  if (!ui.auroraMode || typeof document === 'undefined') return;
  const root = ui.root ?? document.getElementById('app');
  if (!root) return;
  let el = root.querySelector('.aurora-mode');
  if (!el) { el = document.createElement('section'); root.appendChild(el); }
  const { mode } = ui.auroraMode;
  const M = MODES[mode];
  el.className = `aurora-mode au-${mode}`;
  el.style.setProperty('--au-accent', M.accent);
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', M.title);
  const now = liveNow();
  const f = auroraFest(now);
  const body = !f ? '<p class="au-empty">Le Festival des Aurores a lieu du 14 au 27/12.</p>'
    : mode === 'rift' ? riftHtml(ui.state, ui.auroraMode, now)
      : mode === 'fishing' ? fishHtml(ui.state, ui.auroraMode, now)
        : mode === 'story' ? storyHtml(ui.state, ui.auroraMode, now)
          : missionsHtml(ui.state, now);
  el.innerHTML = `<div class="au-sky" aria-hidden="true"></div>
    <header class="au-top"><button type="button" class="btn small au-back" data-action="aurora-${mode === 'fishing' ? 'fishing' : mode}" data-value="close" aria-label="Retour">‹ Retour</button>
      <div class="au-head"><b>${M.title}</b><small>${M.sub}${f ? ` · jour ${f.day}/14` : ''}</small></div>
      <div class="au-wallet" title="Aurores">${coin(auroraBalance(ui.state))}</div></header>
    <div class="au-body">${body}</div>`;
}

function riftHtml(state, m, now) {
  const st = auroraRiftStatus(state, now);
  const run = st.run;
  const dots = Array.from({ length: AURORA_RIFT.floors }, (_, i) => {
    const n = i + 1;
    const cls = run ? (n < run.floor ? 'done' : n === run.floor ? 'cur' : '') : n <= st.best ? 'best' : '';
    return `<span class="au-wave ${cls}${n === AURORA_RIFT.bossFloor ? ' boss' : ''}" title="Vague ${n}">${n === AURORA_RIFT.bossFloor ? '★' : n}</span>`;
  }).join('');
  const hearts = run ? `<div class="au-hearts" aria-label="${run.hearts} cœur(s)">${'♥'.repeat(Math.min(6, run.hearts))}</div>` : '';
  let main;
  if (run?.offer) {
    main = `<h3>Choisis une bénédiction</h3><div class="au-offer">${run.offer.map((id) => {
      const b = AURORA_BLESSINGS[id];
      return `<button type="button" class="au-bless-card" data-action="aurora-rift" data-value="pick:${id}">${img(b.icon)}<b>${escapeHtml(b.name)}</b><small>${escapeHtml(b.text)}</small></button>`;
    }).join('')}</div>`;
  } else if (run) {
    const boss = run.floor === AURORA_RIFT.bossFloor;
    main = `<h3>Vague ${run.floor}${boss ? ' · mini Aurorax' : ''}</h3>
      <p class="au-line">Victoire : +${auroraRiftCoins(run, run.floor)} Aurores${AURORA_RIFT.firstClear[run.floor] && !st.firsts.includes(run.floor) ? ` · ${rewardIcons(AURORA_RIFT.firstClear[run.floor])} (1re fois)` : ''}</p>
      ${run.blessings.length ? `<div class="au-owned">${run.blessings.map((b) => `<span class="au-chip">${escapeHtml(AURORA_BLESSINGS[b].name)}</span>`).join('')}</div>` : ''}
      <div class="au-actions"><button type="button" class="btn btn-gold au-go" data-action="aurora-rift" data-value="fight">Combattre ›</button>
      <button type="button" class="btn small" data-action="aurora-rift" data-value="quit">Quitter</button></div>`;
  } else {
    const end = m.last?.end;
    main = `<h3>${end ? `Course terminée : ${end.cleared}/10 vagues, +${end.coins} Aurores` : '1 bénédiction sur 3 entre deux vagues'}</h3>
      <p class="au-line">Record : ${st.best}/10 vagues · Vague 10 : un mini Aurorax</p>
      <div class="au-actions"><button type="button" class="btn btn-gold au-go" data-action="aurora-rift" data-value="start" ${st.stock > 0 ? '' : 'disabled'}>${st.stock > 0 ? 'Entrer ›' : 'Plus d\'entrée aujourd\'hui'}</button></div>`;
  }
  const codex = Object.entries(AURORA_BLESSINGS).map(([id, b]) => {
    const got = st.codex.includes(id);
    return `<div class="au-codex-item ${got ? 'got' : ''}">${img(b.icon)}<b>${got ? escapeHtml(b.name) : '???'}</b><small>${got ? escapeHtml(b.text) : 'À trouver'}</small></div>`;
  }).join('');
  return `<div class="au-cols">
    <section class="au-card au-main"><div class="au-stats"><span>Entrées <b>${st.stock}/${st.maxStock}</b></span><small>+${st.perDay} par jour</small>${hearts}</div>
      <div class="au-waves">${dots}</div>${main}</section>
    <section class="au-card au-side"><h3>Codex · ${st.codex.length}/6</h3><div class="au-codex">${codex}</div></section></div>`;
}

function fishHtml(state, m, now) {
  const st = auroraFishStatus(state, now);
  if (!st.open) return `<div class="au-cols"><section class="au-card au-main"><h3>La glace est encore trop fine</h3><p class="au-line">Ouverture le 21/12 (jour ${st.opensDay}).</p></section></div>`;
  const lines = Array.from({ length: st.lines }, (_, i) => `<span class="au-line-dot ${i < st.lines - st.left ? 'used' : ''}"></span>`).join('');
  const C = AURORA_FISHING.catches;
  const last = m.last ? `<p class="au-line">Dernière prise : <b>${escapeHtml(m.last.name)}</b> · ${String(m.last.weight).replace('.', ',')} kg · +${m.last.coins}</p>` : '';
  let main;
  if (st.bite) {
    main = `<div class="au-bite"><b>Glacéris mord à l'hameçon !</b><small>Mini-combat surprise · victoire : +${st.bite.coins} Aurores</small></div>
      <div class="au-actions"><button type="button" class="btn btn-gold au-go" data-action="aurora-fishing" data-value="boss">Combattre Glacéris ›</button></div>`;
  } else {
    const delay = -((Date.now() - m.t0) % (AURORA_FISHING.gaugeMs * 2));
    main = `<p class="au-line">Ferre quand le curseur est au centre (jauge de timing).</p>
      <div class="au-gauge" aria-hidden="true"><span class="g-good"></span><span class="g-perfect"></span><i class="g-cursor" style="animation-duration:${AURORA_FISHING.gaugeMs * 2}ms;animation-delay:${delay}ms"></i></div>
      <div class="au-actions"><button type="button" class="btn btn-gold au-go" data-action="aurora-fishing" data-value="cast" ${st.left ? '' : 'disabled'}>${st.left ? 'Ferrer !' : 'Plus de ligne aujourd\'hui'}</button>
      <button type="button" class="btn small" data-action="aurora-fishing" data-value="auto" ${st.left ? '' : 'disabled'}>Pêche auto (50 %)</button></div>`;
  }
  return `<div class="au-cols">
    <section class="au-card au-main"><div class="au-stats"><span>Lignes <b>${st.left}/${st.lines}</b></span><div class="au-lines">${lines}</div></div>${main}${last}</section>
    <section class="au-card au-side"><h3>Record de la semaine</h3><p class="au-record">${st.record.best ? `<b>${String(st.record.best).replace('.', ',')} kg</b><small>${escapeHtml(st.record.name)}</small>` : '<small>Aucune prise cette semaine</small>'}</p>
      <h3>Prises</h3><ul class="au-list">${Object.entries(C).map(([q, c]) => `<li><b>${escapeHtml(c.name)}</b><small>${q === 'perfect' ? 'Parfait' : q === 'good' ? 'Bien' : 'Raté'} · +${c.coins}</small></li>`).join('')}
      <li><b>Glacéris</b><small>10 % par lancer · mini-combat</small></li></ul></section></div>`;
}

function storyHtml(state, m, now) {
  const st = auroraStoryStatus(state, now);
  if (!m.ep || !st.episodes[m.ep - 1]?.open) m.ep = st.next ?? st.day;
  const ep = st.episodes[m.ep - 1];
  const chips = st.episodes.map((e) => `<button type="button" class="au-ep ${e.done ? 'done' : ''} ${e.n === ep.n ? 'sel' : ''}" data-action="aurora-story" data-value="ep:${e.n}" ${e.open ? '' : 'disabled'} title="${e.open ? escapeHtml(e.title) : `Ouvre le ${ddmm(e.date)}`}">${e.done ? '✓' : e.n}<small>${ddmm(e.date)}</small></button>`).join('');
  const scene = ep.scene.map((l) => `<p class="au-say"><b>${escapeHtml(l.who)}</b>${escapeHtml(l.text)}</p>`).join('');
  const trials = Object.entries(AURORA_STORY_RULES.trials).map(([n, t]) => {
    const open = st.trials.includes(t.hero);
    const tried = st.tried.includes(t.hero);
    return `<div class="au-trial ${open ? 'open' : ''}"><b>Essai de ${t.name}</b><small>${open ? (tried ? 'Essai réussi' : `+${AURORA_STORY_RULES.trialCoins} Aurores la 1re fois`) : `Épisode ${n} (${n === '7' ? '20/12' : '27/12'})`}</small>
      <button type="button" class="btn small" data-action="aurora-story" data-value="trial:${t.hero}" ${open ? '' : 'disabled'}>Essayer</button></div>`;
  }).join('');
  const give = AURORA_STORY_RULES.give[ep.n];
  return `<div class="au-eps">${chips}</div><div class="au-cols">
    <section class="au-card au-main"><h3>Épisode ${ep.n} · ${escapeHtml(ep.title)}</h3><div class="au-scene">${scene}</div>
      <p class="au-line">Combat court contre <b>${escapeHtml(ep.foe)}</b> · +${AURORA_STORY_RULES.coins} Aurores${give ? ` ${rewardIcons(give)}` : ''}</p>
      <div class="au-actions"><button type="button" class="btn btn-gold au-go" data-action="aurora-story" data-value="fight" ${ep.done ? 'disabled' : ''}>${ep.done ? 'Épisode terminé' : 'Combattre ›'}</button></div></section>
    <section class="au-card au-side"><h3>Épisodes terminés · ${st.done}/14</h3><p class="au-line">Essais de personnages</p>${trials}</section></div>`;
}

function missionRow(x) {
  return `<li class="au-mission ${x.done ? 'done' : ''}"><div class="au-m-txt"><b>${escapeHtml(x.label)}</b><span class="au-bar"><i style="width:${pct(x.p, x.n)}%"></i></span>
    <small>${formatNumber(x.p)}/${formatNumber(x.n)} · +${x.coins} ✦${x.give ? ` ${rewardIcons(x.give)}` : ''}</small></div>
    <button type="button" class="btn small" data-action="aurora-missions" data-value="${x.id}" ${x.ready ? '' : 'disabled'}>${x.done ? '✓' : 'Récupérer'}</button></li>`;
}
function missionsHtml(state, now) {
  const l = auroraMissions(state, now);
  const ready = [...l.daily, ...l.event].filter((x) => x.ready).length;
  return `<div class="au-actions au-all"><button type="button" class="btn btn-gold au-go" data-action="aurora-missions" data-value="all" ${ready ? '' : 'disabled'}>Tout récupérer${ready ? ` (${ready})` : ''}</button></div>
    <div class="au-cols"><section class="au-card au-main"><h3>Du jour · ${l.daily.filter((x) => x.done).length}/5</h3><ul class="au-list">${l.daily.map(missionRow).join('')}</ul></section>
    <section class="au-card au-side au-wide"><h3>De l'événement · ${l.event.filter((x) => x.done).length}/10</h3><ul class="au-list au-two">${l.event.map(missionRow).join('')}</ul></section></div>`;
}

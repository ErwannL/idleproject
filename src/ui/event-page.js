// v10.23 lot E : PAGE DU GRAND ÉVÉNEMENT (prompt 10.23 § E, image 05 en haut au milieu ; docs/plan-v1023.md § 3 lot E).
// Grande bannière du boss (silhouette tant que le dessin manque), les deux personnages (« Héros gratuit », « Invocation
// limitée »), 4 tuiles (Expédition, World Boss, Survie, Défis), 3 boutons (Missions, Récompenses, Boutique), barre du héros
// gratuit (freeHeroProgress) et accès direct à la bannière. PC : plein écran sans barre de défilement (events1023.css).
// Un seul bouton doré (Invoquer). Pastilles rouges : seulement ce qui est à récupérer.
// Actions des autres lots, branchées par leur nom : fest-hub-open (Carte, Missions, Boutique), fest-boss14 (C-2),
// fest-survival (C-3), fest-exp-side challenges (C-1), fest-exp-chest (C-1), fest-boss14-tier (C-2), fest-survival claim (C-3).
import { grandBoss } from '../data/grand-bosses.js';
import { festMissions, festRecord, festTotalStages } from '../core/fest.js';
import { freeHeroMax, freeHeroProgress, revealInfo } from '../core/event-heroes.js';
import { expeditionStatus } from '../core/event-expedition.js';
import { eventBossStatus } from '../core/event-boss.js';
import { survivalStatus } from '../core/event-survival.js';
import { challengeStatus } from '../core/event-challenges.js';
import { liveNow } from '../core/live.js';
import { festCycleAt } from '../data/fest.js';
import { SECONDARY_MODES } from '../data/seasons/index.js';
import { escapeHtml, formatNumber, img } from './common.js';
import { festCoin, festGive, festLeft, unitArt, unitName } from './panels/event.js';
import { bossArt } from './fest-hub.js';

const safe = (fn) => { try { return fn(); } catch { return null; } };

// Ce qui est à récupérer, par source (pastilles rouges).
export function pageClaimables(state, now = liveNow()) {
  const exp = safe(() => expeditionStatus(state, now));
  const boss = safe(() => eventBossStatus(state, now));
  const sv = safe(() => survivalStatus(state, now));
  const m = safe(() => festMissions(state, now));
  const chests = exp?.chests?.filter((c) => c.ready) ?? [];
  const tiers = boss?.tiers?.filter((t) => t.ready && !t.claimed) ?? [];
  const waves = sv?.rewards?.filter((r) => r.ready) ?? [];
  const missions = m ? Object.values(m).filter(Array.isArray).flat().filter((x) => x?.ready).length : 0;
  return { exp, boss, sv, chests, tiers, waves, missions, rewards: chests.length + tiers.length + waves.length, total: chests.length + tiers.length + waves.length + missions };
}

const badge = (n) => (n > 0 ? `<i class="ev-badge num" aria-label="${n} à récupérer">${n > 9 ? '9+' : n}</i>` : '');

function heroCard(id, kind) {
  if (!id) return `<span class="ev-pc ${kind} todo"><b>Personnage à venir</b></span>`;
  const info = revealInfo(id);
  const tag = kind === 'free' ? `<i class="ev-tag green">Héros gratuit<br>${escapeHtml(unitName(id))} · Épique</i>` : `<i class="ev-tag red">Invocation limitée<br>${escapeHtml(unitName(id))} · Légendaire</i>`;
  return `<span class="ev-pc ${kind}">${unitArt(id, 'ev-pc-img')}${info?.portraitTodo ? '<em>Portrait à faire</em>' : ''}${tag}</span>`;
}

function freeBar(p) {
  if (!p) return '';
  const pos = (i) => (i / (p.steps.length - 1)) * 100;
  let fill = 0;
  p.steps.forEach((s, i) => { if (s.got) fill = pos(i); });
  const dots = p.steps.map((s, i) => `<span class="ev-fb-step${s.got ? ' on' : ''}" style="left:${pos(i)}%"><small class="num">${s.at === 'shop' ? 'Boutique' : `Étape ${s.at}`}</small><i></i><small>${i === 0 ? escapeHtml(p.name) : '+1 copie'}</small></span>`).join('');
  return `<section class="ev-box ev-free"><b class="ev-h2 green">Obtenir ${escapeHtml(p.name)} (gratuit) · ${p.got}/${p.total}</b>
    <small>Étapes 10, 20 et 30 de l'Expédition, puis la boutique. Rien à payer.</small>
    <div class="ev-fb" role="progressbar" aria-valuenow="${p.got}" aria-valuemin="0" aria-valuemax="${p.total}"><i class="ev-fb-fill" style="width:${fill}%"></i>${dots}</div></section>`;
}

// v10.28.0 C : carte « <héros gratuit> au max » : 3 jauges (ce que le joueur possède / coût des 3 compétences au niveau 10),
// les exemplaires reçus de l'événement, et un bouton vers sa fiche (onglet Compétences).
const MAX_RES = { grimoire: ['Grimoires', 'icon_grimoire'], ascension: ['Pierres', 'icon_ascension'], mastery: ['Essences', 'icon_mastery'] };
export function maxCard(p) {
  if (!p) return '';
  const bars = p.res.map((r) => {
    const pct = r.need ? Math.min(100, Math.round((r.have / r.need) * 100)) : 100;
    return `<span class="ev-mx-r${r.have >= r.need ? ' ok' : ''}">${img(MAX_RES[r.key][1])}<small>${MAX_RES[r.key][0]}</small><i class="ev-mx-bar" role="progressbar" aria-valuenow="${Math.min(r.have, r.need)}" aria-valuemin="0" aria-valuemax="${r.need}"><i style="width:${pct}%"></i></i><b class="num">${r.need ? `${formatNumber(r.have)}/${formatNumber(r.need)}` : '✓'}</b></span>`;
  }).join('');
  return `<section class="ev-box ev-max"><b class="ev-h2 green">${escapeHtml(p.name)} au max</b>
    <small>${p.done ? 'Ses 3 compétences sont au niveau 10.' : 'Possédé / restant pour ses 3 compétences au niveau 10. L\'événement donne tout.'}</small>
    <span class="ev-mx">${bars}<span class="ev-mx-r cp">${img('icon_summon')}<small>Exemplaires</small><b class="num">${p.copies.got}/${p.copies.total}</b></span></span>
    <button type="button" class="m-btn ev-btn ev-mx-go" data-action="open-tab" data-value="companions" data-view='${escapeHtml(JSON.stringify({ companionSel: p.id, sheetOpen: 'companion', unitTab: 'skills' }))}'>Améliorer ${escapeHtml(p.name)} ›</button></section>`;
}

// v10.25.0 (B3) : calendrier des 4 semaines du mois (PC). Données réelles : dates du grand événement et du secondaire
// (eventsMonth → data/fest.js), World Boss du mois (f.boss) pendant les semaines du grand événement.
const DAY = 86400000;
const dd = (ms) => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
// Semaine après le grand événement : ce que dit vraiment le calendrier (festCycleAt) à mi-semaine.
function otherWeek(s, light) {
  const c = safe(() => festCycleAt(s + 3 * DAY));
  const l = c?.sheet?.kind === 'light' ? c.sheet : light;
  const [kind, name] = c?.phase === 'aurora' ? ['Festival', c.sheet?.title ?? 'Festival des Aurores']
    : c?.phase === 'secondary' ? ['Événement secondaire', l?.secondaryReady ? SECONDARY_MODES[l.secondaryMode]?.name ?? l.title : 'Mode du mois']
    : c?.phase === 'exchange' ? ['Échange', 'Boutique seule'] : ['À venir', 'Annoncé plus tard'];
  return `<span class="ev-wk-art ev-wk-none"><img class="px" src="assets/ui/art106/hud_event_rift.png" alt=""></span><span class="ev-wk-txt"><small>${kind}</small><b>${escapeHtml(name)}</b></span>`;
}
export function weeksHtml(f, light, now = liveNow()) {
  if (!f?.start) return '';
  const gb = safe(() => grandBoss(f.boss));
  const monthEnd = light?.end ?? f.start + 28 * DAY;
  const weeks = [0, 1, 2, 3].map((i) => {
    const s = f.start + i * 7 * DAY;
    const e = i === 3 ? Math.max(monthEnd, s + 7 * DAY) : s + 7 * DAY;
    const grand = s < f.end;
    const st = now >= e ? 'done' : now >= s ? 'on' : 'off';
    const what = grand
      ? `<span class="ev-wk-art">${bossArt(f.boss, 'ev-sil')}</span><span class="ev-wk-txt"><small>World Boss</small><b>${escapeHtml(gb?.name ?? '')}</b></span>`
      : otherWeek(s, light);
    return `<div class="ev-wk ${st}${grand ? ' grand' : ''}"${st === 'on' ? ' aria-current="true"' : ''}><span class="ev-wk-h"><b>Semaine ${i + 1}</b><small class="num">${dd(s)} → ${dd(e - 1)}</small>${st === 'on' ? '<i class="ev-wk-now">Cette semaine</i>' : st === 'done' ? '<i>Finie</i>' : ''}</span>${what}</div>`;
  }).join('');
  return `<section class="ev-box ev-weeks"><b class="ev-h2">Calendrier du mois</b><div class="ev-wk-row">${weeks}</div></section>`;
}

export function eventPageHtml(state, f, { pc = false, light = null } = {}) {
  const now = liveNow();
  const c = pageClaimables(state, now);
  const gb = safe(() => grandBoss(f.boss));
  const drawn = Boolean(f.art?.banner && f.art?.key); // v10.24 lot 4 : bannière de page `key` (1100×300) du mois
  const bg = drawn ? `linear-gradient(180deg,rgba(11,17,36,.55),rgba(11,17,36,0) 40%,rgba(11,17,36,0) 70%,rgba(11,17,36,.6)),url(${f.art.key})` : `linear-gradient(180deg,rgba(11,17,36,.15),rgba(11,17,36,.8)),url(assets/bg/${gb?.zone ?? 'mountains'}_far.png)`;
  const timer = f.phase === 'play' ? `⏳ Fin : ${festLeft(f.playEnd - now)}` : `🔁 Échange : ${festLeft(f.end - now)}`;
  const rec = festRecord(state);
  const exp = c.exp;
  const boss = c.boss;
  const sv = c.sv;
  const ch = safe(() => challengeStatus(state, now));
  // v10.24 lot 4 : 6 tuiles illustrées (art.tiles, PixelLab) ; sans dessin, l'icône du jeu comme avant.
  const T = f.art?.tiles ?? {};
  // v10.27.0 (B5) : tuile Expédition = aperçu des 3 régions de la Carte (leurs dessins) avec le chemin et la position du héros.
  const expPreview = () => {
    const R = f.art?.regions;
    if (!Array.isArray(R) || R.length < 3) return null;
    const total = festTotalStages();
    const at = Math.min(total, rec.cleared + 1);
    // chemin en lacet : bande 1 de gauche à droite, bande 2 de droite à gauche, bande 3 de gauche à droite
    const pt = (n) => { const i = n - 1; const band = Math.floor(i / 10); const k = (i % 10) / 9; const x = 8 + (band % 2 ? 1 - k : k) * 84; return [x, band * 33.3 + 21 + Math.sin(i * 0.9) * 5]; };
    const path = Array.from({ length: total }, (_, i) => pt(i + 1)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const done = rec.cleared > 0 ? Array.from({ length: rec.cleared }, (_, i) => pt(i + 1)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') : '';
    const [hx, hy] = pt(at);
    return `<span class="ev-tile-art ev-exp-prev" aria-hidden="true">${R.slice(0, 3).map((u) => `<i style="background-image:url(${u})"></i>`).join('')}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="ev-exp-road" d="${path}"/>${done ? `<path class="ev-exp-done" d="${done}"/>` : ''}</svg>
      <b class="ev-exp-me" style="left:${hx.toFixed(1)}%;top:${hy.toFixed(1)}%"></b></span>`;
  };
  const tile = (id, label, icon, sub, attrs, n) => {
    const art = T[id];
    const prev = id === 'adventure' ? expPreview() : null;
    if (prev) return `<button type="button" class="ev-tile t-${id} drawn" ${attrs}>${prev}
      <span class="ev-tile-txt"><b>${label}</b><small>${sub}</small></span>${badge(n)}</button>`;
    return `<button type="button" class="ev-tile t-${id}${art ? ' drawn' : ''}" ${attrs}>${art ? `<span class="ev-tile-art" style="background-image:url(${art})"></span>` : icon}
      <span class="ev-tile-txt"><b>${label}</b><small>${sub}</small></span>${badge(n)}</button>`;
  };
  const tiles = [
    tile('adventure', 'Expédition', img('icon_map'), exp ? `${exp.stars}/${exp.total} ★ · ${rec.cleared}/${festTotalStages()}` : `${rec.cleared}/${festTotalStages()}`, 'data-action="fest-hub-open" data-value="adventure"', c.chests.length),
    tile('boss', 'World Boss', img('icon_boss'), boss ? (boss.unlocked ? `${boss.triesLeft}/${boss.perDay} essais` : `🔒 étape ${boss.unlockStage}`) : 'Bientôt', boss ? 'data-action="fest-boss14"' : 'disabled', c.tiers.length),
    tile('survival', 'Survie', img('icon_heart'), sv ? `Record : vague ${sv.best}` : 'Bientôt', sv ? 'data-action="fest-survival"' : 'disabled', c.waves.length),
    tile('challenges', 'Défis', img('icon_damage'), ch ? `${ch.cleared}/${ch.list.length} réussis` : 'Bientôt', ch ? 'data-action="fest-exp-side" data-value="challenges"' : 'disabled', 0),
    tile('missions', 'Missions', img('icon_book'), c.missions ? `${c.missions} à récupérer` : 'Jour · Événement · Boss', 'data-action="fest-go" data-value="hub:missions"', c.missions),
    tile('shop', 'Boutique', festCoin(f), escapeHtml(f.currency), 'data-action="fest-go" data-value="hub:shop"', 0),
  ].join('');
  const feat = f.featured;
  const featInfo = revealInfo(feat);
  const back = pc ? '<button type="button" class="ev-back" data-action="events-open" data-value="now">‹ Événements</button>' : '';
  return `<header class="ev-top">${back}<span class="ev-head"><i class="ev-chip red">Grand événement (14 jours)</i>${drawn ? '' : `<b class="ev-h1">${escapeHtml(f.title)}</b>`}</span>
      <span class="ev-wallet">${festCoin(f)}<b class="num">${formatNumber(rec.coins)}</b><small>${escapeHtml(f.currency)}</small></span>
      <button type="button" class="ev-close" data-action="events-close" aria-label="${pc ? 'Fermer' : 'Retour aux événements'}">✕</button></header>
    <main class="ev-main ev-pg">
      <section class="ev-hero-band${drawn ? ' drawn' : ''}" style="background-image:${bg}">
        <span class="ev-band-txt">${drawn ? `<b class="ev-band-title">${escapeHtml(f.title)}</b>` : ''}<span class="ev-timer">${timer}</span></span>
        ${heroCard(f.freeHero, 'free')}
        ${drawn ? '<span class="ev-band-gap"></span>' : `<span class="ev-boss-big">${bossArt(f.boss, 'ev-sil big')}<b>${escapeHtml(gb?.name ?? '')}</b><em>Illustration de bannière : dessin à faire</em></span>`}
        ${heroCard(feat, 'banner')}
      </section>
      <section class="ev-tiles">${tiles}</section>
      <section class="ev-foot">
        ${freeBar(safe(() => freeHeroProgress(state, now)))}
        ${maxCard(safe(() => freeHeroMax(state, now)))}
        <section class="ev-box ev-summon"><b class="ev-h2">${escapeHtml(unitName(feat))}${featInfo?.title ? `, ${escapeHtml(featInfo.title)}` : ''}</b>
          <small>Bannière limitée · garantie et pitié habituelles</small>
          <button type="button" class="m-btn ev-btn ev-rw-btn" data-action="event-page-rewards">${img('icon_chest')}<b>Récompenses</b>${badge(c.rewards)}</button>
          <button type="button" class="m-btn-gold ev-gold" data-action="open-tab" data-value="summon">${img('icon_summon')}<span>Invoquer ›</span></button></section>
      </section>
      ${pc ? weeksHtml(f, light, now) : ''}
    </main>`;
}

// v10.24 lot 4bis : l'écran « Récompenses » a son propre module (ui/event-rewards.js), son propre bouton doré.
export { rewardsHtml } from './event-rewards.js';

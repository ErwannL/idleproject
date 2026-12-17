// v10.6 (partie 2) : des quêtes et des événements toujours visibles sur l'écran de jeu (disposition inspirée des jeux du
// genre, dessins et textes d'Ascendrya) :
//   1. « Chemin du héros » en haut à gauche, sous la carte de zone : image du monde, « CH. n », l'étape en cours des
//      Chroniques (une ligne, jamais coupée), une barre, la récompense en icônes, « Y aller » ou « Récupérer ». Quête
//      finie : la carte s'illumine d'or, les icônes volent vers la barre du haut, la suivante glisse à sa place.
//   2. « Carnet du jour » en 3 lignes sous la carte (les tâches les plus proches de la fin ; une tâche finie passe en
//      vert avec ✓). Sur téléphone, une seule puce « Carnet 4/8 ».
//   3. Colonne d'événements à droite, sous les boosts : Marché des Lueurs, Faille du jour, Roue, Arène, Bastion, Coffre du
//      jour (et la Prime rangée). Minuteur et pastille ; la plus urgente pulse doucement. Téléphone : 4 icônes et « + ».
//   4. « Prime du Héraut » : affiche qui arrive en glissant en haut au centre (boss de donjon, 6 h, récompense,
//      « Combattre ») ; refusable ; rangée dans la colonne si on ne la touche pas.
// Ces éléments remplacent le bandeau de quête, la puce « Faille du jour » et la tour du Bastion posée sur la scène.
import { escapeHtml, img, rewardIcons } from './common.js';
import { chronicleNow, chroniclesState } from '../core/chronicles.js';
import { daybookComplete, daybookOf, daybookTasks } from '../core/daybook.js';
import { daybookOpen } from './panels/daybook.js';
import { lightsEvent, lightsReady, LIGHTS_EVENT } from '../core/lights.js';
import { currentEvent } from '../core/ancients.js';
import { currentFest, festReady } from '../core/fest.js'; // v10.14 : Fêtes du mois
import { A1014, pickArt, preloadFestArt } from './fest-art.js'; // v10.14.1 : icône « Fête » avec repli
import { wheelReady } from '../core/wheel.js';
import { titanTriesLeft, titanToday } from '../core/titan.js';
import { arenaUnlocked } from '../core/arena.js';
import { bastionOf } from '../core/bastion.js';
import { bastionBadge } from './panels/camp.js';
import { activeBounty, maybeStartBounty } from '../core/herald-bounty.js';
import { liveNow } from '../core/live.js';
import { stageLabel } from '../core/combat.js';
import { calm as calmFx } from './ui-vfx.js';
import { UPGRADE_NAMES, bestOpenUpgrade, weakUpgrade } from '../core/guide.js'; // v10.8 : mur doux
import { betterItems, isUpgrade } from '../core/inventory.js';
import { canRebirth, rebirthMult, rebirthWorth } from '../core/rebirth.js';

const ART = 'assets/ui/art106/';
export const BOSS_ART = { crypt: 'boss_spectral_queen', sanctuary: 'boss_rotting_dryad', furnace: 'boss_magma_colossus', glacier: 'boss_frost_wyrm', citadel: 'boss_obsidian_tyrant' };
const FOLD_AFTER = 12000; // l'affiche de prime se range si on ne la touche pas (ms)
const DAY = 86400000;

const pad = (n) => String(n).padStart(2, '0');
export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
export function shortTime(ms) {
  const m = Math.max(0, Math.ceil(ms / 60000));
  if (m >= 1440) return `${Math.ceil(m / 1440)} j`;
  return m >= 60 ? `${Math.floor(m / 60)} h ${pad(m % 60)}` : `${m} min`;
}
const toMidnight = (now) => { const d = new Date(now); d.setHours(24, 0, 0, 0); return d - now; };

// Numéro du monde (chapitre) du record du joueur, de 1 à 12.
export function chapterOf(state) {
  const best = Math.max(state.maxStage ?? 1, state.records?.bestStage ?? 1);
  return Math.max(1, Math.min(12, Number(String(stageLabel(best)).split('-')[0]) || 1));
}

// v10.16 (B1) : la carte d'objectif montrée sur la scène (une seule) : 'bounty', 'path', 'carnet' ou null.
export function oneObjective({ bounty = false, path = false, carnet = false } = {}) {
  return bounty ? 'bounty' : path ? 'path' : carnet ? 'carnet' : null;
}

// Quête du « Chemin du héros » : l'étape en cours des Chroniques.
export function heroPathQuest(state) {
  const ch = chronicleNow(state);
  if (!ch) return null;
  const i = chroniclesState(state).claimed;
  return { title: ch.need, chapter: chapterOf(state), reward: ch.reward, ready: ch.ready, key: `${i}`, progress: ((i % 5) + (ch.ready ? 1 : 0)) / 5, step: (i % 5) + 1 };
}

// Les 3 tâches du Carnet à montrer : les moins loin de la fin d'abord, puis les finies.
export function carnetTop(state, open, now = Date.now()) {
  const tasks = daybookTasks(state, open, now);
  const todo = tasks.filter((t) => !t.done).sort((a, b) => b.n / b.target - a.n / a.target);
  const done = tasks.filter((t) => t.done);
  return { list: [...todo, ...done].slice(0, 3), done: done.length, total: tasks.length, chest: Boolean(daybookOf(state, now).chest) };
}

// Icônes de la colonne d'événements, dans l'ordre ; chacune : id, image, nom, minuteur, pastille, action, valeur, urgent.
export function eventColumn(ui, state, now = Date.now()) {
  const vis = (tab) => ui.tabVisible?.[tab] !== false;
  const out = [];
  const t = liveNow(now);
  const fest = currentFest(t);
  const ev = fest ? null : currentEvent(t);
  if (fest && vis('event')) {
    preloadFestArt(fest);
    const end = fest.phase === 'play' ? fest.playEnd : fest.end;
    out.push({ id: 'market', art: pickArt(`${A1014}hud_event_fest.png`, fest.kind === 'light' ? LIGHTS_EVENT.art.hud : `${ART}hud_event_pass.png`), name: fest.title, short: 'Fête', timer: fest.phase === 'play' ? shortTime(end - t) : 'échange', badge: festReady(state, t), action: fest.kind === 'aurora' ? 'fest-hub-open' : 'events-open', value: fest.kind === 'aurora' ? '' : 'now' /* v10.23 lot E : écran Événements */, soon: end - t < 3600000 });
  }
  if (ev && vis('event')) {
    const small = Boolean(lightsEvent(t));
    const ready = small ? lightsReady(state, t) : 0;
    out.push({ id: 'market', art: small ? LIGHTS_EVENT.art.hud : `${ART}hud_event_pass.png`, name: small ? LIGHTS_EVENT.title : 'Expédition', timer: shortTime(ev.end - t), badge: ready, action: 'open-tab', value: 'event', soon: ev.end - t < 3600000 });
  }
  if (vis('event')) {
    const tries = titanTriesLeft(state);
    out.push({ id: 'rift', art: `${ART}hud_event_rift.png`, name: 'Faille du jour', timer: shortTime(toMidnight(now)), badge: tries > 0 ? 1 : 0, action: 'rift-open', value: '', soon: tries > 0 && toMidnight(now) < 3600000, title: titanToday(now).name });
  }
  const wr = wheelReady(state, now);
  out.push({ id: 'wheel', art: `${ART}hud_event_wheel.png`, name: 'Roue', timer: wr ? 'prête' : shortTime(toMidnight(now)) /* v10.35 : « gratuit » débordait sur l'icône voisine (téléphone) */, badge: wr ? 1 : 0, action: 'wheel-open', value: '', ready: wr });
  if (vis('arena') && arenaUnlocked(state)) {
    const played = (daybookOf(state, now).counts.arena ?? 0) > 0;
    out.push({ id: 'arena', art: `${ART}hud_event_arena.png`, name: 'Arène', timer: state.arena?.floor ? `étage ${state.arena.floor}` : '', badge: played ? 0 : 1, action: 'open-tab', value: 'arena' });
  }
  if (bastionOf(state)) {
    const n = bastionBadge(state);
    out.push({ id: 'bastion', art: `${ART}hud_event_bastion.png`, name: 'Bastion', timer: '', badge: n, action: 'bastion-tower', value: '', ready: n > 0 });
  }
  const open = daybookOpen(ui);
  const book = daybookOf(state, now);
  const all = daybookComplete(state, open);
  out.push({ id: 'chest', art: `${ART}hud_event_daily_chest.png`, name: 'Coffre du jour', timer: book.chest ? 'demain' : '', badge: all && !book.chest ? 1 : 0, action: 'open-tab', value: 'daybook', ready: all && !book.chest });
  const b = activeBounty(state, now);
  if (b?.folded) out.splice(1, 0, { id: 'bounty', art: `${ART}hud_event_bounty.png`, name: 'Prime', timer: b.done ? 'prête' : shortTime(b.left), badge: b.done ? 1 : 0, action: 'bounty-open', value: '', ready: b.done, soon: b.left < 3600000 });
  // La plus urgente pulse : une récompense prête d'abord, sinon un minuteur sous 1 h.
  const hot = out.find((x) => x.ready || (x.badge && x.id === 'market')) ?? out.find((x) => x.soon);
  if (hot) hot.hot = true;
  return out;
}

function pathHtml(q) {
  if (!q) return '';
  const btn = q.ready ? '<span class="hq-btn gold">Récupérer</span>' : '<span class="hq-btn">Y aller</span>';
  return `<img class="px hq-world" src="${ART}hud_quest_chapter_${q.chapter}.png" alt="">
    <span class="hq-main"><small class="hq-kicker">Chemin du héros · Ch. ${q.chapter}</small><b class="hq-title">${escapeHtml(q.title)}</b>
    <span class="hq-bar"><i style="width:${Math.round(q.progress * 100)}%"></i></span>
    <span class="hq-foot"><span class="hq-reward">${rewardIcons(q.reward)}</span>${btn}</span></span>`;
}
function carnetHtml(c, phone, mphone) {
  // v10.14.2 (B1, téléphone) : une pastille d'une ligne (icône + « Carnet 0/8 » + point rouge quand le coffre du jour attend), à côté d'« Avance auto » ; elle ouvre le Carnet.
  if (mphone) {
    const full = c.total && c.done >= c.total;
    const dot = full && !c.chest ? '<i class="hq-carnet-dot" aria-label="Coffre à ouvrir"></i>' : '';
    return `<button class="hq-carnet-pill" data-action="open-tab" data-value="daybook">${img('icon_trophy')}<b>Carnet ${c.done}/${c.total}${full ? ' ✓' : ''}</b>${dot}</button>`;
  }
  // v10.9 (partie 4) : Carnet fini → une seule ligne verte, à la même place (rien d'autre ne bouge).
  if (c.total && c.done >= c.total) return `<button class="hq-carnet-done" data-action="open-tab" data-value="daybook">${img('icon_chest')}<b>Carnet ${c.done}/${c.total} · ${c.chest ? 'coffre du jour ouvert ✓' : 'ouvre le coffre du jour ›'}</b></button>`;
  if (phone) return `<button class="hq-carnet-chip" data-action="open-tab" data-value="daybook">${img('icon_trophy')}<b>Carnet ${c.done}/${c.total}</b></button>`;
  const rows = c.list.map((t) => {
    const act = t.done ? 'data-action="open-tab" data-value="daybook"' : t.action ? `data-action="${t.action}"` : `data-action="open-tab" data-value="${t.tab}"`;
    return `<button class="hq-task${t.done ? ' done' : ''}" ${act}>${img(t.icon)}<span>${escapeHtml(t.title)}</span><b class="num">${t.done ? '✓ ' : ''}${Math.min(t.n, t.target)}/${t.target}</b></button>`;
  }).join('');
  return `<button class="hq-carnet-title" data-action="open-tab" data-value="daybook">Carnet du jour · ${c.done} / ${c.total} ›</button>${rows}`;
}
// v10.7 (partie 2) : une rangée accrochée sous la bande du haut. max : nombre d'icônes qui tiennent dans la largeur
// libre (entre la carte de zone et les boosts) ; le reste passe dans « + », qui déplie une seconde rangée.
const SHORT = { market: 'Marché', rift: 'Faille', wheel: 'Roue', arena: 'Arène', bastion: 'Bastion', chest: 'Coffre', bounty: 'Prime' };
export const shortName = (x) => x.short ?? SHORT[x.id] ?? x.name; // v10.14 : « Fête » pendant les Fêtes du mois
// v10.33 (B.2) : une seule pastille rouge chiffrée dans la rangée (la plus utile : l'icône « chaude », sinon la première prête,
// sinon la première avec un badge) ; les autres passent en petit point discret (même information, sans crier).
export function loudDot(items) {
  const withBadge = items.filter((x) => x.badge);
  return withBadge.find((x) => x.hot) ?? withBadge.find((x) => x.ready) ?? withBadge[0] ?? null;
}
function columnHtml(items, max, expanded) {
  const loud = loudDot(items);
  const cut = items.length > max ? Math.max(1, max - 1) : items.length;
  const shown = expanded ? items : items.slice(0, cut);
  const more = items.length > cut ? `<button class="hq-ev hq-more" data-action="hq-more" aria-label="Plus d'événements" aria-expanded="${expanded}"><span class="hq-ev-art"><span class="hq-more-sign">${expanded ? '−' : '+'}</span></span><i class="hq-ev-timer empty">·</i><small>${expanded ? 'Moins' : `${items.length - cut} de plus`}</small></button>` : '';
  // v10.13 (8.1) : cadre carré (image centrée, contain), minuteur en pastille SOUS le cadre (elle mord sur son bord bas),
  // nom dessous, pastille rouge hors de l'image ; bord vert quand c'est prêt. Sans minuteur, la pastille garde sa place.
  return shown.map((x) => `<button class="hq-ev${x.hot ? ' hot' : ''}${x.ready ? ' ready' : ''}" data-hq="${x.id}" data-action="${x.action}" ${x.value ? `data-value="${x.value}"` : ''} title="${escapeHtml(x.title ?? x.name)}">
      <span class="hq-ev-art"><img class="px" src="${x.art}" alt=""></span>
      <i class="hq-ev-timer${x.timer ? '' : ' empty'}">${escapeHtml(x.timer || '·')}</i>
      ${x.badge ? (x === loud ? `<b class="hq-dot">${x.badge > 9 ? '9+' : x.badge}</b>` : '<b class="hq-dot quiet" aria-hidden="true"></b>') : ''}<small>${escapeHtml(shortName(x))}</small></button>`).join('') + more;
}
function bountyHtml(b) {
  return `<span class="hb-frame"></span><img class="px hb-boss" src="assets/ui/art102/${BOSS_ART[b.dungeon] ?? 'boss_frost_wyrm'}.png" alt="">
    <span class="hb-main"><small class="hb-kicker">Prime du Héraut</small><b class="hb-name">${escapeHtml(b.name)}</b>
    <b class="hb-clock num">${b.done ? 'Vaincu !' : clock(b.left)}</b><span class="hb-reward">${rewardIcons(b.reward)}</span></span>
    ${b.done ? '<img class="px hb-stamp" src="' + ART + 'hud_bounty_stamp.png" alt="">' : ''}
    <span class="hb-actions">${b.done ? '<button class="btn btn-gold hb-go" data-action="bounty-claim">Récupérer</button>'
      : `<button class="btn btn-gold hb-go" data-action="open-tab" data-value="dungeons" data-bounty="go">Combattre</button>`}
    <button class="hb-x" data-action="bounty-refuse" aria-label="Pas maintenant" title="Pas maintenant">×</button></span>`;
}

export class HudQuests {
  constructor(ui) {
    this.ui = ui;
    this.last = 0;
    this.sessionStart = typeof performance !== 'undefined' ? performance.now() : 0;
    const area = document.getElementById('stage-area');
    this.root = document.createElement('div');
    this.root.id = 'hud106';
    // v10.9 (partie 4) : colonne de gauche — Chemin du héros puis Carnet du jour, l'un sous l'autre, sans trou.
    this.root.innerHTML = `<div id="hq-left"><button id="hq-path" class="hidden" type="button" aria-label="Chemin du héros"></button>
      <div id="hq-carnet" class="hidden"></div></div><div id="hq-events" class="hidden"></div>
      <div id="hq-bounty" class="hidden" role="dialog" aria-label="Prime du Héraut"></div>`;
    area?.appendChild(this.root);
    this.path = this.root.querySelector('#hq-path');
    this.carnet = this.root.querySelector('#hq-carnet');
    this.events = this.root.querySelector('#hq-events');
    this.bounty = this.root.querySelector('#hq-bounty');
    this.expanded = false;
    this.path.addEventListener('click', () => this.onPath());
    this.root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]');
      if (!b) return;
      if (b.dataset.action === 'hq-more') { e.stopPropagation(); this.expanded = !this.expanded; this.events.dataset.h = ''; this.update(this.ui.state, true); }
      if (b.dataset.action === 'bounty-open') { e.stopPropagation(); this.unfold(); }
      if (b.dataset.bounty === 'go') this.touchedBounty = true;
    }, true);
  }

  get phone() { return Boolean(this.ui.phone) || (this.ui.rootBox ? this.ui.rootBox().w : (this.ui.root?.clientWidth ?? 1000)) < 560 || Boolean(this.ui.root?.classList.contains('hud-narrow')); } // v10.13 : scène étroite (panneau ouvert à côté) : mise en page compacte
  get mphone() { return Boolean(this.ui.root?.classList.contains('m-phone')); } // v10.13.1 : téléphone seulement (maquette t07) ; la scène étroite du PC garde sa mise en page
  // v10.6 (partie 7) : scène très large et basse (fenêtre large) : Carnet en puce, événements en rangée en haut à droite,
  // pour ne jamais recouvrir l'équipe ni le coffre.
  get wide() { const a = this.root.parentElement; return Boolean(a && a.clientWidth > 2 * a.clientHeight); }

  onPath() {
    const q = this.quest;
    if (!q) return;
    if (!q.ready) { this.ui.openTab?.('campaign'); return; }
    // Quête finie : éclat doré, icônes qui volent vers la barre du haut (claimFly via clickFx), la suivante glisse.
    this.path.classList.remove('hq-burst'); void this.path.offsetWidth; this.path.classList.add('hq-burst');
    const r = this.ui.actions.claimChronicle?.();
    if (r) { this.flyRewards(r.given); this.ui.toast?.(r.prize ? `${r.title} : ${r.prize}` : r.title); }
    this.slideNext = true;
    this.update(this.ui.state, true);
  }
  flyRewards(given) {
    if (!given || typeof document === 'undefined' || calmFx()) return;
    const from = this.path.querySelector('.hq-reward')?.getBoundingClientRect() ?? this.path.getBoundingClientRect();
    const targets = { gold: '[data-currency="gold"]', gems: '[data-currency="gems"]' };
    let k = 0;
    for (const [kind] of Object.entries(given)) {
      const t = document.querySelector(targets[kind] ?? '[data-currency="gems"]')?.getBoundingClientRect();
      if (!t) continue;
      const el = document.createElement('img');
      el.className = 'px hq-fly';
      el.src = `${ART}fx_reward_fly.png`;
      el.style.left = `${from.left + from.width / 2}px`; el.style.top = `${from.top + from.height / 2}px`;
      el.style.setProperty('--dx', `${t.left + t.width / 2 - from.left - from.width / 2}px`);
      el.style.setProperty('--dy', `${t.top + t.height / 2 - from.top - from.height / 2}px`);
      el.style.animationDelay = `${k++ * 120}ms`;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1200);
    }
  }
  unfold() {
    const a = this.ui.state?.heraldBounty?.active;
    if (!a) return;
    if (a.done) { const g = this.ui.actions.bountyClaim?.(); if (g) this.ui.chestReveal?.(g, 'Prime du Héraut'); return; }
    a.folded = false; this.shownAt = performance.now(); this.touchedBounty = true;
    this.update(this.ui.state, true);
  }

  // v10.7 (partie 2) : la rangée se pose juste sous la bande du haut, de la carte de zone (à gauche) aux boosts (à
  // droite) ; sur téléphone, sur toute la largeur. Renvoie le nombre d'icônes (64 px + écart) qui tiennent.
  placeRow() {
    const area = this.root.parentElement;
    // v10.32 (B1) : téléphone — aucune lecture de mise en page (getBoundingClientRect) : la largeur vient d'un ResizeObserver,
    // la rangée ne se repose que si cette largeur change (ou après un nouveau départ). Rangée de 4, pleine largeur.
    if (this.mphone && area) {
      if (this._rowArea !== area) {
        this._rowArea = area; this._rowW = area.clientWidth; this._rowKey = '';
        this._rowRO?.disconnect();
        if (typeof ResizeObserver !== 'undefined') { this._rowRO = new ResizeObserver(([e]) => { this._rowW = Math.round(e.contentRect.width); }); this._rowRO.observe(area); }
      }
      const AWm = this._rowW;
      if (!AWm) return 4;
      const keyM = `${AWm}`;
      if (this._rowKey !== keyM) {
        this._rowKey = keyM;
        const stm = this.events.style, Wm = `${Math.max(80, AWm - 12)}px`;
        if (stm.left !== '6px') stm.left = '6px';
        if (stm.maxWidth !== Wm) stm.maxWidth = Wm;
      }
      return 4;
    }
    const A = area?.getBoundingClientRect();
    if (!A?.width) return 4;
    // v10.11 : tout en px CSS de la scène (l'interface peut être zoomée : rectangles d'écran ÷ k).
    const k = A.width / Math.max(1, area.clientWidth);
    const vis = (id) => { const e = document.getElementById(id); if (!e || e.classList.contains('hidden') || e.offsetParent === null) return null; const r0 = e.getBoundingClientRect(); const r = { left: (r0.left - A.left) / k + A.left, right: (r0.right - A.left) / k + A.left, top: (r0.top - A.top) / k + A.top, width: r0.width / k }; return r.width && r.top - A.top < 140 ? r : null; };
    const AW = area.clientWidth;
    // v10.17.1 (7) : PC, fenêtre ouverte à droite : la colonne d'événements passe SOUS la carte de zone, à sa largeur, sur
    // plusieurs rangées (plus de défilement en largeur, plus rien sous la fenêtre) ; le Chemin du héros descend d'autant.
    const app = this.ui.root;
    const under = !this.mphone && Boolean(app?.classList.contains('panel-open') && app.classList.contains('side-ui'));
    if (app && app.classList.contains('ev-under') !== under) app.classList.toggle('ev-under', under);
    if (under) {
      const z = vis('zone-card');
      const zl = z ? Math.round(z.left - A.left) : 6, zw = z ? Math.round(z.width) : 270;
      const zone = document.getElementById('zone-card');
      const pill = document.getElementById('goals-pill');
      const bottomOf = (el) => (el && !el.classList.contains('hidden') && el.offsetParent ? el.offsetTop + el.offsetHeight : 0);
      const zb = Math.round(Math.max(bottomOf(zone), bottomOf(pill), zone ? zone.offsetTop + (parseFloat(getComputedStyle(zone, '::before').height) || 0) : 80));
      const st = this.root.style;
      const set = (k, v) => { if (st.getPropertyValue(k) !== v) st.setProperty(k, v); };
      // v10.33 (B.1) : le Chemin du héros se colle sous la carte de zone (un seul cadre) ; les événements passent dessous.
      const hl = this.root.querySelector('#hq-left');
      const lh = hl && !this.root.classList.contains('hidden') ? hl.offsetHeight : 0;
      const evTop = zb + (lh ? lh + 8 : 8);
      set('--hq-top', `${zb}px`);
      set('--ev-left', `${zl}px`); set('--ev-w', `${Math.max(150, zw)}px`); set('--ev-top', `${evTop}px`);
      set('--ev-bottom', `${evTop + (this.events.classList.contains('hidden') ? -8 : this.events.offsetHeight) + 8}px`);
      return 99;
    }
    let left = 6, right = AW - 6;
    if (!this.phone) {
      const z = vis('zone-card'); if (z) left = z.right - A.left + 8;
      // v10.13 (8.5) : les boosts et « Auto » sont sous la rangée (plus à côté) : seule la carte de zone borne la rangée.
      for (const id of []) { const r = vis(id); if (r && r.left - A.left > left + 60) right = Math.min(right, r.left - A.left - 8); }
    }
    const w = Math.max(80, right - left);
    const st = this.events.style;
    // v10.11 (4) : la rangée est centrée dans l'espace libre entre la carte de zone et les boosts.
    const used = Math.min(w, this.events.scrollWidth || w);
    const leftC = left; // v10.13 : la rangée est calée à droite (CSS), plus centrée
    const L = `${Math.round(leftC)}px`, W = `${Math.round(w - (leftC - left))}px`;
    if (st.left !== L) st.left = L;
    if (st.maxWidth !== W) st.maxWidth = W;
    if (this.mphone) return 4; // v10.14.2 (B1) : une seule rangée de 4 (3 icônes et « + » quand il y en a plus) ; le reste s'ouvre avec « + »
    const cell = this.phone ? 62 : 92; // v10.13 : cadre 76 px (56 sur téléphone) + écart
    return Math.max(2, Math.floor((w - 12) / cell));
  }

  // Appelée à chaque image ; le contenu ne change que deux fois par seconde (et seulement s'il change).
  update(state, force = false) {
    if (!state || typeof document === 'undefined') return;
    const now = performance.now();
    if (!force && now - this.last < 500) return;
    this.last = now;
    const ui = this.ui;
    const calm = ui.calmStart?.(state) ?? { early: false };
    // v10.13 (8.6) : une partie avancée (sauvegarde chargée, 0 s de jeu) montre ses événements tout de suite.
    const advanced = (state.records?.rebirths ?? 0) > 0 || (state.records?.bestStage ?? state.maxStage ?? 1) >= 20 || Boolean(state.unlocks?.legacy);
    const off = ui.layout === 'strip' || (calm.early && !advanced) || ui.arenaOpen || Boolean(state.dungeon || state.tower || state.challenge);
    this.root.classList.toggle('hidden', off);
    this.root.classList.toggle('hq-phone', this.phone);
    this.root.classList.toggle('hq-wide', !this.phone && this.wide);
    this.root.classList.toggle('hq-short', !this.phone && (this.root.parentElement?.clientHeight ?? 999) < 700); // v10.13 : scène basse (1366 × 768) : lignes de 36 px
    if (off) return;
    const t = Date.now();
    // v10.8 (partie 1) : mur doux — bloqué depuis 30 min de jeu sur la même étape : la carte « Comment devenir plus fort »
    // propose les 3 meilleures actions du moment, en images (une fois par heure au plus).
    if ((state.playSeconds ?? 0) - (state.recordAt ?? state.playSeconds ?? 0) >= 1800 && (state.playSeconds ?? 0) - (state.ui.wallCardAt ?? -1e9) >= 3600 && ui.$('modal')?.classList.contains('hidden')) {
      state.ui.wallCardAt = state.playSeconds ?? 0;
      wallCard(ui, state);
    }
    // 1. Chemin du héros
    const q = (this.quest = heroPathQuest(state));
    const ph = pathHtml(q);
    if (this.path.dataset.h !== ph) {
      const was = this.path.dataset.key;
      this.path.dataset.h = ph; this.path.innerHTML = ph; this.path.dataset.key = q?.key ?? '';
      if (was && q && was !== q.key) { this.path.classList.remove('hq-enter'); void this.path.offsetWidth; this.path.classList.add('hq-enter'); }
      fitLine(this.path.querySelector('.hq-title'));
    }
    this.path.classList.toggle('ready', Boolean(q?.ready));
    // 2. Carnet du jour
    const c = carnetTop(state, daybookOpen(ui), t);
    const ch = c.total ? carnetHtml(c, this.phone || (this.wide && (this.root.parentElement?.clientHeight ?? 0) < 560), this.mphone) : ''; // v10.13 : puce seulement si la scène est vraiment basse
    if (this.carnet.dataset.h !== ch) { this.carnet.dataset.h = ch; this.carnet.innerHTML = ch; }
    // 4. Prime du Héraut (avant la colonne : une prime rangée y prend sa place)
    const started = maybeStartBounty(state, t, (now - this.sessionStart) / 1000);
    if (started) { this.shownAt = now; this.touchedBounty = false; }
    const b = activeBounty(state, t);
    if (b && !b.folded && !this.touchedBounty && this.shownAt && now - this.shownAt > FOLD_AFTER) { ui.actions.bountyFold?.(); this.shownAt = 0; }
    const showPoster = Boolean(b && !state.heraldBounty.active?.folded);
    if (showPoster && !this.shownAt) this.shownAt = now;
    const bh = showPoster ? bountyHtml(b) : '';
    if (this.bounty.dataset.h !== bh) {
      const fresh = !this.bounty.dataset.h && bh;
      this.bounty.dataset.h = bh; this.bounty.innerHTML = bh;
      if (fresh) { this.bounty.classList.remove('hb-arrive'); void this.bounty.offsetWidth; this.bounty.classList.add('hb-arrive'); }
    }
    this.bounty.classList.toggle('hidden', !showPoster);
    // v10.16 (B1) : une seule carte d'objectif à la fois sur la scène — la Prime du Héraut pendant qu'elle s'affiche, sinon le
    // Chemin du héros, sinon le Carnet du jour. Le reste est dans Plus › Objectifs.
    const one = oneObjective({ bounty: showPoster, path: Boolean(q), carnet: Boolean(ch) });
    // v10.48 (n° 10) : visibilité décidée une seule fois ici (avant : montré plus haut puis caché ici, à chaque mise à jour).
    this.path.classList.toggle('hidden', one !== 'path');
    this.carnet.classList.toggle('hidden', one !== 'carnet');
    this.objective = one;
    // 3. Colonne d'événements
    const room = this.placeRow();
    const eh = columnHtml(eventColumn(ui, state, t), room, this.expanded);
    if (this.events.dataset.h !== eh) { this.events.dataset.h = eh; this.events.innerHTML = eh; }
    this.events.classList.toggle('hidden', !eh);
    this.events.classList.toggle('expanded-col', this.expanded);
    this.placeFree();
  }

  // v10.33 (B.1) : PC — place libre de la scène, pour que rien ne se pose sur un cadre : la colonne de gauche (carte de zone,
  // Chemin du héros, événements quand une fenêtre est ouverte) et les cadres de droite (événements, boosts, Avance auto).
  // Le bandeau « Moment fort », le titre « Monde n — … » et la ligne d'info déplacée (fenêtre ouverte) s'y rangent (v1033-chemin.css).
  placeFree() {
    const area = this.root.parentElement;
    if (!area || this.mphone || typeof document === 'undefined') return;
    const A = area.getBoundingClientRect();
    if (!A.width) return;
    const k = A.width / Math.max(1, area.clientWidth);
    const AW = area.clientWidth;
    const box = (el) => {
      if (!el || el.classList.contains('hidden') || el.offsetParent === null) return null;
      const r = el.getBoundingClientRect();
      return r.width && r.height ? { l: (r.left - A.left) / k, r: (r.right - A.left) / k, t: (r.top - A.top) / k, b: (r.bottom - A.top) / k } : null;
    };
    const on = !this.root.classList.contains('hidden');
    const under = Boolean(this.ui.root?.classList.contains('ev-under'));
    const zone = document.getElementById('zone-card');
    const zb = zone && zone.offsetParent ? zone.offsetTop + (parseFloat(getComputedStyle(zone, '::before').height) || zone.offsetHeight) : 0;
    const left = [box(zone), on ? box(this.path) : null, on ? box(this.carnet) : null, on && under ? box(this.events) : null].filter(Boolean);
    if (zb && left[0]) left[0].b = Math.max(left[0].b, zb);
    const right = [on && !under ? box(this.events) : null, box(document.getElementById('boost-group')), box(document.getElementById('auto-toggle'))].filter((r) => r && r.l > AW / 3);
    const colR = left.length ? Math.max(...left.map((r) => r.r)) : 0;
    const colB = left.length ? Math.max(...left.map((r) => r.b)) : 0;
    const top = right.filter((r) => r.t < 60);
    const topR = top.length ? Math.min(...top.map((r) => r.l)) : AW;
    const rightB = right.length ? Math.max(...right.map((r) => r.b)) : 0;
    const v = {
      '--free-l': `${Math.round(colR + 12)}px`, '--free-r': `${Math.max(12, Math.round(AW - topR + 12))}px`,
      '--free-top': `${Math.round(rightB + 12)}px`,
      '--col-b': `${Math.round(colB)}px`, '--col-w': `${Math.round(Math.max(150, colR - 12))}px`,
      // ligne d'info en position fixe (fenêtre ouverte) : coordonnées de la fenêtre
      '--col-b-vp': `${Math.round(A.top / k + colB + 8)}px`, '--col-l-vp': `${Math.round(A.left / k + 12)}px`,
      '--free-below': `${Math.round(Math.max(colB, rightB) + 10)}px`, // v10.47 : sous les cadres du haut
    };
    // v10.47 : passage trop étroit entre les cadres de gauche et de droite (moins de 320 px, fenêtre de 1116 px) : le « Moment
    // fort » ne s'y tasse plus en colonne d'un mot par ligne, il passe sous les cadres (v1047-combat.css).
    area.classList.toggle('free-narrow', topR - colR - 24 < 320);
    for (const [n, x] of Object.entries(v)) if (area.style.getPropertyValue(n) !== x) area.style.setProperty(n, x);
  }
}

function wallCard(ui, state) {
  const acts = [];
  // v10.9 (7 ter) : un objet meilleur passe en premier, avec son nom et son gain ; il ouvre la fenêtre de l'objet.
  const better = betterItems(state)[0];
  if (better) acts.push({ art: 'assets/ui/art106/item_weapon_sword.png', title: 'Équiper', text: `${better.item.name} : +${Math.round(better.pct)} %`, action: 'open-better', value: '' });
  const up = bestOpenUpgrade(state);
  if (up && up.cost <= state.gold && !weakUpgrade(state, up.key)) acts.push({ art: 'assets/ui/art106/badge_best_buy.png', title: 'Améliorer', text: UPGRADE_NAMES[up.key] ?? up.key, action: 'open-tab', value: 'upgrades' });
  if (!better && state.inventory.some((i) => isUpgrade(state, i))) acts.push({ art: 'assets/ui/art106/item_weapon_sword.png', title: 'Équiper', text: 'Un objet meilleur t\'attend', action: 'open-tab', value: 'inventory' });
  if (canRebirth(state) && rebirthWorth(state)) acts.push({ art: 'assets/ui/art98/phoenix_rebirth.png', title: 'Renaître', text: `×${String(Math.round(rebirthMult(state) * 100) / 100).replace('.', ',')} pour toujours`, action: 'open-tab', value: 'tree', view: { treeSeg: 'rebirth' } });
  if (state.bastion) acts.push({ art: 'assets/ui/art104/scene_tower.png', title: 'Bastion', text: 'Un chantier ou une recherche', action: 'bastion-tower', value: '' });
  acts.push({ art: 'assets/ui/art101/banner_dungeons.png', title: 'Donjons', text: 'Des objets d\'ensemble', action: 'open-tab', value: 'dungeons' });
  const tiles = acts.slice(0, 3).map((a) => `<button class="wall-tile" data-action="${a.action}" ${a.value ? `data-value="${a.value}"` : ''} ${a.view ? `data-view='${JSON.stringify(a.view)}'` : ''}><img class="px" src="${a.art}" alt=""><b>${escapeHtml(a.title)}</b><small>${escapeHtml(a.text)}</small></button>`).join('');
  ui.openModal?.(`<div class="wall-card"><h2 id="modal-title">Comment devenir plus fort</h2><p class="muted">Tu bloques sur cette étape : voici les 3 meilleures choses à faire maintenant.</p><div class="wall-tiles">${tiles}</div><button class="btn" data-action="close-modal">Plus tard</button></div>`);
}

// Le titre de l'étape tient sur une ligne, jamais coupé : la police descend jusqu'à 11 px s'il le faut.
function fitLine(el) {
  if (!el) return;
  el.style.fontSize = '';
  let size = parseFloat(getComputedStyle(el).fontSize) || 15;
  for (let i = 0; i < 8 && el.scrollWidth > el.clientWidth + 1 && size > 11; i++) { size -= 1; el.style.fontSize = `${size}px`; }
}

export const DAY_MS = DAY;

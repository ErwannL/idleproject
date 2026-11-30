// v10.23 lot E : ÉCRAN ÉVÉNEMENTS (prompt 10.23 § E, image 05 en haut à gauche ; docs/plan-v1023.md § 3 lot E).
// Onglets En cours / À venir / Calendrier. En cours : carte du grand événement (minuteur), carte du secondaire (verrouillée
// avant le 15 : « Débute dans … »), personnages du mois. La page du grand événement (ui/event-page.js) s'ouvre dans le même
// écran (vue 'page'). L'écran vit dans #app sous l'écran de la fête (z 8 < 9) : fermer la fête ramène ici.
// Lit seulement festCycleAt / festSheet / festMonth (data/fest.js) et currentFest : rien n'est simulé, un dessin absent reste
// une case « Dessin à faire » ou une silhouette.
import { FEST_RULES, festCycleAt, festMonth, festSheet } from '../data/fest.js';
import { SECONDARY_MODES } from '../data/seasons/index.js';
import { grandBoss } from '../data/grand-bosses.js';
import { currentFest } from '../core/fest.js';
import { revealInfo } from '../core/event-heroes.js';
import { liveNow } from '../core/live.js';
import { escapeHtml } from './common.js';
import { festLeft, unitArt, unitName } from './panels/event.js';
import { bossArt } from './fest-hub.js';
import { eventPageHtml, pageClaimables } from './event-page.js';

const TABS = [['now', 'En cours'], ['next', 'À venir'], ['calendar', 'Calendrier']];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const monthName = (key) => { const [y, m] = String(key).split('-').map(Number); return `${MONTHS[m - 1] ?? ''} ${y}`; };
const dm = (ms) => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
const bossName = (id) => { try { return grandBoss(id)?.name ?? id; } catch { return id; } };

// Grand événement et secondaire du mois du cycle (ou du mois annoncé pendant le Festival / l'échange de décembre).
export function eventsMonth(now = liveNow()) {
  const c = festCycleAt(now);
  if (!c) return null;
  const gSheet = c.sheet?.kind === 'grand' ? c.sheet : c.sheet?.kind === 'light' ? festSheet(c.sheet.sheet.replace(/-l$/, '-g')) : null;
  const lSheet = gSheet ? festSheet(gSheet.sheet.replace(/-g$/, '-l')) : null;
  return { cycle: c, grand: gSheet, light: lSheet };
}

export function openEventsScreen(ui, tab = 'now', view = 'list') {
  if (typeof document === 'undefined') return false;
  ui.events = { tab: TABS.some(([id]) => id === tab) ? tab : 'now', view };
  renderEventsScreen(ui);
  return true;
}
export function openEventPage(ui, { direct = false } = {}) {
  const f = currentFest();
  if (!f || f.kind !== 'grand') return openEventsScreen(ui, 'now');
  const ok = openEventsScreen(ui, ui.events?.tab ?? 'now', 'page');
  if (ok && ui.events) ui.events.direct = direct; // v10.24.3 : ouverte depuis l'onglet Événement → la croix ramène au jeu
  return ok;
}
// v10.25.0 (B4) : sur PC, la croix ferme toujours l'écran (retour au jeu) ; « ‹ Événements » ramène à la liste.
// Téléphone inchangé : depuis la liste, la croix de la page revient à la liste.
export function closeEventsScreen(ui) {
  const phone = ui.root?.classList?.contains('m-phone');
  if (phone && ui.events?.view === 'page' && !ui.events.direct) { ui.events.view = 'list'; renderEventsScreen(ui); return; }
  ui.events = null;
  ui.root?.querySelector('.ev1023')?.remove();
}

export function renderEventsScreen(ui) {
  if (!ui.events || typeof document === 'undefined') return;
  const root = ui.root ?? document.getElementById('app');
  if (!root) return;
  const f = currentFest();
  if (ui.events.view === 'page' && (!f || f.kind !== 'grand')) ui.events.view = 'list';
  let el = root.querySelector('.ev1023');
  const keep = el?.querySelector('.ev-main')?.scrollTop ?? 0;
  if (!el) {
    el = document.createElement('div');
    el.setAttribute('role', 'dialog');
    root.appendChild(el);
  }
  const page = ui.events.view === 'page';
  el.className = `ev1023 ${page ? 'ev-page' : 'ev-list'}`;
  el.setAttribute('aria-label', page ? f.title : 'Événements');
  el.style.setProperty('--ev-accent', /^#[0-9a-f]{6}$/i.test(f?.accent ?? '') ? f.accent : '#c9a14a');
  // v10.24.4 : redessiné chaque seconde, mais le contenu n'est remplacé que s'il a changé. Avant, toute la page (images
  // comprises) était reconstruite chaque seconde : le téléphone ramait et un toc pouvait tomber entre deux versions du bouton.
  const html = page ? eventPageHtml(ui.state, f, { pc: !root.classList?.contains('m-phone'), light: eventsMonth()?.light }) : listHtml(ui.state, ui.events.tab);
  if (el.__html === html) return;
  el.__html = html;
  el.innerHTML = html;
  const main = el.querySelector('.ev-main');
  if (main) main.scrollTop = keep;
}

function listHtml(state, tab) {
  const now = liveNow();
  const m = eventsMonth(now);
  const claim = m?.cycle.phase === 'grand' ? pageClaimables(state).total : 0;
  const tabs = TABS.map(([id, label]) => `<button type="button" class="ev-tab${id === tab ? ' on' : ''}" data-action="events-open" data-value="${id}" aria-pressed="${id === tab}">${label}${id === 'now' && claim ? '<i class="ev-dot" aria-label="À récupérer"></i>' : ''}</button>`).join('');
  const body = !m ? '<div class="ev-card ev-empty">Aucun événement pour l\'instant. Le premier grand événement commence le 1er janvier 2027.</div>'
    : tab === 'next' ? nextHtml(m, now) : tab === 'calendar' ? calendarHtml(m, now) : nowHtml(state, m, now, claim);
  return `<header class="ev-top"><b class="ev-h1">Événements</b><button type="button" class="ev-close" data-action="events-close" aria-label="Fermer">✕</button></header>
    <nav class="ev-tabs" role="tablist">${tabs}</nav>
    <main class="ev-main">${body}</main>`;
}

// Bannière : le dessin du mois s'il existe, sinon le décor du monde et la silhouette du boss (« Dessin à faire »).
function bannerBg(g) {
  if (g?.art?.banner) return `linear-gradient(90deg,rgba(11,17,36,.82),rgba(11,17,36,0) 58%),url(${g.art.banner})`;
  return `linear-gradient(90deg,rgba(11,17,36,.92),rgba(11,17,36,.35)),url(assets/bg/${grandBoss(g.boss)?.zone ?? 'mountains'}_far.png)`;
}

// v10.26.0 (F4) : la bannière du mois n'a plus de héros dessinés ; les vrais portraits HD (data/event-units.js `portrait`) sont posés
// par-dessus, Bram (gratuit) à gauche du boss, Hivria (bannière) à droite. Décoratifs : la rangée « Personnages du mois » garde les liens ;
// sur PC elle perd alors ses vignettes (chaque héros montré une fois), sur téléphone la carte est trop étroite : vignettes dans la rangée.
function bannerHeroes(g) {
  const one = (id, kind) => (id ? `<span class="ev-ch ${kind}">${unitArt(id, 'ev-ch-img')}</span>` : '');
  return `<span class="ev-card-heroes" aria-hidden="true">${one(g.freeHero, 'free')}${one(g.featured, 'banner')}</span>`;
}

function grandCard(state, g, now, claim, cycle) {
  const live = currentFest(now);
  const on = cycle.phase === 'grand' && live?.kind === 'grand';
  const when = on ? `⏳ ${festLeft(g.end - now)}` : now < g.start ? `Débute dans ${festLeft(g.start - now)}` : 'Terminé';
  // v10.24 lot 4 : carte illustrée (art.banner, PixelLab) ; le boss est dans la scène, plus de case à droite.
  const drawn = Boolean(g.art?.banner);
  return `<button type="button" class="ev-card ev-grand${on ? ' on' : ' off'}${drawn ? ' drawn' : ''}" ${on ? 'data-action="event-page-open"' : 'disabled'}>
    <span class="ev-card-bg" style="background-image:${bannerBg(g)}"></span>
    <span class="ev-card-txt"><i class="ev-chip red">Grand événement · J1 → J14</i><b class="ev-title">${escapeHtml(g.title)}</b>
      <small>${drawn ? `World Boss : ${escapeHtml(bossName(g.boss))}` : 'World Boss · Expédition · Survie · Défis · Reliques'}</small><span class="ev-timer">${when}</span></span>
    ${drawn ? bannerHeroes(g) : ''}
    ${drawn ? '' : `<span class="ev-boss-box">${bossArt(g.boss, 'ev-sil')}<small>${escapeHtml(bossName(g.boss))}</small><em>Dessin à faire</em></span>`}
    ${claim ? `<i class="ev-badge num">${claim}</i>` : ''}</button>`;
}

function lightCard(l, now, cycle) {
  if (!l) return '';
  const mode = SECONDARY_MODES[l.secondaryMode];
  const name = l.secondaryReady ? mode?.name ?? l.title : l.title;
  const open = cycle.phase === 'secondary' && currentFest(now)?.kind === 'light';
  const action = open ? (l.secondaryReady ? 'data-action="fest-secondary"' : 'data-action="fest-hub-open" data-value=""') : 'disabled';
  const when = open ? `⏳ ${festLeft(l.playEnd - now)}` : now < l.start ? `🔒 Débute dans ${festLeft(l.start - now)}` : cycle.phase === 'exchange' ? 'Échange : boutique seule' : 'Terminé';
  return `<button type="button" class="ev-card ev-light${open ? ' on' : ' off'}" ${action}>
    <span class="ev-card-txt"><i class="ev-chip violet">Événement secondaire · J15 → J28</i><b class="ev-title">${escapeHtml(name)}</b>
      <small>Mode tournant du mois · Missions · Boutique</small><span class="ev-timer">${when}</span></span></button>`;
}

function heroCell(id, kind) {
  if (!id) return '';
  const info = revealInfo(id);
  const label = kind === 'free' ? 'Gratuit · Épique' : 'Bannière · Légendaire';
  const go = kind === 'free' ? 'data-action="event-page-open"' : 'data-action="open-tab" data-value="summon"';
  return `<button type="button" class="ev-hero ${kind}" ${go}><span class="ev-hero-art">${unitArt(id, 'ev-hero-img')}${info?.portraitTodo ? '<em>Portrait à faire</em>' : ''}</span>
    <span class="ev-hero-txt"><b>${escapeHtml(unitName(id))}</b><small>${label}</small><span class="ev-more">Voir ›</span></span></button>`;
}

function nowHtml(state, m, now, claim) {
  const { cycle, grand: g, light: l } = m;
  if (cycle.phase === 'aurora') {
    return `<button type="button" class="ev-card ev-grand on" data-action="fest-hub-open" data-value=""><span class="ev-card-txt"><i class="ev-chip red">Festival</i>
      <b class="ev-title">${escapeHtml(cycle.sheet?.title ?? 'Festival des Aurores')}</b><span class="ev-timer">⏳ ${festLeft((cycle.sheet?.playEnd ?? now) - now)}</span></span></button>
      ${nextCard(cycle.next, now)}`;
  }
  if (!g) return nextCard(cycle.next, now);
  const xchg = cycle.phase === 'exchange'
    ? `<button type="button" class="ev-card ev-xchg" data-action="fest-hub-open" data-value="shop"><b>Jours d'échange</b><small>Combats fermés : dépense ta monnaie à la boutique.</small></button>` : '';
  return `${grandCard(state, g, now, claim, cycle)}${lightCard(l, now, cycle)}${xchg}
    <section class="ev-card ev-heroes"><b class="ev-h2">Personnages du mois</b><div class="ev-hero-row">${heroCell(g.freeHero, 'free')}${heroCell(g.featured, 'banner')}</div></section>`;
}

function nextCard(n, now) {
  if (!n) return '<div class="ev-card ev-empty">Rien d\'annoncé pour l\'instant.</div>';
  return `<div class="ev-card ev-next${n.banner ? ' drawn' : ''}">${n.banner ? `<span class="ev-card-bg" style="background-image:linear-gradient(90deg,rgba(11,17,36,.85),rgba(11,17,36,.1) 70%),url(${n.banner})"></span>` : ''}<i class="ev-chip red">${escapeHtml(monthName(n.month))}</i><b class="ev-title">${escapeHtml(n.title)}</b>
    <small>World Boss : ${escapeHtml(bossName(n.boss))}${n.freeHero ? ` · gratuit : ${escapeHtml(unitName(n.freeHero))}` : ''} · bannière : ${escapeHtml(unitName(n.featured))}</small>
    <span class="ev-timer">Débute dans ${festLeft(n.start - now)}</span></div>`;
}

function nextHtml(m, now) {
  const { cycle, light: l } = m;
  const soon = cycle.phase === 'grand' && l ? lightCard(l, now, cycle) : '';
  return `${soon}${nextCard(cycle.next, now)}`;
}

function calendarHtml(m, now) {
  const { cycle, grand: g, light: l } = m;
  const rows = [];
  if (g && l) {
    const days = new Date(new Date(g.start).getFullYear(), new Date(g.start).getMonth() + 1, 0).getDate();
    const phase = (s, e) => (now >= e ? 'done' : now >= s ? 'on' : 'off');
    rows.push([`1 → ${new Date(g.end - 1).getDate()}`, 'Grand événement', g.title, phase(g.start, g.end)]);
    rows.push([`${new Date(l.start).getDate()} → ${new Date(l.playEnd - 1).getDate()}`, 'Événement secondaire', l.secondaryReady ? SECONDARY_MODES[l.secondaryMode]?.name ?? l.title : l.title, phase(l.start, l.playEnd)]);
    if (l.playEnd < l.end) rows.push([`${new Date(l.playEnd).getDate()} → ${days}`, 'Échange', 'Boutique seule, annonce du mois suivant', phase(l.playEnd, l.end)]);
  }
  const state = { done: 'Fini', on: 'En cours', off: 'À venir' };
  const cur = rows.length ? `<section class="ev-card ev-cal"><b class="ev-h2">${escapeHtml(monthName(cycle.month))}</b>
    ${rows.map(([d, k, t, s]) => `<div class="ev-cal-row ${s}"><b class="num">${d}</b><span><small>${k}</small>${escapeHtml(t)}</span><i>${state[s]}</i></div>`).join('')}</section>` : '';
  // Mois suivants (3 au plus) : titre, boss, personnages.
  const start = g ? g.index + 1 : 0;
  const more = [];
  for (let i = start; i < Math.min(start + 3, FEST_RULES.monthsAhead); i += 1) {
    const mo = festMonth(i);
    more.push(`<div class="ev-cal-row off"><b class="num">${dm(mo.grand.start)}</b><span><small>${escapeHtml(monthName(mo.month))}</small>${escapeHtml(mo.grand.title)} · ${escapeHtml(bossName(mo.grand.boss))}</span><i>${escapeHtml(unitName(mo.grand.featured))}</i></div>`);
  }
  return `${cur}<section class="ev-card ev-cal"><b class="ev-h2">Mois suivants</b>${more.join('')}</section>`;
}

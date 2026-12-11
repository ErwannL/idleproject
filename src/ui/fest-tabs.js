// v10.14.1 : onglets Brèche, Missions, Boutique et Sentier de l'écran de la fête (ui/fest-hub.js les appelle).
// Même consigne partout : une seule action dorée par onglet, la récompense se voit avant l'effort, textes de 12 px au
// moins, aucun paragraphe. Les images PixelLab (assets/ui/art1014/) ont un repli (ui/fest-art.js) : jamais d'image cassée.
import { FEST_RULES, LIGHT_PATH, RIFT_BLESSINGS } from '../data/fest.js';
import { currentFest, festMissions, festPath, festRecord, festShop, riftCoins, riftDamageMult, riftFloorLevel, riftSeconds, riftStatus } from '../core/fest.js';
import { COMPANIONS } from '../data/companions.js';
import { UNITS } from '../data/banners.js'; // v10.24 lot 4bis : portraits de l'histoire
import { liveNow } from '../core/live.js';
import { freeHeroMax, freeHeroProgress } from '../core/event-heroes.js'; // v10.32.0 C : progression et « au max » du héros gratuit (retirés de l'accueil)
import { stageLabel } from '../core/combat.js';
import { escapeHtml, formatNumber, img, rewardIcons } from './common.js';
import { festCoin, festGive, unitArt, unitName } from './panels/event.js';
import { walletIcon } from './panels/shop.js';
import { reduceMotion } from './prefs.js';
import { A1014, pickArt } from './fest-art.js';
import { BOSSES, ENEMIES } from '../data/enemies.js'; // v10.31 N : noms des gardiens de la Brèche
import { riftFoes } from './fight-show.js'; // v10.31 N : mêmes monstres que le combat montré

const A106 = 'assets/ui/art106/';
const pad2 = (n) => String(n).padStart(2, '0');
const comma = (x, d = 2) => x.toFixed(d).replace('.', ',');
// Animation d'entrée qui survit aux redessins de l'écran (il est redessiné chaque seconde) : on garde l'heure de début et on
// décale l'animation d'autant. Renvoie le temps écoulé en ms, ou null quand l'entrée est finie (ou réduite).
const starts = new Map();
function entering(key, span = 1100) {
  if (reduceMotion()) return null;
  const now = Date.now();
  if (!starts.has(key)) { if (starts.size > 24) starts.delete(starts.keys().next().value); starts.set(key, now); }
  const el = now - starts.get(key);
  return el < span ? el : null;
}
// « Quitter » seul se traduit par « quitter la guilde » (coréen) : un espace de largeur nulle donne à la Brèche sa propre entrée du dictionnaire.
// Espace insécable entre un nombre et son unité (« +3 s », « 20 % ») : l'unité ne reste pas seule sur une ligne.
const nb = (x) => escapeHtml(x).replace(/(\d) (s|%)(?![\p{L}])/gu, '$1\u00a0$2');
const QUIT = 'Quitter\u200b';
const phase = (i, period = 3600) => `-${(Date.now() + i * 377) % period}ms`; // flottement continu d'un redessin à l'autre

// ---- Brèche : le mode de la fête ---------------------------------------------------------------------------------
const hearts = (n, max) => {
  const out = [];
  for (let i = 0; i < Math.max(n, max); i += 1) out.push(img('icon_heart', `fh-heart${i < n ? '' : ' off'}`));
  return `<span class="fh-hearts" role="img" aria-label="${n} ${n > 1 ? 'cœurs' : 'cœur'}">${out.join('')}</span>`;
};
const blessArt = (id, cls = '') => {
  const p = pickArt(`${A1014}rift_bless_${id === 'force' ? 'strength' : id}.png`, null);
  return p ? `<img class="px ${cls}" src="${p}" alt="">` : img(RIFT_BLESSINGS[id].icon, cls);
};
const stoneList = (r, run, f) => {
  const floorAt = run ? run.floor : 0;
  return Array.from({ length: r.floors }, (_, i) => {
    const n = i + 1;
    const first = FEST_RULES.rift.firstClear[n];
    const got = r.firsts.includes(n);
    const st = run ? (n < floorAt || (n === floorAt && run.offer) ? 'done' : n === floorAt ? 'next' : 'off') : n <= r.best ? 'best' : n === r.best + 1 ? 'next' : 'off';
    const chest = first ? `<span class="fh-stone-first${got ? ' got' : ''}" title="Première fois">${(() => { const c = pickArt(`${A1014}fest_node_chest.png`, null); return c ? `<img class="px fh-stone-chest" src="${c}" alt="">` : img('icon_chest', 'fh-stone-chest'); })()}<span class="fh-stone-gift">${festGive(first)}</span>${got ? '<i>✓</i>' : ''}</span>` : '';
    return `<li class="fh-stone ${st}" style="animation-delay:${phase(n)}"><span class="fh-stone-rock"><b class="num">${n}</b></span>${chest}</li>`;
  }).join('');
};


// ---- v10.31 N : qui affronte-t-on, qu'a-t-on pris, la faille ------------------------------------------------------
// Monstres d'un palier regroupés par espèce : [{ sprite, name, count, boss }] (mêmes dessins que le combat montré).
export function riftFoeGroups(floor, floors = FEST_RULES.rift.floors) {
  const out = [];
  for (const f of riftFoes(floor, floors)) {
    const g = out.find((x) => x.sprite === f.sprite);
    if (g) g.count += 1;
    else out.push({ sprite: f.sprite, name: f.name ?? (BOSSES[f.sprite] ?? ENEMIES[f.sprite])?.name ?? 'Gardien du néant', count: 1, boss: !!f.boss }); // v10.39 : nom donné par riftFoesOf (monstres du mois)
  }
  return out;
}
const foeCard = (state, run, r, f) => {
  const floor = run.floor;
  const groups = riftFoeGroups(floor, r.floors);
  const boss = groups.some((g) => g.boss);
  const first = FEST_RULES.rift.firstClear[floor];
  const got = r.firsts.includes(floor);
  const el = entering(`rift-foe:${run.seed}:${floor}`, 900);
  const cls = `fh-mob-card${boss ? ' boss' : ''}${el !== null ? ' fh-mob-in' : ''}`;
  const style = el !== null ? ` style="--fh-in:-${el}ms"` : '';
  const sprites = groups.map((g) => `<span class="fh-mob">${img(g.sprite, `fh-mob-img${g.boss ? ' boss' : ''}`, g.name)}${g.count > 1 ? `<i class="fh-mob-n num">×${g.count}</i>` : ''}</span>`).join('');
  const names = groups.map((g) => `${g.count > 1 ? `${g.count} × ` : ''}${escapeHtml(g.name)}`).join(' · ');
  const reward = first
    ? `<span class="fh-mob-rw${got ? ' got' : ''}"><small>${boss ? 'Récompense du boss' : 'Récompense du palier'}${got ? ' (déjà reçue cette fête)' : ' (première fois)'}</small><span class="fh-mob-gifts">${festGive(first)}</span></span>`
    : '';
  const lvl = stageLabel(riftFloorLevel(state, floor));
  return `<div class="${cls}"${style} aria-label="${boss ? 'Boss du palier' : 'Monstres du palier'} ${floor}">
    <div class="fh-mob-art">${sprites}</div>
    <div class="fh-mob-txt"><small class="fh-mob-tag">${boss ? `Palier ${floor} · BOSS FINAL` : `Palier ${floor} · tu affrontes`}</small><b class="fh-mob-name">${names}</b><small>niv. ${lvl}${boss ? ' · un seul ennemi, très résistant' : ` · ${groups.reduce((s, g) => s + g.count, 0)} monstres`}</small>${reward}</div></div>`;
};
// Bénédictions prises, avec l'effet de chacune.
const blessPanel = (run) => {
  const ids = run.blessings;
  const body = ids.length
    ? ids.map((id) => `<li class="fh-bl">${blessArt(id, 'fh-bl-ico')}<span><b>${escapeHtml(RIFT_BLESSINGS[id].name)}</b><small>${nb(RIFT_BLESSINGS[id].text)}</small></span></li>`).join('')
    : '<li class="fh-bl none"><small>Aucune pour l\'instant : tu en choisis une après chaque victoire.</small></li>';
  return `<div class="fh-bl-panel" aria-label="Bénédictions prises"><b class="fh-bl-h">Bénédictions prises <span class="num">(${ids.length})</span></b><ul class="fh-bl-list">${body}</ul></div>`;
};
const phoneNow = () => typeof document !== 'undefined' && !!document.getElementById('app')?.classList.contains('m-phone'); // v10.31 N : cadrage de la faille
// La faille : une vraie crevasse (parois, lueur, fissure) avec un palier de roche par étage, qu'on monte du bas vers le haut.
const riftChasm = (floors, at, phone) => {
  // Deux cadrages : téléphone (haut et étroit), PC (large). Un palier de roche par étage, du bas vers le haut, en zigzag.
  const W = phone ? 100 : 230, H = phone ? 150 : 100;
  const lw = phone ? 34 : 34, step = (H - 22) / floors;
  const ledges = Array.from({ length: floors }, (_, i) => {
    const n = i + 1;
    const y = H - 10 - i * step;
    const x = phone ? (n % 2 ? 14 : 52) : (n % 2 ? W / 2 - 78 - i * 1.5 : W / 2 + 44 + i * 1.5);
    const st = n < at ? 'done' : n === at ? 'cur' : 'off';
    return `<g class="rc-ledge ${st}"><rect x="${x}" y="${y}" width="${lw}" height="4.4"/><rect x="${x}" y="${y}" width="${lw}" height="1.5" class="top"/><rect x="${x + 4}" y="${y + 4.4}" width="${lw - 8}" height="2.2" class="under"/></g>`;
  }).join('');
  const cx = W / 2;
  const crack = [[0, 0], [5, 16], [-1, 30], [7, 48], [0, 66], [8, 84], [1, 104], [7, 124], [3, 150]].filter(([, y]) => y <= H + 50).map(([dx, y]) => [cx - 3 + dx, y * (H / 150)]);
  const left = crack.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const right = [...crack].reverse().map(([x, y]) => `${(x + 6).toFixed(1)},${y.toFixed(1)}`).join(' ');
  const wall = (side, k, fill) => {
    const pts = [[0, 0], [14, 0], [10, 20], [16, 44], [8, 66], [14, 92], [6, 116], [12, 150]].map(([x, y]) => [x * k, y * (H / 150)]);
    const poly = pts.map(([x, y]) => `${side ? x.toFixed(1) : (W - x).toFixed(1)},${y.toFixed(1)}`).join(' ');
    return `<polygon class="rc-wall ${fill}" points="${poly} ${side ? '0' : W},${H}"/>`;
  };
  const kf = phone ? 1 : 2.4;
  const spikes = [[0.2, 4], [0.34, 3], [0.64, 5], [0.8, 3]].map(([fx, h]) => `<polygon class="rc-spike" points="${(fx * W - 3).toFixed(1)},0 ${(fx * W + 3).toFixed(1)},0 ${(fx * W).toFixed(1)},${h * 3}"/>`).join('');
  return `<svg class="rc ${phone ? 'tall' : 'wide'}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" shape-rendering="crispEdges">
    <defs><linearGradient id="rcsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0620"/><stop offset=".55" stop-color="#2a1160"/><stop offset="1" stop-color="#120a30"/></linearGradient>
    <radialGradient id="rcglow" cx=".5" cy=".42" r=".5"><stop offset="0" stop-color="#d9a8ff" stop-opacity=".85"/><stop offset=".4" stop-color="#8d3bff" stop-opacity=".45"/><stop offset="1" stop-color="#4a1aa0" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#rcsky)"/><rect width="${W}" height="${H}" fill="url(#rcglow)"/>
    <polygon class="rc-crack" points="${left} ${right}"/>
    ${wall(true, kf * 1.7, 'far')}${wall(false, kf * 1.7, 'far')}${wall(true, kf, '')}${wall(false, kf, '')}${spikes}
    <rect class="rc-floor" x="0" y="${H - 4}" width="${W}" height="4"/>${ledges}</svg>`;
};

export function riftTab(state, f) {
  const r = riftStatus(state);
  if (!r) return '';
  const run = r.run;
  const crystals = Array.from({ length: r.maxStock }, (_, i) => `<i class="fh-crystal${i < r.stock ? ' on' : ''}"></i>`).join('');
  const side = `<aside class="fh-rcol"><ol class="fh-stones" aria-label="Les ${r.floors} paliers">${stoneList(r, run, f)}</ol></aside>`;
  const head = `<div class="fh-rift-head"><b class="fh-h">Brèche de la fête</b><small>${r.floors} paliers · 1 bénédiction par victoire</small>
    <span class="fh-stock" aria-label="${r.stock} entrées sur ${r.maxStock}"><span class="fh-crystals">${crystals}</span><small>${r.perDay} par jour · record ${r.best}/${r.floors}</small></span></div>`;
  let main;
  if (!r.open) main = `${head}<div class="fh-card fh-lock">${img('icon_lock')} Fermée pendant l'échange.</div>`;
  else if (!run) {
    main = `${head}<div class="fh-card fh-rift-start">${img('icon_map', 'fh-rift-door')}<span><b>Prêt à entrer ?</b><small>Gardien du palier 1 : aussi fort que l'étape ${stageLabel(riftFloorLevel(state, 1))}</small>${hearts(FEST_RULES.rift.hearts, FEST_RULES.rift.hearts)}</span>
      <button type="button" class="m-btn-gold" data-action="rift-start" ${r.stock > 0 ? '' : 'disabled'}>${img('icon_damage')}<span>${r.stock > 0 ? 'Entrer (1 entrée)' : 'Plus d\'entrée aujourd\'hui'}</span></button></div>
      <div class="fh-bless-list">${Object.entries(RIFT_BLESSINGS).map(([id, b]) => `<span class="fh-bless-mini">${blessArt(id)}<b>${escapeHtml(b.name)}</b><small>${nb(b.text)}</small></span>`).join('')}</div>`;
  } else if (run.offer) {
    const el = entering(`rift:${run.seed}:${run.floor}`);
    const cards = run.offer.map((id, i) => {
      const b = RIFT_BLESSINGS[id];
      return `<button type="button" class="fh-bless${el !== null ? ' fh-flip' : ''}" ${el !== null ? `style="animation-delay:${i * 200 - el}ms"` : ''} data-action="rift-pick" data-value="${id}">${blessArt(id, 'fh-bless-ico')}<span><b>${escapeHtml(b.name)}</b><small>${nb(b.text)}</small></span></button>`;
    }).join('');
    main = `${head}<div class="fh-offer-h"><b class="fh-h">Palier ${run.floor} franchi : choisis une bénédiction</b>${hearts(run.hearts, FEST_RULES.rift.hearts)}</div><div class="fh-bless-row">${cards}</div>${blessPanel(run)}
      <div class="fh-bigchips fh-state"><span class="fh-bigchip">${img('icon_damage')}<b class="num">dégâts ×${comma(riftDamageMult(run))}</b></span><span class="fh-bigchip">${img('icon_timer')}<b class="num">${riftSeconds(run)} s</b></span><span class="fh-bigchip">${festCoin(f)}<b class="num">+${formatNumber(run.coins)}</b></span></div>`;
  } else {
    const dmg = riftDamageMult(run);
    main = `${head}${foeCard(state, run, r, f)}<div class="fh-card fh-rift-fight"><span class="fh-rf-info"><b>Palier ${run.floor}/${r.floors}</b><small>${riftFoeGroups(run.floor, r.floors).map((g) => (g.count > 1 ? g.count + ' × ' : '') + escapeHtml(g.name)).join(' · ')}</small>
        <span class="fh-bigchips"><span class="fh-bigchip">${img('icon_damage')}<b class="num">dégâts ×${comma(dmg)}</b></span><span class="fh-bigchip">${img('icon_timer')}<b class="num">${riftSeconds(run)} s</b></span></span>
        <small>Victoire : ${festCoin(f)} +${riftCoins(f, run, run.floor)} · gagné dans cette course : ${run.coins}</small></span>${hearts(run.hearts, FEST_RULES.rift.hearts)}
      <button type="button" class="m-btn" data-action="rift-quit-ask">${QUIT}</button>
      <button type="button" class="m-btn-gold" data-action="rift-fight">${img('icon_damage')}<span>Combattre</span></button></div>${blessPanel(run)}`;
  }
  return `<div class="fh-rift has-chasm">${riftChasm(r.floors, run ? run.floor : r.best + 1, phoneNow())}${side}<section class="fh-rmain">${main}</section></div>`;
}

// Quitter : confirmation (on garde la monnaie gagnée), puis la fenêtre de fin de course.
export function riftQuitAsk(ui) {
  const run = riftStatus(ui.state)?.run;
  const f = currentFest();
  ui.openModal(`<div class="fh-ask"><h2 id="modal-title">Quitter la Brèche ?</h2>
    <p>${run ? `Tu gardes les ${formatNumber(run.coins)} ${escapeHtml(f?.currency ?? 'pièces')} gagnés.` : 'La course est finie.'}</p>
    <div class="detail-actions"><button class="btn" data-action="close-modal">Continuer</button><button class="btn btn-danger" data-action="rift-quit">${QUIT}</button></div></div>`);
}
export function riftEnd(ui, end, given = null) {
  const r = riftStatus(ui.state);
  const f = currentFest();
  const loot = given && Object.keys(given).length ? `<div class="cr-loot">${rewardIcons(given, 'named')}</div><small>Première fois au palier ${end.cleared}</small>` : '';
  ui.openModal(`<div class="fh-end"><h2 id="modal-title">Brèche terminée</h2>
    <div class="fh-end-floor"><small>Palier atteint</small><b class="num">${end.cleared} / ${r?.floors ?? FEST_RULES.rift.floors}</b><small>Record : <b class="num">${r?.best ?? end.cleared}</b></small></div>
    <div class="fh-end-coins">${f ? festCoin(f) : ''}<b class="num">+${formatNumber(end.coins)}</b><small>gagnés pendant la course</small></div>${loot}
    <div class="detail-actions">${r?.open && r.stock > 0 ? '<button class="btn btn-gold" data-action="rift-start">Encore une fois (1 entrée)</button>' : ''}<button class="btn" data-action="close-modal">Fermer</button></div></div>`);
}

// ---- Missions ----------------------------------------------------------------------------------------------------
const MISSION_ART = { kills: 'event_lights_mission_monsters', bosses: 'event_lights_mission_bosses', dungeons: 'event_lights_mission_dungeon', summons: 'event_lights_mission_summons' };
const fold = { daily: false, event: false };
// v10.23 lot C-5 : icônes des nouveaux types (icônes existantes, pas de nouveau dessin)
const MISSION_ICON = { expedition_stages: 'icon_map', expedition_stars: 'icon_star', boss_damage: 'icon_damage', survival_wave: 'icon_heart', challenge_clears: 'icon_trophy', relics_found: 'icon_chest' };
export function foldMissions(key) { if (key in fold) fold[key] = !fold[key]; }
const toMidnight = (now) => { const d = new Date(now); d.setHours(24, 0, 0, 0); return d.getTime() - now; };
const hm = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)); return `${Math.floor(m / 60)} h ${pad2(m % 60)}`; };

function missionCard(f, m, solo) {
  const art = MISSION_ART[m.type] ? `<img class="px" src="${A106}${MISSION_ART[m.type]}.png" alt="">` : img(m.type === 'upgrades' ? 'icon_upgrade' : MISSION_ICON[m.type] ?? 'icon_star'); // v10.23 lot C-5 : MISSION_ICON
  const pct = Math.round(Math.min(1, m.p / m.n) * 100);
  const btn = m.done ? '<span class="fh-stamp">Faite ✓</span>'
    : m.ready ? `<button type="button" class="${solo ? 'm-btn-gold' : 'm-btn fh-claim'}" data-action="fest-mission" data-value="${m.id}">Récupérer</button>`
      : m.tab && f.phase === 'play' ? `<button type="button" class="m-btn" data-action="fest-go" data-value="${m.tab}">Y aller</button>` : '';
  return `<div class="fh-mission${m.done ? ' done' : ''}${m.ready ? ' ready' : ''}"><span class="fh-mission-art">${art}</span>
    <span class="fh-mission-body"><b>${escapeHtml(m.label)}</b><span class="fh-bar"><i style="width:${pct}%"></i><small class="num">${formatNumber(m.p)} / ${formatNumber(m.n)}</small></span>
      <span class="fh-mission-gift">${festCoin(f)}<b class="num">+${m.coins}</b>${m.give ? festGive(m.give) : ''}</span></span>${btn}</div>`;
}
function missionList(f, list, key, solo) {
  const todo = list.filter((x) => !x.done).sort((a, b) => (Number(b.ready) - Number(a.ready)) || (b.p / b.n - a.p / a.n));
  const done = list.filter((x) => x.done);
  const foot = done.length ? `<button type="button" class="fh-fold" data-action="fest-fold" data-value="${key}" aria-expanded="${fold[key]}">${done.length} ${done.length > 1 ? 'faites' : 'faite'} ${fold[key] ? '▾' : '▸'}</button>${fold[key] ? done.map((x) => missionCard(f, x, false)).join('') : ''}` : '';
  return `${todo.map((x) => missionCard(f, x, solo === x.id)).join('')}${foot}`;
}
// v10.23 lot C-5 : 5 onglets (Jour, Événement, Boss, Défis, Semaine 2), « Tout récupérer » de l'onglet, boutons « Aller ».
const M_TABS = [
  { id: 'story', label: 'Histoire', icon: 'icon_book' }, // v10.24 lot 4bis : en tête
  { id: 'daily', label: 'Jour', icon: 'icon_timer' }, { id: 'event', label: 'Événement', icon: 'icon_trophy' },
  { id: 'boss', label: 'Boss', icon: 'icon_damage' }, { id: 'challenges', label: 'Défis', icon: 'icon_star' },
  { id: 'week2', label: 'Semaine 2', icon: 'icon_map' },
];
const mView = { tab: 'story' }; // v10.24 lot 4bis : Histoire d'abord (repli sur Jour hors grand événement)
for (const k of ['boss', 'challenges', 'week2']) fold[k] = false;
export function festMissionsTab(tab) { if (M_TABS.some((t) => t.id === tab)) mView.tab = tab; }
export function missionsTab(state, f) {
  const m = festMissions(state);
  if (f.kind === 'aurora') { // v10.22 : le Festival garde ses deux colonnes
    const ready = [...m.daily, ...m.event].filter((x) => x.ready);
    const solo = ready.length === 1 ? ready[0].id : null;
    const left = f.phase === 'play' ? `Missions du jour : elles changent à minuit · ${hm(toMidnight(liveNow()))}` : 'Les missions sont fermées pendant l\'échange.';
    return `<div class="fh-banner">${img('icon_timer')}<span>${left}</span>${ready.length > 1 ? `<button type="button" class="m-btn-gold" data-action="fest-missions-all">Tout récupérer (${ready.length})</button>` : ''}</div>
    <div class="fh-cols"><section><b class="fh-h">${img('icon_timer')} Missions du jour</b>${missionList(f, m.daily, 'daily', solo)}</section>
    <section><b class="fh-h">${img('icon_trophy')} Missions de la fête</b>${missionList(f, m.event, 'event', solo)}</section></div>`;
  }
  // Petite fête (jours 15 à 28) : on ouvre sur Semaine 2 tant qu'on n'a rien choisi d'autre qui ait des missions.
  let tab = mView.tab;
  if (!m[tab]?.length && !(tab === 'week2' && m.week2Opens)) tab = 'daily';
  if (tab === 'story') return storyTab(f, m, M_TABS.map((t) => missionNav(m, t, tab)).join(''), state); // v10.24 lot 4bis
  const list = m[tab] ?? [];
  const ready = list.filter((x) => x.ready);
  const solo = ready.length === 1 ? ready[0].id : null;
  const nav = M_TABS.map((t) => missionNav(m, t, tab)).join('');
  const left = f.phase !== 'play' ? 'Les missions sont fermées pendant l\'échange.'
    : tab === 'daily' ? `Missions du jour : elles changent à minuit · ${hm(toMidnight(liveNow()))}`
      : tab === 'boss' ? 'Dégâts cumulés au World Boss du mois.'
        : tab === 'challenges' ? 'Défis de l\'Expédition et record de Survie.'
          : tab === 'week2' ? 'Missions de l\'événement secondaire (jours 15 à 28).' : 'Missions du grand événement (jours 1 à 14).';
  const lockWeek2 = tab === 'week2' && !list.length && m.week2Opens
    ? `<div class="fh-card fh-lock">${img('icon_lock')} S'ouvre le ${new Date(m.week2Opens).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.</div>` : '';
  return `<nav class="fh-mtabs" aria-label="Onglets des missions">${nav}</nav>
    <div class="fh-banner">${img('icon_timer')}<span>${left}</span>${ready.length > 1 ? `<button type="button" class="m-btn-gold" data-action="fest-mission-all" data-value="${tab}">Tout récupérer (${ready.length})</button>` : ''}</div>
    <section class="fh-mlist">${lockWeek2}${missionList(f, list, tab, solo)}</section>`;
}
// fin v10.23 lot C-5
function missionNav(m, t, tab) {
  const n = (m[t.id] ?? []).filter((x) => x.ready).length;
  const off = !(m[t.id]?.length) && !(t.id === 'week2' && m.week2Opens);
  return `<button type="button" class="fh-mtab${t.id === tab ? ' on' : ''}" data-action="fest-missions-tab" data-value="${t.id}" aria-pressed="${t.id === tab}" ${off ? 'disabled' : ''}>${img(t.icon)}<b>${t.label}</b>${n ? `<i class="fh-badge num">${n}</i>` : ''}</button>`;
}

// v10.24 lot 4bis : onglet « Histoire » (7 quêtes, une de plus par jour, rattrapables jusqu'au jour 14 ; core/fest.js storyQuests).
// Portraits : champ `portrait` de la fiche de l'unité (dessins d'un autre lot), repli sur son illustration ou son sprite.
export function storyFace(id, cls = '') {
  const u = UNITS.find((x) => x.id === id);
  if (!u) return '';
  return u.portrait ? `<img class="px fh-face ${cls}" src="${escapeHtml(u.portrait)}" alt="${escapeHtml(u.name)}">` : `<span class="fh-face ${cls}">${unitArt(id, 'fh-face-img')}</span>`;
}
function storyBubbles(q) {
  return q.talk.map((t, i) => `<div class="fh-talk${i % 2 ? ' r' : ''}">${storyFace(t.who)}<p><b>${escapeHtml(unitName(t.who))}</b>${escapeHtml(t.text)}</p></div>`).join('');
}
function storyCard(f, q, solo) {
  const pct = Math.round(Math.min(1, q.p / q.n) * 100);
  const btn = q.done ? '<span class="fh-stamp">Faite ✓</span>'
    : q.locked ? `<span class="fh-lockd">${img('icon_lock')} Jour ${q.day}</span>`
      : q.ready ? `<button type="button" class="${solo ? 'm-btn-gold' : 'm-btn fh-claim'}" data-action="fest-story" data-value="${q.id}">Récupérer</button>`
        : f.phase === 'play' ? `<button type="button" class="m-btn" data-action="fest-go" data-value="${q.tab}">Aller</button>` : '';
  const copy = q.copy ? `<span class="shop-give fh-copy">${storyFace(q.copyOf, 'mini')}<b>+1 copie</b></span>` : '';
  return `<div class="fh-mission fh-quest${q.done ? ' done' : ''}${q.ready ? ' ready' : ''}${q.locked ? ' locked' : ''}"><span class="fh-mission-art">${img(q.icon)}<small class="num">J${q.day}</small></span>
    <span class="fh-mission-body"><b>${escapeHtml(q.title)}</b><small>${escapeHtml(q.label)}</small>${q.locked ? '' : `<span class="fh-bar"><i style="width:${pct}%"></i><small class="num">${formatNumber(q.p)} / ${formatNumber(q.n)}</small></span>`}
      <span class="fh-mission-gift">${festCoin(f)}<b class="num">+${q.coins}</b>${q.give ? festGive(q.give) : ''}${copy}</span></span>${btn}</div>`;
}
// v10.32.0 C : les deux blocs du héros gratuit (ex-accueil) vivent ici, dans Missions > Histoire.
const MAX_RES = { grimoire: ['Grimoires', 'icon_grimoire'], ascension: ['Pierres', 'icon_ascension'], mastery: ['Essences', 'icon_mastery'] };
function heroBlocks(state) {
  const sf = (fn) => { try { return fn(); } catch { return null; } };
  const p = sf(() => freeHeroProgress(state, liveNow()));
  const x = sf(() => freeHeroMax(state, liveNow()));
  let out = '';
  if (p) {
    const pos = (i) => (i / (p.steps.length - 1)) * 100;
    let fill = 0;
    p.steps.forEach((st, i) => { if (st.got) fill = pos(i); });
    const dots = p.steps.map((st, i) => `<span class="ev-fb-step${st.got ? ' on' : ''}" style="left:${pos(i)}%"><small class="num">${st.at === 'shop' ? 'Boutique' : `Étape ${st.at}`}</small><i></i><small>${i === 0 ? escapeHtml(p.name) : '+1 copie'}</small></span>`).join('');
    out += `<section class="fh-card ev-free"><b class="fh-h green">Obtenir ${escapeHtml(p.name)} (gratuit) · ${p.got}/${p.total}</b>
      <small>Étapes 10, 20 et 30 de l'Expédition, puis la boutique. Rien à payer.</small>
      <div class="ev-fb" role="progressbar" aria-valuenow="${p.got}" aria-valuemin="0" aria-valuemax="${p.total}"><i class="ev-fb-fill" style="width:${fill}%"></i>${dots}</div></section>`;
  }
  if (x) {
    const bars = x.res.map((r) => {
      const pct = r.need ? Math.min(100, Math.round((r.have / r.need) * 100)) : 100;
      return `<span class="ev-mx-r${r.have >= r.need ? ' ok' : ''}">${img(MAX_RES[r.key][1])}<small>${MAX_RES[r.key][0]}</small><i class="ev-mx-bar" role="progressbar" aria-valuenow="${Math.min(r.have, r.need)}" aria-valuemin="0" aria-valuemax="${r.need}"><i style="width:${pct}%"></i></i><b class="num">${r.need ? `${formatNumber(r.have)}/${formatNumber(r.need)}` : '✓'}</b></span>`;
    }).join('');
    out += `<section class="fh-card ev-max"><b class="fh-h green">${escapeHtml(x.name)} au max</b>
      <small>${x.done ? 'Ses 3 compétences sont au niveau 10.' : 'Possédé / restant pour ses 3 compétences au niveau 10. L\'événement donne tout.'}</small>
      <span class="ev-mx">${bars}<span class="ev-mx-r cp">${img('icon_summon')}<small>Exemplaires</small><b class="num">${x.copies.got}/${x.copies.total}</b></span></span>
      <button type="button" class="m-btn ev-mx-go" data-action="open-tab" data-value="companions" data-view='${escapeHtml(JSON.stringify({ companionSel: x.id, sheetOpen: 'companion', unitTab: 'skills' }))}'>Améliorer ${escapeHtml(x.name)} ›</button></section>`;
  }
  return out;
}
function storyTab(f, m, nav, state) {
  const list = m.story;
  const ready = list.filter((x) => x.ready);
  const solo = ready.length === 1 ? ready[0].id : null;
  const open = list.filter((x) => !x.locked);
  const today = open.filter((x) => !x.done).slice(-1)[0] ?? open.slice(-1)[0];
  const left = f.phase !== 'play' ? 'Les quêtes sont fermées pendant l\'échange.' : 'Une quête de plus chaque jour (jours 1 à 7), à rattraper jusqu\'au jour 14.';
  const bubble = today ? `<section class="fh-card fh-story-day"><b class="fh-h">${img('icon_book')} Jour ${today.day} · ${escapeHtml(today.title)}</b>${storyBubbles(today)}</section>` : '';
  return `<nav class="fh-mtabs" aria-label="Onglets des missions">${nav}</nav>
    <div class="fh-banner">${img('icon_book')}<span>${left}</span>${ready.length > 1 ? `<button type="button" class="m-btn-gold" data-action="fest-mission-all" data-value="story">Tout récupérer (${ready.length})</button>` : ''}</div>
    ${state ? heroBlocks(state) : ''}${bubble}<section class="fh-mlist">${list.map((q) => storyCard(f, q, solo === q.id)).join('')}</section>`;
}
// fin v10.24 lot 4bis

// ---- Boutique ----------------------------------------------------------------------------------------------------
const SHOP_LOOK = {
  ticketLimited: { name: 'Ticket de compagnon', wallet: true }, // v10.30 : le même ticket que Boutique et Invocation
  ticketPermanent: { name: 'Ticket permanent', wallet: true },
  ticketPet: { name: 'Ticket de familier', wallet: true },
  ssrFragment: { name: 'Fragment Légendaire', icon: 'icon_crown' },
  grimoire: { name: 'Grimoires', icon: 'icon_grimoire' },
  ascension: { name: 'Pierres d\'ascension', art: `${A106}event_lights_shop_essence.png` },
  mastery: { name: 'Essences de maîtrise', icon: 'icon_mastery' },
  keys: { name: 'Clés', art: `${A106}event_lights_shop_keys.png` },
  shards: { name: 'Éclats', art: `${A106}event_lights_shop_shards.png` },
  gems: { name: 'Gemmes', icon: 'icon_gem' },
};
const isFeatured = (i) => Boolean(i.unit || i.give?.ssrFragment);
function shopCard(state, f, i, big = false, gold = big) {
  let art; let name; let qty = ''; let sub = '';
  if (i.unit) { art = unitArt(i.unit, big ? 'big' : 'shop'); name = `Copie : ${escapeHtml(unitName(i.unit))}`; sub = i.copy === 'pet' ? 'Familier gratuit de la fête' : i.copy === 'freeHero' ? 'Héros gratuit du mois · copie de la boutique' : 'Héros gratuit de la fête'; } // v10.23 lot C-5
  else {
    const [k, v] = Object.entries(i.give)[0];
    const look = SHOP_LOOK[k] ?? { name: k, icon: 'icon_chest' };
    art = look.art ? `<img class="px" src="${look.art}" alt="">` : look.wallet ? walletIcon(k, false) : img(look.icon);
    name = escapeHtml(look.name);
    qty = `×${formatNumber(v)}`;
    if (k === 'ssrFragment') sub = 'Universel : n\'importe quel héros Légendaire';
  }
  const coins = festRecord(state).coins;
  const miss = i.price - coins;
  const sold = !i.left;
  const short = !sold && !i.can;
  // Test du grand événement : le fragment Légendaire est limité à 1 par mois (partagé avec l'étape 30 de l'Expédition). Avant,
  // la case disait seulement « Épuisé » à un joueur qui ne l'avait jamais acheté.
  if (sold && i.give?.ssrFragment) sub = 'Déjà obtenu ce mois-ci (1 par mois : étape 30 de l\'Expédition ou boutique)';
  return `<div class="fh-item${big ? ' feat' : ''}${i.can ? '' : ' off'}${sold ? ' sold' : ''}" data-item="${i.id}"><span class="fh-item-art">${art}</span>
    <span class="fh-item-txt"><b>${name}</b>${qty ? `<span class="fh-qty num">${qty}</span>` : ''}${sub ? `<small>${sub}</small>` : ''}<small class="num">${sold ? 'Épuisé' : `Reste ${i.left}/${i.stock}`}</small></span>
    <button type="button" class="${gold ? 'm-btn-gold' : 'm-btn'}${short ? ' fh-short' : ''}" data-action="fest-buy" data-value="${i.id}" ${i.can ? '' : 'disabled'} aria-label="Acheter pour ${i.price} ${escapeHtml(f.currency)}">${festCoin(f)}<span class="num">${i.price}</span></button>
    ${short ? `<small class="fh-miss num">il manque ${formatNumber(miss)}</small>` : ''}${sold ? '<span class="fh-sold">Épuisé</span>' : ''}</div>`;
}
export function shopTab(state, f) {
  const items = festShop(state);
  const feat = items.filter(isFeatured);
  const rest = items.filter((i) => !isFeatured(i));
  const last = f.phase === 'pause' ? `<div class="fh-banner last">${img('icon_timer')}<span><b>Dernière chance</b> · ce qui reste à la fin devient des éclats (${FEST_RULES.leftoverShards} par ${escapeHtml(f.currency)}).</span></div>` : '';
  return `${last}<b class="fh-h">${festCoin(f)} Boutique · ${escapeHtml(f.currency)}</b>
    ${feat.length ? `<div class="fh-feat n${feat.length}">${feat.map((i, k) => shopCard(state, f, i, true, k === 0)).join('')}</div>` : ''}
    <div class="fh-shop">${rest.map((i) => shopCard(state, f, i)).join('')}</div>
    ${f.phase === 'pause' ? '' : `<small class="fh-help">Ce qui reste à la fin de l'échange devient des éclats (${FEST_RULES.leftoverShards} par ${escapeHtml(f.currency)}).</small>`}`;
}

// ---- Sentier (petite fête) ---------------------------------------------------------------------------------------
export function pathTab(state, f) {
  const path = festPath(state);
  const earned = festRecord(state).fest.earned;
  const N = path.length;
  // Deux dessins du chemin : une ligne qui serpente (PC), deux rangées en serpentin (téléphone, 6 étapes par rangée).
  const xy = (i) => [5 + (i * 90) / (N - 1), 46 + Math.sin(i * 1.05 + 0.5) * 22];
  const per = 4;
  const xyP = (i) => { const r = Math.floor(i / per); const c0 = i % per; const c = r % 2 ? per - 1 - c0 : c0; return [12.5 + c * 25, 17 + r * 33]; };
  const line = (pos) => path.slice(0, -1).map((s, i) => { const [x1, y1] = pos(i), [x2, y2] = pos(i + 1); return `M${x1} ${y1} L${x2} ${y2}`; }).join(' ');
  const bg = pickArt(f.art?.path, `${A106}event_lights_path.png`);
  const nodeOff = pickArt(f.art?.node, `${A106}event_lights_node.png`);
  const nodeOn = pickArt(f.art?.nodeDone, `${A106}event_lights_node_done.png`);
  let here = -1;
  for (const s of path) if (s.reached) here = s.index;
  const nodes = path.map((s, i) => {
    const [x, y] = xy(i);
    const [px, py] = xyP(i);
    const st = s.claimed ? 'claimed' : s.reached ? 'ready' : 'off';
    const prize = s.hero || s.pet;
    const gift = [s.give ? festGive(s.give) : '', s.hero ? unitArt(f.hero, 'mini') : '', s.pet ? unitArt(f.pet, 'mini pet') : ''].join('');
    const hero = i === here ? `<span class="fh-hero">${spriteOf(f.hero)}</span>` : '';
    return `<button type="button" class="fh-pnode ${st}${prize ? ' prize' : ''}" style="--x:${x}%;--y:${y}%;--px:${px}%;--py:${py}%" ${s.reached && !s.claimed ? `data-action="fest-step" data-value="p${i}"` : 'disabled'} aria-label="${s.at} ${escapeHtml(f.currency)}">
      <img class="px" src="${s.reached ? nodeOn : nodeOff}" alt=""><span class="fh-pgift">${gift}</span><small class="num">${s.at}</small>${hero}</button>`;
  }).join('');
  const ready = path.filter((s) => s.reached && !s.claimed).length;
  const got = (k) => path.filter((s) => s[k] && s.claimed).length;
  const tot = (k) => LIGHT_PATH.filter((s) => s[k]).length;
  const card = (id, cls, k, label) => `<span class="fh-gift">${unitArt(id, cls)}<b>${escapeHtml(unitName(id))}</b><small>${label}</small><span class="fh-count num${got(k) >= tot(k) ? ' full' : ''}">${got(k)} / ${tot(k)} obtenus</span></span>`;
  return `<div class="fh-gifts">${card(f.hero, 'big', 'hero', 'Héros gratuit')}${card(f.pet, 'big pet', 'pet', 'Familier gratuit')}</div>
    <b class="fh-h">${img('icon_map')} Sentier · ${festCoin(f)} ${formatNumber(earned)} ${escapeHtml(f.currency)} gagnés</b>
    <div class="fh-path" style="background-image:url(${bg})"><svg class="fh-road d" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${line(xy)}"/></svg><svg class="fh-road p" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${line(xyP)}"/></svg>${nodes}</div>
    ${ready > 1 ? `<button type="button" class="m-btn-gold fh-wide" data-action="fest-steps-all">Tout récupérer (${ready})</button>` : ''}
    <small class="fh-help">La monnaie tombe en jouant et avec les missions (détails : « ? »).</small>`;
}
function spriteOf(id) { const c = COMPANIONS.find((x) => x.id === id); return c ? img(c.sprite, 'fh-sprite') : ''; }

// ---- Gain : l'icône vole vers la monnaie du haut, l'article saute (coupé par « Réduire les animations ») -----------
function fly(src) {
  const to = document.querySelector('.fest-hub .fh-wallet');
  const app = document.getElementById('app');
  if (!src || !to || !app) return;
  const k = app.getBoundingClientRect().width / (app.offsetWidth || 1) || 1;
  const A = app.getBoundingClientRect();
  const a = src.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const c = src.cloneNode();
  c.className = 'fh-flyer';
  Object.assign(c.style, { position: 'absolute', left: `${(a.left - A.left) / k}px`, top: `${(a.top - A.top) / k}px`, width: `${a.width / k}px`, height: `${a.height / k}px`, zIndex: 30, pointerEvents: 'none', objectFit: 'contain' });
  app.appendChild(c);
  const dx = (b.left + b.width / 2 - a.left - a.width / 2) / k;
  const dy = (b.top + b.height / 2 - a.top - a.height / 2) / k;
  const an = c.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 40}px) scale(1.3)`, opacity: 1, offset: 0.4 }, { transform: `translate(${dx}px,${dy}px) scale(.4)`, opacity: 0.2 }], { duration: 650, easing: 'ease-in' });
  an.onfinish = () => c.remove();
  an.oncancel = () => c.remove();
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('.fest-hub [data-action^="fest-"]') : null;
    if (!b || b.disabled || reduceMotion()) return;
    const act = b.dataset.action;
    if (!['fest-buy', 'fest-mission', 'fest-missions-all', 'fest-step', 'fest-steps-all'].includes(act)) return;
    const card = b.closest('.fh-item, .fh-mission, .fh-pnode');
    const icon = card?.querySelector('.fh-item-art img, .fh-mission-art img, .fh-pnode > img') ?? document.querySelector('.fest-hub .fh-mission.ready .fh-mission-art img');
    if (act === 'fest-buy') card?.animate?.([{ transform: 'translateY(0)' }, { transform: 'translateY(-14px)' }, { transform: 'translateY(0)' }], { duration: 320, easing: 'ease-out' });
    fly(icon);
  }, true);
}

// v10.14 : ÉCRAN DE LA FÊTE — une interface à part, plein cadre et illustrée, pour les 14 jours de la grande fête (et la
// petite fête). Haut : titre, minuteur, monnaie, fermer. Milieu : l'onglet choisi. Bas : les onglets en grandes tuiles
// illustrées.
//   Grande fête : Aventure (Carte du héros sur les décors du monde, héros du mois), World Boss (le Titan animé dans son
//   décor), Brèche (le mode de la fête : paliers et bénédictions), Missions, Boutique.
//   Petite fête : Sentier (héros et familier gratuits), Missions, Boutique.
// L'écran vit dans #app (les clics passent par ui.onClick, les fenêtres de récompense s'ouvrent par-dessus) et se
// redessine quand l'interface est invalidée (ui.js → renderFestHub).
import { FEST_RULES, LIGHT_PATH, RIFT_BLESSINGS } from '../data/fest.js';
import { UNITS } from '../data/banners.js'; // v10.22 : avec Ysolde et Nouki
import { ZONES } from '../data/zones.js';
import { grandBoss } from '../data/grand-bosses.js';
import {
  currentFest, festToday, featuredInTeam, festBossStatus, festMissionList, festMissions, festPath, festReady, festRecord, festShop, festStageLevel, festFightPreview, festGuardianPreview, festSummonSteps, festTotalStages,
  riftCoins, riftDamageMult, riftFloorLevel, riftSeconds, riftStatus,
} from '../core/fest.js';
import { liveNow } from '../core/live.js';
import { bossesForStage, enemyStats, stageLabel } from '../core/combat.js';
import { computeHeroStats } from '../core/stats.js';
import { WORLD_BOSS } from '../core/world-boss.js';
import { topRunsHtml } from './world-boss.js';
import { escapeHtml, formatNumber, img } from './common.js';
import { festCoin, festGive, festLeft, festSteps, unitArt, unitName } from './panels/event.js';
import { missionsTab, pathTab, riftTab, shopTab } from './fest-tabs.js'; // v10.14.1
import { survivalTab } from './event-survival.js'; // v10.23 lot C-3
import { survivalStatus } from '../core/event-survival.js'; // v10.23 lot C-3
import { pickArt, preloadFestArt } from './fest-art.js';
import { secondaryTab, secondaryTabDef } from './event-tower.js';
import { secondaryReadyCount } from '../core/event-tower.js'; // v10.23 lot D-1 : pastille de l'onglet // v10.23 lot D-1 : onglet du mode secondaire (Faille, Tour)
import { AURORA_TABS, auroraHubHtml } from './aurora-hub.js'; // v10.22 : Festival des Aurores
import { walletIcon } from './panels/shop.js';
import { reduceMotion } from './prefs.js';
import { expNodeMarks, expeditionBar } from './event-expedition.js'; // v10.23 lot C-1 : étoiles, coffres, boutons latéraux
// v10.27.0 (B, D) : combats montrés à l'écran, Combat rapide, marche du héros sur la Carte, page des Défis
import { festBattleOpen, festBattleSpec, festPower as battlePower, openFestBattle } from './fest-battle.js';
import { openExpeditionRun, runStart } from './exp-run.js'; // v10.28.0 B2 : course continue
import { EXP_WORLDS } from '../render/fest-battle-scene.js';
import { BG } from '../render/bg.js';
import { festGuardian } from '../render/fest-battle-scene.js';
import { expeditionStatus } from '../core/event-expedition.js';
import { eventBossStatus } from '../core/event-boss.js'; // v10.39 : pastilles calculées au même endroit (festBadges)
import { COMPANION_ROLES } from '../data/synergies.js';
import { onExpedition, teamSlotsOf } from '../core/companions.js';
import { challengePreview, challengeStatus } from '../core/event-challenges.js';
import { ROLES } from '../data/synergies.js';
import { BOSSES, ENEMIES } from '../data/enemies.js';
import { icon } from './common.js';

const A106 = 'assets/ui/art106/';
const A98 = 'assets/ui/art98/';
const A1014 = 'assets/ui/art1014/'; // v10.14.1 : décors et icônes des fêtes
const TABS = {
  aurora: AURORA_TABS.map((id) => ({ id })), // v10.22 : écrans du Festival (ui/aurora-hub.js)
  grand: [
    { id: 'adventure', label: 'Expédition', art: `${A1014}fest_tab_adventure.png` },
    { id: 'boss', label: 'World Boss', art: null },
    { id: 'rift', label: 'Brèche', art: `${A1014}fest_tab_rift.png` },
    { id: 'survival', label: 'Survie', art: null }, // v10.23 lot C-3 : Survie des Compagnons (icône : dessin à faire)
    { id: 'challenges', label: 'Défis', art: null, icon: 'icon_damage' }, // v10.39 : les Défis ont leur onglet, au même rang que la tuile de la page Événement
    { id: 'missions', label: 'Missions', art: `${A1014}fest_tab_missions.png` },
    { id: 'shop', label: 'Boutique', art: `${A1014}fest_tab_shop.png` },
  ],
  light: [
    { id: 'path', label: 'Sentier', art: `${A1014}fest_tab_path.png` },
    { id: 'missions', label: 'Missions', art: `${A1014}fest_tab_missions.png` },
    { id: 'shop', label: 'Boutique', art: `${A1014}fest_tab_shop.png` },
  ],
};
// v10.23 lot D-1 : onglets de la fête, avec en tête celui du mode secondaire quand il est jouable (Faille ou Tour).
const tabsOf = (f, state) => { const t = f.kind === 'light' ? secondaryTabDef(state, f) : null; return t ? [t, ...TABS.light] : TABS[f.kind]; };
const bgOf = (zoneIndex) => `assets/bg/${ZONES[zoneIndex]?.id ?? 'plains'}_far.png`;
const sprite = (id) => { const c = UNITS.find((x) => x.id === id); return c ? img(c.sprite, 'fh-sprite') : ''; };

// Le Titan / Colosse en grand, animé image par image (planche « idle » de sa fiche).
// v10.26.0 (G) : force demandée (PV du gardien) et force actuelle (dégâts en `fightSeconds`), calculées comme festFight.
const festPower = (state) => ({ dps: computeHeroStats(state).dps, hpOf: (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp });
function powerGauge(state, n, secs) {
  let p = null;
  try { p = festFightPreview(state, n, festPower(state)); } catch { p = null; }
  if (!p) return '';
  const pct = Math.max(4, Math.min(100, Math.round(p.ratio * 100)));
  return `<span class="fh-power">Combat de ${secs} s contre le gardien</span><span class="fh-gauge ${p.win ? 'win' : 'lose'}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round(p.ratio * 100))}" aria-label="Ta force face au gardien">
    <span class="fh-gauge-row"><small>Force demandée</small><b class="num">${formatNumber(p.need)}</b></span>
    <span class="fh-gauge-bar"><i style="width:${pct}%"></i></span>
    <span class="fh-gauge-row"><small>Ta force (${secs} s)</small><b class="num">${formatNumber(p.have)}</b></span>
    <em>${p.win ? '✓ Victoire assurée' : `✗ Il manque ${formatNumber(p.need - p.have)} : améliore ton héros`}</em></span>`;
}

export function bossArt(id, cls = '') {
  const gb = grandBoss(id);
  const a = gb.art ?? {};
  const url = `${a.dir}/${a.prefix ?? 'colossus_'}idle.png`;
  // v10.15 : planche d'un nouveau géant (autant d'images que `anims.idle.n`, sans image de réserve) : cadence à part.
  const n = a.exactSheets || a.festival ? a.anims?.idle?.n : 0; // v10.22 : boss du Festival (8 images)
  const run = n > 1 ? `--fh-n:${n};background-size:${n * 100}% 100%;animation-name:fh-idle-n;animation-timing-function:steps(${n});` : '';
  return `<span class="fh-boss-art ${cls}" style="background-image:url(${url});${run}${a.filter && !a.dir.includes(id) ? `filter:${a.filter};` : ''}" role="img" aria-label="${escapeHtml(gb.name)}"></span>`;
}
const pcScreen = () => typeof document !== 'undefined' && Boolean(document.getElementById('app')) && !document.getElementById('app').classList.contains('m-phone'); // v10.25.0 (B1)
const bossZone = (id) => grandBoss(id).zone ?? 'volcano';

export function openFestHub(ui, tab = null) {
  const f = currentFest();
  if (!f || typeof document === 'undefined') return false;
  preloadFestArt(f);
  if (f.kind === 'aurora' && (tab === 'adventure' || tab === 'path')) tab = 'map'; // v10.22 : liens des Fêtes du mois (Invocation)
  const known = tab && (tabsOf(f, ui.state).some((t) => t.id === tab) || (tab === 'challenges' && f.kind === 'grand')); // v10.27.0 (D) : page des Défis
  ui.festHub = { tab: known ? tab : tabsOf(f, ui.state)[0].id, id: f.id }; // v10.23 lot D-1 : tabsOf
  renderFestHub(ui);
  return true;
}
export function closeFestHub(ui) {
  ui.festHub = null;
  ui.root?.querySelector('.fest-hub')?.remove();
}
export function festHubTab(ui, tab) {
  if (!ui.festHub) return openFestHub(ui, tab);
  if (currentFest()?.kind === 'aurora' && tab === 'adventure') tab = 'map'; // v10.22
  ui.festHub.tab = tab;
  renderFestHub(ui);
  ui.root?.querySelector('.fh-main')?.scrollTo?.(0, 0);
  return true;
}

export function renderFestHub(ui) {
  if (!ui.festHub || typeof document === 'undefined') return;
  const f = currentFest();
  const root = ui.root ?? document.getElementById('app');
  if (!f || !root) { closeFestHub(ui); return; }
  if (ui.festHub.id !== f.id) ui.festHub = { tab: tabsOf(f, ui.state)[0].id, id: f.id }; // v10.23 lot D-1 : tabsOf
  const state = ui.state;
  let el = root.querySelector('.fest-hub');
  const main = el?.querySelector('.fh-main');
  const scroll = main ? main.scrollTop : 0;
  if (!el) {
    el = document.createElement('div');
    el.className = 'fest-hub';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', f.title);
    root.appendChild(el);
  }
  el.className = `fest-hub fh-${f.kind} fh-tab-${ui.festHub.tab}${ui.festHub.battle ? ' fh-recede' : ''}`; // v10.27.0 (B2) : la Carte se met en retrait pendant un combat
  if (f.kind === 'aurora') el.setAttribute('aria-label', f.title);
  el.style.setProperty('--fh-accent', /^#[0-9a-f]{6}$/i.test(f.accent ?? '') ? f.accent : '#c9a14a'); // v10.14.1 : couleur d'accent de la fête
  const coins = festRecord(state).coins;
  if (typeof ui.festHub.coins === 'number' && coins > ui.festHub.coins) ui.festHub.bumpAt = Date.now();
  ui.festHub.coins = coins;
  const html = f.kind === 'aurora' ? auroraHubHtml(state, f, ui.festHub.tab, ui.festHub, { bossTab, bossArt, rank: ui.auroraRank }) : hubHtml(state, f, ui.festHub.tab, ui.festHub);
  // v10.24.4 : le contenu n'est remplacé que s'il a changé (avant : reconstruit jusqu'à 6 fois par seconde, images comprises,
  // ce qui faisait ramer le téléphone et perdait parfois un toc).
  if (el.__html === html) return;
  el.__html = html;
  el.innerHTML = html;
  const m2 = el.querySelector('.fh-main');
  if (m2) m2.scrollTop = scroll;
  // v10.33.1 (fin combat) : si une barre d'onglets venait à déborder (2 rangées sur téléphone), l'onglet actif reste entier à l'écran.
  const nav = el.querySelector('.fh-nav'), on = nav?.querySelector('.fh-tab.on');
  if (nav && on && nav.scrollWidth > nav.clientWidth + 1) {
    const l = on.offsetLeft - nav.offsetLeft, r = l + on.offsetWidth;
    if (l < nav.scrollLeft) nav.scrollLeft = l; else if (r > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = r - nav.clientWidth;
  }
}


// v10.39 : PASTILLES ROUGES, calculées ici et nulle part ailleurs (le hub et la page Événement lisent la même liste).
// Règle : d'abord ce qu'il y a à récupérer ; à défaut, ce qu'il reste à jouer aujourd'hui (essais du boss, de la Survie).
// Renvoie { adventure, boss, rift, survival, challenges, missions, shop, path, secondary } (nombres, 0 = pas de pastille).
export function festBadges(state, f, now = liveNow()) {
  const safe = (fn, dflt = null) => { try { return fn(); } catch { return dflt; } };
  const missions = safe(() => festMissionList(festMissions(state, now)).filter((x) => x.ready).length, 0);
  const rift = safe(() => riftStatus(state, now));
  const steps = safe(() => [...festSummonSteps(state, now), ...festPath(state, now)].filter((s) => s.reached && !s.claimed).length, 0);
  const chests = safe(() => expeditionStatus(state, now)?.chests?.filter((c) => c.ready).length ?? 0, 0);
  const wb = safe(() => festBossStatus(state, now));
  const month = safe(() => eventBossStatus(state, now));
  const tiers = month?.tiers?.filter((t) => t.ready && !t.claimed).length ?? 0;
  const sv = safe(() => survivalStatus(state, now));
  const waves = sv?.rewards?.filter((x) => x.ready).length ?? 0;
  const ch = safe(() => challengeStatus(state, now));
  return {
    missions,
    rift: rift?.open && rift.stock > 0 && !rift.run ? rift.stock : 0,
    adventure: steps + chests,
    path: steps,
    boss: tiers || (wb?.open ? wb.left : 0),
    survival: sv?.open ? waves || (sv.run ? 0 : sv.triesLeft) : 0,
    challenges: ch?.play ? ch.list.filter((c) => c.open && !c.done && !(c.best > 0)).length : 0, // v10.39 : défis jamais tentés (comme le résumé du jour) : un défi raté ne garde pas la pastille
    shop: 0,
    secondary: safe(() => secondaryReadyCount(state), 0) + (f?.kind === 'light' && rift?.open && rift.stock > 0 && !rift.run ? 1 : 0), // v10.23 lot D-1
  };
}

// v10.39 : EMPLACEMENT du « résumé du jour » (en haut du hub). La donnée vient de core/fest.js (agent 7) ; tant qu'elle manque,
// rien ne s'affiche. Forme attendue : { items: [{ text, tab }], done } où `tab` = onglet du hub à ouvrir ; `done` = tout est fait.
export function daySummaryHtml(sum) {
  if (!sum || (!sum.done && !sum.items?.length)) return '';
  if (sum.done) return '<div class="fh-day done" role="status"><b>Tout est fait pour aujourd\'hui ✓</b></div>';
  const items = sum.items.map((i) => `<button type="button" class="fh-day-it" data-action="fest-hub-tab" data-value="${escapeHtml(i.tab)}">${escapeHtml(i.text)}</button>`).join('');
  return `<div class="fh-day" role="status"><small>Aujourd'hui :</small>${items}</div>`;
}
// Source du résumé : festToday (core/fest.js) → { items: [{ id, tab, n, of, label }], done, text }.
const daySummaryOf = (state, f, now) => {
  try {
    const t = festToday(state, now);
    return t ? { done: t.done, items: t.items.map((i) => ({ text: i.label, tab: i.tab })) } : null;
  } catch { return null; }
};

function hubHtml(state, f, tab, hub = {}) {
  const now = liveNow();
  const rec = festRecord(state);
  const timer = f.phase === 'play' ? `⏳ ${festLeft(f.playEnd - now)}` : `🔁 Échange · ${festLeft(f.end - now)}`;
  const bg = tab === 'rift' || (tab === 'secondary' && f.secondaryMode === 'rift') /* v10.23 lot D-1 */ ? `${A1014}fest_rift_bg.png` : f.art?.key ?? (f.kind === 'grand' ? bgOf(f.zone) : `${A106}event_lights_key.png`);
  const badge = festBadges(state, f, now); // v10.39 : une seule fonction pour le hub et la page Événement
  const navOn = tab; // v10.39 : les Défis ont leur onglet
  const nav = tabsOf(f, state).map((t) => { // v10.23 lot D-1 : tabsOf
    const art = t.id === 'boss' ? bossArt(f.boss, 'mini') : !t.art ? img(t.icon ?? 'icon_heart') : `<img class="px" src="${t.art}" alt="">`;
    return `<button type="button" class="fh-tab${t.id === navOn ? ' on' : ''}" data-action="fest-hub-tab" data-value="${t.id}" aria-pressed="${t.id === navOn}">
      <span class="fh-tab-art">${art}</span><b>${t.label}</b>${badge[t.id] ? `<i class="fh-badge num">${badge[t.id]}</i>` : ''}</button>`;
  }).join('');
  const body = { adventure: adventure, challenges: challengesTab /* v10.27.0 (D) */, boss: bossTab, rift: riftTab, survival: survivalTab, missions: missionsTab, shop: shopTab, path: pathTab, secondary: secondaryTab /* v10.23 lot D-1 */ }[tab] ?? adventure;
  // La monnaie rebondit quand on gagne (animation décalée de ce qui s'est déjà écoulé : un redessin ne la relance pas).
  const since = Date.now() - (hub.bumpAt ?? 0);
  const bump = hub.bumpAt && since < 450 && !reduceMotion() ? ` bump" style="animation-delay:-${Math.round(since)}ms` : '';
  const pause = f.phase === 'pause'
    ? `<div class="fh-pause fh-swap"><img class="px fh-swap-art" src="assets/ui/art102/loot_chest_open.png" alt=""><span><b>Dépense tes ${escapeHtml(f.currency)} : encore ${festLeft(f.end - now).replace(/ /g, ' ')}</b><small>Combats fermés, boutique ouverte. Le reste devient des éclats.</small></span></div>`
    : '';
  return `<div class="fh-bg" style="background-image:url(${bg})"></div>
    <header class="fh-top">
      <span class="fh-head"><small>${f.kind === 'grand' ? 'Grande fête' : 'Petite fête'} · jour ${Math.min(f.day, f.days)}/${f.days}</small>
        <span class="fh-title"><b>${escapeHtml(f.title)}</b><button type="button" class="fh-help-btn" data-action="fest-hub-help" aria-label="Comment ça marche ?">?</button></span></span>
      <span class="fh-timer"><b>${timer}</b>${f.phase === 'play' && f.pauseDays > 0 ? `<small>puis ${f.pauseDays} jour${f.pauseDays > 1 ? 's' : ''} d'échange</small>` : ''}</span>
      <span class="fh-wallet${bump}" title="${escapeHtml(f.currency)}">${festCoin(f)}<b class="num">${formatNumber(rec.coins)}</b><small>${escapeHtml(f.currency)}</small></span>
      <button type="button" class="fh-close" data-action="fest-hub-close" aria-label="Fermer">✕</button>
    </header>
    ${pause}
    ${daySummaryHtml(daySummaryOf(state, f, now))}
    <main class="fh-main">${body(state, f, hub)}</main>
    <nav class="fh-nav${tabsOf(f, state).length > 6 ? ' fh-n7' : ''}">${nav}</nav>`;
}

// Fiche « ? » : la fête en 4 lignes (rythme, monnaie, échange, conversion en éclats).
export function festHubHelp(ui) {
  const f = currentFest();
  if (!f) return;
  // v10.23 (B6) : jours 1 à 14 grand événement, 15 à 28 secondaire, 29 à la fin du mois échange (boutique seule).
  const P = f.pauseDays ?? 0;
  // v10.23 lot E : textes refaits pour le grand événement (Expédition, World Boss, Survie, Défis, reliques, deux personnages)
  // et le secondaire ; anglais et coréen : i18n/en-1023-events.js, ko-1023-events.js. Pas de nom de monnaie dans les
  // phrases (« la monnaie du mois ») : une seule traduction par ligne.
  const shards = `ce qui reste à la fin du mois devient des éclats (${FEST_RULES.leftoverShards} par pièce). Tu ne perds rien.`;
  const lines = f.kind === 'grand'
    ? [['Rythme', 'le grand événement dure du 1er au 14. Du 15 au 28 vient l\'événement secondaire, puis les jours d\'échange.'],
      ['Expédition', '3 régions de 10 étapes. 1 à 3 étoiles par étape selon le temps restant ; coffres à 10, 20 et 30 étoiles.'],
      ['World Boss', 'ses PV baissent sur les 14 jours. 3 essais par jour ; tes dégâts cumulés débloquent des paliers.'],
      ['Survie', 'un compagnon contre des vagues, 1 amélioration sur 3 entre deux vagues. Les compagnons du mois comptent double.'],
      ['Défis', 'un nouveau défi tous les 3 jours, avec une condition (classe, durée, boss).'],
      ['Reliques', 'trouvées dans les coffres « ? » de l\'Expédition, 3 équipées à la fois, actives seulement pendant l\'événement.'],
      ['Personnages', 'le héros gratuit se gagne aux étapes 10, 20 et 30 de l\'Expédition et en boutique ; l\'autre est sur la bannière limitée.'],
      ['Monnaie', 'une seule monnaie pour le mois : elle passe à l\'événement secondaire le 15.'],
      ['Éclats', shards]]
    : [['Rythme', P > 0 ? 'l\'événement secondaire dure du 15 au 28, puis viennent les jours d\'échange jusqu\'à la fin du mois.' : 'l\'événement secondaire dure du 15 à la fin du mois.'],
      ['Mode', 'un mode qui change chaque mois, avec ses missions « Semaine 2 » et sa boutique.'],
      ['Monnaie', 'la monnaie du mois tombe en jouant et avec les missions.'],
      ['Échange', P > 0 ? 'du 29 à la fin du mois, il ne reste que la boutique, et le mois suivant est annoncé.' : 'pas de jours d\'échange ce mois-ci : la boutique ferme avec l\'événement.'],
      ['Éclats', shards]];
  ui.openModal(`<h2>${escapeHtml(f.title)}</h2><ul class="fh-help-list">${lines.map(([k, t]) => `<li><b>${k}</b> ${escapeHtml(t)}</li>`).join('')}</ul>
    <div class="detail-actions"><button class="btn btn-gold" data-action="close-modal">Compris</button></div>`);
}

// ---- Aventure : Carte du héros ----------------------------------------------------------------------------------
// Jalons d'invocation : une barre continue qui passe par les 5 récompenses (posées dessus), position actuelle marquée.
function summonTrack(state, f) {
  const steps = festSummonSteps(state);
  const have = festRecord(state).fest.summons;
  if (!steps.length) return '';
  const n = steps.length;
  const centre = (i) => ((i + 0.5) / n) * 100;
  let fill = 100;
  if (have < steps[n - 1].at) {
    let prevAt = 0;
    let prevPos = 0;
    for (let i = 0; i < n; i += 1) {
      if (have <= steps[i].at) { fill = prevPos + ((have - prevAt) / (steps[i].at - prevAt)) * (centre(i) - prevPos); break; }
      prevAt = steps[i].at;
      prevPos = centre(i);
    }
  }
  const next = steps.find((s) => s.at > have);
  const ready = steps.filter((s) => s.reached && !s.claimed).length;
  const tiles = steps.map((s) => {
    const cls = s.claimed ? 'claimed' : s.reached ? 'ready' : 'off';
    return `<button type="button" class="fh-ms ${cls}" ${s.reached && !s.claimed ? `data-action="fest-step" data-value="s${s.index}"` : 'disabled'} title="${s.at} invocations">
      <span class="fh-ms-gift">${festGive(s.give)}</span>${s.claimed ? '<i class="fh-ms-ok">✓</i>' : ''}<small class="num">${s.at}</small></button>`;
  }).join('');
  const dots = steps.map((s, i) => `<i class="fh-ms-dot${have >= s.at ? ' on' : ''}" style="left:${centre(i)}%"></i>`).join('');
  return `<div class="fh-summons"><b class="fh-h">${img('icon_summon')} Jalons d'invocation</b>
    <div class="fh-ms-row">${tiles}</div>
    <div class="fh-ms-bar" role="progressbar" aria-valuenow="${have}" aria-valuemin="0" aria-valuemax="${steps[n - 1].at}"><i class="fh-ms-fill" style="width:${fill.toFixed(1)}%"></i>${dots}
      <i class="fh-ms-pos" style="left:${fill.toFixed(1)}%"></i><b class="fh-ms-label num">${have}${next ? ` / ${next.at}` : ''}</b></div>
    ${ready > 1 ? `<button type="button" class="m-btn fh-wide" data-action="fest-steps-all">Tout récupérer (${ready})</button>` : ''}</div>`;
}

// v10.27.0 (B2) : marche du héros d'un nœud à l'autre après une victoire, puis le nœud se coche.
export const WALK_MS = 1300;
const CHECK_MS = 700;
const walkOf = (hub) => {
  const w = hub.walk;
  if (!w || reduceMotion()) return null;
  const t = Date.now() - w.at;
  return t < WALK_MS + CHECK_MS ? { ...w, t, walking: t < WALK_MS } : null;
};
// Gardien d'une étape (nom et image), pour la fiche de combat et la page des Défis.
const guardianOf = (f, n, opts) => festGuardian((() => { try { return grandBoss(f.boss)?.zone; } catch { return null; } })(), n, opts);
const guardianImg = (g, cls = '') => { const d = g.boss ? BOSSES[g.type] : ENEMIES[g.type]; return d?.sprite ? `<img class="px ${cls}" src="${icon(d.sprite, 3)}" alt="">` : ''; };

// v10.28.0 B : aperçu d'un monde de l'Expédition en CSS (ciel + calques du décor), comme le bandeau « Ton équipe ».
function worldPreviewBg(id) {
  const bg = id && BG[id];
  if (!bg) return null;
  const layers = (bg.layers ?? []).filter((l) => !l.front && l.anchor !== 'top' && l.factor < 1).slice(-3);
  const urls = layers.map((l) => `url(assets/bg/${l.file})`).reverse();
  return `background-image:${[...urls, `linear-gradient(180deg, ${(bg.sky ?? ['#2a3a78', '#16214a']).join(', ')})`].join(', ')};`
    + `background-size:${[...urls.map(() => 'auto 100%'), '100% 100%'].join(', ')};background-position:${[...urls.map(() => 'left bottom'), '0 0'].join(', ')};`
    + `background-repeat:${[...urls.map(() => 'repeat-x'), 'no-repeat'].join(', ')}`;
}

function adventure(state, f, hub = {}) {
  const rec = festRecord(state);
  const per = FEST_RULES.map.stagesPerRegion;
  const next = rec.cleared + 1;
  const total = festTotalStages();
  const open = f.phase === 'play';
  const N = per;
  const xy = (i) => [6 + (i * 88) / (N - 1), 66 + Math.sin(i * 0.9 + 0.4) * 14];
  const road = Array.from({ length: N - 1 }, (_, i) => { const [x1, y1] = xy(i), [x2, y2] = xy(i + 1); return `M${x1} ${y1} L${x2} ${y2}`; }).join(' ');
  const tints = f.art?.regions ? ['rgba(0,0,0,.06)', 'rgba(0,0,0,.06)', 'rgba(0,0,0,.06)'] : ['rgba(255,190,120,.10)', 'rgba(120,80,200,.22)', 'rgba(20,10,40,.45)'];
  const M = FEST_RULES.map;
  const exp = expeditionStatus(state);
  // v10.27.0 (B2, B3) : étape choisie sur la Carte (une étape franchie se rejoue ; à 3 étoiles, « Combat rapide »).
  const sel = hub.sel >= 1 && hub.sel <= rec.cleared ? hub.sel : Math.min(next, total);
  const walk = walkOf(hub);
  const regions = (f.regions ?? []).slice(0, M.regions).map((name, ri) => {
    const doneR = rec.cleared >= (ri + 1) * per && !(walk?.walking && walk.n === (ri + 1) * per);
    const nodes = Array.from({ length: N }, (_, i) => {
      const n = ri * per + i + 1;
      const [x, y] = xy(i);
      // Pendant la marche, l'étape gagnée n'est pas encore cochée ; elle se coche à l'arrivée du héros.
      const pending = walk?.walking && walk.n === n;
      const st = n <= rec.cleared && !pending ? 'done' : n === next || pending ? 'next' : 'off';
      const just = walk && !walk.walking && walk.n === n ? ' just' : '';
      const special = n === M.fragmentStage ? 'crown' : n === M.bossUnlockStage ? 'boss' : n % per === 0 ? 'chest' : '';
      const mark = special ? (() => { const u = pickArt(`${A1014}fest_node_${special}.png`, null); return u ? `<img class="px" src="${u}" alt="">` : img(`icon_${special}`); })() : `<b class="num">${n}</b>`;
      const tip = n === M.fragmentStage ? `Étape ${n} : fragment Légendaire universel`
        : n === M.bossUnlockStage ? `Étape ${n} : débloque le World Boss · +${M.stageCoins + M.regionCoins} ${f.currency}`
          : n % per === 0 ? `Étape ${n} : coffre de région · +${M.stageCoins + M.regionCoins} ${f.currency}` : `Étape ${n} : +${M.stageCoins} ${f.currency}`;
      const hero = n === next && open && !walk?.walking ? `<span class="fh-hero">${sprite(f.featured)}</span>` : '';
      const pick = n <= rec.cleared && !pending ? ` role="button" tabindex="0" data-action="fest-stage-sel" data-value="${n}" aria-pressed="${n === sel}"` : '';
      return `<span class="fh-node ${st}${special ? ` sp-${special}` : ''}${n === sel && n <= rec.cleared ? ' sel' : ''}${just}" style="left:${x}%;top:${y}%" title="${escapeHtml(tip)}"${pick}>${mark}${pending ? '' : expNodeMarks(state, n) /* v10.23 lot C-1 */}${hero}</span>`;
    }).join('');
    // Le héros marche du nœud gagné au suivant (dans la région suivante : il entre par la gauche).
    let walker = '';
    if (walk?.walking && open && walk.n + 1 <= total && Math.floor(walk.n / per) === ri) {
      const i1 = walk.n % per;
      const [x0, y0] = i1 === 0 ? [-4, xy(0)[1]] : xy(i1 - 1);
      const [x1, y1] = xy(i1);
      walker = `<span class="fh-walker" style="--x0:${x0}%;--y0:${y0}%;--x1:${x1}%;--y1:${y1}%;animation-delay:-${Math.round(walk.t)}ms"><span class="fh-hero">${sprite(f.featured)}</span></span>`;
    }
    const art = f.art?.regions?.[ri];
    // v10.28.0 B : aperçu du monde de la course (mêmes calques que le combat) au lieu de la bande de carte agrandie.
    const wbg = art ? worldPreviewBg(EXP_WORLDS[ri]?.id) : null;
    const bg = wbg ?? (art ? `linear-gradient(180deg,rgba(11,17,36,0),rgba(11,17,36,.3)),url(${art})` : `linear-gradient(${tints[ri]},${tints[ri]}),url(${bgOf(f.zone)})`);
    return `<div class="fh-region${doneR ? ' cleared' : ''}"><div class="fh-region-head"><span class="fh-region-name">${escapeHtml(name)}</span>${doneR ? '<span class="fh-region-done">✓ Région libérée</span>' : ''}</div>
      <div class="fh-stage${wbg ? ' fh-world' : ''}" style="${wbg ? escapeHtml(wbg) : `background-image:${bg}`}"><svg class="fh-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${road}"/></svg>${nodes}${walker}</div></div>`;
  }).join('');
  // Fiche de combat de l'étape choisie : gardien, force demandée / ta force, « Combattre » (doré) et, à 3 étoiles, « Combat rapide ».
  const since = Date.now() - (hub.lost?.at ?? 0);
  const lost = hub.lost?.n === sel;
  const shake = lost && since < 450 && !reduceMotion() ? ` shake" style="animation-delay:-${Math.round(since)}ms` : '';
  const stars = exp?.byStage?.[sel] ?? 0;
  const replay = sel <= rec.cleared;
  const g = guardianOf(f, sel);
  const ri = Math.floor((sel - 1) / per);
  const starLine = replay ? `<span class="fh-sel-stars" role="img" aria-label="${stars} étoile${stars > 1 ? 's' : ''} sur 3">${[0, 1, 2].map((i) => `<i class="${i < stars ? 'on' : ''}">★</i>`).join('')}</span>` : '';
  const quick = replay && stars >= 3 ? `<button type="button" class="m-btn fh-quick" data-action="fest-quick" data-value="${sel}" ${open ? '' : 'disabled'} title="Résultat tout de suite, sans regarder le combat">Combat rapide</button>` : '';
  const back = sel !== Math.min(next, total) ? `<button type="button" class="fh-sel-back" data-action="fest-stage-sel" data-value="0">Étape ${Math.min(next, total)} ›</button>` : '';
  const runFrom = runStart(state) ?? Math.min(next, total); // v10.28.0 B2 : première étape sans 3 étoiles
  const fight = next <= total || replay
    ? `<div class="fh-card fh-fight${lost ? ' lost' : ''}${shake}">
        <span class="fh-fight-info"><span class="fh-fight-top"><span class="fh-foe-pic">${guardianImg(g, 'fh-foe-img')}</span><span class="fh-fight-name"><b>Étape ${sel}${replay ? ' · déjà franchie' : ''}</b><small>${escapeHtml(f.regions?.[ri] ?? '')} · ${escapeHtml(g.rank)} : ${escapeHtml(g.name)}</small>${starLine}</span>${back}</span>
          ${powerGauge(state, sel, M.fightSeconds) || `<span class="fh-power">${(() => { const hp = festGuardianPreview(state, sel); return hp ? `Gardien : ${formatNumber(hp)} PV max` : 'Gardien à ta mesure'; })()}</span><small>combat de ${M.fightSeconds} s</small>`}</span>
        <span class="fh-fight-btns">${lost ? '<button type="button" class="m-btn fh-upgrade" data-action="open-tab" data-value="forge">Améliorer ›</button>' : ''}${quick}
          <button type="button" class="m-btn-gold${replay ? '' : ' fh-run'}" data-action="${replay ? 'fest-fight' : 'fest-run'}"${replay ? ` data-value="${sel}"` : ''} ${open ? '' : 'disabled'}>${img('icon_map')}<span>${replay ? 'Rejouer' : `Partir en expédition › Étape ${runFrom}`}</span></button></span></div>` /* v10.28.0 B2 : course continue */
    : '<div class="fh-card good">Carte terminée : bravo !</div>';
  // Bonus du héros du mois : badge vert dans l'équipe, sinon il propose de le mettre dans l'équipe ou de l'invoquer.
  const bonus = featuredInTeam(state, f);
  const pct = `+${Math.round(M.featuredBonus * 100)} % de ${escapeHtml(f.currency)}`;
  const owned = Boolean(state.companions?.owned?.[f.featured]);
  const badge = bonus ? `<span class="fh-bonus on"><b>✓ ${pct}</b><small>Dans l'équipe</small></span>`
    : open ? `<button type="button" class="fh-bonus act" data-action="open-tab" data-value="${owned ? 'companions' : 'summon'}"><b>${pct}</b><small>${owned ? 'Mettre dans l\'équipe ›' : 'Invoquer ›'}</small></button>`
      : `<span class="fh-bonus"><b>${pct}</b><small>avec le héros dans l'équipe</small></span>`;
  // v10.27.0 (B4) : sur PC, la fiche de combat passe à droite, sous le héros du mois : les 3 régions se voient en entier.
  const pc = pcScreen();
  return `<div class="fh-adv">
    <section class="fh-mapcol"><b class="fh-h">${img('icon_map')} ${escapeHtml(f.mapTitle ?? `Carte de ${unitName(f.featured)}`)} ·${rec.cleared}/${total}</b>
      <div class="fh-map">${regions}</div>${pc ? '' : `${fight}${expeditionBar(state) /* v10.23 lot C-1 */}`}
      <small class="fh-help">Étape ${M.bossUnlockStage} : World Boss · étape ${M.fragmentStage} : fragment Légendaire universel ${festGive({ ssrFragment: 1 })}</small></section>
    <section class="fh-herocol">
      <div class="fh-hero-card">${unitArt(f.featured, 'big')}<small>Héros du mois</small><b>${escapeHtml(unitName(f.featured))}</b>${badge}</div>
      ${pc ? `${fight}${expeditionBar(state)}` : ''}
      ${summonTrack(state, f)}
    </section>
  </div>`;
}

// ---- v10.27.0 (D) : page des Défis ----------------------------------------------------------------------------------
// Une carte par défi : illustration (le gardien sur le décor des Défis), nom, règle en une phrase, modificateurs en
// icônes (bulle d'explication), récompense, « Gardien : X PV · tu fais Y en N s » avec la jauge de l'Expédition, et le
// bouton. Équipe hors règle : « Préparer l'équipe » (Compagnons, filtre posé). Défi pas encore ouvert : carte grisée.
const MOD_ICON = { tough: 'icon_shield', fierce: 'icon_damage', swift: 'icon_bolt', swarm: 'icon_skull', noheal: 'icon_regen', glass: 'icon_crit', giants: 'icon_boss', enraged: 'icon_alert', treasure: 'icon_gold', blessing: 'icon_star' };
export function challengeRule(c) {
  if (c.only) return `Seulement des ${ROLES[c.only]?.label ?? c.only}s dans l'équipe`;
  if (c.without) return `Aucun ${ROLES[c.without]?.label ?? c.without} dans l'équipe`;
  return c.text;
}
const prepValue = (c) => (c.only ? c.only : c.without ? `!${c.without}` : '');
function challengeGauge(state, c) {
  let p = null;
  try { p = challengePreview(state, c.id, battlePower(state)); } catch { p = null; }
  if (!p) return '';
  const pct = Math.max(4, Math.min(100, Math.round(p.ratio * 100)));
  const secs = Math.round(p.seconds);
  return `<span class="fh-gauge fd-gauge ${p.win ? 'win' : 'lose'}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round(p.ratio * 100))}" aria-label="Ta force face au gardien">
    <span class="fd-gline">Gardien : <b class="num">${formatNumber(p.need)} PV</b> · tu fais <b class="num">${formatNumber(p.have)}</b> en ${secs} s</span>
    <span class="fh-gauge-bar"><i style="width:${pct}%"></i></span>
    <em>${p.win ? '✓ Victoire assurée' : `✗ Il manque ${formatNumber(p.need - p.have)}`}</em></span>`;
}
const CHAL_ART = { mages_only: 'mages', no_healer: 'healer', sixty: 'sixty', frozen_boss: 'boss', blessed_run: 'blessed' };
function challengesTab(state, f) {
  const st = challengeStatus(state);
  if (!st) return '<div class="fh-card">Les Défis ont lieu pendant le grand événement.</div>';
  const tile = f.art?.tiles?.challenges ?? null;
  // Un seul bouton doré : l'action du premier défi ouvert et pas encore réussi.
  const first = st.list.find((c) => c.open && !c.done);
  const cards = st.list.map((c) => {
    const g = guardianOf(f, c.stage, { boss: c.mods.some((m) => m.instantRage) ? 1 : c.seconds >= 60 ? 2 : null });
    const gold = c === first;
    // v10.31.0 (L) : une illustration propre à chaque défi (PixelLab, assets/ui/art1024/2027-01/chal_*.png) ; fermé = même image, grisée.
    const art = tile && CHAL_ART[c.id] ? tile.replace(/[^/]*$/, `chal_${CHAL_ART[c.id]}.png`) : null;
    const pic = `<span class="fd-pic${art ? ' fd-art' : ''}"${art ? ` style="background-image:url(${art})"` : tile ? ` style="background-image:url(${tile})"` : ''}>${art ? (c.open ? '' : `<span class="fd-lock">${img('icon_lock')}</span>`) : c.open ? guardianImg(g, 'fd-foe') : `<span class="fd-lock">${img('icon_lock')}</span>`}</span>`;
    const mods = c.mods.map((m) => `<button type="button" class="fd-mod${m.good ? ' good' : ''}${m.id === 'noheal' ? ' no' : ''}" aria-label="${escapeHtml(`${m.name} : ${m.text}`)}">${img(MOD_ICON[m.id] ?? 'icon_alert')}<span class="fd-mod-name">${escapeHtml(m.name)}</span><span class="fd-tip" role="tooltip"><b>${escapeHtml(m.name)}</b>${escapeHtml(m.text)}</span></button>`).join('');
    const gift = `<span class="fd-gift"><small>Récompense</small><span class="fd-gift-row">${festGive(c.give)}<span class="shop-give">${festCoin(f)}<b class="num">${c.coins}</b></span></span></span>`;
    let act;
    if (!c.open) act = `<span class="fd-soon">${img('icon_lock')} Ouvre le jour ${c.day}</span>`;
    else if (c.problem) act = `<span class="fd-bad">${escapeHtml(c.problem)}</span><button type="button" class="${gold ? 'm-btn-gold' : 'm-btn'} fd-go" data-action="fest-team-prep" data-value="${prepValue(c)}">${img('icon_paw')}<span>Préparer l'équipe</span></button>`;
    else act = `${c.done ? '<span class="fd-done">Réussi ✓</span>' : ''}<button type="button" class="${gold ? 'm-btn-gold' : 'm-btn'} fd-go" data-action="fest-challenge" data-value="${c.id}" ${st.play ? '' : 'disabled'}>${img('icon_damage')}<span>${c.done ? 'Rejouer' : 'Combattre'}</span></button>`;
    return `<article class="fd-card${c.open ? '' : ' off'}${c.done ? ' done' : ''}" aria-label="${escapeHtml(c.name)}">${pic}
      <div class="fd-body"><b class="fd-name">${escapeHtml(c.name)}</b><span class="fd-rule">${escapeHtml(challengeRule(c))}</span>
        <small class="fd-sub">${c.open ? `${escapeHtml(g.rank)} : ${escapeHtml(g.name)} · combat de ${c.seconds} s` : `Combat de ${c.seconds} s`}</small>
        ${mods ? `<span class="fd-mods">${mods}</span>` : ''}
        ${c.open ? challengeGauge(state, c) : ''}${c.best && !c.done && c.open ? `<small class="fd-sub">Meilleur essai : ${c.best} % des PV</small>` : ''}
        <span class="fd-foot">${gift}<span class="fd-act">${act}</span></span></div></article>`;
  }).join('');
  return `<div class="fd-page">
    <div class="fd-head"><button type="button" class="m-btn fd-back" data-action="fest-hub-tab" data-value="adventure">‹ Expédition</button>
      <b class="fh-h">${img('icon_star')} Défis de l'événement · ${st.cleared}/${st.list.length}</b>
      <small class="fd-next">${st.nextDay ? `Prochain défi : jour ${st.nextDay}` : 'Tous les défis sont ouverts'} · un nouveau défi tous les 3 jours, récompense à la première victoire</small></div>
    <div class="fd-grid">${cards}</div></div>`;
}

// ---- v10.27.0 : actions de l'Expédition et des Défis (appelées par ui.js) ---------------------------------------------
// v10.39 : sortir de l'écran de la fête vers un onglet du jeu. Si la page Événement est ouverte dessous, elle est fermée aussi :
// restée ouverte (ui.events), elle gardait la scène « couverte » (main.js) : la petite vue du combat en haut restait figée, noire.
function leaveTo(ui, tab) {
  closeFestHub(ui);
  if (ui.events) { ui.events = null; ui.root?.querySelector('.ev1023')?.remove(); }
  ui.openTab(tab);
}

// v10.39 : « Préparer l'équipe » d'un défi. `value` = 'mage' (seulement des Mages) ou '!healer' (aucun Soutien).
// Calcule les personnages à mettre ou retirer ; ne touche pas à la partie. Les familiers ne comptent pas (comme teamProblem).
// Renvoie { remove: [ids], add: [ids], team: [ids finals], role, without, none } (none : aucun personnage possédé du bon rôle).
export function challengeTeamPlan(state, value) {
  const without = String(value).startsWith('!');
  const role = String(value).replace('!', '');
  const owned = state.companions?.owned ?? {};
  const equipped = state.companions?.equipped ?? [];
  const rank = (id) => (owned[id]?.stars ?? 0) * 1000 + (owned[id]?.level ?? 1);
  const allies = Object.keys(owned).filter((id) => COMPANION_ROLES[id] && owned[id]);
  const fits = (id) => (without ? COMPANION_ROLES[id] !== role : COMPANION_ROLES[id] === role);
  const slots = teamSlotsOf(state).ally;
  const keep = equipped.filter((id) => COMPANION_ROLES[id] && fits(id));
  const pool = allies.filter((id) => fits(id) && !keep.includes(id) && !onExpedition(state, id)).sort((a, b) => rank(b) - rank(a));
  const add = pool.slice(0, Math.max(0, slots - keep.length));
  const remove = equipped.filter((id) => COMPANION_ROLES[id] && !fits(id));
  const none = !keep.length && !add.length;
  return { remove, add, team: [...equipped.filter((id) => !remove.includes(id)), ...add], role, without, none };
}

// Renvoie true si l'action est traitée.
export function festHubAction(ui, action, value) {
  const hub = ui.festHub;
  switch (action) {
    case 'fest-fight': { // « Combattre » / « Rejouer » : le combat à l'écran
      const n = Number(value);
      const r = openFestBattle(ui, { kind: 'stage', n }, {
        upgrade: () => leaveTo(ui, 'forge'),
        done: (res) => {
          if (!ui.festHub) return;
          ui.festHub.lost = res?.won === false ? { n, at: Date.now() } : null;
          if (res?.won && !res.replay) { ui.festHub.walk = { n, at: Date.now() }; ui.festHub.sel = 0; }
          ui.invalidate();
          renderFestHub(ui);
        },
      });
      if (r?.error === 'pause') ui.toast('Échange en cours : les combats sont fermés.');
      else if (r?.error === 'locked') ui.toast('Franchis d\'abord l\'étape précédente.');
      if (!r?.error) renderFestHub(ui);
      return true;
    }
    case 'fest-run': { // v10.28.0 B2 : « Partir en expédition » : course continue d'étape en étape
      const r = openExpeditionRun(ui, {
        upgrade: () => leaveTo(ui, 'forge'),
        done: () => { if (!ui.festHub) return; ui.festHub.sel = 0; ui.festHub.lost = null; ui.invalidate(); renderFestHub(ui); },
      });
      if (r?.error === 'pause') ui.toast('Échange en cours : les combats sont fermés.');
      else if (r?.error === 'stars') ui.toast('Toutes les étapes sont à 3 étoiles : bravo !');
      if (!r?.error) renderFestHub(ui);
      return true;
    }
    case 'fest-quick': { // v10.27.0 (B3) : calcul instantané, seulement pour une étape déjà gagnée à 3 étoiles
      const n = Number(value);
      if ((expeditionStatus(ui.state)?.byStage?.[n] ?? 0) < 3) { ui.toast('Combat rapide : seulement pour une étape gagnée à 3 étoiles.'); return true; }
      ui.actions.festFight(n);
      ui.invalidate();
      return true;
    }
    case 'fest-stage-sel':
      if (hub) { hub.sel = Number(value) || 0; hub.lost = null; renderFestHub(ui); }
      return true;
    case 'fest-challenge': {
      if (!value) { if (ui.festHub) festHubTab(ui, 'challenges'); else openFestHub(ui, 'challenges'); return true; }
      const r = openFestBattle(ui, { kind: 'challenge', id: value }, {
        upgrade: () => leaveTo(ui, 'forge'),
        done: () => { ui.invalidate(); if (ui.festHub) renderFestHub(ui); },
      });
      if (r?.error === 'team') ui.toast(r.problem, '#ff8a6a');
      else if (r?.error === 'pause') ui.toast('Échange en cours : les combats sont fermés.');
      return true;
    }
    case 'fest-team-prep': { // v10.39 : « Préparer l'équipe » compose l'équipe du défi et reste sur la page des Défis
      const plan = challengeTeamPlan(ui.state, value);
      const label = ROLES[plan.role]?.label ?? plan.role;
      if (plan.none) { ui.toast(`Tu n'as aucun ${label} à mettre dans l'équipe.`, '#ff8a6a'); return true; }
      // Retire d'abord (la place se libère), puis ajoute les meilleurs : les actions du jeu enregistrent et rafraîchissent.
      for (const id of plan.remove) ui.actions.toggleCompanion(id);
      for (const id of plan.add) ui.actions.toggleCompanion(id);
      const n = plan.team.filter((id) => COMPANION_ROLES[id]).length;
      ui.toast(plan.without ? `Équipe prête : plus aucun ${label}.` : `Équipe prête : ${n} ${label}${n > 1 ? 's' : ''}.`, '#9fe0a0');
      ui.invalidate();
      if (ui.festHub) renderFestHub(ui);
      return true;
    }
    default: return false;
  }
}
export { festBattleOpen, festBattleSpec };

// ---- World Boss -------------------------------------------------------------------------------------------------
// Barre de PV du boss dessinée : une marque par phase (seuil de PV restants), avec son nom dessous.
function bossHpBar(gb, left = null) { // left : part des PV restants (World Boss du mois, barre des 14 jours), sinon barre pleine
  const ph = gb.fight?.phases ?? [];
  const marks = ph.map((p) => `<i class="fh-hp-mark" style="left:${Math.round(p.at * 100)}%"></i>`).join('');
  const names = ph.map((p) => `<span class="fh-hp-phase" style="left:${Math.round(p.at * 100)}%"><b class="num">${Math.round(p.at * 100)} %</b><small>${escapeHtml(p.name)}</small></span>`).join('');
  const fill = left === null ? '' : ` style="width:${(Math.max(0, Math.min(1, left)) * 100).toFixed(1)}%"`;
  const label = left === null ? 'PV du boss' : `PV du boss : ${Math.round(Math.max(0, Math.min(1, left)) * 100)} % restants`;
  return `<div class="fh-hp"><div class="fh-hp-bar" role="img" aria-label="${label}"><i class="fh-hp-fill"${fill}></i>${marks}</div>${ph.length ? `<div class="fh-hp-names">${names}</div>` : ''}</div>`;
}

function bossTab(state, f, hub = {}) {
  const st = festBossStatus(state);
  const gb = grandBoss(f.boss);
  if (!st) return '<div class="fh-card">Le World Boss est fermé pour cette fête.</div>';
  const tiers = WORLD_BOSS.tiers.map((t, i) => `<span class="fh-tier${i < st.tiers ? ' on' : ''}"><b class="num">${Math.round(t * 100)} %</b><small>+${FEST_RULES.boss.coinsPerTier}</small></span>`).join('');
  // Tentatives : une épée par essai du jour, pleine ou vide.
  const swords = Array.from({ length: st.perDay }, (_, i) => `<i class="fh-sword${i < st.left ? ' on' : ''}">${img('icon_damage')}</i>`).join('');
  const arena = f.art?.arena;
  const bg = arena ? `url(${arena})` : `url(assets/bg/${bossZone(f.boss)}_far.png)`;
  const rep = hub.bossReport;
  const report = rep && st.open
    ? `<div class="fh-report" role="status"><b>Bilan de la tentative</b>
        <span class="fh-report-row"><span>${img('icon_damage')}<small>Dégâts</small><b class="num">${formatNumber(rep.damage)}</b></span>
          <span class="${rep.record ? 'new' : ''}">${img('icon_trophy')}<small>${rep.record ? 'Nouveau record' : 'Record'}</small><b class="num">${formatNumber(rep.best)}</b></span>
          <span>${img('icon_boss')}<small>Palier</small><b class="num">${rep.tiers}/${WORLD_BOSS.tiers.length}</b></span>
          <span>${festCoin(f)}<small>Gagné</small><b class="num">+${formatNumber(rep.coins)}</b></span></span></div>` : '';
  const open = st.open;
  // Test du grand événement : World Boss du mois (barre commune aux 14 jours, core/event-boss.js). Avant, un boss VAINCU
  // affichait « Titan verrouillé · Libère l'étape 10 », et l'écran montrait les paliers du jour (25 à 100 %) de l'ancien boss
  // au lieu des paliers du mois.
  const e14 = st.event14 ?? null;
  const monthTiers = e14 ? `<button type="button" class="m-btn fh-month-tiers" data-action="fest-boss14">${img('icon_chest')}<span>Paliers du mois : <b class="num">${e14.tiers.filter((t) => t.ready).length}/${e14.tiers.length}</b>${e14.tiers.some((t) => t.ready && !t.claimed) ? ' · à récupérer' : ''} ›</span></button>` : '';
  const lock = st.pause
    ? `<div class="fh-card fh-lock">${img('icon_lock')} Fermé pendant l'échange.</div>`
    : e14?.defeated
      ? `<div class="fh-card fh-lock fh-beaten"><span>✓ ${escapeHtml(gb.name)} est vaincu ce mois-ci</span>${monthTiers}</div>`
      : `<div class="fh-card fh-lock">${img('icon_lock')}<span>Titan verrouillé</span>
        <button type="button" class="m-btn" data-action="fest-hub-tab" data-value="adventure">Libère l'étape ${st.unlockStage} ›</button></div>`;
  return `<div class="fh-boss${open ? '' : ' fh-locked'}" style="background-image:linear-gradient(180deg,rgba(5,7,13,.05),rgba(5,7,13,.7)),${bg}">
    <div class="fh-boss-stage"><span class="fh-boss-fig">${bossArt(f.boss, 'big')}</span>${open || e14?.defeated ? '' : `<span class="fh-boss-lock">${img('icon_lock')}</span>`}</div>
    <div class="fh-boss-info"><small>${e14 ? 'World Boss du mois · barre commune aux 14 jours' : 'World Boss de la fête'}</small><b class="fh-boss-name">${escapeHtml(gb.name)}</b>
      ${bossHpBar(gb, e14 ? e14.hpLeft / Math.max(1, e14.hpMax) : null)}
      ${open ? `<div class="fh-stats"><span>${img('icon_boss')}<small>Tentatives</small><span class="fh-swords" aria-label="${st.left} sur ${st.perDay}">${swords}</span></span>
        <span>${img('icon_trophy')}<small>Record</small><b class="num">${formatNumber(st.best)}</b></span>
        <span>${img('icon_damage')}<small>Aujourd'hui</small><b class="num">${formatNumber(st.today)}</b></span></div>
        ${e14 ? monthTiers : `<div class="fh-tiers">${tiers}</div>`}
        <button type="button" class="m-btn-gold fh-attack" data-action="fest-boss" ${st.left ? '' : 'disabled'}>${img('icon_boss')}<span>${st.left ? 'Attaquer' : 'Reviens demain'}</span></button>
        ${report}
        ${e14 ? topRunsHtml(e14.top) : ''}
        <small class="fh-help">Combat de ${WORLD_BOSS.seconds} s · +${FEST_RULES.boss.coinsBase} ${escapeHtml(f.currency)} par tentative, +${FEST_RULES.boss.coinsPerTier} par palier${e14 ? ' · chaque essai retire ses dégâts de la barre du mois' : ''}.</small>`
    : lock}
    </div></div>`;
}

// Brèche, Missions, Boutique et Sentier : ui/fest-tabs.js (v10.14.1).

export { festReady as festHubBadge };

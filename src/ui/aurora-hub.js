// v10.22 : ÉCRAN DU FESTIVAL DES AURORES — la page plein cadre de la fête (ui/fest-hub.js lui passe la main quand la fête en
// cours est le Festival). Une page d'accueil (image 02 : Ysolde à gauche, Aurorax à droite, Vedette + Invoquer au centre,
// 7 tuiles, passe en 30 paliers, Aurores et minuteur de la semaine en haut) et ses écrans : Carte « Terres boréales »
// (image 03), World Boss, Brèche, Pêche, Histoire, Missions, Boutique en deux semaines (image 07), Passe, Calendrier (image 08).
// PC : la page d'accueil tient sans barre de défilement. Téléphone : Ysolde en haut, tuiles en 2 colonnes, le tout défile.
//
// POINTS D'ENTRÉE laissés aux modes livrés à part (Brèche des Aurores, Pêche sur glace, Histoire, Missions) :
//   - actions de clic `aurora-rift`, `aurora-fishing`, `aurora-story`, `aurora-missions` (ui/ui.js) → ouvrent l'écran ;
//   - registerAuroraScreen(id, render) avec id 'rift' | 'fishing' | 'story' | 'missions' : render(state, f, hub) renvoie le
//     HTML du corps de l'écran (sous l'en-tête du Festival). Par défaut : la Brèche et les Missions des Fêtes du mois,
//     et un écran « bientôt » pour la Pêche et l'Histoire.
import { AURORA_FEST, AURORA_PASS, auroraWeek, dayEnd, dayStart } from '../data/aurora-fest.js';
import { UNITS } from '../data/banners.js';
import { GRAND_BOSSES } from '../data/grand-bosses.js';
import { festBossStatus, festRecord, festShop, festSummonSteps } from '../core/fest.js';
import { auroraBossNow } from '../core/fest.js';
import { auroraClock, auroraGifts, auroraMap, auroraPass, auroraStageLevel } from '../core/aurora-fest.js';
import { liveNow } from '../core/live.js';
import { auroraBalance, auroraFishStatus, auroraMissions, auroraRiftStatus, auroraStoryStatus } from '../core/aurora-modes.js';
import { AURORA_RANKING, auroraxStatus } from '../core/aurora-boss.js';
import { FEST_RULES } from '../data/fest.js';
import { stageLabel } from '../core/combat.js';
import { escapeHtml, formatNumber, img } from './common.js';
import { festCoin, festGive, festLeft, unitArt } from './panels/event.js';
import { missionsTab, riftTab } from './fest-tabs.js';
import { A1014, pickArt } from './fest-art.js';

const A = AURORA_FEST;
const DAY = 86400000;
const dm = (iso) => { const [, m, d] = iso.split('-'); return `${d}/${m}`; };
const dateOf = (ms) => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
const unitOf = (id) => UNITS.find((c) => c.id === id);
const bossName = (id) => GRAND_BOSSES[id]?.name ?? A.regions.find((r) => r.boss === id)?.bossName ?? id;
const SHORT = { grimgel: 'Grimgel', brasko: 'Brasko', glaceris: 'Glacéris', aurorax: 'Aurorax' };

// Écrans de la page (id → libellé). `home` : la page d'accueil.
export const AURORA_TABS = ['home', 'map', 'boss', 'rift', 'fishing', 'story', 'missions', 'shop', 'pass', 'calendar'];
const TITLES = { home: 'Festival des Aurores', map: 'Les Terres boréales', boss: 'World boss', rift: 'Brèche des Aurores', fishing: 'Pêche sur glace',
  story: 'Histoire', missions: 'Missions', shop: 'Boutique du Festival', pass: 'Passe du Festival', calendar: 'Calendrier du Festival' };

// ---- Écrans branchés par les autres parties --------------------------------------------------------------------------
const soon = (title, text) => () => `<div class="au-soon"><b>${escapeHtml(title)}</b><small>${escapeHtml(text)}</small></div>`;
const SCREENS = {
  rift: (state, f) => riftTab(state, f),
  missions: (state, f) => missionsTab(state, f),
  fishing: soon('Pêche sur glace', 'Ouvre le 21/12 : une jauge de timing, 5 lignes par jour.'),
  story: soon('Histoire', '14 épisodes, un par jour, rattrapables.'),
};
export function registerAuroraScreen(id, render) {
  if (!['rift', 'fishing', 'story', 'missions'].includes(id) || typeof render !== 'function') return false;
  SCREENS[id] = render;
  return true;
}

// ---- En-tête ---------------------------------------------------------------------------------------------------------
function header(state, f, tab) {
  const now = liveNow();
  const c = auroraClock(now);
  const coins = auroraBalance(state, now); // v10.22 : une seule monnaie (gains des modes compris)
  const timer = c.week ? `Semaine ${c.week} · encore ${festLeft(c.weekEnd - now)}` : '';
  const back = tab === 'home' ? '' : '<button type="button" class="au-back" data-action="aurora-tab" data-value="home" aria-label="Retour au Festival">‹</button>';
  const title = tab === 'home' ? A.title : tab === 'map' ? `${A.title} · ${TITLES.map}` : TITLES[tab] ?? A.title;
  return `<header class="fh-top au-top">${back}<b class="au-title">${escapeHtml(title)}</b>
    <span class="au-dates">${dm(A.from)} → ${dm(A.to)} · ${timer}</span>
    <span class="fh-wallet au-wallet" title="${escapeHtml(A.currency)}">${festCoin(f)}<b class="num">${formatNumber(coins)}</b><small>${escapeHtml(A.currency)}</small></span>
    <button type="button" class="fh-close" data-action="fest-hub-close" aria-label="Fermer">✕</button></header>`;
}

export function auroraHubHtml(state, f, tab, hub = {}, extra = {}) {
  const t = AURORA_TABS.includes(tab) ? tab : 'home';
  const body = { home, map: mapScreen, shop: shopScreen, pass: passScreen, calendar: calendarScreen, boss: bossScreen }[t]
    ?? ((s, ff, h) => SCREENS[t](s, ff, h));
  const bg = t === 'map' ? '' : `<div class="fh-bg" style="background-image:url(${pickArt(A.art.key, 'assets/bg/mountains_far.png')})"></div>`;
  return `${bg}${header(state, f, t)}<main class="fh-main au-main au-s-${t}">${body(state, f, hub, extra)}</main>`;
}

// ---- Page d'accueil ----------------------------------------------------------------------------------------------
const silhouette = (name, cls) => `<span class="au-sil ${cls}" role="img" aria-label="${escapeHtml(name)}"></span>`;
function ysoldeArt() {
  const p = pickArt(A.art.ysolde, null);
  if (p) return `<img class="px au-art-img" src="${p}" alt="Ysolde">`;
  return unitOf(A.featured) ? unitArt(A.featured, 'big au-art-img') : silhouette('Ysolde', 'hero');
}
function auroraxArt(extra) {
  const p = pickArt(A.art.aurorax, null);
  if (p) return `<img class="px au-art-img" src="${p}" alt="Aurorax">`;
  return GRAND_BOSSES.aurorax && extra.bossArt ? extra.bossArt('aurorax', 'big au-art-img') : silhouette('Aurorax', 'dragon');
}
function tileArt(id) {
  const own = pickArt(`assets/ui/art1022/aurora_tile_${id}.png`, null);
  const old = { map: `${A1014}fest_tab_adventure.png`, boss: 'assets/ui/art106/hud_event_rift.png', rift: `${A1014}fest_tab_rift.png`, fishing: 'assets/ui/art106/event_lights_mission_dungeon.png',
    story: 'assets/ui/art106/event_lights_node_done.png', missions: `${A1014}fest_tab_missions.png`, shop: `${A1014}fest_tab_shop.png` }[id];
  return `<img class="px" src="${own ?? pickArt(old, 'assets/ui/art106/event_lights_shop_chest.png')}" alt="">`;
}

function home(state, f, hub, extra) {
  const now = liveNow();
  const week = auroraWeek(now);
  const map = auroraMap(state, now);
  const wb = festBossStatus(state, now);
  // v10.22 (intégration) : tuiles des modes branchées sur leurs vrais états (core/aurora-modes.js), plus sur la Brèche et
  // les missions des Fêtes du mois.
  const rift = auroraRiftStatus(state, now);
  const fish = auroraFishStatus(state, now);
  const story = auroraStoryStatus(state, now);
  const m = auroraMissions(state, now);
  const ready = m ? [...m.daily, ...m.event].filter((x) => x.ready).length : 0;
  const shopOpen = festShop(state, now).filter((i) => i.status === 'open').length;
  const day = Math.min(14, Math.floor((now - dayStart(A.from)) / DAY) + 1);
  const steps = festSummonSteps(state, now);
  const summons = festRecord(state, now).fest.summons;
  const nextStep = steps.find((s) => summons < s.at) ?? steps[steps.length - 1];
  const featured = unitOf(A.featured);
  const bossSub = !wb ? 'Fermé' : wb.open ? `${SHORT[wb.boss] ?? bossName(wb.boss)} · ${wb.left}/${wb.perDay} essais`
    : !wb.window ? `${SHORT[wb.boss] ?? bossName(wb.boss)} · ouvre le ${dateOf(wb.opensAt)}` : `Étape ${wb.unlockStage} de la Carte`;
  const tiles = [
    ['map', 'Carte', `${map.cleared} / ${map.total} étapes`, 'aurora-tab', 'map', 'c-green'],
    ['boss', 'World boss', bossSub, 'aurora-tab', 'boss', 'c-red', wb?.open ? wb.left : 0],
    ['rift', 'Brèche', rift ? (rift.run ? `Vague ${rift.run.floor} en cours` : `Record : ${rift.best}/10 vagues`) : 'Mode du Festival', 'aurora-rift', '', 'c-violet', rift && !rift.run ? rift.stock : 0],
    ['fishing', 'Pêche', fish?.open ? `${fish.left}/${fish.lines} lignes` : 'Ouvre le 21/12', 'aurora-fishing', '', 'c-blue', fish?.open ? fish.left : 0],
    ['story', 'Histoire', story ? `${story.done} / 14 épisodes` : `Épisode ${day} / 14`, 'aurora-story', '', 'c-gold', story?.next ? story.episodes.filter((e) => e.open && !e.done).length : 0],
    ['missions', 'Missions', ready ? `Tout récupérer (${ready})` : '5 par jour · 10 du Festival', 'aurora-missions', '', 'c-green', ready],
    ['shop', 'Boutique', `Semaine ${week || 2} · ${shopOpen} articles`, 'aurora-tab', 'shop', 'c-gold'],
  ].map(([id, label, sub, action, value, cls, badge]) => `<button type="button" class="au-tile ${cls}" data-action="${action}" data-value="${value}">
      <span class="au-tile-art">${tileArt(id)}</span><b>${label}</b><small>${escapeHtml(sub)}</small><span class="au-go">Y aller ›</span>${badge ? `<i class="fh-badge num">${badge}</i>` : ''}</button>`).join('');
  const pass = auroraPass(state, now);
  const gifts = auroraGifts(state, now).filter((g) => g.ready).length;
  const nouki = map.cleared >= 10 ? `Nouki a rejoint la troupe · copies aux étapes 25 et 40` : 'Nouki rejoint la troupe à l\'étape 10 de la Carte';
  return `<div class="au-home">
    <section class="au-stage">
      <div class="au-art au-ysolde">${ysoldeArt()}<span class="au-art-name">Ysolde, Lame des Aurores</span></div>
      <div class="au-feat"><b class="au-feat-t">VEDETTE · ${escapeHtml(featured?.name ?? 'Ysolde, Lame des Aurores')}</b><small>Légendaire · Lumière · Assassin</small>
        <span class="au-feat-row"><button type="button" class="m-btn-gold au-summon" data-action="aurora-summon">Invoquer ›</button>
        ${nextStep ? `<button type="button" class="au-jalon" data-action="aurora-tab" data-value="pass" title="Jalons d'invocation de la bannière"><span>Jalon</span> <b class="num">${Math.min(summons, nextStep.at)} / ${nextStep.at}</b></button>` : ''}</span></div>
      <div class="au-art au-aurorax">${auroraxArt(extra)}<span class="au-art-name">Aurorax, Dragon des Aurores</span></div>
    </section>
    <nav class="au-tiles">${tiles}</nav>
    <div class="au-links"><button type="button" class="au-link" data-action="aurora-tab" data-value="calendar">Calendrier ›${gifts ? `<i class="fh-badge num">${gifts}</i>` : ''}</button>
      <button type="button" class="au-link" data-action="aurora-story">Histoire du jour : épisode ${day} ›</button><span class="au-note">${nouki}</span></div>
    <button type="button" class="au-passbar" data-action="aurora-tab" data-value="pass" aria-label="Passe du Festival : palier ${pass.tier} sur 30">
      <i class="au-passfill" style="width:${Math.round((100 * pass.tier) / A.pass.tiers)}%"></i><b>Passe du Festival · palier ${pass.tier} / ${A.pass.tiers} (gratuit + premium)</b>${pass.ready ? `<i class="fh-badge num">${pass.ready}</i>` : ''}</button>
  </div>`;
}

// ---- Carte « Terres boréales » -----------------------------------------------------------------------------------
const N = A.map.stagesPerRegion;
const xy = (i) => [8 + (i * 76) / (N - 1), i === N - 1 ? 78 : (i % 2 ? 62 : 80) - (i % 4 === 1 ? 6 : 0)];
function mapScreen(state, f, hub, extra = {}) {
  const now = liveNow();
  const map = auroraMap(state, now);
  const road = Array.from({ length: N - 1 }, (_, i) => { const [x1, y1] = xy(i); const [x2, y2] = xy(i + 1); return `M${x1} ${y1} L${x2} ${y2}`; }).join(' ');
  const regions = map.regions.map((r, ri) => {
    const nodes = map.stages.slice(ri * N, ri * N + N).map((s, i) => {
      const [x, y] = xy(i);
      const mark = s.kind === 'chest' ? '?' : s.kind === 'boss' ? '' : '';
      const tip = s.kind === 'chest' ? `Étape ${s.n} : coffre « ? »` : s.kind === 'boss' ? `Étape ${s.n} : ${bossName(r.boss)}` : `Étape ${s.n} : +${s.coins} Aurores`;
      return `<span class="au-node ${s.status} k-${s.kind}${s.nouki ? ' nouki' : ''}" style="left:${x}%;top:${y}%" title="${escapeHtml(tip)}${s.nouki ? ' · Nouki' : ''}">${mark}</span>`;
    }).join('');
    const bg = pickArt(A.art.regions[ri], 'assets/bg/mountains_far.png');
    const lock = r.open ? '' : `<span class="au-lock">Ouvre en semaine 2 (${dateOf(r.opensAt)})</span>`;
    return `<div class="au-region${r.open ? '' : ' locked'}${r.done ? ' done' : ''}" style="background-image:linear-gradient(180deg,rgba(11,17,36,.1),rgba(11,17,36,.35)),url(${bg})">
      <span class="au-rname">${ri + 1} · ${escapeHtml(r.name)}${r.done ? ' ✓' : ''}</span>
      <button type="button" class="au-rboss${ri === 3 ? ' colossus' : ''}" data-action="aurora-boss-view" data-value="${r.boss}" title="${escapeHtml(bossName(r.boss))}">${extra.bossArt ? extra.bossArt(r.boss, 'mini au-rboss-art') : '<span class="au-skull" aria-hidden="true">☠</span>'}<small>${escapeHtml(r.bossName)}</small></button>
      <svg class="au-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${road}"/></svg>${nodes}${lock}</div>`;
  }).join('');
  const next = map.next;
  const kindText = !next ? 'Carte terminée' : next.kind === 'chest' ? 'coffre « ? »' : next.kind === 'boss' ? `${bossName(A.regions[next.region].boss)} (fin de région)` : `gardien niv. ${stageLabel(auroraStageLevel(state, next.n))}`;
  const blocked = next && next.status === 'locked';
  const nouki = map.cleared < 10 ? 'le héros gratuit Nouki rejoint la troupe à l\'étape 10' : map.cleared < 25 ? 'copie de Nouki à l\'étape 25' : map.cleared < 40 ? 'copie de Nouki à l\'étape 40' : 'Nouki : 3 copies obtenues';
  const wb = festBossStatus(state, now);
  return `<div class="au-map">${regions}</div>
    <div class="au-mapfoot"><span class="au-mapline">Étape ${map.cleared} / ${map.total} · prochain : ${next ? kindText : 'rien'}${blocked ? ' (semaine 2)' : ''} · ${nouki}</span>
      <span class="au-mapbtns"><button type="button" class="m-btn-gold au-chain" data-action="aurora-chain" ${next && !blocked ? '' : 'disabled'}>${pcScreen() ? 'Combattre ›' /* v10.25.0 (B1) : PC, une seule étape par combat (ui.js, aurora-chain) */ : 'Enchaîner ›'}</button>
      <button type="button" class="m-btn au-wb" data-action="aurora-tab" data-value="boss">World boss : ${wb?.open ? `${wb.left} essai${wb.left > 1 ? 's' : ''}` : 'fermé'}</button></span></div>`;
}

// ---- World boss (les 4 boss du Festival, vrais combats) ---------------------------------------------------------
// Sélecteur des 4 boss (fenêtre du calendrier, région franchie), puis le boss choisi : grimgel, brasko, glaceris sur les
// essais du World Boss de la fête (core/fest.js) ; Aurorax sur son classement (core/aurora-boss.js : 3 essais par jour,
// meilleur score, tranches 1 / 10 / 50 %, ligue de guilde ; route /api/worldboss/aurora).
const pcScreen = () => typeof document !== 'undefined' && Boolean(document.getElementById('app')) && !document.getElementById('app').classList.contains('m-phone'); // v10.25.0
const ELEM = { blue: 'Eau', red: 'Feu', light: 'Lumière', green: 'Nature', dark: 'Ombre' };
function bossScreen(state, f, hub, extra) {
  const now = liveNow();
  const cur = festBossStatus(state, now);
  if (!cur) return '<div class="au-soon"><b>World boss</b><small>Fermé.</small></div>';
  const sel = cur.list.some((b) => b.id === hub.auroraBoss) ? hub.auroraBoss : cur.boss;
  const st = festBossStatus(state, now, sel);
  const gb = GRAND_BOSSES[sel];
  const ax = sel === 'aurorax';
  const ar = ax ? auroraxStatus(state, now) : null;
  const left = ax ? (st.open ? ar.left : 0) : st.left;
  const perDay = ax ? ar.perDay : st.perDay;
  const best = ax ? ar.best : st.best;
  const picks = cur.list.map((b) => {
    const s = !b.window ? (now < b.opensAt ? `ouvre le ${dateOf(b.opensAt)}` : 'fermé') : b.beaten ? 'ouvert' : `étape ${b.unlockStage}`;
    return `<button type="button" class="au-bpick${b.id === sel ? ' on' : ''}${b.window && b.beaten ? ' live' : ''}" data-action="aurora-boss-sel" data-value="${b.id}" aria-pressed="${b.id === sel}">
      ${extra.bossArt ? extra.bossArt(b.id, 'mini') : ''}<b>${escapeHtml(SHORT[b.id] ?? bossName(b.id))}</b><small>${escapeHtml(s)}</small></button>`;
  }).join('');
  const ph = gb?.fight?.phases ?? [];
  const hp = `<div class="fh-hp"><div class="fh-hp-bar" role="img" aria-label="PV du boss"><i class="fh-hp-fill"></i>${ph.map((p) => `<i class="fh-hp-mark" style="left:${Math.round(p.at * 100)}%"></i>`).join('')}</div>
    <div class="fh-hp-names">${ph.map((p) => `<span class="fh-hp-phase" style="left:${Math.round(p.at * 100)}%"><b class="num">${Math.round(p.at * 100)} %</b><small>${escapeHtml(p.name)}</small></span>`).join('')}</div></div>`;
  const swords = Array.from({ length: perDay }, (_, i) => `<i class="fh-sword${i < left ? ' on' : ''}">${img('icon_damage')}</i>`).join('');
  const why = st.open ? '' : !st.window ? (now < st.opensAt ? `Ouvre le ${dateOf(st.opensAt)}` : 'Fenêtre terminée') : `Franchis l'étape ${st.unlockStage} de la Carte`;
  const rep = hub.bossReport && hub.bossReport.boss === sel ? hub.bossReport : null;
  const rank = ax ? (() => {
    const me = extra.rank;
    const br = AURORA_RANKING.brackets.map((b) => `<span class="au-br${me?.bracket?.id === b.id ? ' on' : ''}"><b>Top ${Math.round(b.max * 100)} %</b><small>${festGive(b.rewards)}</small></span>`).join('');
    return `<div class="au-rank"><b class="au-h">Classement d'Aurorax · meilleur score gardé</b><div class="au-brs">${br}</div>
      <small>${me?.bracket ? `Ta tranche : ${escapeHtml(String(me.bracket.label ?? me.bracket.id))} · ${formatNumber(me.players ?? 0)} joueurs` : me ? `${formatNumber(me.players ?? 0)} joueurs classés` : 'Connecte-toi pour entrer au classement'} · ligue de guilde : ${AURORA_RANKING.guild.topN} meilleurs membres</small></div>`;
  })() : '';
  const arena = `url(assets/bg/${gb?.zone ?? 'mountains'}_far.png)`;
  return `<div class="au-boss"><nav class="au-bpicks">${picks}</nav>
    <div class="fh-boss au-bossmain${st.open ? '' : ' fh-locked'}" style="background-image:linear-gradient(180deg,rgba(5,7,13,.05),rgba(5,7,13,.7)),${arena}">
    <div class="fh-boss-stage"><span class="fh-boss-fig">${extra.bossArt ? extra.bossArt(sel, 'big') : ''}</span></div>
    <div class="fh-boss-info"><small>World boss · ${escapeHtml(ELEM[gb?.element] ?? '')}${ax ? ' · classement' : ''}</small><b class="fh-boss-name">${escapeHtml(gb?.name ?? sel)}, ${escapeHtml(gb?.title ?? '')}</b>
      ${hp}
      <div class="fh-stats"><span>${img('icon_boss')}<small>Essais</small><span class="fh-swords" aria-label="${left} sur ${perDay}">${swords}</span></span>
        <span>${img('icon_trophy')}<small>Record</small><b class="num">${formatNumber(best)}</b></span>
        <span>${festCoin(f)}<small>Par essai</small><b class="num">+${FEST_RULES.boss.coinsBase}</b></span></div>
      ${st.open ? `<button type="button" class="m-btn-gold fh-attack" data-action="aurora-boss" data-value="${sel}" ${left ? '' : 'disabled'}>${img('icon_boss')}<span>${left ? 'Attaquer' : 'Reviens demain'}</span></button>`
    : `<div class="fh-card fh-lock">${img('icon_lock')}<span>${escapeHtml(why)}</span>${st.window && !st.beaten ? '<button type="button" class="m-btn" data-action="aurora-tab" data-value="map">Carte ›</button>' : ''}</div>`}
      ${rep ? `<small class="au-bossrep">Dernier essai : <b class="num">${formatNumber(rep.damage)}</b> dégâts${rep.record ? ' · record !' : ''} · +${formatNumber(rep.coins ?? 0)} Aurores</small>` : ''}
      ${rank}
    </div></div></div>`;
}

// ---- Boutique en deux semaines ------------------------------------------------------------------------------------
const LOOK_ART = { frame_frost: 'icon_star', skin_aurora: 'icon_hero' };
function itemArt(i) {
  if (i.unit) return unitOf(i.unit) ? unitArt(i.unit, 'shop') : '<span class="au-q">?</span>';
  if (i.look) return img(LOOK_ART[i.look] ?? 'icon_star');
  return `<span class="au-give">${festGive(i.give)}</span>`;
}
function qtyText(i) {
  if (i.unit) return '×1';
  if (i.look) return i.look === 'frame_frost' ? 'profil' : 'héros';
  return `×${formatNumber(Object.values(i.give)[0])}`;
}
function shopCard(f, i, preview = false) {
  if (preview) {
    return `<div class="au-item preview"><span class="au-item-art">${itemArt(i)}</span><span class="au-item-txt"><b>${escapeHtml(i.label)}</b><small>${qtyText(i)}</small>
      <small class="au-price-line">${festCoin(f)} <b class="num">${i.price}</b> · ouvre le ${dateOf(i.opensAt)}</small></span></div>`;
  }
  const note = i.missing ? 'bientôt' : i.status === 'closed' ? 'fermée' : i.left ? `Reste ${i.left}/${i.stock}` : 'Épuisé';
  return `<div class="au-item${i.can ? '' : ' off'}"><span class="au-item-art">${itemArt(i)}</span><span class="au-item-txt"><b>${escapeHtml(i.label)}</b><small>${qtyText(i)} · ${note}</small>
    <button type="button" class="m-btn au-buy" data-action="fest-buy" data-value="${i.id}" ${i.can ? '' : 'disabled'} aria-label="Acheter ${escapeHtml(i.label)} pour ${i.price} Aurores">${festCoin(f)}<span class="num">${i.price}</span></button></span></div>`;
}
function shopScreen(state, f, hub) {
  const now = liveNow();
  const items = festShop(state, now);
  const cur = auroraWeek(now) || 2;
  const sel = hub.shopWeek === 1 || hub.shopWeek === 2 ? hub.shopWeek : cur;
  const tab = (n) => {
    const w = A.weeks[n - 1];
    const open = dayStart(w.from) <= now && now < dayEnd(w.to);
    const st = open ? `ferme dans ${festLeft(dayEnd(w.to) - now)}` : now < dayStart(w.from) ? `ouvre dans ${festLeft(dayStart(w.from) - now)}` : 'fermée';
    return `<button type="button" class="au-wtab${sel === n ? ' on' : ''}${open ? ' live' : ''}" data-action="aurora-shop-week" data-value="${n}" aria-pressed="${sel === n}"><b>Semaine ${n} · ${dm(w.from).slice(0, 2)} → ${dm(w.to)}</b><small>${st}</small></button>`;
  };
  const list = items.filter((i) => i.week === sel);
  const other = sel === 1 ? items.filter((i) => i.week === 2 && i.status === 'soon') : [];
  const grid = list.map((i) => shopCard(f, i, i.status === 'soon')).join('');
  return `<div class="au-shop">
    <div class="au-wtabs">${tab(1)}${tab(2)}<small class="au-carry">Les Aurores non dépensées passent à la semaine 2. Le 27/12 à minuit, il reste de l'or.</small></div>
    <div class="au-grid">${grid}</div>
    ${other.length ? `<b class="au-h">Semaine 2 (aperçu, verrouillée)</b><div class="au-grid preview">${other.map((i) => shopCard(f, i, true)).join('')}</div>` : ''}
  </div>`;
}

// ---- Passe du Festival (30 paliers, gratuit + premium) ---------------------------------------------------------
function passScreen(state, f) {
  const now = liveNow();
  const p = auroraPass(state, now);
  const steps = festSummonSteps(state, now);
  const summons = festRecord(state, now).fest.summons;
  const cards = p.tiers.map((t) => `<div class="au-tier${t.reached ? ' on' : ''}"><b class="num">${t.tier}</b>
      <span class="au-tier-free${t.freeClaimed ? ' got' : ''}">${festGive(t.free)}</span>
      <span class="au-tier-prem${t.premClaimed ? ' got' : ''}${p.premium ? '' : ' lock'}">${festGive(t.premium)}</span></div>`).join('');
  const jalons = steps.map((s) => `<button type="button" class="au-jal${s.claimed ? ' got' : s.reached ? ' ready' : ''}" ${s.reached && !s.claimed ? `data-action="fest-step" data-value="s${s.index}"` : 'disabled'}><b class="num">${s.at}</b>${festGive(s.give)}</button>`).join('');
  return `<div class="au-pass">
    <div class="au-passhead"><span><b>Palier ${p.tier} / ${A.pass.tiers}</b><small>${p.toNext ? `encore ${p.toNext} Aurores gagnées pour le palier suivant` : 'Passe complet'} · un palier toutes les ${p.per} Aurores gagnées</small></span>
      ${p.premium ? '<span class="au-prem-on">Premium débloqué</span>' : `<button type="button" class="m-btn" data-action="aurora-premium">${img('icon_gem')}<span>Premium · ${formatNumber(p.premiumGems)}</span></button>`}
      <button type="button" class="m-btn-gold" data-action="aurora-pass-claim" ${p.ready ? '' : 'disabled'}>Tout récupérer${p.ready ? ` (${p.ready})` : ''}</button></div>
    <div class="au-tiers"><span class="au-rowlbl"><small>Gratuit</small><small>Premium</small></span>${cards}</div>
    <b class="au-h">Jalons d'invocation (bannière d'Ysolde) · ${summons} invocations</b><div class="au-jalons">${jalons}</div>
  </div>`;
}

// ---- Calendrier (image 08) --------------------------------------------------------------------------------------
const WD = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
function calendarScreen(state) {
  const now = liveNow();
  const d0 = dayStart(A.from);
  const days = Array.from({ length: 14 }, (_, i) => new Date(d0 + i * DAY + 3600000 * 12));
  const today = Math.floor((now - d0) / DAY);
  const head = days.map((d, i) => `<span class="au-day${i === today ? ' now' : ''}${i < today ? ' past' : ''}"><small>${WD[d.getDay()]}</small><b class="num">${d.getDate()}</b></span>`).join('');
  const col = (iso) => Math.round((dayStart(iso) - d0) / DAY) + 1;
  const bars = A.calendar.map((b) => `<span class="au-bar" style="grid-column:${col(b.from)} / ${col(b.to) + 1};--c:${b.color}"><b>${escapeHtml(b.label)}</b></span>`).join('');
  const gifts = auroraGifts(state, now);
  const g = gifts.find((x) => x.ready);
  const giftLine = g ? `<button type="button" class="m-btn-gold" data-action="aurora-gift">Récupérer le ticket du jour</button>`
    : `<small>${gifts.filter((x) => x.claimed).length} / 3 tickets de Noël récupérés · un par jour du 24 au 26/12</small>`;
  return `<div class="au-cal"><div class="au-calgrid"><div class="au-days">${head}</div><div class="au-bars">${bars}</div></div>
    <div class="au-calfoot">${giftLine}<small>Week-end du 19-20/12 : butin ×2 (bonus du week-end).</small></div></div>`;
}

export { auroraBossNow };

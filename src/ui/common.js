// Petits outils partagés par les panneaux de l'interface.
import { HD_REAL } from '../data/hd-real.js';
import { HD_PX } from '../data/hd-px.js'; // v9.2.4
import { AFFIXES, SLOTS } from '../data/items.js';
import { EFFECT_LABELS } from '../data/powers.js';
import { forecastSteps, nextBossStage } from '../core/guide.js';
import { stageLabel } from '../core/combat.js';
import { BALANCE } from '../data/balance.js'; // v10.19 (4.7)
import { setById } from '../core/sets.js';
import { simSpeed } from '../core/cheats.js';
import { formatDecimal, formatNumber } from '../core/format.js';
import { isUpgrade } from '../core/inventory.js';
import { fusionProgress } from '../core/forge.js'; // v10.39 (G)
import { rewardText } from '../core/rewards.js';
import { itemBase, rarityById } from '../core/loot.js';
import { itemIconUrl, spriteUrl } from '../render/pixel.js';

// v10.1 (P1 §2.6) : un « avant → après » n'affiche jamais deux fois le même nombre : on ajoute le gain en %.
export function distinctTo(from, to, pct) {
  if (String(from) !== String(to)) return to;
  const p = Number.isFinite(pct) && pct > 0 ? pct : 0.01;
  return `${to} (+${(p >= 10 ? Math.round(p) : p >= 0.1 ? Math.round(p * 10) / 10 : Math.max(0.01, Math.round(p * 100) / 100)).toString().replace('.', ',')} %)`;
}
export const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// v10.41 : nom très long sur une carte étroite : coupure propre possible entre deux racines (« Pyro-mancienne »), jamais au milieu d'une syllabe.
const SOFT_BREAKS = { Pyromancienne: 'Pyro\u00ADmancienne', Impératrice: 'Impéra\u00ADtrice', Gardienne: 'Gardien\u00ADne' };
export const softName = (name) => String(name).split(' ').map((w) => escapeHtml(SOFT_BREAKS[w] ?? w)).join(' ');
// v9.8 : « file:chemin » = image de fichier (icônes générées après l'atlas, ex. compétences de classe).
export const icon = (name, scale = 2, options = {}) => (String(name).startsWith('file:') ? String(name).slice(5) : spriteUrl(name, scale, options));
export const img = (name, cls = '', alt = '') => `<img class="px ${cls}" src="${icon(name)}" alt="${alt}">`;
// v9.1.3 : les icônes de monnaie portent leur nom (lu par les lecteurs d'écran, affiché au survol).
export const coin = () => img('coin', '', 'or');
export const gem = () => img('icon_gem', '', 'gemmes');
export const fragment = () => img('icon_fragment', '', 'fragments');
export const shard = () => img('icon_shard', '', 'éclats');
// v9.1.3 (doc2 §4) : étoiles de Transcendance en icône (plus de symbole texte) ; icône décorative à côté d'un texte.
export const starsIcon = () => img('icon_stars', 'glyph');
export const glyph = (name) => img(name, 'glyph');

// « +10 % dégâts · +5 % or » — valeurs arrondies pour l'affichage.
export const effectText = (effects) => Object.entries(effects)
  .filter(([k, v]) => EFFECT_LABELS[k] && v !== 0)
  .map(([k, v]) => EFFECT_LABELS[k](Math.round(v * 10) / 10))
  .join(' · ') || '—';

// v10.3 (8) : valeur écrite avec une virgule (« +2,4 % de coup critique », plus de point décimal en français).
export const affixText = (affix) => AFFIXES[affix.type].label(typeof affix.value === 'number' ? String(affix.value).replace('.', ',') : affix.value);

export const rarityLabel = (id) => rarityById(id).label;

// v9.3.5 (bug 10) : image manquante retirée par un écouteur (la CSP interdit onerror="…" en ligne).
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('error', (e) => { if (e.target?.dataset?.fallback === 'remove') e.target.remove(); }, true);

// v10.6 (partie 4) : icônes d'objets en 64 px (PixelLab, assets/ui/art106/item_*.png), une par modèle ; la rareté se lit
// à la couleur du cadre. Les modèles sans dessin (boucles d'oreilles) gardent leur sprite agrandi.
const ITEM_ART = {
  sword: 'weapon_sword', greatsword: 'weapon_greatsword', dagger: 'weapon_dagger', katar: 'weapon_katar', axe: 'weapon_axe', whip: 'weapon_whip',
  bow: 'weapon_bow', longbow: 'weapon_longbow', crossbow: 'weapon_crossbow', spear: 'weapon_spear', halberd: 'weapon_halberd', mace: 'weapon_mace',
  hammer: 'weapon_hammer', staff: 'weapon_staff', wand: 'weapon_wand', scepter: 'weapon_scepter', scythe: 'weapon_scythe',
  helm: 'helmet_helm', horned: 'helmet_horned', hood: 'helmet_hood', circlet: 'helmet_circlet',
  plate: 'armor_plate', mail: 'armor_mail', robe: 'armor_robe', tunic: 'armor_tunic',
  pendant: 'amulet_pendant', ruby: 'amulet_ruby', band: 'ring_band', signet: 'ring_signet', cuff: 'bracelet_cuff', thorn: 'bracelet_thorn',
};
export function itemArt(item) {
  const k = ITEM_ART[itemBase(item?.baseId)?.sprite];
  return k ? `assets/ui/art106/item_${k}.png` : null;
}
export const itemPic = (item, size) => itemArt(item) ?? itemIconUrl(item, size);

export function itemFrame(item, { selected = false, showUp = false, equipped = false, state = null, tag = 'button', action = 'select-item', current } = {}) {
  const up = showUp && state && isUpgrade(state, item, undefined, current);
  const attrs = tag === 'button' ? `data-action="${action}" data-id="${item.id}"` : '';
  const signature = itemBase(item.baseId).signature;
  return `<${tag} class="item-frame r-${item.rarity}${selected ? ' selected' : ''}${signature ? ' signature' : ''}" ${attrs}
    title="${escapeHtml(item.name)}${item.upgrades ? ` +${item.upgrades}` : ''} · ${rarityLabel(item.rarity)} · niv. ${item.level}">
    <img class="px" src="${itemPic(item)}" alt="${escapeHtml(item.name)}">
    ${item.upgrades ? `<span class="plus-lv">+${item.upgrades}</span>` : ''}
    ${item.set && setById(item.set) ? `<img class="px set-ico" src="${icon(`set_${item.set}`, 1)}" alt="" title="Ensemble : ${escapeHtml(setById(item.set).name)}">` : ''}
    ${up ? '<span class="up" title="Meilleur que l\'équipement porté">▲</span>' : ''}
    ${equipped ? '<span class="eq">É</span>' : ''}
    ${item.locked ? `<img class="px lock" src="${icon('icon_lock', 1)}" alt="Verrouillé">` : ''}</${tag}>`;
}

// `locked` : bouton désactivé pour une autre raison que le coût (ne sera pas réactivé par l'actualisation).
// v9.1.0 : sous un bouton grisé faute de monnaie, ce qui manque (« Il manque 12 éclats ») ; mis à jour par
// refreshCosts (ui.js) sans redessiner le panneau.
export const CURRENCY_WORDS = { gold: ['or', 'or'], gems: ['gemme', 'gemmes'], fragments: ['fragment', 'fragments'], shards: ['éclat', 'éclats'],
  stars: ['Étoile', 'Étoiles'] };
export function missingText(cost, have, currency) {
  const n = Math.ceil(cost - have);
  if (!(n > 0)) return '';
  const [one, many] = CURRENCY_WORDS[currency] ?? ['', ''];
  return `Il manque ${formatNumber(n)} ${n > 1 ? many : one}`;
}

export function costButton({ action, cost, have, label = '', currency = 'gold', attrs = '', cls = 'btn-gold', max = false, locked = false, missInside = false }) {
  const iconHtml = { gold: coin(), gems: gem(), fragments: fragment(), shards: shard(), stars: starsIcon() }[currency];
  if (max) return `<button class="btn ${cls}" disabled>Max</button>`;
  // v9.1.3 (A2) : la monnaie est nommée (bulle et nom accessible), pas seulement « 1 200 » à côté d'une icône.
  const [one, many] = CURRENCY_WORDS[currency] ?? ['', ''];
  const named = `${formatNumber(cost)} ${cost > 1 ? many : one}`;
  return `<span class="cost-wrap"><button class="btn ${cls} num" data-action="${action}" data-cost="${cost}" data-currency="${currency}" ${attrs}
    title="Coût : ${named}" aria-label="${escapeHtml(`${label.trim() ? `${label.trim()} : ` : ''}${named}`)}"
    ${locked ? 'data-locked="1"' : ''} ${locked || have < cost ? 'disabled' : ''}>${missInside && !locked && have < cost ? `<span class="cb-top">${label}${iconHtml} ${formatNumber(cost)}</span> <small class="cb-miss">il manque ${formatNumber(Math.ceil(cost - have))}</small>` : `${label}${iconHtml} ${formatNumber(cost)}`}</button><small class="cost-missing">${locked ? '' : missingText(cost, have, currency)}</small></span>`; // v10.31 (J) : « il manque X » DANS le bouton gris (prix des Améliorations sur PC)
}

export function progressBar(ratio, text = '', cls = '') {
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  return `<div class="mini-bar ${cls}"><div style="width:${pct}%"></div>${text ? `<span>${text}</span>` : ''}</div>`;
}

export function stars(n, max = 5) {
  return `<span class="stars" title="${n} étoile${n > 1 ? 's' : ''}">${'★'.repeat(n)}<span class="off">${'★'.repeat(Math.max(0, max - n))}</span></span>`;
}

export const slotLabel = (slot) => SLOTS[slot] ?? 'Tous';
export { formatDecimal, formatNumber };

// v8.4 : prévision du prochain boss (combat simulé), mise en cache.
// v8.5 (anti-gel) : calculée en arrière-plan par tranches de quelques millisecondes (avant : ~80 ms d'un
// bloc toutes les 8 s, panneau Améliorer ou Carte ouvert), gardée 20 s, et en pause à ×10 et plus.
let forecastCache = { key: '', at: 0, value: null };
let forecastJob = null;
const FORECAST_SLICE_MS = 6;
function runForecastJob() {
  const job = forecastJob;
  if (!job) return;
  const t0 = performance.now();
  for (;;) {
    const r = job.gen.next();
    if (r.done) {
      forecastCache = { key: job.key, at: Date.now(), value: r.value };
      forecastJob = null;
      job.onReady?.();
      return;
    }
    if (performance.now() - t0 > FORECAST_SLICE_MS) break;
  }
  setTimeout(runForecastJob, 16);
}

export function bossForecast(state, onReady = null) {
  if (simSpeed(state) >= 10) return { paused: true };
  const key = `${nextBossStage(state)}|${JSON.stringify(state.upgrades)}|${Object.values(state.equipment).map((i) => i?.id).join()}|${state.level}|${state.companions.equipped.join()}|${Object.keys(state.talents).length}`;
  const now = Date.now();
  const fresh = forecastCache.key === key && now - forecastCache.at < 20000;
  // v9.1.0 : le rappel de fin de calcul est gardé sur le calcul en cours (avant, un calcul lancé sans rappel
  // ignorait celui d'un appel suivant : « (mise à jour…) » restait affiché).
  if (!fresh) {
    if (forecastJob?.key !== key) {
      forecastJob = { key, gen: forecastSteps(state), onReady };
      setTimeout(runForecastJob, 0);
    } else if (onReady) forecastJob.onReady = onReady;
  }
  if (forecastCache.key === key) return forecastCache.value;
  // Ancien résultat : seulement s'il concerne le même boss (sinon on affichait l'ancienne étape).
  return forecastCache.value?.stage === nextBossStage(state) ? { ...forecastCache.value, stale: true } : { pending: true };
}

export function forecastHtml(f, state = null, balance = BALANCE) {
  if (!f) return '';
  // v10.19 (4.7) : rien les 5 premières minutes ; loin du boss, seulement son étape (pas de « trop fort pour toi »).
  const fc = balance.survival?.enabled ? balance.survival.forecast : null;
  if (fc && state) {
    if ((state.playSeconds ?? 0) < fc.graceSeconds) return '';
    const boss = f.stage ?? nextBossStage(state);
    if (boss - state.stage >= fc.stagesBefore) return `<div class="forecast muted">⚔ Prochain boss à l'étape ${stageLabel(boss)}.</div>`;
  }
  if (f.paused) return '<div class="forecast muted">⚔ Prévision du prochain boss en pause à grande vitesse (×10 et plus).</div>';
  if (f.pending) return ''; // v9.11 (6) : plus de « calcul en cours… » qui reste affiché ; la ligne apparaît une fois prête
  // Résultat périmé (équipement ou améliorations changés) : on le montre grisé, avec « mise à jour… ».
  const cls = f.stale ? ' stale' : '';
  const note = f.stale ? ' <small class="muted">(mise à jour…)</small>' : '';
  return f.win
    ? `<div class="forecast good${cls}">⚔ Prochain boss : <b>tu peux le battre</b> (environ ${f.seconds} s).${note}</div>`
    : `<div class="forecast bad${cls}">⚔ Prochain boss : <b>trop fort pour toi</b>. Améliore tes Dégâts.${note}</div>`; // v9.3.4 : en clair
}

// Illustrations détaillées (assets/hd, 256×256) : version « affiche » de chaque héros, apparence, compagnon et
// familier, montrée derrière le sprite du jeu (bannière d'invocation, apparences, fiche compagnon).
// v9.2.4 : les illustrations générées (assets/hd/px, src/data/hd-px.js) remplacent celles faites à la main.
// Une illustration réaliste (assets/hd/real, importée par tools/art/import_real.py) remplace la version pixel HD.
function hdArtId(unit) {
  if (!unit?.id) return null;
  if (unit.festival && unit.kind !== 'ally') return null; // v10.22 : Pompon n'a pas (encore) d'illustration : son sprite (v10.39 : Ysolde et Nouki ont la leur)
  if (unit.skin) return unit.skin;
  if (unit.kind === 'ally') return `ally_${unit.id}`;
  if (unit.palette || unit.title || unit.role) return `hero_${unit.id}`;
  return `pet_${unit.id}`;
}
export function hdArtUrl(unit, thumb = false) {
  const id = hdArtId(unit);
  if (!id) return null;
  if (HD_REAL.has(id)) return `assets/hd/real/${id}.png`;
  // v9.2.4 : illustration pixel générée (v9.2.5 : ×3, ~700 px) ; `thumb` = taille d'origine pour les vignettes.
  if (HD_PX.has(id)) return thumb ? `assets/hd/px/thumb/${id}.webp` : `assets/hd/px/${id}.webp`;
  return `assets/hd/${id}.png`;
}
// v10.40 (détourage des icônes) : portrait carré des cartes Compagnons / Familiers (assets/hd/px/card, tools/art/make_card_icons.py) :
// buste cadré sur le visage pour un personnage, corps entier centré pour un familier. null sans portrait (la carte garde le sprite).
const CARD_PX = /^(ally|pet|hero)_/;
export function hdCardUrl(unit) {
  const id = hdArtId(unit);
  return id && HD_PX.has(id) && !HD_REAL.has(id) && CARD_PX.test(id) ? `assets/hd/px/card/${id}.webp` : null;
}
export function hdCard(unit, cls = '') {
  const u = hdCardUrl(unit);
  const shape = u?.includes('/pet_') ? 'whole' : 'bust'; // buste : le bas du dessin s'efface (coupe voulue, pas un bord net)
  return u ? `<img class="hd-card ${shape} ${cls}" src="${u}" alt="" loading="lazy" decoding="async" data-fallback="remove">` : '';
}
// v9.2.4 : vignettes (apparences, fiche compagnon) → taille réduite.
const HD_THUMB_CLS = /\b(look-hd|pet-art)\b/;
export function hdArt(unit, cls = '') {
  const id = hdArtId(unit);
  const url = hdArtUrl(unit, HD_THUMB_CLS.test(cls));
  return url ? `<img class="hd-art ${cls}${HD_REAL.has(id) ? ' real' : HD_PX.has(id) ? ' px-hd' : ''}" src="${url}" alt="" loading="lazy" data-fallback="remove">` : '';
}

// v9.1.0 : bloc repliable unique (au clavier : bouton avec aria-expanded). L'état vit dans ui.view (open / closed)
// pour survivre au redessin du panneau. `body` peut être une fonction : elle n'est calculée que bloc ouvert.
export function fold(ui, id, title, body, { open = false, extra = '', cls = '' } = {}) {
  const v = ui.view;
  const isOpen = v.open?.has(id) ? true : v.closed?.has(id) ? false : open;
  const content = isOpen ? (typeof body === 'function' ? body() : body) : '';
  return `<div class="fold${isOpen ? ' open' : ''}${cls ? ` ${cls}` : ''}">
    <button class="fold-head" data-action="toggle-section" data-value="${id}" data-expanded="${isOpen}" aria-expanded="${isOpen}">
      <span class="fold-arrow" aria-hidden="true">${isOpen ? '▾' : '▸'}</span><span class="fold-title">${title}</span>${extra ? `<span class="fold-extra">${extra}</span>` : ''}</button>
    ${isOpen ? `<div class="fold-body">${content}</div>` : ''}</div>`;
}

// Segment (au plus un par écran) : [[id, libellé, icône?]], action et valeur active.
export function segment(items, action, active, attrs = '') {
  return `<div class="seg" role="tablist" ${attrs}>${items.map(([id, label, ic]) => `<button class="seg-btn${id === active ? ' active' : ''}" role="tab"
    aria-selected="${id === active}" data-action="${action}" data-value="${id}">${ic ? img(ic) : ''}<span>${label}</span></button>`).join('')}</div>`;
}

// v9.1.3 (A7) : récompense en icônes (icône + nombre). Le texte complet (rewardText) reste dans title et aria-label.
// v9.8 (J3) : illustrations fantasy chargées à la demande (assets/ui/art98).
export const art98 = (name, cls = '') => `<img class="px art98 ${cls}" src="assets/ui/art98/${name}.png" loading="lazy" alt="" aria-hidden="true">`;
const REWARD_NAMES = { gold: 'Or', gems: 'Gemmes', keys: 'Clés', fragments: 'Fragments', shards: 'Éclats', grimoire: 'Grimoires', ascension: 'Pierres', mastery: 'Essences',
  ticketLimited: 'Tickets de compagnon', ticketPermanent: 'Tickets permanents', ticketPet: 'Tickets de familier', ssrFragment: 'Fragments Légendaires', eventCoins: 'Écus' }; // v10.39.1 (événement)
// v10.39.1 (test du grand événement) : les monnaies du portefeuille (tickets, fragment Légendaire) s'affichent aussi. Avant, un
// coffre « 2 tickets » ou « 1 fragment Légendaire » s'ouvrait vide (coffres d'étoiles, paliers du World Boss, Brèche, boutique…).
const REWARD_ICONS = { gold: 'coin', gems: 'icon_gem', keys: 'icon_key', fragments: 'icon_fragment', shards: 'icon_shard', grimoire: 'icon_grimoire', ascension: 'icon_ascension', mastery: 'icon_mastery',
  ticketLimited: 'file:assets/ui/shop/hero_ticket_limited_s.png', ticketPermanent: 'file:assets/ui/shop/hero_ticket_permanent_s.png', ticketPet: 'file:assets/ui/shop/pet_ticket_s.png', ssrFragment: 'icon_crown', eventCoins: 'icon_trophy' };
export function rewardIcons(reward, cls = '') {
  const parts = Object.entries(reward ?? {}).filter(([k, v]) => v > 0 && REWARD_ICONS[k])
    .map(([k, v]) => `<span class="rw" data-gloss="${k}"><img class="px" src="${icon(REWARD_ICONS[k])}" alt="">${formatNumber(Math.floor(v))}${/rw-big|named/.test(cls) ? ` <small class="rw-name">${REWARD_NAMES[k]}</small>` : ''}</span>`); // v9.8 (I8) : nom sous l'icône dans les écrans de résultat
  if (!parts.length) return '';
  const text = rewardText(reward, formatNumber);
  // v10.1 (P1 §2.4) : coffre riche → deux lignes, « Progression » (or, gemmes, clés, fragments) et « Matériaux ».
  const mat = (p) => /data-gloss="(shards|grimoire|ascension|mastery)"/.test(p);
  if (parts.length > 3 && parts.some(mat) && parts.some((p) => !mat(p))) {
    return `<span class="rw-icons rw-split ${cls}" title="${escapeHtml(text)}" role="img" aria-label="${escapeHtml(text)}"><span class="rw-row"><small>Progression</small>${parts.filter((p) => !mat(p)).join('')}</span><span class="rw-row"><small>Matériaux</small>${parts.filter(mat).join('')}</span></span>`;
  }
  return `<span class="rw-icons ${cls}" title="${escapeHtml(text)}" role="img" aria-label="${escapeHtml(text)}">${parts.join('')}</span>`;
}

// v10.16 (B5) : un bouton désactivé dit pourquoi juste dessous (« Il te manque 9 tickets », « Rien à recycler ») et
// propose « Où en trouver › » quand c'est possible (where = { tab, view? }). Le texte est toujours visible (pas d'infobulle).
export function whyOff(text, where = null) {
  const go = where ? ` <button type="button" class="why-go" data-action="open-tab" data-value="${escapeHtml(where.tab)}"${where.view ? ` data-view='${escapeHtml(JSON.stringify(where.view))}'` : ''}>Où en trouver ›</button>` : '';
  return `<small class="why-off" role="note">${escapeHtml(text)}${go}</small>`;
}
// « Il te manque 9 tickets » / « Il te manque 1 éclat » (nombre au format commun).
export function lackText(n, one, many) {
  const k = Math.max(0, Math.ceil(n));
  return `Il te manque ${formatNumber(k)} ${k > 1 ? many : one}`;
}

// --- v10.39 (G) : jauge de fusion, affichée partout où l'on voit un objet ---
// Texte court d'une jauge : « 3/5 → Mythique ». null : cet objet n'a pas de jauge.
export function fusionGaugeText(fp) {
  if (!fp || !(fp.need > 0)) return null;
  return `${Math.min(fp.have, fp.need)}/${fp.need} → ${rarityLabel(fp.next)}`;
}
// Jauge (barre + texte). À 5/5 elle brille et mène à la Forge (bouton). `fp` : fusionProgress ou marque.fusion.
export function fusionGaugeHtml(fp, { link = true, cls = '' } = {}) {
  const text = fusionGaugeText(fp);
  if (!text) return '';
  const pct = Math.round(Math.max(0, Math.min(1, fp.have / fp.need)) * 100);
  const inner = `<span class="fg-bar"><i style="width:${pct}%"></i></span><span class="fg-text">${escapeHtml(text)}</span>`;
  const label = escapeHtml(`Fusion : ${text}${fp.ready ? ' (prêt)' : ''}`);
  return fp.ready && link
    ? `<button type="button" class="fusion-gauge ready r-${fp.next} ${cls}" data-action="open-tab" data-value="forge" title="${label}" aria-label="${label} : ouvrir la Forge">${inner}</button>`
    : `<span class="fusion-gauge${fp.ready ? ' ready' : ''} r-${fp.next} ${cls}" title="${label}" role="img" aria-label="${label}">${inner}</span>`;
}
// « +12,5 % puissance » (une décimale, virgule) ; null sous 0,05 %.
export function gainPctText(pct) {
  if (!Number.isFinite(pct) || Math.abs(pct) < 0.05) return null;
  const a = Math.abs(pct);
  return `${pct > 0 ? '+' : '−'}${a >= 1000 ? formatNumber(a) : String(Math.round(a * 10) / 10).replace('.', ',')} % puissance`;
}
// Marque d'un objet (markItem) : ▲ vert et « +X % puissance » si c'est une amélioration, sinon sa jauge de fusion.
export function markHtml(mark, opts = {}) {
  if (!mark) return '';
  if (mark.isUpgrade) {
    const t = gainPctText(mark.gainPct);
    return `<span class="mk-up" title="Meilleur que l'équipement porté"><b aria-hidden="true">▲</b> ${t ? escapeHtml(t) : 'Amélioration'}</span>`;
  }
  return fusionGaugeHtml(mark.fusion, opts);
}
// Jauge d'un objet pour la fiche, le sac et la bulle du coffre (calcule la progression).
export function itemGaugeHtml(state, item, opts = {}) {
  let fp = null;
  try { fp = state && item ? fusionProgress(state, item) : null; } catch { fp = null; }
  return fusionGaugeHtml(fp, opts);
}

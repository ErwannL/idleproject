// v10.4 (partie 1) : « pages » plein écran. MODE D'EMPLOI (10 lignes) :
// 1. Un panneau en page : ajouter son id à PAGE_TABS (`PAGE_TABS.add('camp')`), ou une condition dans PAGE_WHEN
//    (`PAGE_WHEN.dungeons = (ui) => Boolean(ui.view.dungeonSheet)`) ; ui.js appelle syncPage() tout seul.
// 2. Page active → `#app.page-ui` : #panel couvre la fenêtre (le menu du bas reste), pas de bannière d'onglet,
//    la scène joue derrière sous un voile, `#page-mini` (≈ 280 × 158) la recopie en haut à gauche. Échap et ✕ ferment.
// 3. Gabarit (page.css) : `<div class="pg">` > `.pg-top` (bandeau des ressources, laisse la place à la mini-fenêtre),
//    `.pg-main` (contenu en grand), `.pg-side` (fiche à droite, 420 px au moins). Rien d'autre à écrire.
// 4. Option : `.pg.pg-wide` (fiche plus large, 40 %), `.pg-card` (carte sombre), `.pg-hint` (aide repliée « ? »).
// 5. Téléphone (≤ 600 px) : une colonne ; `.pg-side` devient une feuille du bas (`.pg-side.is-open` pour la montrer,
//    `.pg-side-close` pour la fermer ; `.pg-side.pg-inline` la laisse dans la page) ; pas de mini-fenêtre.
// 6. Tester `pageActive(ui)` dans un panneau pour adapter son rendu (ex. icônes ×3). Petite fenêtre (mini, barre) :
//    jamais de page, le panneau latéral habituel reste.
import { isPhone } from './prefs.js';
import { afterPaint, setVar } from './after-paint.js'; // v10.44 : mesures après l'image

// Panneaux ouverts en page (les autres gardent le volet latéral : Améliorations, Missions, Carnet, Boutique…).
export const PAGE_TABS = new Set(['inventory', 'forge', 'camp', 'upgrades']); // v10.6 (5) : les Améliorations en page // v10.4 (6) : le Bastion
// v10.11 (6) : onglets qui se jouent dans la scène (jamais en page sur téléphone).
// v10.17 (A) : interrupteur (false = anciennes pages plein écran sur PC).
export const PC_SIDE_ONLY = false; // v10.20 (1) : retour des grandes pages sur PC
// v10.18 (1) : l'Arène passe en page comme les autres (sa formation se joue dans la fenêtre, la bande du haut garde la scène).
export const SCENE_TABS = new Set();
// Conditions par panneau : (ui) => booléen.
export const PAGE_WHEN = {};

// Le panneau courant est-il une page ? Seulement dans la disposition haute (PC et téléphone) ; dans la petite fenêtre
// bureau (« mini ») et le mode barre, le panneau habituel fait l'affaire.
export function pageActive(ui) {
  if (!ui?.tab || (ui.layout && ui.layout !== 'tall')) return false;
  // v10.11 (6) : téléphone — tous les onglets en plein écran (le contenu commence en haut, pas à mi-hauteur).
  if (rootW(ui) <= 600 && !SCENE_TABS.has(ui.tab)) return true;
  // v10.17 (A) : PC — une seule façon d'ouvrir une fenêtre : colonne de combat à gauche (largeur fixe), fenêtre à droite.
  // Héros, Équipe, Forge, Bastion… ne passent plus en plein écran avec vignette (le combat ne change plus de cadrage).
  if (PC_SIDE_ONLY && !pageNarrow(ui)) return false;
  return PAGE_TABS.has(ui.tab) || Boolean(PAGE_WHEN[ui.tab]?.(ui));
}

// Téléphone ou fenêtre étroite : la page en une colonne, sans mini-fenêtre.
export const pageNarrow = (ui) => rootW(ui) <= 600 || isPhone();
// v10.44 : largeur de #app gardée en mémoire par ui.js (ResizeObserver) : la relire ici forçait un recalcul complet des
// styles et de la mise en page à chaque ouverture de menu (2 à 3 fois de suite, juste après des changements de classes).
function rootW(ui) { return ui?.rootBox ? ui.rootBox().w : (ui?.root?.clientWidth ?? 9999); }

// v10.11 (5) : même forme dans un menu — à partir de 1300 px, tous les onglets des menus Héros et Équipe en page.
const WIDE_PAGES = ['skills', 'tree', 'companions', 'expeditions'];
// v10.20 (1.2) : plus de seuil à 1300 px sur PC — tous les onglets de Héros et Équipe s'ouvrent en grande page, la vignette du
// combat garde donc la même taille et le même cadrage d'un onglet à l'autre (sinon, sous 1300 px, Compétences ou Compagnons
// rouvraient la colonne de combat et la scène « sautait »).
for (const id of WIDE_PAGES) PAGE_WHEN[id] = (ui) => !pageNarrow(ui);

// v10.4 (partie 4) : la page du donjon est une page plein écran sur PC ; sur téléphone, c'est la feuille du bas (calque #dg-host).
PAGE_WHEN.dungeons = (ui) => !pageNarrow(ui); // v10.20 (8) : toujours en grande page sur PC (avant : seulement la fiche du donjon)
// v10.20 (8) : PC seulement — Aventure (Carte, Défis, Arène, Événement) et Objectifs (avec Missions) s'ouvrent aussi en grande page,
// comme Héros et Équipe : même vignette, même cadrage du combat d'un onglet à l'autre. Le téléphone ne change pas (pageNarrow).
for (const id of ['campaign', 'arena', 'tower', 'event', 'daybook', 'contracts']) PAGE_WHEN[id] = (ui) => !pageNarrow(ui);
// v10.25 (C5, C6) : PC — la Boutique (comme Héros) et les pages du menu « Plus » (comme Objectifs) s'ouvrent en grande page.
export const PC_PAGES_1025 = ['shop', 'encyclopedia', 'boss', 'looks', 'ranking', 'guild', 'stats'];
for (const id of PC_PAGES_1025) PAGE_WHEN[id] = (ui) => !pageNarrow(ui);

// v10.25 (A1) : hauteur du gros plan de la vignette, en pixels du jeu.
export const MINI_GAME_PX = 120;
let raf = 0;
let mini = null;
let ctx2d = null;
let frames = 0;
let lastCopyKey = '';
let miniBox = null;
const miniVis = { el: null, on: true, at: 0 }; // v10.44
function watchMini() {
  const el = mini; miniBox = { el, w: Math.round(el.clientWidth), h: Math.round(el.clientHeight) };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(([e]) => { if (miniBox?.el === el) { miniBox.w = Math.round(e.contentRect.width); miniBox.h = Math.round(e.contentRect.height); } }).observe(el);
}

// Recopie de la scène dans la mini-fenêtre, à chaque image, en « couvrant » (le centre de la scène, sans bandes).
function copyFrame() {
  raf = 0;
  if (!mini?.isConnected || !document.getElementById('app')?.classList.contains('page-ui')) return;
  const src = document.getElementById('scene');
  // v10.44 : « la vignette est-elle affichée ? » relu après l'image, au plus 2 fois par seconde (avant : offsetParent à chaque
  // image, ce qui forçait un recalcul des styles au milieu de l'image quand le menu venait de changer).
  const nowV = performance.now();
  if (miniVis.el !== mini) { miniVis.el = mini; miniVis.on = true; miniVis.at = 0; }
  if (nowV - miniVis.at > 500) { miniVis.at = nowV; const el = mini; afterPaint('mini-vis', () => { if (miniVis.el === el) miniVis.on = el.isConnected && el.offsetParent !== null; }); }
  if (src?.width && src.height && miniVis.on) {
    // v10.11 (6.1) : la bande du téléphone (pleine largeur, 120 px) a sa propre forme : le canvas suit sa boîte.
    // v10.32 : taille lue par un ResizeObserver (avant : clientWidth/clientHeight à chaque image → mise en page forcée).
    if (!miniBox || miniBox.el !== mini) watchMini();
    const bw = miniBox.w, bh = miniBox.h;
    const r = document.getElementById('app')?.__ui?.renderer;
    // v10.18 (1) : téléphone (page étroite) — plus de seconde caméra : la bande recopie les pixels de la vraie scène, au même zoom
    // et à la même place horizontale (la scène garde sa taille derrière la page), coupée au-dessus des têtes.
    const app = document.getElementById('app');
    // v10.31 (E1) : la scène n'est dessinée que ~12 fois/s sous une page : inutile de recopier plus souvent (même image, même boîte).
    const copyKey = `${r?.frameNo ?? -1}|${bw}x${bh}`;
    if (r && copyKey === lastCopyKey) { raf = requestAnimationFrame(copyFrame); return; }
    lastCopyKey = copyKey;
    if (bw > 10 && bh > 10 && app?.classList.contains('page-narrow') && r?.scale) {
      copyBand(src, r, app, bw, bh);
      raf = requestAnimationFrame(copyFrame);
      return;
    }
    if (bw > 10 && bh > 10 && (mini.width !== bw || mini.height !== bh)) { mini.width = bw; mini.height = bh; ctx2d = mini.getContext('2d', { alpha: false }); ctx2d.imageSmoothingEnabled = false; }
    const w = mini.width, h = mini.height;
    // Gros plan sur le bas de la scène (le sol, le héros et les monstres), un peu à gauche du centre.
    const W = src.width, H = src.height;
    const band = w / h > 2.4; // bande du téléphone : assez de hauteur pour l'équipe entière
    // v10.25 (A1) : la scène garde sa taille derrière une page PC (main.js) : le gros plan se mesure en pixels du jeu (≈ 120 de haut,
    // le cadrage d'avant), plus en part de la toile (sinon, toile plein écran → équipe minuscule).
    const kk = r?.width ? W / r.width : 0;
    const sh = Math.min(H, band ? H * 0.3 : kk ? kk * MINI_GAME_PX : H * 0.62), sw = Math.min(W, sh * (w / h));
    // v10.25 : la vignette suit le héros (avant : cadrage fixe à 40 % de la scène, le héros et les monstres sortaient du cadre).
    const hf = r?.heroScreenX && r?.width && r?.scale ? r.heroScreenX / (r.width * r.scale) : 0.4;
    const sx = Math.max(0, Math.min(W - sw, W * hf - sw * 0.45));
    // Le sol (pieds de l'équipe) vers le bas de la vignette : on suit la ligne du sol de la scène.
    const gf = r?.height ? Math.min(0.97, (r.groundY + 6) / r.height) : 0.96;
    const sy = Math.max(0, Math.min(H - sh, H * gf - sh * 0.92));
    const dw = Math.min(w, sw * (h / sh)), dx = Math.round((w - dw) / 2);
    if (dx > 0) { ctx2d.fillStyle = '#05070e'; ctx2d.fillRect(0, 0, w, h); }
    ctx2d.drawImage(src, sx, sy, sw, sh, dx, 0, dw, h);
    frames += 1;
    mini.dataset.frames = String(frames);
  }
  raf = requestAnimationFrame(copyFrame);
}

// v10.18 (1) : hauteur de la bande du téléphone : sol + 90 px de jeu au zoom du combat (bornée 140–170 px d'écran : environ 150).
export const BAND_GAME_PX = 90;
// v10.43 : téléphone court (700 px de haut ou moins : 360 × 640, 375 × 667…) : bande de 104 à 120 px. Avant, la bande
// (150 px), les onglets (70) et la barre du bas (58) laissaient 276 px au menu sur 640 (43 % de l'écran).
export const SHORT_PHONE_H = 700;
const vp = { h: typeof innerHeight === 'number' ? innerHeight : 900 };
if (typeof addEventListener === 'function') addEventListener('resize', () => { vp.h = innerHeight; });
export const bandHeight = (scale, vh = vp.h) => vh <= SHORT_PHONE_H
  ? Math.max(104, Math.min(120, Math.round((BAND_GAME_PX + 8) * scale)))
  : Math.max(140, Math.min(170, Math.round((BAND_GAME_PX + 8) * scale)));

// v10.18 (1) : recopie 1:1 (même zoom, même x) de la scène dans la bande : le sol à 8 px de jeu du bas de la bande.
// v10.32 (B2) : densité de recopie ≤ ×2 (avant : celle de l'écran, ×2,625 → ×3).
// v10.34.0 : au plus 30 recopies par seconde (avant : 12, le combat au-dessus des menus saccadait) ; la scène n'est de
// toute façon redessinée qu'à 30 i/s sous une page (main.js PAGE_SCENE_FPS) et chaque image n'est recopiée qu'une fois.
// Les cadres de la scène et de la bande sont relus au plus 2 fois par seconde (avant : à chaque recopie, ce qui forçait
// une mise en page complète du menu ouvert à chaque image).
export const BAND_MAX_DENSITY = 2;
export const BAND_MIN_GAP_MS = 1000 / 30;
export const BAND_RECT_MS = 500;
let lastBandAt = 0;
let rects = null;
function copyBand(src, r, app, bw, bh) {
  const nowB = performance.now();
  if (nowB - lastBandAt < BAND_MIN_GAP_MS - 1 && mini.width > 0 && mini.dataset.frames) { lastCopyKey = ''; return; }
  const want = bandHeight(r.scale);
  if (Math.abs(want - bh) > 1) { app.style.setProperty('--pg-band-h', `${want}px`); rects = null; }
  // v10.44 : cadres déjà connus pour cette taille de bande → relus après l'image (lecture gratuite), au plus toutes les 500 ms.
  // Avant, relus ici, au milieu de l'image, ce qui forçait un recalcul complet des styles juste après l'ouverture d'un menu.
  if (!rects || rects.src !== src || rects.mini !== mini || rects.w !== bw || rects.h !== bh) {
    rects = { src, mini, w: bw, h: bh, at: nowB, sr: src.getBoundingClientRect(), mr: mini.getBoundingClientRect() };
  } else if (nowB - rects.at > BAND_RECT_MS) {
    rects.at = nowB; const cur = rects;
    afterPaint('band-rects', () => { if (rects === cur && src.isConnected && mini?.isConnected) { cur.sr = src.getBoundingClientRect(); cur.mr = mini.getBoundingClientRect(); } });
  }
  const { sr, mr } = rects;
  if (!sr.width || !sr.height) return;
  const px = src.width / sr.width, py = src.height / sr.height; // pixels de la toile par pixel CSS
  const dn = Math.min(BAND_MAX_DENSITY, px); // pixels de la bande par pixel CSS
  const pw = Math.round(bw * dn), ph = Math.round(bh * dn);
  if (mini.width !== pw || mini.height !== ph) { mini.width = pw; mini.height = ph; ctx2d = mini.getContext('2d', { alpha: false }); ctx2d.imageSmoothingEnabled = false; }
  const ox = mr.left - sr.left; // décalage CSS entre la bande et la scène (0 en principe)
  const top = (r.groundY + 8) * r.scale - bh; // haut de la bande, en px CSS dans la scène
  ctx2d.fillStyle = '#05070e'; ctx2d.fillRect(0, 0, pw, ph);
  ctx2d.drawImage(src, Math.round(ox * px), Math.round(top * py), Math.round(bw * px), Math.round(bh * py), 0, 0, pw, ph);
  lastBandAt = nowB; mini.dataset.dens = dn.toFixed(2);
  frames += 1;
  mini.dataset.frames = String(frames);
  mini.dataset.ox = String(Math.round(sr.left - mr.left)); // héros dans la bande : mr.left + ox + heroScreenX
  mini.dataset.oy = String(Math.round(-top)); // sol dans la bande : mr.top + oy + groundY × scale
}

function ensureMini(root) {
  if (mini?.isConnected) return mini;
  const box = document.createElement('button');
  box.id = 'page-mini';
  box.type = 'button';
  box.title = 'Retour au combat';
  box.setAttribute('aria-label', 'Retour au combat');
  mini = document.createElement('canvas'); lastCopyKey = '';
  mini.width = 280; mini.height = 158;
  box.appendChild(mini);
  root.appendChild(box);
  ctx2d = mini.getContext('2d', { alpha: false });
  ctx2d.imageSmoothingEnabled = true;
  ctx2d.imageSmoothingQuality = 'low';
  // Toucher la mini-fenêtre ferme la page (retour au combat).
  box.addEventListener('click', (e) => { e.stopPropagation(); root.__ui?.closePanel?.(); });
  return mini;
}

// Place la page entre le haut de la fenêtre et le menu (en bas, ou à gauche quand le menu est une colonne).
function placePage(root) {
  const tabs = document.getElementById('tabs');
  const r = tabs?.getBoundingClientRect();
  const rr = root.getBoundingClientRect();
  let bottom = 0, left = 0;
  if (r && r.width && r.height) {
    if (r.width >= rr.width * 0.6 || r.top > rr.top + rr.height * 0.6) bottom = Math.max(0, rr.bottom - r.top); // v10.11 (5) : menu du bas centré (grand écran) compris
    else if (r.height >= rr.height * 0.6 && r.left <= rr.left + 2) left = Math.max(0, r.right - rr.left);
  }
  // v10.11 (5) : le panneau peut être zoomé (CSS zoom, grand écran) : ses marges sont en px zoomés.
  const panel = document.getElementById('panel');
  const z = panel?.offsetHeight ? Math.max(1, panel.getBoundingClientRect().height / panel.offsetHeight) : 1;
  bottom /= z; left /= z;
  setVar(root, '--page-bottom', `${Math.round(bottom)}px`);
  setVar(root, '--page-left', `${Math.round(left)}px`);
}

// Le bandeau du haut (.pg-top) descend jusqu'au bas de la mini-fenêtre : le contenu commence dessous.
function placeTop(root) {
  const body = document.getElementById('panel-body');
  const box = document.getElementById('page-mini');
  if (body && box && box.getClientRects().length) { // (position fixe : offsetParent vaut toujours null)
    const pad = parseFloat(getComputedStyle(body).paddingTop) || 0;
    const need = box.getBoundingClientRect().bottom + 6 - (body.getBoundingClientRect().top + pad);
    setVar(root, '--pg-top-h', `${Math.max(0, Math.round(need))}px`);
  }
}

// v10.44 : les deux mesures ci-dessus lisaient des tailles juste après les changements de classes de l'ouverture (page-ui,
// panel-open…) : 2 recalculs complets forcés par ouverture, et autant à chaque rendu du panneau. Elles ne sont faites tout
// de suite que la première fois pour une forme d'écran donnée (taille et classes de #app) ; ensuite les valeurs déjà posées
// restent justes, et elles sont seulement vérifiées après l'image (lecture gratuite, réécrites si elles ont changé).
const placedShapes = new Map(); // forme → instant de la dernière mesure
function measurePage(root, ui) {
  if (!root.classList.contains('page-ui')) return;
  placePage(root);
  placeTop(root);
  const box = ui?.rootBox?.();
  if (box) { if (placedShapes.size > 40) placedShapes.clear(); placedShapes.set(`${box.w}x${box.h}|${root.className}`, performance.now()); }
}

// Appelée par ui.js à chaque ouverture, fermeture, changement de disposition et rendu de panneau.
export function syncPage(ui) {
  const root = ui?.root;
  if (!root || typeof document === 'undefined') return false;
  const on = pageActive(ui);
  root.classList.toggle('page-ui', on);
  root.classList.toggle('page-narrow', on && pageNarrow(ui));
  root.__ui = ui;
  if (on) {
    ensureMini(root);
    if (!raf) { miniVis.on = true; miniVis.at = 0; } // v10.44 : page qui (ré)ouvre : la vignette est redessinée tout de suite
    const box = ui.rootBox?.();
    const at = box ? placedShapes.get(`${box.w}x${box.h}|${root.className}`) : undefined;
    if (at === undefined) measurePage(root, ui);
    else if (performance.now() - at > 10000) afterPaint('page-place', () => measurePage(root, ui)); // vérification lente (10 s)
    if (!raf) raf = requestAnimationFrame(copyFrame);
  } else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  return on;
}

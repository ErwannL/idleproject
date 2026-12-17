// v9.3.4 (h) : premières minutes. Un doigt animé montre le geste utile (Dégâts, premier objet, recyclage au premier
// sac plein, premier compagnon) et des bulles courtes expliquent le bonus « ×1,5 » et « Tout récupérer ».
// Une étape à la fois ; toucher la cible (ou « OK ») la termine pour de bon (state.ui.hints, déjà sauvegardé).
import { adviceScreen } from '../core/guide.js';
import { isUpgrade } from '../core/inventory.js';
import { MENU_GATES, firstWaveDone, menuOpen, menuSeen, menusGated } from '../core/menu-gates.js'; // v10.19 (6.3, 6.4)
import { isUnlocked } from '../core/unlock-quests.js';
const has = (state, id) => (state.ui?.hints ?? []).includes(id);

// v9.3.5 : actions guidées dans l'ordre des premières minutes — équiper le premier objet, acheter Dégâts, apprendre
// Frappe rapide ; après le premier mini-boss : première invocation, puis placer le compagnon.
const MENU = (m) => `#tabs button[data-menu="${m}"]`;
// v10.19 (6.3) : un menu du bas qui vient de s'ouvrir (partie neuve) : « Nouveau : Héros », le doigt sur le bouton du menu.
// Ces bulles passent avant les autres (un menu à la fois) ; toucher le menu (ou 25 s sans le toucher) les termine.
export const MENU_STEPS = MENU_GATES.map((g) => ({ id: `menu-${g.id}`, menu: g.id, finger: true, text: `Nouveau : ${g.label}`,
  when: (s) => (s.ui?.menusNew ?? []).find((m) => !has(s, `menu-${m}`)) === g.id, targets: [MENU(g.id)] }));
export const TUTO_STEPS = [
  ...MENU_STEPS,
  // v10.19 (6.1) : le doigt montre le bouton doré « Équiper » de la fiche (objet du Sac meilleur que celui porté) ; la bulle
  // disparaît dès qu'un objet est équipé (records.equips).
  { id: 'tuto-item', finger: true, text: 'Nouvel objet : touche « Équiper »',
    when: (s) => (s.inventory?.length ?? 0) > 0 && (s.records?.bossesDefeated ?? 0) < 3 && (s.records?.equips ?? 0) < 1 && s.inventory.some((i) => isUpgrade(s, i)), // v10.13 (9) : seulement s'il y a un objet à équiper
    targets: ['.em-better-equip', '#eq-sheet [data-action="equip"]', '[data-action="select-item"]:has(.m-up)', '[data-action="select-item"]', '[data-sub="inventory"]', MENU('hero')] },
  { id: 'tuto-damage', finger: true, text: 'Touche ici : plus de Dégâts',
    when: (s) => (s.upgrades?.damage ?? 0) < 1,
    targets: ['button[data-action="buy"][data-key="damage"]', '[data-sub="upgrades"]', MENU('hero')] },
  { id: 'tuto-skill', finger: true, text: 'Apprends Frappe rapide',
    when: (s) => (s.skills?.quick ?? 0) < 1 && (s.level ?? 1) >= 1,
    targets: ['button[data-action="learn-skill"][data-key="quick"]', '[data-action="skill-sel"][data-value="s:quick"]', '[data-sub="skills"]', MENU('hero')] },
  { id: 'tuto-summon', finger: true, text: 'Invoque ton premier compagnon',
    // v10.1 : seulement quand l'Invocation est débloquée (plus de doigt sur un menu verrouillé) ; l'Invocation a son menu.
    when: (s) => (s.records?.bossesDefeated ?? 0) >= 1 && !Object.keys(s.companions?.owned ?? {}).length && (s.gems ?? 0) >= 100
      && (menusGated(s) ? menuOpen(s, 'summon') : isUnlocked(s, 'summon')), // v10.19 (6.3) : partie neuve, menu Invocation à l'étape 7
    targets: ['[data-action="summon"]:not([disabled])', '[data-sub="summon"]', MENU('summon')] },
  { id: 'tuto-companion', finger: true, text: 'Place ton compagnon dans l\'équipe',
    when: (s) => Object.keys(s.companions?.owned ?? {}).length > 0 && !(s.companions?.equipped ?? []).length,
    targets: ['[data-action="toggle-companion"]', '[data-action="companion-sel"]', '[data-sub="companions"]', MENU('team')] },
  { id: 'tuto-recycle', finger: true, text: 'Sac plein : recycle en éclats',
    when: (s, full) => full,
    targets: ['[data-action="recycle-useless"]:not([disabled])', '[data-sub="forge"]', MENU('hero')] },
  { id: 'tip-boost', finger: false, dot: true, text: 'Bonus du moment : plus d\'or et d\'expérience. Touche pour le détail.',
    when: () => true, targets: ['#boost-chip'] },
  { id: 'tip-claim', finger: false, text: 'Récupère d\'un coup toutes les récompenses prêtes.',
    when: (s) => firstWaveDone(s), targets: ['[data-action="claim-everything"]'] }, // v10.19 (6.4) : jamais avant la fin de la 1re vague
];

// v10.13 (9) : l'écran que chaque étape du doigt fait ouvrir. Le doigt ne s'affiche que s'il mène au même écran que le Sceau
// (une seule prochaine action conseillée : plus d'allers-retours entre deux onglets).
// v10.16 (B8) : durée d'une bulle d'information (sans doigt) avant qu'elle se ferme seule.
export const TIP_AUTO_CLOSE_MS = 6000;
export const STEP_SCREEN = { 'tuto-item': 'inventory', 'tuto-damage': 'upgrades', 'tuto-skill': 'skills', 'tuto-summon': 'summon', 'tuto-companion': 'companions', 'tuto-recycle': 'inventory' };
export function stepAgrees(step, advice) {
  const screen = adviceScreen(advice);
  const mine = STEP_SCREEN[step.id];
  return !screen || !mine || !advice || screen === mine;
}

function visible(el) {
  if (!el || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden';
}

// Étape à montrer maintenant, ou null. `full` : sac plein (calculé par l'appelant).
// v9.7.1 : jamais sur une barre d'onglets ni sur la navigation (menus, sous-onglets, barre du bas du téléphone).
const NAV = '#tabs, #panel-subtabs, .seg, nav, [role="tablist"], #topbar';
const isNav = (sel) => sel.startsWith('#tabs') || sel.startsWith('[data-sub');
// v9.7.1 : une bulle par écran ouvert au plus (par session) : écran → étape déjà montrée.
const shownOn = new Map();
export function pickStep(state, root, full, panelOpen = false, screen = panelOpen ? 'panel' : 'scene', advice = null) {
  // Rien pendant le prologue, le tutoriel, une fenêtre ou une animation (fenêtres en file, une seule à la fois).
  if (typeof document !== 'undefined' && document.querySelector('#prologue, .tour, .cinematic, .wb-overlay, .fest-hub, .summon-fx, #modal:not(.hidden), #loot-sheet:not(.hidden), .howto-card, .learn-card, .road-bubble')) return null; // v10.33 (B.1) : une seule carte à la fois
  if (typeof document !== 'undefined' && document.querySelector('.res-bubble')) return null; // v10.41 (5) : la bulle « Nouveau : Gemmes » d'abord, « Nouveau : Héros » attend
  const already = shownOn.get(screen);
  for (const st of TUTO_STEPS) {
    if (has(state, st.id) || !st.when(state, full)) continue;
    if (!stepAgrees(st, advice)) continue; // v10.13 (9) : le Sceau conseille autre chose : lui seul parle
    if (!st.finger && panelOpen) continue; // v9.8 : les bulles d'info ne se montrent que sur la scène (plus sur chaque écran)
    if (already && already !== st.id && !st.menu) return null; // v10.19 (6.3) : la bulle d'un nouveau menu passe toujours
    // v9.8 (0.1) : cible directe d'abord ; sinon le menu ou l'onglet qui y mène (seul chemin vers la cible).
    for (const sel of st.targets) {
      if (isNav(sel)) continue;
      const el = root.querySelector(sel);
      if (visible(el) && !el.closest(NAV)) { shownOn.set(screen, st.id); return { step: st, el }; }
    }
    // v10.19 (7.5) : le détour par un menu de la barre du bas ne se montre jamais quand une fenêtre est ouverte.
    if (st.finger && !panelOpen) {
      for (const sel of st.targets) {
        if (!isNav(sel)) continue;
        const el = root.querySelector(sel);
        if (visible(el) && !el.classList.contains('locked')) { shownOn.set(screen, st.id); return { step: st, el }; } // v10.1 : jamais sur un menu verrouillé
      }
    }
    if (st.finger) return null; // une étape guidée attend son tour : pas de bulle par-dessus
  }
  return null;
}

export function markDone(state, id) {
  if (!state?.ui) return;
  if (!has(state, id)) state.ui.hints = [...(state.ui.hints ?? []), id].slice(-150);
  if (id?.startsWith('menu-')) menuSeen(state, id.slice(5)); // v10.19 (6.3)
}

// v10.19 (6.6) : aucune bulle ne reste plus de 30 s à l'écran : au bout de BUBBLE_MAX_MS d'affichage (cumulé), l'étape est
// terminée pour de bon (le joueur l'a vue ; le Sceau reste là pour guider).
export const BUBBLE_MAX_MS = 25000;
const shownMs = new Map(); // étape → { total, since }
export function bubbleExpired(id, now, visibleNow) {
  const m = shownMs.get(id) ?? { total: 0, since: null };
  if (visibleNow) { if (m.since == null) m.since = now; } else if (m.since != null) { m.total += now - m.since; m.since = null; }
  shownMs.set(id, m);
  return m.total + (m.since != null ? now - m.since : 0) >= BUBBLE_MAX_MS;
}

// Dessine (ou retire) le doigt et la bulle. Appelé avec le rafraîchissement des pastilles (2 fois par seconde).
let latest = null;
export function updateTutorial(state, root, full, panelOpen = false, translate = (x) => x, advice = null) {
  latest = state;
  if (typeof document === 'undefined') return;
  let layer = document.getElementById('tuto-layer');
  const screen = panelOpen ? `panel:${root.querySelector('#panel h2')?.textContent ?? ''}` : 'scene';
  const pick = state.settings?.tutorial === false ? null : pickStep(state, root, full, panelOpen, screen, advice);
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  for (const id of shownMs.keys()) if (id !== pick?.step.id) bubbleExpired(id, now, false); // les autres étapes ne comptent plus
  if (pick && !pick.step.dot && bubbleExpired(pick.step.id, now, true)) { markDone(state, pick.step.id); layer?.remove(); return; } // v10.19 (6.6)
  if (!pick) { layer?.remove(); return; }
  document.getElementById?.('hunt-banner')?.classList.add('hidden'); // v10.41 (5) : une seule bulle à la fois : le bandeau « Le héros s'entraîne… » s'efface, il revient après
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'tuto-layer';
    layer.innerHTML = '<div class="tuto-finger" aria-hidden="true">👆</div><div class="tuto-bubble" role="status"><span class="tuto-text"></span> <button class="btn small tuto-ok">OK</button></div>';
    document.body.appendChild(layer);
    // v9.3.8 (3b) : « OK » ferme pour de bon, même si la partie a été rechargée entre-temps (état le plus récent).
    layer.querySelector('.tuto-ok').addEventListener('click', (e) => { e.stopPropagation(); markDone(latest, layer.dataset.step); layer.remove(); });
  }
  const { step, el } = pick;
  // v10.16 (B8) : « Bonus du moment » n'est plus une bulle posée sur la scène : une pastille sur l'icône du bonus (le texte
  // en infobulle), retirée au premier appui. L'astuce est notée comme vue tout de suite (elle ne bloque pas les suivantes).
  if (step.dot) {
    layer.remove();
    el.classList.add('tip-dot');
    el.setAttribute('title', translate(step.text));
    el.addEventListener('click', () => el.classList.remove('tip-dot'), { once: true });
    markDone(state, step.id);
    return;
  }
  layer.target = el; // cible actuelle (tests de bout en bout)
  // v10.16 (B8) : une bulle d'information (sans doigt) se ferme seule au bout de 6 s.
  if (!step.finger && layer.dataset.step !== step.id) {
    const id = step.id;
    setTimeout(() => { const l = document.getElementById('tuto-layer'); if (l?.dataset.step === id) { markDone(latest, id); l.remove(); } }, TIP_AUTO_CLOSE_MS);
  }
  if (layer.dataset.step !== step.id) {
    layer.dataset.step = step.id;
    layer.querySelector('.tuto-text').textContent = translate(step.text);
    layer.querySelector('.tuto-ok').textContent = translate('OK');
  }
  // La cible termine l'étape quand on la touche (une seule écoute par élément).
  if (el.dataset.tuto !== step.id) {
    el.dataset.tuto = step.id;
    el.addEventListener('click', () => {
      // Les onglets du menu ne sont qu'un détour : l'étape continue sur le vrai bouton.
      if (step.menu || !el.matches('#tabs button, [data-sub], [data-action="select-item"], [data-action="skill-sel"], [data-action="companion-sel"]')) markDone(state, step.id); // détours (le bouton d'un nouveau menu, lui, termine sa bulle)
      document.getElementById('tuto-layer')?.remove();
    }, { once: true });
  }
  // v10.13 : l'interface peut être zoomée (taille « Auto » : zoom CSS de la page) ; le calque est en px CSS, les rectangles et la
  // fenêtre en px d'écran : tout est ramené en px CSS, sinon le doigt et la bulle sortent de l'écran (zoom 125 %).
  const Z = parseFloat(document.documentElement.style.zoom) || 1;
  const r0 = el.getBoundingClientRect();
  const r = { left: r0.left / Z, right: r0.right / Z, top: r0.top / Z, bottom: r0.bottom / Z, width: r0.width / Z, height: r0.height / Z };
  const innerWidth = window.innerWidth / Z, innerHeight = window.innerHeight / Z;
  const finger = layer.querySelector('.tuto-finger');
  const bubble = layer.querySelector('.tuto-bubble');
  finger.hidden = !step.finger;
  // v9.8 (0.1) : cible dans la barre de gauche : le doigt pointe depuis la droite, la bulle suit à droite du doigt.
  // v10.11 (7) : seulement quand le menu est une colonne ; menu du bas : le doigt se pose au centre du bouton visé.
  const tabsEl = el.closest('#tabs');
  const tb0 = tabsEl?.getBoundingClientRect();
  const tabsBox = tb0 && { width: tb0.width / Z, height: tb0.height / Z };
  const side = Boolean(tabsEl && tabsBox && tabsBox.height > tabsBox.width);
  const bottomBar = Boolean(tabsEl && !side);
  finger.classList.toggle('side', side);
  finger.classList.toggle('down', bottomBar); // v10.41 (5) : barre du bas : la main est posée au-dessus du bouton et pointe vers lui, jamais sur son icône ni son libellé
  finger.style.left = `${Math.round(side ? r.right + 2 : r.left + r.width / 2 - 14)}px`;
  // v10.29.0 (D) : téléphone, cible près du bas (bouton doré « Équiper » de la barre du bas) : le doigt se pose SUR le bouton,
  // pas en dessous (il montrait l'onglet Combat de la barre d'onglets).
  const lowTarget = !side && !bottomBar && document.getElementById('app')?.classList.contains('m-phone') && r.bottom > innerHeight - 170;
  finger.style.top = `${Math.round(side ? r.top + r.height / 2 - 16 : bottomBar ? r.top - 30 : lowTarget ? r.top + r.height / 2 - 14 : r.bottom - 6)}px`;
  // v9.3.8 (3b) : la bulle se met À CÔTÉ de sa cible (à droite, sinon à gauche, sinon au-dessus / dessous) pour ne jamais
  // cacher le bouton suivant ; plus étroite.
  const bw = Math.min(220, innerWidth - 32);
  bubble.style.width = `${bw}px`;
  const h = bubble.offsetHeight || 60;
  const midY = Math.round(Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2)));
  const gap = side && step.finger ? 48 : 12;
  // v10.13 (8.5) : une bulle d'info sur une cible de la moitié droite (le bonus du moment) s'ouvre vers la gauche, jamais hors de l'écran.
  const rightFits = r.right + gap + bw <= innerWidth - 8;
  const preferLeft = !step.finger && r.left > innerWidth * 0.55 && r.left - 12 - bw >= 8;
  const preferBelow = !step.finger && r.left > innerWidth * 0.5 && r.top < innerHeight * 0.35; // cible en haut à droite : la bulle passe dessous, alignée à droite
  if (preferBelow) { bubble.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - bw - 8, r.right - bw)))}px`; bubble.style.top = `${Math.round(r.bottom + 8)}px`; bubble.style.bottom = ''; }
  else if (rightFits && !preferLeft) { bubble.style.left = `${Math.round(r.right + gap)}px`; bubble.style.top = `${midY}px`; bubble.style.bottom = ''; }
  else if (r.left - 12 - bw >= 8) { bubble.style.left = `${Math.round(r.left - 12 - bw)}px`; bubble.style.top = `${midY}px`; bubble.style.bottom = ''; }
  else {
    const below = r.top < innerHeight / 2;
    bubble.style.left = `${Math.round(Math.max(16, Math.min(innerWidth - bw - 16, r.left + r.width / 2 - bw / 2)))}px`;
    bubble.style.top = below ? `${Math.round(r.bottom + (step.finger ? 40 : 8))}px` : '';
    bubble.style.bottom = below ? '' : `${Math.round(innerHeight - r.top + 8)}px`;
  }
  { const bl = parseFloat(bubble.style.left); if (Number.isFinite(bl) && bl + bw > innerWidth - 8) bubble.style.left = `${Math.max(8, Math.round(innerWidth - 8 - bw))}px`; }
  // v10.19 (7.5) : jamais sur la barre du bas (téléphone) : la bulle se pose au-dessus, sa flèche vers la cible.
  const bar0 = !side ? document.querySelector('#tabs')?.getBoundingClientRect() : null;
  const barTop = bar0 && bar0.width > bar0.height && bar0.top / Z > innerHeight / 2 ? bar0.top / Z : null;
  bubble.classList.remove('tuto-down');
  if (barTop != null) {
    const bTop = parseFloat(bubble.style.top);
    const bBottom = bubble.style.top ? bTop + h : innerHeight - (parseFloat(bubble.style.bottom) || 0);
    if (bottomBar || lowTarget || bBottom > barTop - 6) {
      const left = Math.round(Math.max(8, Math.min(innerWidth - bw - 8, r.left + r.width / 2 - bw / 2)));
      bubble.style.left = `${left}px`;
      bubble.style.top = '';
      bubble.style.bottom = `${Math.round(innerHeight - Math.min(barTop, r.top) + (step.finger && !bottomBar && !lowTarget ? 40 : 12))}px`;
      bubble.style.setProperty('--ax', `${Math.round(Math.max(14, Math.min(bw - 14, r.left + r.width / 2 - left)))}px`);
      bubble.classList.add('tuto-down');
    }
  }
  placeAboveConsole(bubble, step, panelOpen, Z, innerHeight);
}

// v10.33 (B.5) : téléphone (et PC si elle tombe sur la console), scène : la bulle « Nouveau : … » + OK ne couvre jamais Avancer, Boosts ni les attaques (tout est dans la
// console du bas) : elle se pose juste au-dessus de la console, à gauche, sur le sol de la scène ; le doigt, lui, montre le bouton.
function placeAboveConsole(bubble, step, panelOpen, Z, innerHeight) {
  if (panelOpen) return;
  const cc = document.getElementById('combat-console');
  const c0 = cc?.getBoundingClientRect();
  if (!c0 || c0.height < 20 || c0.top / Z < innerHeight / 2) return;
  const phone = Boolean(document.getElementById('app')?.classList.contains('m-phone'));
  const b0 = bubble.getBoundingClientRect();
  const touches = b0.bottom > c0.top && b0.top < c0.bottom && b0.right > c0.left && b0.left < c0.right;
  if (!phone && !touches) return; // PC : seulement si elle tombe sur la console
  bubble.style.left = '8px';
  bubble.style.top = '';
  bubble.style.bottom = `${Math.round(innerHeight - c0.top / Z + 6)}px`;
  bubble.classList.remove('tuto-down'); // plus de flèche vers le bas : elle montrait la console, pas le menu
}

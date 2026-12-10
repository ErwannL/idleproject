// v10.1 (P1 §2.1) : apprendre le jeu en images.
//  - « Comment jouer » : 3 cartes illustrées (le héros combat seul, l'or le rend plus fort, avancer et battre le boss),
//    affichées une seule fois par-dessus la scène pendant que le jeu tourne ; rouvrables dans ☰ › Aide.
//  - Ordre d'apprentissage fixe : une notion par étape, chacune avec sa carte de déblocage (illustration, « à quoi ça
//    sert », « ce que ça rapporte », « Essayer maintenant »). Une seule carte à la fois ; gardé dans state.ui.learned.
import { escapeHtml } from './common.js';
import { RESOURCES } from '../data/glossary.js';
import { isUnlocked } from '../core/unlock-quests.js';
import { firstWaveDone, menuOpen, menusGated } from '../core/menu-gates.js'; // v10.19 (6.3, 6.4)

export const HOWTO = [
  { art: 'assets/ui/art101/howto_fight.png', title: 'Ton héros combat seul', text: 'Il avance et frappe tout seul. Chaque monstre vaincu donne de l\'or.' },
  { art: 'assets/ui/art101/howto_gold.png', title: 'L\'or te rend plus fort', text: 'Dépense-le dans Héros › Améliorations : les monstres tombent plus vite.' },
  { art: 'assets/ui/art101/howto_advance.png', title: 'Avance et bats le boss', text: 'Chaque étape finit par un boss. Bats-le pour débloquer la suite.' },
];

// Notion → étape où elle arrive, écran, illustration, à quoi ça sert, ce que ça rapporte.
export const LEARN = [
  { id: 'upgrades', stage: 1, tab: 'upgrades', art: 'assets/ui/art101/banner_upgrades.png', title: 'Améliorations', what: 'Dépense ton or pour augmenter tes Dégâts et ta Vie.', gain: 'Les monstres tombent plus vite, tu avances plus loin.' },
  { id: 'inventory', stage: 2, tab: 'inventory', art: 'assets/ui/art101/mis_items.png', title: 'Équipement', what: 'Les monstres laissent des objets : équipe les meilleurs.', gain: 'Chaque objet ajoute de la puissance à ton héros.' },
  { id: 'skills', stage: 4, tab: 'skills', art: 'assets/ui/art101/banner_skills.png', title: 'Compétences', what: 'Chaque niveau donne un point : apprends des sorts.', gain: 'Ton héros les lance tout seul en combat.' },
  { id: 'lootbag', stage: 6, tab: null, art: 'assets/ui/art102/loot_chest_open.png', title: 'Le coffre de butin', what: 'Le butin s\'entasse dans le coffre posé au sol : trie-le d\'un appui.', gain: 'Le meilleur est équipé, le reste devient des éclats.' },
  { id: 'summon', stage: 8, tab: 'summon', art: 'assets/ui/art98/summon_circle.png', title: 'Compagnons', what: 'Invoque des compagnons avec tes gemmes.', gain: 'Ils combattent à tes côtés, chacun avec ses sorts.' },
  { id: 'forge', stage: 10, tab: 'forge', art: 'assets/ui/art98/forge_hall.png', title: 'Forge', what: 'Recycle les objets inutiles en éclats.', gain: 'Les éclats renforcent tes objets préférés.' },
  { id: 'contracts', stage: 15, tab: 'contracts', art: 'assets/ui/art101/banner_missions.png', title: 'Missions', what: 'Des objectifs du jour et de la semaine.', gain: 'Des gemmes et des clés à chaque mission faite.' },
  // v10.3 (audit 2.1) : l'Arène a son onglet (étape 25) ; les Défis ont leur propre carte quand ils s'ouvrent (étape 45).
  { id: 'tower', stage: 25, tab: 'arena', art: 'assets/ui/art98/arena.png', title: 'Arène', what: 'Tes compagnons deviennent des cartes : place-les et affronte les étages.', gain: 'Des gemmes, des éclats et des grimoires à chaque étage franchi.' },
  { id: 'dungeons', stage: 30, tab: 'dungeons', art: 'assets/ui/art101/banner_dungeons.png', title: 'Donjons', what: 'Une clé ouvre un donjon : quelques salles et un boss.', gain: 'Objets d\'ensemble, grimoires et pierres.' },
  { id: 'defis', stage: 45, tab: 'tower', art: 'assets/ui/art98/tower.png', title: 'Tour', what: 'La Tour de l\'Éternité et le Défi de la semaine : des combats à règles spéciales.', gain: 'Des récompenses à chaque palier franchi.' },
];

const learned = (st) => (st.ui.learned ??= []);

// v10.33 (A.2, C.2) : cadence des cartes « Nouveau » et des bulles de ressource.
//  - au plus 1 par tranche de 2 étapes (état sauvegardé : state.ui.learnSlots), et jamais 2 dans la même minute ;
//  - jamais pendant qu'un panneau, le coffre de butin, une fenêtre ou une autre carte est ouvert (PC : panneau et coffre de côté).
export const LEARN_MIN_GAP_MS = 60000;
const learnStage = (st) => st.records?.bestStage ?? st.maxStage ?? 1;
export const learnSlot = (st) => Math.floor((Math.max(1, learnStage(st)) - 1) / 2);
const clock = (ui) => (typeof ui?.learnClock === 'function' ? ui.learnClock() : Date.now());
const visible = (e) => e.offsetParent !== null; // bulle visible seulement
export function learnSlotFree(ui, st) {
  if ((st.ui.learnSlots ?? []).includes(learnSlot(st))) return false;
  return clock(ui) - (ui.learnAt ?? -Infinity) >= LEARN_MIN_GAP_MS;
}
export function claimLearnSlot(ui, st) {
  const used = (st.ui.learnSlots ??= []);
  used.push(learnSlot(st));
  if (used.length > 40) used.splice(0, used.length - 40);
  ui.learnAt = clock(ui);
}
// Un cadre est déjà à l'écran (ou va l'être) : la carte attend. `ui.root` n'existe pas dans les tests : alors comme un PC.
export function learnBusy(ui) {
  if (typeof document === 'undefined') return false;
  if (ui.howtoOpen || document.querySelector('.learn-card, .howto-card, #prologue, #modal:not(.hidden), .tour, .cinematic, .wb-overlay')) return true;
  const phone = Boolean(ui.root?.classList?.contains('m-phone'));
  if (!phone && (ui.tab || ui.lootBag?.open || document.querySelector?.('#loot-sheet:not(.hidden)'))) return true; // C.2 : PC, panneau ou coffre ouvert
  return [...(document.querySelectorAll?.('.res-bubble, .best-cards .best-card') ?? [])].some(visible);
}

export function showHowTo(ui, i = 0) {
  const host = ui.$('stage-area');
  if (!host) return;
  host.querySelector('.howto-card')?.remove();
  const c = HOWTO[i];
  const el = document.createElement('div');
  el.className = 'howto-card';
  el.innerHTML = `<img class="px" src="${c.art}" alt=""><div class="howto-body"><small>${i + 1} / ${HOWTO.length}</small><b>${escapeHtml(c.title)}</b><p>${escapeHtml(c.text)}</p>
    <button class="btn btn-gold" type="button">${i < HOWTO.length - 1 ? 'Suivant' : 'Compris'}</button></div>`;
  el.querySelector('button').addEventListener('click', () => {
    el.remove();
    if (i < HOWTO.length - 1) showHowTo(ui, i + 1);
    else if (ui.state?.ui) { const h = (ui.state.ui.hints ??= []); if (!h.includes('howto')) h.push('howto'); ui.howtoOpen = false; }
  });
  host.appendChild(el);
  ui.howtoOpen = true;
}

// Carte de déblocage de la prochaine notion atteinte (une à la fois, jamais par-dessus une fenêtre ou une bulle).
export function maybeLearnCard(ui, st) {
  if (!st?.ui || ui.howtoOpen || typeof document === 'undefined') return;
  // v10.3 (audit 4.2) : la carte attend aussi qu'une bulle de ressource ou un « Nouvel objet » soit parti — sinon deux
  // messages à lire en même temps (relevé une fois en 12 minutes de partie neuve).
  // v10.33 (C.2) : et qu'aucun panneau, coffre ou fenêtre ne soit ouvert (learnBusy).
  if (learnBusy(ui)) return;
  if (st.unlocks?.legacy) return; // ancienne partie : tout est déjà connu
  const stage = st.records?.bestStage ?? st.maxStage ?? 1;
  // v10.7 (1) : joueurs touchés par l'ancien bug (liste remise à zéro à chaque chargement) : une partie avancée (plus de
  // 30 boss) a déjà vu toutes les notions dont l'étape est dépassée.
  if ((st.records?.bossesDefeated ?? 0) > 30) for (const x of LEARN) if (stage > x.stage && !learned(st).includes(x.id)) learned(st).push(x.id);
  // v10.2 (4.1) : une notion demandée par le Sceau passe avant son étape ; sinon l'ordre des étapes.
  // v10.11.4 : une carte n'arrive que quand son écran est vraiment ouvert (« Essayer maintenant » menait nulle part
  // quand l'onglet était encore fermé par sa mini-quête) ; elle attend sinon, sans être marquée comme vue.
  const ready = (x) => !x.tab || ui.tabVisible?.[x.tab] !== false;
  const L = LEARN.find((x) => x.id === ui.wantLearn && !learned(st).includes(x.id) && ready(x)) ?? LEARN.find((x) => stage >= x.stage && !learned(st).includes(x.id) && ready(x));
  if (!L) return;
  // v10.33 (A.2) : 1 notion par tranche de 2 étapes, 1 minute d'écart ; « Nouveau : Forge » attend la fin de l'Invocation (C.3).
  if (!learnSlotFree(ui, st)) return;
  if (L.id === 'forge' && summonBusy(ui)) return;
  const host = ui.$('stage-area');
  if (!host) return;
  learned(st).push(L.id);
  claimLearnSlot(ui, st);
  document.getElementById?.('hunt-banner')?.classList.add('hidden'); // v10.41 (5)
  const el = document.createElement('div');
  el.className = 'learn-card';
  el.innerHTML = `<img class="px" src="${L.art}" alt=""><div class="howto-body"><small>Nouveau</small><b>${escapeHtml(L.title)}</b>
    <p><b>À quoi ça sert :</b> ${escapeHtml(L.what)}</p><p><b>Ce que ça rapporte :</b> ${escapeHtml(L.gain)}</p>
    <div class="row-between"><button class="btn btn-gold" type="button" data-go>Essayer maintenant</button><button class="btn small" type="button" data-close>Plus tard</button></div></div>`;
  el.querySelector('[data-close]').addEventListener('click', () => el.remove());
  el.querySelector('[data-go]').addEventListener('click', () => {
    el.remove();
    if (L.id === 'lootbag') ui.lootBag?.toggle?.(true);
    else if (L.tab) {
      ui.openTab(L.tab);
      if (ui.tab !== L.tab) ui.toast?.(`${L.title} : termine la mini-quête en cours pour l'ouvrir`); // jamais un bouton sans effet
    }
  });
  host.appendChild(el);
}

// C.3 : l'Invocation est à l'écran (panneau Invocation ou animation de tirage) : « Forge » attend le retour au combat ou Héros.
const summonBusy = (ui) => ui.tab === 'summon' || (typeof document !== 'undefined' && Boolean(document.querySelector('.summon-fx')));

// v10.33.0 (D.1) : une bulle de ressource déjà posée quitte le PC dès qu'un panneau ou le coffre s'ouvre.
export const resBubbleHidden = (ui) => !ui.root?.classList?.contains('m-phone') && Boolean(ui.tab || ui.lootBag?.open);

// v10.1 (P1 §2.3) : quantité d'une ressource (même source que la carte de glossaire).
export function resourceAmount(st, key) {
  if (key === 'tickets') return st?.wallet?.ticketLimited ?? 0;
  if (['gold', 'gems', 'keys', 'fragments'].includes(key)) return st?.[key] ?? 0;
  return st?.materials?.[key] ?? 0;
}
// v10.4 (partie 7) : une bulle de ressource n'arrive jamais avant l'écran où elle sert (« Clés de donjon » attendait
// l'ouverture des donjons). Ressource → système (id de mini-quête) qui s'ouvre sur cet écran ; l'or n'a pas de bulle.
export const RESOURCE_SYSTEM = { gems: 'summon', tickets: 'summon', shards: 'forge', keys: 'dungeons', grimoire: 'companion', ascension: 'companion', mastery: 'companion', fragments: 'talents' };
export const resourceScreenOpen = (st, key) => !RESOURCE_SYSTEM[key] || isUnlocked(st, RESOURCE_SYSTEM[key])
  || (RESOURCE_SYSTEM[key] === 'summon' && menusGated(st) && menuOpen(st, 'summon')); // v10.19 (6.3) : l'Invocation s'ouvre à l'étape 7
// v10.33 (A.2) : et la bulle attend que le joueur ait ouvert cet écran une première fois (state.ui.seenTabs) : plus en plein combat.
export const RESOURCE_TABS = { gems: ['summon'], tickets: ['summon'], shards: ['forge'], keys: ['dungeons'], grimoire: ['companions', 'camp'], ascension: ['companions', 'camp'], mastery: ['companions', 'camp'], fragments: ['tree'] };
export const resourceScreenSeen = (st, key) => !RESOURCE_TABS[key] || RESOURCE_TABS[key].some((t) => (st?.ui?.seenTabs ?? []).includes(t));
// v10.20 (7.4) : « Nouveau : Gemmes » arrivait à 36 s de jeu : elle attend le premier boss vaincu.
export const resourceBubbleReady = (st, key) => key !== 'gems' || (st?.records?.bossesDefeated ?? 0) >= 1;
// Première fois qu'une ressource arrive (hors or, montré par le prologue) : une bulle, une seule fois par ressource.
export function firstResourceBubble(ui, st) {
  if (!st?.ui || typeof document === 'undefined' || document.querySelector('.res-bubble, .howto-card, .learn-card, #prologue, .best-card, #tuto-layer .tuto-bubble')) return; // v10.2 (4.2) ; v10.11 (7) : jamais avec une bulle de tutoriel
  if (!firstWaveDone(st)) return; // v10.19 (6.4) : « Nouveau : Gemmes » attend la fin de la 1re vague
  if (learnBusy(ui)) return; // v10.33 (C.2) : ni sur un panneau / coffre ouvert (PC), ni avec une autre carte
  if (!learnSlotFree(ui, st)) return; // v10.33 (A.2) : 1 par tranche de 2 étapes, 1 minute d'écart
  const seen = (st.ui.seenRes ??= []);
  for (const key of Object.keys(RESOURCES)) {
    if (key === 'gold' || seen.includes(key) || !(resourceAmount(st, key) > 0) || !resourceScreenOpen(st, key) || !resourceBubbleReady(st, key)) continue; // v10.4 : en attente tant que l'écran est fermé
    if (!resourceScreenSeen(st, key) && !st.unlocks?.legacy && (st.records?.bossesDefeated ?? 0) <= 30) continue; // v10.33 (A.2) : attend la 1re ouverture de l'écran
    seen.push(key);
    if (st.unlocks?.legacy || (st.records?.bossesDefeated ?? 0) > 30) continue; // partie avancée : déjà connu
    claimLearnSlot(ui, st);
    document.getElementById?.('hunt-banner')?.classList.add('hidden'); // v10.41 (5) : une seule bulle à la fois ; le bandeau d'entraînement revient après
    const r = RESOURCES[key];
    const el = document.createElement('div');
    el.className = 'res-bubble'; el.dataset.gloss = key;
    el.innerHTML = `<b>Nouveau : ${escapeHtml(r.name)}</b><span>${escapeHtml(r.use)}</span><small>Touche pour en savoir plus</small>`;
    el.addEventListener('click', () => { el.remove(); ui.glossCard?.(key); });
    (ui.$('stage-area') ?? document.body).appendChild(el);
    setTimeout(() => el.remove(), 8000);
    // v10.33.0 (D.1) : PC, un panneau s'ouvre (Invocation…) pendant la bulle : elle s'en va, pas de carte sur l'écran ouvert.
    const t0 = Date.now(), watch = setInterval(() => {
      if (!el.isConnected || Date.now() - t0 > 8000) return clearInterval(watch);
      if (resBubbleHidden(ui)) { el.remove(); clearInterval(watch); }
    }, 250);
    return;
  }
}

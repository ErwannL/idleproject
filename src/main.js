import './ui/dom-calm.js'; // v10.48 (n° 10) : en premier : écritures DOM sans effet ignorées (voir le fichier)
import { firstResourceBubble, maybeLearnCard, showHowTo } from './ui/learn.js'; // v10.1
import { claimChronicle, claimHerald } from './core/chronicles.js';
import { sendMetrics } from './core/metrics.js';
// Point d'entrée : charge la partie, applique les gains hors ligne, puis fait tourner
// la simulation (minuterie, continue même fenêtre réduite) et le rendu (requestAnimationFrame,
// suspendu automatiquement quand la fenêtre est masquée).
import { stagesPerCycle, zoneIndexForStage } from './core/combat.js'; // v9.8 (A)
import { setLoadoutSlot, toggleLoadout } from './core/skills.js'; // v9.7.1 (lot 6)
import { activeBonds } from './data/bonds.js'; // v9.7.1 (lot 6)
import { updateStars, worldStars } from './core/world-stars.js'; // v9.7.1 (lot 4)
import { worldMoments } from './ui/announce-queue.js'; // v10.18 (4.5)
import { finishRevenge, startRevenge } from './core/revenge.js'; // v9.7.1 (lot 4)
import { advanceUnlocks } from './core/unlock-quests.js'; // v9.7.1 (lot 3)
import { playerCast, playerGuard, playerUltimate, playerWeakSpot } from './core/combat.js'; // v9.7.1 (lot 2)
import { grantBlessing } from './core/blessing.js';
import { wheelShown } from './core/elements.js';
import { quickHunt } from './core/quick-hunt.js'; // v9.8 (H3)
import { winDuel } from './core/ranks.js'; // v9.8 (H6)
import { finishTitan, startTitan } from './core/titan.js'; // v9.8 (H7)
import { offerBoons, pickBoon } from './core/boons.js'; // v9.9 (K7)
import { encounterView, resolveEncounter, roadDue, rollEncounter } from './core/road.js'; // v9.9 (K8)
import { setupNotifications } from './ui/notifications.js'; // v9.8 (H8)
import { claimFirstWeekAll, claimFirstWeekDay, claimPrize } from './core/first-week.js'; // v9.8 (H5)
import { spinWheel } from './core/wheel.js'; // v9.8 (H4)
import { claimDaybookChest, daybookTrack } from './core/daybook.js'; // v9.8 (H1) // v9.7.1 (prologue)
import { startCatchUp } from './core/boost.js';
import { claimSessionChest, newSessionGoals } from './core/session-goals.js';
import { BALANCE } from './data/balance.js';
import { BOSSES } from './data/enemies.js';
import { referenceKillGold } from './core/combat.js';
import { addGold } from './core/economy.js';
import { changeStage, createCombat, currentEncounter, cycleForStage, levelForStage, resetWave, resumeAdvance, stageLabel, step, tapHit } from './core/combat.js';
import { ZONES } from './data/zones.js';
import { playCinematic, playTransition, worldCinematic } from './ui/cinematic.js';
import { TOUR_VERSION, maybeStartTour, startTour } from './ui/onboarding.js';
import { activeSynergies, companionById, onExpedition, replaceCompanion, toggleCompanion, upgradeCompanion } from './core/companions.js';
import { claimContract } from './core/contracts.js';
import { claimAchievement, claimableAchievements } from './core/achievements.js';
import { claimAllMissions, claimLogin, claimMission, claimMissionBonus, claimTrackTier, mergeReward, refreshMissions, trackMissions } from './core/missions.js';
import { abandonDungeon, dungeonById, setDungeonPath, startDungeon, sweepDungeon, sweepDungeonN, sweepAll } from './core/dungeon.js';
import { chooseDoor, offerDoors, sweepAllPlan } from './core/dungeon-plus.js'; // v10.1 (P3)
import { DUNGEON_DIFFICULTIES } from './data/dungeons.js';
import { buyUpgradeBulk } from './core/economy.js';
import { buyFromMerchant, claimEvent, dismissEvent } from './core/events.js';
import { endTower, startTower } from './core/tower.js';
import { vigilAllowed as vigilRule } from './core/vigil.js';
import { finishGlobalBoss, globalBossLeft, runSurvival, startGlobalBoss } from './core/arena.js'; // v9.3.2
import { autoFormation, claimSeason, claimStarChest, playFloor, setFormation, sweepFloor } from './core/arena-cards.js'; // v10.1 (P4)
import { claimExpedition, expeditionType, relaunchExpeditions, sendAllExpeditions, startExpedition } from './core/expeditions.js';
import { endChallenge, startChallenge } from './core/challenge.js';
import { autoFuse, craftItem, fuseAll, fuseItems, fusionFailText, fusionKeep, reforgeItem, retypeItem, targetReroll, upgradeAllHero, upgradeAllHeroWhy, upgradeItem } from './core/forge.js';
import { applyServerSummon, normalizePool, summon } from './core/gacha.js';
import { applyWalletCorrection, deliverServerPurchases, serverEconomy, serverPaymentProvider, setServerEconomy } from './core/server-economy.js'; // v10.48 (lot 5)
import { setActiveHero } from './core/heroes.js';
import { addToInventory, betterItems, bulkRecycleCandidates, equipBest, GEAR_PROFILES, equipItem, isUpgrade, quickEquipHero, recycleItem, recycleMatching, recycleRules, sweepInventory, toggleLock, unequipItem } from './core/inventory.js';
import { bossDungeon, bossFirstStage, claimMastery, powerById, powerSlots, rerollPower, resolveReroll, setPowerActive } from './core/powers.js';
import { buyTalent, buyTalentMax, buyTalentPath, buyTalentsCheapest, performRebirth, respecTalents, suggestedTalent } from './core/rebirth.js';
import { buyTranscendPerk, buyTranscendPerkMax, performTranscend, stellarMultiplier } from './core/transcend.js';
import { buyPerk } from './core/prestige.js';
import { activateRush, rushById, upgradeRush , setRushSlot } from './core/rushes.js';
import { grantReward, rewardText } from './core/rewards.js';
import { distributeSkillPoints, learnSkill } from './core/skills.js';
import { generateItem, itemPower, makeItem, rarityById } from './core/loot.js';
import { RARITIES, SLOTS, STAT_LABELS } from './data/items.js';
import { applyOfflineRewards, computeOfflineRewards } from './core/offline.js';
import { Rng } from './core/rng.js';
import { SAVE_KEY, clearSave, encodeSaveCode, loadGame, parseImport, saveGame, writeImported } from './core/save.js';
import { startSession } from './core/times.js';
import { SAVE_VERSION, createNewState } from './core/state.js';
import { computeHeroStats, rebirthMultiplier } from './core/stats.js';
import { formatNumber } from './core/format.js';
import { claimBounty, setBountyZone } from './core/bounty.js';
import { claimables } from './core/claimables.js';
import { moveToStash, takeFromStash, wearSet } from './core/stash.js';
import { exposeAll, museumDuplicates, putInMuseum, takeFromMuseum } from './core/museum.js';
import { createJournal, journalSummary, noteDrop, noteFused, noteRecycled } from './core/journal.js';
import { SceneRenderer } from './render/scene.js';
import { windowKey } from './render/frame-hold.js'; // v10.17 (A)
import { UI } from './ui/ui.js';
import { hasPref, setPref, pref as devicePref } from './ui/prefs.js';
import { createQualityGovernor, fixedLevel, sceneQualityNow } from './render/scene-quality.js'; // v10.44 : qualité automatique de la scène
import { animateMenus } from './ui/animator.js';
import { bandHeight } from './ui/page.js'; // v10.43 : zone de la bande du téléphone (scène voilée)
import { createGameAudio } from './audio/game-audio.js';
import { flyTo } from './ui/ui-vfx.js'; // v9.3.9
import { bestTeam, teamAdvice, tickTeamAdvice } from './core/team-advisor.js'; // v9.5.0
import { simSpeed, unlockedSpeeds } from './core/cheats.js';
import { applyLoadout, bindContext, boundLoadout, renameLoadout, saveLoadout } from './core/loadouts.js';
import { claimEncyclopedia, claimSection } from './core/encyclopedia.js';
import { activeClass, canEquip, setHeroClass, weaponClass } from './core/classes.js';
import { setLang, startAutoTranslate } from './i18n/i18n.js';
import { initMarquee } from './ui/marquee.js'; // v10.17 (C)
import { CloudError, createCloudClient, syncOnce } from './core/cloud-save.js';
import { CLOUD_BASE } from './core/cloud-config.js';
import { setTestShift, startLive } from './core/live.js'; // v9.3.0 : live-ops ; v10.24.3 : calendrier de test
import { BUILD } from './core/build-info.js';
import { startDemoBanner } from './data/banners.js';
import { claimReleaseGift, endWorldRun, startWorldRun } from './core/banner.js';
import { GAME_VERSION } from './version.js';
import { setupPerfHud } from './ui/perf-hud.js'; // v10.34 : compteur perf caché (?perf=1)
import { applyTheme, themeById } from './ui/themes.js';
// v9.2.8 : économie (bannières, boutique sans paiement réel, cosmétiques, événements).
import { toggleWishlist, useSsrFragment } from './core/gacha.js';
import { deliver, offerById, purchase, setPaymentProvider } from './core/store.js';
import { ownsTheme, unequipSkin, wornTheme } from './core/cosmetics.js';
import { buyLights, claimLightsAll, claimLightsStep } from './core/lights.js'; // v10.6 (partie 3)
import { claimBounty106, foldBounty, refuseBounty } from './core/herald-bounty.js'; // v10.6 (partie 2)
import { BLACK_MARKET_SHARDS, ascendItems, buyBlackMarket, canAscend, canEngrave, engraveItem } from './core/bastion-ages.js'; // v10.8
import { buyEventItem, claimEventGoal, fightStage, finishWorldBoss, startWorldBoss, worldBossStatus } from './core/ancients.js';
import { claimSurvivalWave, startSurvival, survivalFight, survivalPick, survivalQuit } from './core/event-survival.js'; // v10.23 lot C-3
import { riftFight, riftPick, riftQuit, startRift } from './core/fest.js'; // v10.14 : la Brèche (mode de la grande fête)
import { claimTowerFloor as eventTowerClaim, claimWeek2, startTower as startEventTower, towerFight as eventTowerFight, towerQuit as eventTowerQuit } from './core/event-tower.js'; // v10.23 lot D-1 : Tour des Épreuves, Semaine 2
import { auroraChain, auroraRegionBossFinish, auroraRegionBossStart, auroraRec, claimAuroraGift, claimAuroraPass, unlockAuroraPremium } from './core/aurora-fest.js';
import { auroraPeriod, auroraxReport, auroraxStatus, finishAurorax, startAurorax } from './core/aurora-boss.js'; // v10.22 : classement d'Aurorax
import { festEarn } from './core/fest.js';
import { FEST_RULES } from './data/fest.js';
import { grandBoss } from './data/grand-bosses.js'; // v10.22 : Festival des Aurores
// v10.23 lot C-1 : Expédition (coffres d'étoiles), reliques temporaires, défis de l'événement
import { claimStarChest as claimExpChest, setFreeHeroGranter } from './core/event-expedition.js';
import { grantFreeHeroCopy } from './core/event-heroes.js'; // v10.23 lot C-4 : héros gratuit aux étapes 10/20/30
setFreeHeroGranter(grantFreeHeroCopy);
import { equipRelic, upgradeRelic } from './core/event-relics.js';
import { startEventChallenge } from './core/event-challenges.js';
import { buyFest, claimFestAll, claimFestMission, claimFestStep, claimFestSteps, claimEventRewardsAll, festBossStatus, festFight, finishFestBoss, settleFests, startFestBoss } from './core/fest.js'; // v10.14 : Fêtes du mois
import { claimBossTier } from './core/event-boss.js'; // v10.23 lot C-2 : World Boss du mois
import { legacyMessage, settleLegacyEvents } from './core/migrations-v1023.js'; // v10.23 (B3) : fin de l'ancien calendrier 9.2.9
import { bossHpForDay } from './core/world-boss.js'; // v9.2.9 : World Boss en vrai combat
import { bossesForStage, enemyStats, isBossStage, stageInZone } from './core/combat.js';
import { BUILT_IN_TOKEN } from './core/update-token.js';
import { RELEASES_PAGE, fetchJsonWith, runUpdateCheck, updateMessage } from './core/update.js';
import { playsOnSite } from './ui/panels/options.js';
import { skillKillGold, upgradeCompanionSkill } from './core/companions.js'; // v9.3.3
import { equipBestAllGear, equipBestGear, equipGear, recycleGear, unequipGear, unitGear, upgradeAllGear, upgradeAllGearWhy, upgradeGear } from './core/companion-gear.js'; // v9.3.3
import { bestOpenUpgrade, weakUpgrade, companionToLevel, companionToPlace } from './core/guide.js';
import { bossTipText, retryHidden } from './core/boss-tip.js'; // v10.42 (B-5)
import { newWorldSince, recapNeedsModal } from './core/reward-toasts.js'; // v10.42 (B-7)
import { PROLOGUE_HINT, playPrologue } from './ui/prologue.js'; // v9.3.7
import { recycleUseless } from './core/inventory.js'; // v9.3.4
import { sortLootBag } from './core/inventory.js'; // v9.7.1 : sac de butin
// v10.3 (partie 10) : le Bastion.
import { ackBastionNews, assignWorker, bastionSealShown, bastionTick, buildingDef, canBuild, canOrder, canResearch, collectOrder, collectStock, orderLabel, placeOrder,
  autoAssignWorkers, removeWorker, workerBonus, researchDef, autoReplaceOn, bestFreeWorker, setAutoReplace, startBuild, startResearch, takeNotices, trade, workerNoticeText } from './core/bastion.js';
import { maybeBastionCard } from './ui/bastion-cards.js';
import { collectAway, kickoffBastion, markTip, noteAway, placedLine } from './core/bastion-start.js'; // v10.4 (6)
import { maybeBastionAway } from './ui/bastion-away.js'; // v10.4 (6)
import { combatColumn } from './ui/pc-layout.js'; // v10.18 (partie 5.5)

const SIM_INTERVAL_MS = 100;
// v9.1.0 : codes de triche chargés seulement dans la version dev (fichier absent de la version publique).
let cheatCodes = null;

let storageMissing = false;
function storage() {
  try {
    const s = window.localStorage;
    s.setItem('idle-rpg.probe', '1');
    s.removeItem('idle-rpg.probe');
    return s;
  } catch {
    // Stockage indisponible : la partie fonctionne mais n'est pas conservée (v9.1.0 : le joueur est prévenu).
    storageMissing = true;
    const map = new Map();
    return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
  }
}

// v9.1.3 (doc4 partie B) : version dev seulement — `?banniere=demo` (et `&jour=N`) active le perso de démonstration
// (BANNER_RULES.enabled reste faux dans les données : rien ne change pour les joueurs).
if (BUILD.name === 'dev') {
  const q = new URLSearchParams(location.search);
  if (q.get('banniere') === 'demo') startDemoBanner(Date.now(), Number(q.get('jour') ?? 1));
}
const store = storage();
const loaded = loadGame(store, BALANCE, Date.now());
let state = loaded.state;
const recapSeen = { zone: zoneIndexForStage(state.maxStage) }; // v10.42 (B-7) : monde vu au dernier récapitulatif de récompenses
startSession(state);
let world = createCombat(state);
const rng = new Rng((state.rngSeed ^ Date.now()) >>> 0);

const canvas = document.getElementById('scene');
const renderer = new SceneRenderer(canvas);
renderer.mainScene = true; // v10.29.0 (C) : scène principale : combat plus grand sur téléphone (render/scene.js)
const stageArea = document.getElementById('stage-area');
// v9.7.1 (lot 2) : point faible — cible lumineuse posée sur le sprite du boss (coordonnées de la scène → page).
const weakEl = document.getElementById('weak-spot');
function placeWeakSpot() {
  const ws = world.weakSpot;
  const fx = ws && renderer.enemyFx.get(ws.enemyId);
  if (!weakEl) return;
  if (!fx?.sw) { weakEl.classList.add('hidden'); return; }
  const c = canvas.getBoundingClientRect(), a = stageArea.getBoundingClientRect();
  const k = c.width / renderer.width;
  weakEl.style.left = `${c.left - a.left + (fx.sx + fx.sw * ws.u) * k}px`;
  weakEl.style.top = `${c.top - a.top + (fx.sy + fx.sh * ws.v) * k}px`;
  weakEl.classList.remove('hidden');
}
// v9.7.1 : marge au-dessus du héros = hauteur des boutons posés en haut de la scène (carte, compétences).
SceneRenderer.sizePref = state.ui.charSize ?? 'auto'; // v9.7.1
SceneRenderer.skillNames = state.ui.skillNames !== false; // v9.7.1 (lot A)
function resizeScene() {
  const top = stageArea.getBoundingClientRect().top;
  let hud = 0;
  for (const id of ['zone-card']) { // v10.0 (1) : la barre de compétences est sous le sol, dans la colonne
    const el = document.getElementById(id);
    if (el && el.offsetParent && !el.classList.contains('hidden')) hud = Math.max(hud, el.getBoundingClientRect().bottom - top);
  }
  renderer.hudPx = Math.min(hud, stageArea.clientHeight * 0.4);
  if (!renderer.liftShrinking) renderer.liftCap = null; // v10.0 (1) : recalculée par la colonne du bas
  // v10.17 (A) : une fenêtre ouverte (onglet, feuille, page) ne change que la place de la scène : le zoom et le cadrage
  // restent ceux du combat seul. Ils ne sont recalculés que si la fenêtre du navigateur change de taille (ou la taille des
  // personnages), ou quand aucune fenêtre n'est ouverte.
  const key = windowKey(innerWidth, innerHeight, window.devicePixelRatio || 1, SceneRenderer.sizePref);
  const app = document.getElementById('app');
  const open = Boolean(app?.classList.contains('panel-open'));
  // Téléphone : une page couvre le combat (la mini-scène du haut a sa propre toile) : la scène cachée ne bouge pas du tout.
  // v10.25 (A1) : PC aussi — une page couvre le combat (la vignette recopie la scène) : la largeur logique de la scène ne
  // change ni à l'ouverture ni à la fermeture de la page, donc plus de glissade d'environ 1 s du héros à la fermeture.
  if (open && (app.classList.contains('page-narrow') || app.classList.contains('page-ui')) && renderer.frameKey === key) return;
  renderer.holdFrame = open && renderer.frameKey === key;
  renderer.resize(stageArea.clientWidth, stageArea.clientHeight);
  if (!renderer.holdFrame) renderer.frameKey = key;
  if (!open) syncCombatColumn();
  if (!renderer.liftShrinking) setTimeout(() => window.__layoutColumn?.(), 0);
}
// v10.17 (A) : PC — la colonne de combat (à gauche) garde une largeur fixe pour tous les onglets : le héros et le point de
// rencontre y restent à leur place ; la fenêtre ouverte prend le reste à droite (style : src/ui/fenetres1017.css).
function syncCombatColumn() {
  const app = document.getElementById('app');
  if (!app || !renderer.scale) return;
  const meet = renderer.meetPx ?? 0; // héros + premier ennemi, en px d'écran (scene.js resize)
  const col = combatColumn(app.clientWidth, meet); // v10.18 (5.5) : fenêtre d'au moins max(480 px, 30 %)
  app.style.setProperty('--combat-col', `${col}px`);
}
new ResizeObserver(resizeScene).observe(stageArea);
resizeScene();

let lastSave = Date.now();
// v9.1.0 : écriture bloquée quand la sauvegarde vient d'une version plus récente (rien n'est écrasé) ou pendant
// un rechargement (réinitialisation, import : la partie en mémoire ne doit plus être écrite).
let saveBlocked = loaded.source === 'newer';
let saveFailedAt = 0;
function save() {
  lastSave = Date.now();
  if (saveBlocked) return false;
  const ok = saveGame(state, store, Date.now());
  if (!ok && Date.now() - saveFailedAt > 60000) {
    saveFailedAt = Date.now();
    setTimeout(() => ui.toast('⚠ Sauvegarde impossible (stockage plein ou bloqué) : exportez votre partie (Paramètres → Général).', '#ff8a8a'), 0);
  }
  return ok;
}
function reloadPage() {
  saveBlocked = true;
  location.reload();
}

function runOffline(fromMs, nowMs, journal = null) {
  // v10.37 : les missions passent au jour du retour AVANT les gains hors ligne. Avant, au lancement du jeu le lendemain,
  // les monstres et objets de la nuit comptaient pour les missions de la veille, effacées une seconde plus tard.
  refreshMissions(state, nowMs);
  const rewards = computeOfflineRewards(state, fromMs, nowMs, rng);
  const summary = applyOfflineRewards(state, rewards);
  if (rewards.clockSuspicious || rewards.elapsedSeconds >= BALANCE.offline.minSecondsForSummary) {
    ui.showOffline(summary, journal ? journalSummary(journal, state, nowMs) : null);
  } else if (journal) {
    ui.showJournal(journalSummary(journal, state, nowMs), 'away');
  }
  world = createCombat(state);
  save();
  ui.invalidate();
}

// Synergies (v8.1) : une synergie qui s'active est annoncée (bannière + message à sa couleur de rôle).
let knownSynergies = null;
function announceSynergies() {
  const ids = activeSynergies(state).map((s) => s.id);
  if (knownSynergies) {
    for (const syn of activeSynergies(state).filter((s) => !knownSynergies.includes(s.id))) {
      ui.banner(`Synergie : ${syn.name} !`, 'win');
      ui.toast(`${syn.name} — ${syn.text}`, '#ffe680');
      sound.play('claim', { volume: 0.8 });
    }
  }
  knownSynergies = ids;
}

// Toute action réussie est sauvegardée immédiatement et rafraîchit le panneau.
// v10.8 (5) : nœud clé « Caravane » — chaque expédition rapporte un objet Épique ou mieux, au niveau de l'étape record.
function caravanItem(given) {
  if (!given?.caravanItem) return;
  delete given.caravanItem;
  const best = Math.max(state.maxStage, state.records?.bestStage ?? 1);
  const it = generateItem(state, new Rng(Date.now() % 2 ** 31), { level: levelForStage(best), minRarity: 'epic' });
  addToInventory(state, it);
}
// v10.13 : photo des effets d'un objet avant une relance (pour « Revenir »).
const findStateItem = (id) => [...state.inventory, ...Object.values(state.equipment), ...(state.stash ?? [])].find((i) => i?.id === id);
function itemSnap(id) {
  const it = findStateItem(id);
  return it ? JSON.parse(JSON.stringify({ affixes: it.affixes ?? [], stats: it.stats ?? {}, boosts: it.boosts ?? {}, upgrades: it.upgrades ?? 0, level: it.level })) : null;
}
function done(ok, message = null, color = null) {
  if (!ok) return false;
  announceSynergies();
  if (message) {
    ui.toast(message, color);
    sound.play('claim', { volume: 0.7 });
  }
  save();
  ui.invalidate();
  return true;
}

let speed100Confirmed = false;
const TOKEN_KEY = 'idle-rpg.github-token';
// Jeton du joueur (Paramètres) en priorité, sinon celui intégré à l'installateur (secret de compilation).
function githubToken() {
  const ok = (t) => /^[A-Za-z0-9_]{20,255}$/.test(t ?? '');
  let own = '';
  try { own = localStorage.getItem(TOKEN_KEY) ?? ''; } catch { /* stockage indisponible */ }
  return ok(own) ? own : ok(BUILT_IN_TOKEN) ? BUILT_IN_TOKEN : '';
}

const actions = {
  // v10.3 (partie 10) : le Bastion — une seule entrée pour toutes ses actions (ui/panels/camp.js : bastionAction).
  bastion(op, x = null, y = null) {
    const now = Date.now();
    const refuse = (reason) => { ui.toast(reason, '#ff8a8a'); return false; };
    switch (op) {
      case 'seen': { // écran du Bastion ouvert : tout est dit ; v10.4 (6) : à la première ouverture, le Bastion se lance
        ackBastionNews(state, null, now);
        const k = kickoffBastion(state, now);
        if (k) { ui.view.bastionKick = k; ui.view.bastionView = 'map'; if ((ui.root?.clientWidth ?? 0) > 600) ui.view.bastionSel = k.build?.building ?? k.placed[0].building; ui.toast(k.placed.map(placedLine).join(' · '), '#7fe0a0'); sound.play('claim', { volume: 0.7 }); }
        break;
      }
      case 'tip': markTip(state, x); break; // v10.4 (6) : bulle d'un bâtiment lue (une seule fois)
      case 'away-claim': { // v10.4 (6) : « Tout récupérer » (écran « Pendant ton absence »)
        const r = collectAway(state, now);
        ui.closeModal();
        const got = Object.entries(r.resources).map(([k2, n]) => `+${formatNumber(n)} ${k2 === 'shards' ? 'éclats' : 'grimoires'}`);
        if (got.length) ui.toast(got.join(' · '), '#7fe0a0');
        break;
      }
      case 'book': ackBastionNews(state, 'book', now); break; // ligne du Carnet lue
      case 'shown': bastionSealShown(state, now); break; // consigne du Sceau montrée (une fois par retour)
      case 'autoplace': { // v10.11 (3) : « Poser au mieux »
        const placed = autoAssignWorkers(state, now);
        if (!placed.length) return refuse('Aucune place libre ou aucun compagnon libre.');
        ui.view.bastionKick = { placed: placed.map((p) => ({ companionId: p.companionId, building: p.building, pct: workerBonus(state, p.companionId, p.building).totalPct })), build: null };
        sound.play('claim', { volume: 0.6 });
        return done(true, `${placed.length} ouvrier${placed.length > 1 ? 's' : ''} au travail`, '#7fe0a0');
      }
      case 'replace': { // v10.19 (1) : le meilleur ouvrier libre prend la place de celui qui est parti
        const best = bestFreeWorker(state, x);
        if (!best) return refuse('Aucun compagnon libre.');
        const why = assignWorker(state, x, best.id, now);
        if (!why) sound.play('claim', { volume: 0.5 });
        return why ? refuse(why) : done(true, `${best.name} au travail : ${buildingDef(x)?.name ?? ''}`, '#7fe0a0');
      }
      case 'autoreplace': { // v10.19 (1) : option « Remplacer automatiquement si un ouvrier part »
        setAutoReplace(state, !autoReplaceOn(state));
        return done(true, autoReplaceOn(state) ? 'Remplacement automatique activé' : 'Remplacement automatique désactivé', '#9fe6ff');
      }
      case 'worker': {
        if (!y) return done(removeWorker(state, x, now), 'Ouvrier retiré : le bâtiment est à l\'arrêt', '#ffb36b');
        const why = assignWorker(state, x, y, now);
        if (!why) sound.play('claim', { volume: 0.5 }); // v10.11 (3.5) : un petit son quand l'ouvrier prend son poste
        return why ? refuse(why) : done(true, `${companionById(y)?.name ?? 'Ouvrier'} au travail : ${buildingDef(x)?.name ?? ''}`, '#7fe0a0');
      }
      case 'build': { const c = canBuild(state, x); return c.ok ? done(startBuild(state, x, now), `Chantier lancé : ${buildingDef(x).name}`, '#ffd24a') : refuse(c.reason); }
      case 'research': { const c = canResearch(state, x); return c.ok ? done(startResearch(state, x, now), `Recherche lancée : ${researchDef(x).name}`, '#9fe6ff') : refuse(c.reason); }
      case 'order': { const c = canOrder(state, x, y); if (!c.ok) return refuse(c.reason); const o = placeOrder(state, x, y, now); return done(Boolean(o), o ? `Commande passée : ${orderLabel(o)}` : null, '#ffd24a'); }
      case 'collect': { const g = collectStock(state, x, now); return done(Boolean(g), g ? `+${formatNumber(g.amount)} ${g.resource === 'shards' ? 'éclats' : 'grimoires'}` : null, '#7fe0a0'); }
      case 'collect-order': { const r = collectOrder(state, x, now); if (!r) return refuse('Le coffre de butin est plein : trie-le d\'abord.'); return done(true, `Livré dans le coffre de butin : ${r.item.name}`, '#7fe0a0'); }
      case 'trade': { const o = trade(state, x, now); return o ? done(true, 'Échange fait', '#7fe0a0') : refuse('Échange impossible (matériaux ou échanges du jour épuisés).'); }
      // v10.8 : ateliers des Âges (gravure, Ascension, Marché noir).
      case 'engrave': { const c = canEngrave(state, x); if (!c.ok) return refuse(c.reason); const a = engraveItem(state, x, new Rng(now % 2 ** 31)); return done(Boolean(a), a ? 'Effet gravé' : null, '#c8a6ff'); }
      case 'ascend': { const c = canAscend(state, x); if (!c.ok) return refuse(c.reason); const it = ascendItems(state, x, new Rng(now % 2 ** 31)); return done(Boolean(it), it ? `Objet Ascendant forgé : ${it.name}` : null, '#fff4c2'); }
      case 'black-market': { const it = buyBlackMarket(state, x, new Rng(now % 2 ** 31), now); return it ? done(true, `Marché noir : ${it.name} (Mythique)`, '#ff4d4d') : refuse(`Il faut ${BLACK_MARKET_SHARDS} éclats (un objet par semaine)`); }
      default: break;
    }
    save();
    ui.invalidate();
    return true;
  },
  learnSkill(id) { done(learnSkill(state, id)); },
  setSkillAuto(value) { state.skillAuto = value; done(true); },
  setHero(id) { done(setActiveHero(state, id), 'Nouveau héros actif'); },
  setHeroClass(id) {
    const r = setHeroClass(state, id, itemPower);
    if (!r) return;
    const c = activeClass(state);
    done(true, r.reforged ? `${c.name} : arme reforgée en ${r.reforged.name}` : r.swapped ? `${c.name} : ${r.swapped.name} équipée` : `Classe : ${c.name}`, c.color);
  },
  toggleCompanion(id) {
    if (!toggleCompanion(state, id)) ui.toast(onExpedition(state, id) ? 'Ce compagnon est en expédition.' : `Deux compagnons au maximum : retire-en un d'abord.`);
    else done(true);
  },
  saveLoadout(i) { done(saveLoadout(state, i), `Build « ${state.loadouts[i].name} » enregistré`); },
  applyLoadout(i) {
    const r = applyLoadout(state, i, BALANCE, itemPower);
    if (!r) { ui.toast('Ce build est vide : équipez-vous puis « Enregistrer ».'); return; }
    const notes = [r.missing ? `${r.missing} objet${r.missing > 1 ? 's' : ''} introuvable${r.missing > 1 ? 's' : ''}` : '',
      r.refused ? `${r.refused} arme${r.refused > 1 ? 's' : ''} d'une autre classe` : ''].filter(Boolean).join(', ');
    done(true, `Build « ${state.loadouts[i].name} » équipé${notes ? ` (${notes})` : ''}`, notes ? '#ffb36b' : null);
  },
  renameLoadout(i, name) {
    if (!renameLoadout(state, i, name)) { ui.toast('Nom vide.'); return; }
    done(true, `Build renommé : ${state.loadouts[i].name}`);
  },
  claimEncyclopedia() {
    const given = claimEncyclopedia(state);
    done(Boolean(given), given ? `Collections : ${rewardText(given)}` : null, '#f2d083');
  },
  claimCollection(id) {
    const given = claimSection(state, id); // v9.1.3 : palier de section de l'encyclopédie (ancien Codex)
    done(Boolean(given), given ? `Collection : ${rewardText(given)}` : null, '#f2d083');
  },
  replaceCompanion(newId, oldId) {
    ui.view.replaceFor = null;
    done(replaceCompanion(state, newId, oldId), 'Équipe modifiée');
  },
  upgradeCompanion(id) { done(upgradeCompanion(state, id)); },
  summon(count, currency, pool = 'ally') {
    // v10.48 (lot 5, n° 2) : compte en ligne et serveur en autorité → tirage fait par le serveur (sauvegarde envoyée d'abord,
    // pour qu'il connaisse les gemmes gagnées depuis). Hors ligne : refusé, jamais de tirage payant sans le serveur.
    if (serverEconomy.authority && cloud.isLoggedIn?.() && !cloud.isGuest?.()) return this.summonOnline(count, currency, pool);
    // v9.1.3 : l'onglet Apparences passait 'hero' et recevait des compagnons (seuls 'pet' et 'ally' étaient reconnus).
    return this.summonDone(summon(state, rng, count, currency, BALANCE, normalizePool(pool)));
  },
  async summonOnline(count, currency, pool) {
    if (this.summonBusy) return null;
    this.summonBusy = true;
    try {
      await cloudSync(false).catch(() => {});
      const res = await cloud.summon({ pool: normalizePool(pool), count: Number(count) === 10 ? 10 : 1, currency, wishlist: state.summon?.wishlist ?? [] });
      return this.summonDone(applyServerSummon(state, res));
    } catch (err) {
      const offline = !(err instanceof CloudError) || err.status === 0;
      ui.toast(offline ? 'Connexion nécessaire pour invoquer (compte en ligne)' : err.status === 402 ? 'Pas assez de gemmes ou de tickets' : err.message, '#ff8a8a');
      return null;
    } finally { this.summonBusy = false; }
  },
  summonDone(results) {
    if (!results) return null;
    state.records.summons += results.length;
    const best = ['legendary', 'epic', 'rare', 'common'].find((r) => results.some((u) => u.rarity === r));
    sound.play('summon', { rarity: best });
    // v9.3.8 (4) : premier Légendaire fêté en plein écran.
    const leg = results.find((u) => u.rarity === 'legendary' && u.isNew);
    if (leg) ui.celebrate?.('first-legendary', 'Premier Légendaire !', companionById(leg.id)?.name ?? '');
    // v9.3.5 (7c) : un compagnon obtenu va dans une place libre de l'équipe (le joueur peut le changer ensuite).
    for (let i = 0; i < 3; i++) {
      const c = companionToPlace(state);
      if (!c || !toggleCompanion(state, c.id)) break;
      ui.toast(`${c.name} rejoint ton équipe`, '#7fe0a0');
    }
    done(true);
    return results;
  },
  craft(slot, tier = 'rare') {
    const item = craftItem(state, slot, rng, BALANCE, tier);
    if (item) { ui.view.selectedItemId = item.id; ui.view.forgeFx = `craft r-${item.rarity}`; setTimeout(() => { ui.view.forgeFx = null; ui.invalidate(); }, 1100); } // v9.3.4 : animation de forge
    done(Boolean(item), item ? `Forgé : ${item.name}` : null);
  },
  // v10.13 (§ 3) : après un changement d'effet, l'écran montre « Avant / Après » : « Garder » ou « Revenir » (l'ancien effet revient, les éclats
  // dépensés ne sont pas rendus). Photo de l'objet gardée seulement dans l'affichage (ui.view.rfPrev), jamais dans la sauvegarde.
  reforge(id) { const snap = itemSnap(id); const ok = reforgeItem(state, id, rng); if (ok && ui.view) ui.view.rfPrev = { id, snap }; done(ok, 'Effets spéciaux relancés'); },
  targetReroll(id, type) { const snap = itemSnap(id); const ok = targetReroll(state, id, type, rng); if (ok && ui.view) ui.view.rfPrev = { id, snap }; done(ok, 'Effet relancé'); }, // v9.1.3 (doc3 lot 3), hors REPEATABLE
  reforgeRevert(id) {
    const prev = ui.view.rfPrev;
    const item = findStateItem(id);
    ui.view.rfPrev = null;
    if (!item || prev?.id !== id || prev.snap.upgrades !== item.upgrades || prev.snap.level !== item.level) { ui.invalidate(); return; }
    item.affixes = prev.snap.affixes; item.stats = prev.snap.stats; item.boosts = prev.snap.boosts;
    done(true, 'Ancien effet remis');
  },
  retypeItem(id) { done(retypeItem(state, id, rng), 'Type changé'); }, // v10.13 : Reforger › Changer le type
  upgradeItem(id) {
    const stat = upgradeItem(state, id, rng);
    if (stat) sound.play('upgrade');
    const label = stat === 'main' || stat?.startsWith('affix:') ? 'effet spécial' : STAT_LABELS[stat];
    if (!stat) ui.toast('Renforcement impossible (or ou éclats insuffisants, ou maximum atteint).', '#ff8a8a');
    done(Boolean(stat), stat ? `Renforcé : ${label} +${BALANCE.forge.upgradeBoostPct} %` : null, '#7fe08f');
  },
  // v10.12 (téléphone, Équipement › Améliorer) : « Tout améliorer » enchaîne le renforcement existant, le meilleur gain par
  // éclat d'abord, tant qu'on peut payer (au plus 60 renforts d'un appui). Mêmes règles et mêmes coûts qu'un appui sur « Améliorer ».
  upgradeAll(who) {
    const hero = !who || who === 'hero';
    const r = hero ? upgradeAllHero(state, rng) : upgradeAllGear(state, who, skillKillGold(state));
    if (!r.n) { ui.toast(`${(hero ? upgradeAllHeroWhy(state) : upgradeAllGearWhy(state, who, skillKillGold(state))) ?? 'Rien à renforcer'}.`, '#ff8a8a'); return done(false); }
    sound.play('upgrade');
    const power = hero && r.after > r.before ? ` · Puissance ${formatNumber(r.before)} → ${formatNumber(r.after)}` : '';
    const spent = [r.gold > 0 ? `${formatNumber(r.gold)} or` : '', r.shards > 0 ? `${formatNumber(r.shards)} éclats` : ''].filter(Boolean).join(' + ');
    const text = `${r.n} renforcement${r.n > 1 ? 's' : ''}${power}${spent ? ` (−${spent})` : ''}`;
    // Le fil d'actualité est caché sur téléphone : le résultat reste aussi affiché sous le bouton (panels/equip-phone.js), 8 s.
    const stamp = ui.view.upAllMsg = { who: hero ? 'hero' : who, text };
    setTimeout(() => { if (ui.view.upAllMsg === stamp) { ui.view.upAllMsg = null; ui.invalidate(); } }, 8000);
    done(true, text, '#7fe08f');
  },
  // v9.1.3 (doc3 lot 2) : mise choisie (5 = sûr ; 3 ou 4 en Épique = tentative) ; `include` = objets protégés du
  // groupe inclus d'un appui. Les fusions à la main comptent pour la mission (pas la fusion auto).
  fuse(slot, rarity, stake = BALANCE.forge.fusionCount, include = false, inherit = 'auto') { // v9.1.3 (doc3 lot 5) : inherit
    const keep = fusionKeep(state, { include: include ? [`${slot}|${rarity}`] : [] });
    const r = fuseItems(state, slot, rarity, rng, BALANCE, keep, stake, inherit);
    if (!r) return done(false);
    trackMissions(state, 'upgrades', 1);
    if (!r.ok) {
      const text = fusionFailText(r, SLOTS[slot], BALANCE.forge.fusion[rarity].pityStep ?? 0);
      ui.toast(text, '#ff8a8a');
      ui.view.fuseMsg = text; // v9.1.3 (doc3 lot 2) : aussi dans l'écran de fusion (le fil est caché sur téléphone)
      save();
      ui.invalidate();
      return false;
    }
    sound.play('loot', { rarity: r.item.rarity });
    ui.view.selectedItemId = r.item.id;
    ui.view.fuseMsg = null;
    return done(true, `Fusion : ${r.item.name} (${rarityById(r.item.rarity).label})`, rarityById(r.item.rarity).color);
  },
  // « Fusionner tout » : mise de 5 à 100 % seulement, jamais un objet protégé (core/forge.js fuseAll).
  fuseAll() {
    const n = fuseAll(state, rng);
    if (n) { sound.play('loot', { rarity: 'epic' }); trackMissions(state, 'upgrades', n); }
    done(n > 0, n ? `${n} fusion${n > 1 ? 's' : ''} faite${n > 1 ? 's' : ''}` : null, '#c9a6ff');
  },
  claimMastery(bossId) {
    const given = claimMastery(state, bossId);
    done(Boolean(given), given ? `Maîtrise : ${rewardText(given)}` : null, '#f2d083');
  },
  // Réaffronter un boss : le chevalier va à son étape et y reste (mode farm) pour gagner des charges.
  rechallenge(bossId) {
    if (bossDungeon(bossId)) {
      ui.openTab('dungeons');
      return;
    }
    if (state.dungeon || state.tower || state.challenge) {
      ui.toast("Termine d'abord le donjon, la tour ou le défi.");
      return;
    }
    const stage = bossFirstStage(bossId);
    if (stage === null || stage > state.maxStage) {
      ui.toast(`Atteins d'abord l'étape ${stageLabel(stage ?? state.maxStage)}.`);
      return;
    }
    state.autoAdvance = false;
    state.farmBoss = bossId;
    changeStage(state, world, stage);
    done(true, `${BOSSES[bossId].name} : le héros l'affronte en boucle — bouton « Arrêter » sur la scène pour reprendre`);
  },
  // v9.0.4 : fin du combat en boucle lancé depuis le Codex : retour à l'étape max, avance auto.
  stopFarmBoss() {
    state.farmBoss = null;
    state.autoAdvance = true;
    changeStage(state, world, state.maxStage);
    done(true, 'Progression reprise');
  },
  enterDungeon(id, slot, path, difficulty, route = 'normal', nightmare = 0) {
    if (!startDungeon(state, id, slot, path, difficulty, route, nightmare)) return;
    resetWave(world);
    const d = dungeonById(id);
    placeTransition(`Donjon · ${DUNGEON_DIFFICULTIES[difficulty]?.label ?? ''}`, d.name, d.description, ZONES[d.zone]?.id);
    done(true, 'Tentative lancée');
  },
  // v9.8 (H5) : carnet des 7 premiers jours.
  firstWeekClaim(d) { const g = claimFirstWeekDay(state, d); if (g) ui.chestReveal?.(g); done(Boolean(g), null); },
  firstWeekAll() { const g = claimFirstWeekAll(state); if (g) ui.chestReveal?.(g); else ui.toast('Rien à récupérer pour l\'instant.', '#ffcf6a'); done(Boolean(g), null); },
  firstWeekPrize(id) { done(claimPrize(state, id), `${companionById(id)?.name ?? ''} te rejoint !`, '#ffd36a'); },
  // v9.9 (K8) : Rencontres de route.
  roadChoice(i) { const t = resolveEncounter(state, i, rng); if (t) { ui.toast(t, '#ffe27a'); save(); ui.invalidate(); } return t; },
  // v9.9 (K7) : bénédictions de donjon.
  offerBoons() { const o = offerBoons(state, rng); return o; },
  pickBoon(i) { const b = pickBoon(state, i); if (b) { save(); ui.invalidate(); } return b; },
  // v9.8 (H7) : Titan du jour.
  titanStart() { const s = startTitan(state); if (s) save(); return s; },
  titanFinish(setup, result) { const sum = finishTitan(state, setup, result); daybookTrack(state, 'titan', 1); save(); ui.invalidate(); return sum; },
  // v9.8 (H6) : rang gagné en duel.
  winRank() { const r = winDuel(state); save(); ui.invalidate(); sound.play('claim', { volume: 0.9 }); return r; },
  // v9.8 (I6) : équipement des compagnons — le meilleur d'un appui.
  gearTeam() { const n = equipBestAllGear(state); done(n > 0, n ? `${n} pièce${n > 1 ? 's' : ''} équipée${n > 1 ? 's' : ''} dans l'équipe` : null); },
  // v10.3 (8) : « Équipement rapide » (le meilleur objet de chaque place, pour le personnage affiché) et « Retirer ».
  quickEquip(who) {
    const n = who === 'hero' || !who ? quickEquipHero(state) : equipBestGear(state, who);
    done(n > 0, n ? `${n} objet${n > 1 ? 's' : ''} équipé${n > 1 ? 's' : ''}` : null, '#7fe0a0');
  },
  unequip(slot) { done(unequipItem(state, slot), 'Objet retiré : il est dans ton sac'); },
  gearBest(id) { const n = equipBestGear(state, id); done(n > 0, n ? `${n} pièce${n > 1 ? 's' : ''} équipée${n > 1 ? 's' : ''}` : null); },
  // v9.8 (H3) : Chasse rapide — 2 h de gains d'un coup, une fois par jour.
  quickHunt() {
    const r = quickHunt(state, rng);
    if (!r) return done(false);
    sound.play('claim', { volume: 0.8 });
    ui.showOffline(r);
    save(); ui.invalidate();
  },
  // v9.8 (H4) : Roue du jour (le résultat est animé par l'interface).
  spinWheel() {
    const r = spinWheel(state, rng);
    if (r) { save(); ui.invalidate(); }
    return r;
  },
  // v9.8 (H1) : coffre de fin de journée du Carnet.
  daybookChest() {
    const given = claimDaybookChest(state, (id) => ui.tabVisible?.[id] !== false);
    if (!given) return done(false);
    ui.chestReveal?.(given);
    done(true, 'Journée accomplie !', '#ffd36a');
  },
  // v9.8 (H2) : balayage d'un donjon déjà gagné (même récompense, une clé, aucun combat).
  sweepDungeon(id, slot, path, difficulty) {
    const r = sweepDungeon(state, id, rng, { slot, path, difficulty });
    if (!r) return done(false, null);
    sound.play('upgrade', { volume: 0.6 });
    ui.handleEvent({ type: 'dungeonComplete', ...r }, state);
    save();
  },
  // v10.1 (P3) : Balayer ×N, portes de salles.
  sweepDungeonN(id, difficulty, n) {
    const r = sweepDungeonN(state, id, rng, n, { difficulty, nightmare: state.dungeonNightmare?.[id] ?? 0 });
    if (!r) return done(false, 'Aucune clé, ou donjon pas encore gagné à cette difficulté.');
    sound.play('upgrade', { volume: 0.6 });
    ui.sweepSummary?.(r);
    save(); ui.invalidate();
  },
  // v10.2 (1.5) : même graine pour l'aperçu (sur une copie) et le vrai balayage → le total annoncé est donné.
  sweepAllPreview() {
    const plan = sweepAllPlan(state);
    if (!plan.length) { done(false, 'Aucune clé, ou aucun donjon terminé.'); return null; }
    state.ui.sweepSeed = (state.ui.sweepSeed ?? 1) + 1;
    const copy = structuredClone(state);
    const r = sweepAll(copy, plan, () => new Rng(state.ui.sweepSeed));
    ui.sweepStage = state.maxStage; // v10.3.1 : l'étape de l'aperçu est figée pour le vrai balayage
    ui.sweepPlan = plan; // v10.3 (audit 1.5) : le plan ANNONCÉ est celui qui sera joué (une clé gagnée entre-temps ne le change pas)
    return { plan, keys: r.count, earned: r.earned, items: r.items.length };
  },
  sweepAllRun() {
    const shown = ui.sweepPlan; ui.sweepPlan = null;
    const stage = shown?.length ? ui.sweepStage : undefined; ui.sweepStage = undefined;
    const plan = shown?.length && shown.reduce((t, p) => t + p.n, 0) <= (state.keys ?? 0) ? shown : sweepAllPlan(state);
    if (!plan.length) return done(false, null);
    const r = sweepAll(state, plan, () => new Rng(state.ui.sweepSeed ?? 1), undefined, { stage });
    sound.play('upgrade', { volume: 0.6 });
    ui.sweepSummary?.(r);
    save(); ui.invalidate();
  },
  offerDoors() { return offerDoors(state, rng); },
  chooseDoor(id) {
    const r = chooseDoor(state, id, state.dungeon?.roomGold ?? 0);
    if (r?.heal && world.hero) { world.hero.hp = world.heroStats?.maxHp ?? world.hero.hp; for (const c of world.team ?? []) if (c.maxHp) c.hp = c.maxHp; }
    if (r?.given) ui.toast(`Trésor : ${rewardText(r.given, formatNumber)}`, '#ffd36a');
    if (r) { save(); ui.invalidate(); }
    return r;
  },
  abandonDungeon() {
    abandonDungeon(state);
    resetWave(world);
    backToCampaign();
    done(true, 'Retour à la campagne');
  },
  setDungeonPath(path) { done(setDungeonPath(state, path)); },
  // v9.1.0 : butin ciblé et chemin des donjons mémorisés dans la sauvegarde.
  rememberDungeonChoice(kind, value) {
    if (kind === 'slot') state.ui.dungeonSlot = value; else state.ui.dungeonPath = value;
    save();
  },
  claimMission(period, id) {
    const given = claimMission(state, period, id);
    done(Boolean(given), given ? `Mission accomplie : ${rewardText(given)}` : null, '#7fd4ff');
  },
  claimMissionBonus(period) {
    const given = claimMissionBonus(state, period);
    done(Boolean(given), given ? `Coffre de missions : ${rewardText(given)}` : null, '#7fd4ff');
  },
  claimTrack() { // v9.1.3 : palier de la piste du mois
    const given = claimTrackTier(state);
    done(Boolean(given), given ? `Piste du mois : ${rewardText(given)}` : null, '#7fd4ff');
  },
  claimLogin() {
    const given = claimLogin(state);
    done(Boolean(given), given ? `Connexion : ${rewardText(given)}` : null, '#7fd4ff');
  },
  claimAll() {
    const total = claimAllMissions(state) ?? {};
    let n = Object.keys(total).length;
    for (const c of [...state.contracts]) {
      const given = c.progress >= c.target ? claimContract(state, c.id, rng) : null;
      if (given) { mergeReward(total, given); n += 1; }
    }
    for (const a of claimableAchievements(state)) {
      if (claimAchievement(state, a.id)) { mergeReward(total, { gems: a.gems }); n += 1; }
    }
    if (!n) ui.toast('Rien à récupérer pour le moment.');
    else done(true, `Tout récupéré : ${rewardText(total)}`, '#7fd4ff');
  },
  // Tout récupérer (v9.1.0, bouton « À récupérer », Prochaine action et touche G) : toutes les récompenses de
  // core/claimables.js ; d'abord celles sans objet, puis les objets tant que le sac a de la place.
  claimEverything() {
    const total = {};
    let n = 0;
    let items = 0;
    const unitsBefore = Object.keys(state.companions.owned).length + Object.keys(state.heroes.owned).length; // v10.42 (B-7) : ce qui mérite une vraie fenêtre
    let trackTier = false;
    const newWorld = newWorldSince(recapSeen, zoneIndexForStage(state.maxStage));
    let bestRarity = null;
    const seeRarity = (r) => { if (r && (!bestRarity || RARITIES.findIndex((x) => x.id === r) > RARITIES.findIndex((x) => x.id === bestRarity))) bestRarity = r; };
    const add = (given) => { if (given) { const { item, ...rest } = given; mergeReward(total, rest); n += 1; seeRarity(item?.rarity); } };
    // v9.3.9 : plusieurs passes — un palier récupéré (Collections, hauts faits…) peut en ouvrir un autre : « Tout » prend
    // vraiment tout, au lieu de laisser « Récupérer : Collections (6) » juste après le clic.
    for (let pass = 0; pass < 8; pass++) {
    const before = n;
    const list = claimables(state);
    const order = [...list.filter((c) => !c.item), ...list.filter((c) => c.item)];
    for (const c of order) {
      if (c.item && state.inventory.length >= BALANCE.loot.inventorySize) continue;
      switch (c.kind) {
        case 'login': add(claimLogin(state)); break;
        case 'mission': add(claimMission(state, c.period, c.id)); break;
        case 'missionBonus': add(claimMissionBonus(state, c.period)); break;
        case 'track': { const g = claimTrackTier(state); if (g) { add(g); trackTier = true; } break; }
        case 'contract': add(claimContract(state, c.id, rng)); break;
        case 'achievement': { const a = claimAchievement(state, c.id); if (a) add({ gems: a.gems }); break; }
        case 'event': { const g = claimEvent(state, c.id); if (g) { add(g); if (g.item) items += 1; } break; }
        case 'expedition': add(claimExpedition(state, c.slot, Date.now(), grantReward)); break;
        case 'encyclopedia': add(claimEncyclopedia(state)); break;
        case 'collection': add(claimSection(state, c.id)); break;
        case 'mastery': add(claimMastery(state, c.bossId)); break;
        case 'eventGoal': add(claimEventGoal(state, c.id)); break; // v9.8
        case 'festMission': { const r = claimFestMission(state, c.id); if (r) add(r.given); break; } // v10.14
        case 'bounty': { const r = claimBounty(state, rng); if (r) { add({ gems: r.gems, item: r.item }); items += 1; } break; } // v10.42 : l'objet de la prime compte (rareté du récap)
        default: break;
      }
    }
    if (n === before) break;
    }
    const left = claimables(state).length;
    if (!n) { ui.toast(left ? 'Sac et Réserve pleins : libère de la place pour récupérer les objets.' : 'Rien à récupérer pour le moment.'); return; }
    const text = [rewardText(total, formatNumber), items ? `${items} objet${items > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
    done(true, `Tout récupéré : ${text}${left ? ` (${left} en attente : sac et Réserve pleins)` : ''}`, '#7fd4ff');
    const unitsNow = Object.keys(state.companions.owned).length + Object.keys(state.heroes.owned).length;
    ui.showClaimRecap?.(total, { count: n, items, left, modal: recapNeedsModal({ newUnits: unitsNow - unitsBefore, bestRarity, trackTier, newWorld }) }); // v9.3.9 : récapitulatif en icônes ; v10.42 (B-7) : toast, fenêtre seulement pour l'exceptionnel
  },
  // Retour de session (v9.1.0, touche S) : récupérer tout et équiper le meilleur, puis un récapitulatif.
  // v9.1.3 : plus d'achat automatique d'améliorations ni de répartition des points : l'or et les points restent
  // au choix du joueur.
  sessionReturn() {
    const before = computeHeroStats(state).dps;
    const claimsBefore = claimables(state).length;
    this.claimEverything();
    const claimsLeft = claimables(state).length;
    // v10.9 (7 ter) : plus d'équipement automatique (sauf si le joueur l'a choisi dans les Options) ; on montre les objets
    // meilleurs qui attendent, c'est lui qui appuie sur « Équiper ».
    const equipped = state.ui.autoEquip === true ? equipBest(state) : 0;
    const waiting = betterItems(state).length;
    const after = computeHeroStats(state).dps;
    save();
    ui.invalidate();
    ui.showSessionReturn({ claimed: claimsBefore - claimsLeft, claimsLeft, equipped, waiting, before, after });
  },
  claimAchievement(id) {
    const a = claimAchievement(state, id);
    done(Boolean(a), a ? `Haut fait « ${a.name} » : +${a.gems} gemmes, +1 % dégâts et or pour toujours` : null, '#ffe08a');
  },
  // v9.11 (7) : Tâches du Héraut (répétables) et Chroniques d'Ascendrya.
  claimHerald(id) { const g = claimHerald(state, id); done(Boolean(g), null); return g; },
  claimChronicle() { const r = claimChronicle(state); done(Boolean(r), null); return r; },
  claimContract(id) {
    const given = claimContract(state, id, rng);
    done(Boolean(given), given ? `Contrat rempli : ${rewardText(given)}` : null, '#f2d083');
  },
  claimAllEvents() {
    const total = {};
    let items = 0;
    for (const e of [...state.inbox]) {
      const given = e.type === 'merchant' ? null : claimEvent(state, e.id);
      if (!given) continue;
      if (given.item) items += 1;
      const { item, ...rest } = given;
      mergeReward(total, rest);
    }
    const text = [rewardText(total), items ? `${items} objet(s)` : ''].filter(Boolean).join(' · ');
    done(Boolean(text), `Récupéré : ${text}`);
  },
  claimEvent(id) {
    const given = claimEvent(state, id);
    done(Boolean(given), given ? `Récupéré : ${rewardText(given) || given.item?.name}` : 'Sac et Réserve pleins');
  },
  buyMerchant(id) { done(buyFromMerchant(state, id), 'Objet acheté'); },
  dismissEvent(id) { done(dismissEvent(state, id)); },
  setAutoUseless(on) { if (on) delete state.ui.autoUseless; else state.ui.autoUseless = false; done(true); }, // v9.3.8 (3d)
  // v9.3.8 (4) : coffre de fin d'étape — l'or de 0,75 ennemi de l'étape (un seul coffre en attente à la fois).
  openStageChest() {
    if (!pendingChest) return;
    const gold = Math.max(1, Math.floor(referenceKillGold(pendingChest) * 0.75));
    pendingChest = 0;
    addGold(state, gold);
    done(true, `Coffre : +${formatNumber(gold)} or`, '#ffd23f');
  },
  stageChest(stage) { pendingChest = stage; },
  // v9.3.8 (4) : gains du retour doublés (or et éclats), une fois par jour.
  doubleOffline(summary) {
    const today = new Date().toDateString();
    if (state.ui.doubleDay === today) return;
    state.ui.doubleDay = today;
    addGold(state, summary.totalGold ?? 0);
    state.materials.shards += summary.materials?.shards ?? 0;
    done(true, `Gains doublés : +${formatNumber(summary.totalGold ?? 0)} or`, '#ffd23f');
  },
  // v9.3.8 (3a) : « Répartir les points » — dépense tous les points de compétence (Attaques seulement).
  distributeSkills() { const n = distributeSkillPoints(state); done(n > 0, n ? `${n} niveau${n > 1 ? 'x' : ''} de compétence` : null, '#7fe0a0'); },
  // v9.3.5 : « Améliorer au mieux » — dépense l'or sur la ligne ouverte la plus rentable, niveau par niveau.
  buyBest() {
    let n = 0;
    for (let i = 0; i < 2000; i++) {
      const a = bestOpenUpgrade(state);
      if (!a || a.cost > state.gold || weakUpgrade(state, a.key) || buyUpgradeBulk(state, a.key, '1') <= 0) break; // v10.6 (5) : rien sous 0,5 %
      n += 1;
    }
    if (n) { sound.play('upgrade', { volume: 0.6 }); save(); ui.invalidate(); ui.toast(`${n} amélioration${n > 1 ? 's' : ''} achetée${n > 1 ? 's' : ''}`, '#7fe0a0'); return; }
    // v9.8 (I1) : rien d'abordable — dire ce qui manque.
    const a = bestOpenUpgrade(state);
    ui.toast(a ? `Rien d'abordable : il te manque ${formatNumber(a.cost - state.gold)} or` : 'Tout est au maximum', '#ffcf6a');
  },
  buy(key, amount = '1') {
    if (buyUpgradeBulk(state, key, amount) > 0) {
      sound.play('upgrade', { volume: 0.6 });
      save();
      ui.invalidate();
    }
  },
  equip(id) {
    if (equipItem(state, id)) {
      save();
      ui.invalidate();
      return;
    }
    // v9.0.6 : arme d'une autre classe.
    const item = state.inventory.find((i) => i.id === id);
    const c = item && weaponClass(item.baseId);
    if (c && !canEquip(state, item)) ui.toast(`Arme de ${c.name} : change de classe (Héros → Classe) pour la porter.`, c.color);
  },
  // v9.5.2 (2.1) : « Équiper pour : Attaque / Survie / Fortune » (le profil choisi est gardé).
  equipFor(profile) {
    if (!GEAR_PROFILES[profile]) return;
    state.ui.gearProfile = profile;
    const n = equipBest(state, BALANCE, profile);
    done(true, n ? `${GEAR_PROFILES[profile].label} : ${n} objet${n > 1 ? 's' : ''} équipé${n > 1 ? 's' : ''}` : `${GEAR_PROFILES[profile].label} : déjà au mieux`, '#7fe0a0');
  },
  equipBest() {
    const n = equipBest(state);
    if (n) { save(); ui.invalidate(); ui.toast(`${n} objet${n > 1 ? 's' : ''} équipé${n > 1 ? 's' : ''}`, '#7fe0a0'); }
  },
  // v9.3.4 : recycler d'un coup les objets inutiles (jamais verrouillés, légendaires, ancestraux ni meilleurs).
  recycleUseless() {
    const r = recycleUseless(state);
    done(r.count > 0, r.count ? `${r.count} objets recyclés : +${formatNumber(r.gold)} or, +${r.shards} éclats` : null, '#f2d083');
  },
  recycle(id) {
    const gold = recycleItem(state, id);
    if (gold > 0) {
      for (const j of journals()) noteRecycled(j, 1, gold);
      ui.toast(`Recyclé : +${formatNumber(gold)} or`);
      save();
      ui.invalidate();
    }
  },
  // v9.7.1 : tri du sac de butin (Sac, Coffre, Recycler) ; « Retenir » → règle de recyclage au ramassage.
  sortLootBag(choices, remember) {
    const r = sortLootBag(state, choices, { remember });
    if (r.recycled) for (const j of journals()) noteRecycled(j, r.recycled, r.gold);
    const parts = [r.bag && `${r.bag} au sac`, r.stash && `${r.stash} en Réserve`, r.held && `${r.held} en attente`, r.recycled && `${r.recycled} recyclé${r.recycled > 1 ? 's' : ''} (+${formatNumber(r.gold)} or)`].filter(Boolean);
    if (parts.length) ui.toast(`Tri : ${parts.join(' · ')}`);
    save();
    ui.invalidate();
  },
  // Recyclage groupé protégé : jamais d'améliorations, jamais d'Épique ou de Légendaire.
  recycleBulk(maxRarity) {
    const ids = new Set(bulkRecycleCandidates(state, maxRarity).map((i) => i.id));
    const { gold, count } = recycleMatching(state, (i) => ids.has(i.id));
    if (count > 0) {
      for (const j of journals()) noteRecycled(j, count, gold);
      ui.toast(`${count} objets recyclés : +${formatNumber(gold)} or`);
      save();
      ui.invalidate();
    }
  },
  rerollPower(bossId) {
    if (rerollPower(state, bossId, rng)) {
      save();
      ui.invalidate();
    }
  },
  // Le pouvoir actuel n'est remplacé que si le joueur choisit le nouveau.
  resolvePower(bossId, accept) {
    const pending = state.powers[bossId]?.pending;
    if (!resolveReroll(state, bossId, accept)) return;
    ui.toast(accept ? `Nouveau pouvoir : ${powerById(pending).name}` : 'Pouvoir actuel conservé');
    save();
    ui.invalidate();
  },
  togglePower(bossId) {
    const active = state.equippedPowers.includes(bossId);
    if (!setPowerActive(state, bossId, !active)) {
      ui.toast(`Emplacements pleins (${powerSlots(state)}) : retire d'abord un pouvoir actif.`);
      return;
    }
    save();
    ui.invalidate();
  },
  toggleLock(id) {
    if (toggleLock(state, id) !== null) {
      save();
      ui.invalidate();
    }
  },
  buyTalent(id) {
    if (buyTalent(state, id)) {
      save();
      ui.invalidate();
    }
  },
  buyTalentMax(id) { done(buyTalentMax(state, id) > 0); },
  // Transcendance (v8.8).
  transcend(keepPower) {
    const stars = performTranscend(state, performRebirth, keepPower);
    if (!stars) return;
    world = createCombat(state);
    resetWave(world);
    save();
    ui.banner(`Transcendance ! +${formatNumber(stars)} Étoiles`, 'win');
    if (cinematicsOn()) playTransition({ kicker: `Transcendance ${state.transcend.count}`, title: 'Un nouveau cycle', line: `+${formatNumber(stars)} Étoiles · dégâts, PV et or ×${formatNumber(stellarMultiplier(state))}` });
    ui.invalidate();
  },
  buyTranscendPerk(id, max = false) {
    const n = max ? buyTranscendPerkMax(state, id) : (buyTranscendPerk(state, id) ? 1 : 0);
    done(n > 0, n ? 'Bonus stellaire amélioré' : null, '#c9a6ff');
  },
  // v9.3.9 (3.9) : vue simple — un palier de la branche (le talent le moins cher apprenable dans cette région).
  buyTalentStep(region) {
    const n = buyTalentsCheapest(state, region, 1);
    if (!n) ui.toast('Pas assez de fragments pour le prochain talent.', '#ff8a8a');
    done(n > 0);
  },
  buyTalentsAll(region) {
    const before = computeHeroStats(state).bonus;
    const n = buyTalentsCheapest(state, region);
    if (!n) ui.toast('Pas assez de fragments pour le prochain talent.', '#ff8a8a');
    // v9.8 (I5) : écran de résultat — ce que les talents appris rapportent.
    if (n) ui.bonusResult(`+${n} niveau${n > 1 ? 'x' : ''} de talent`, before, computeHeroStats(state).bonus);
    done(n > 0, null, '#c9a6ff');
  },
  buyTalentPath(id) {
    const n = buyTalentPath(state, id);
    if (!n) ui.toast('Pas assez de fragments pour le premier talent du chemin.', '#ff8a8a');
    done(n > 0, n ? `${n} talent${n > 1 ? 's' : ''} appris le long du chemin` : null, '#c9a6ff');
  },
  respecTalents() {
    const n = respecTalents(state);
    done(n > 0, n ? `Arbre réinitialisé : +${formatNumber(n)} fragments rendus` : null, '#c9a6ff');
  },
  rebirth(keepPower) {
    const before = rebirthMultiplier(state);
    const gained = performRebirth(state, keepPower);
    if (gained <= 0) return;
    world = createCombat(state);
    save();
    ui.banner(`Renaissance ! +${gained} fragments anciens`, 'win');
    // v9.3.5 : écran « Tu es plus fort » et talent conseillé.
    ui.showRebirthDone?.(rebirthMultiplier(state) / Math.max(1e-9, before), gained, suggestedTalent(state));
    ui.invalidate();
  },
  activateRush(id) {
    const rush = rushById(id);
    if (activateRush(state, id)) done(true, `${rush.name} !`, rush.color);
  },
  upgradeRush(id) { done(upgradeRush(state, id)); },
  setRushAuto(on) { state.rushes.auto = on; done(true); },
  cheat(code, times = 1) {
    const msg = cheatCodes?.applyCheat(state, code, times);
    if (msg) done(true, msg, '#ffe08a');
    else ui.toast('Code inconnu.', '#ff8a8a');
  },
  removeCheat(code, times) {
    done(Boolean(cheatCodes?.removeCheat(state, code, times)), `Code ${code} retiré${Number.isFinite(times) ? ` (×${formatNumber(times)})` : ''}.`);
  },
  buyPerk(id) { done(buyPerk(state, id), 'Bonus éternel amélioré', '#ffe08a'); },
  // Tour de l'Éternité (v8.2).
  // v9.3.2 : Arène des compagnons (aucun héros) : le combat est calculé d'un coup, l'écran le rejoue.
  arenaSurvival(id) {
    const r = runSurvival(state, id);
    if (!r) { ui.toast('Plus d\'essai de survie aujourd\'hui.', '#ff8a8a'); return null; }
    done(true, r.rewards.length ? `Survie : vague ${r.wave} — palier atteint !` : null, '#7fe0a0');
    return r;
  },
  // v10.1 (P4) : Arène à cartes.
  cardPlace(pos, id) { done(setFormation(state, pos, id), null); },
  cardAuto() { autoFormation(state); done(true, 'Formation placée'); },
  cardFight(f) { const r = playFloor(state, f); if (!r) { done(false, 'Place au moins une carte.'); return null; } save(); ui.invalidate(); return r; },
  cardSweep(f) { const g = sweepFloor(state, f); if (g) ui.toast(`Balayage : ${rewardText(g, formatNumber)}`, '#ffd36a'); done(Boolean(g), null); },
  cardChest() { const g = claimStarChest(state); if (g) ui.chestReveal?.(g); done(Boolean(g), null); },
  cardSeason(f) { const g = claimSeason(state, f); if (g) ui.chestReveal?.(g); done(Boolean(g), null); },
  // v9.3.2 : Boss commun (barre commune, serveur) : même combat que celui des événements.
  globalBossStart() { return startGlobalBoss(state, bossHpForDay(state)); },
  globalBossFinish(setup, result) {
    const r = finishGlobalBoss(state, setup, result);
    if (r && cloud.isLoggedIn?.()) {
      const power = Math.max(1, Math.round(computeHeroStats(state).combatPower ?? 1));
      cloud.wbReport({ mode: 'global', damage: r.damage, tiers: r.tiers, power })
        .then((res) => { if (res?.global) { ui.globalBoss = { ...res.global, name: ui.globalBoss?.name }; ui.invalidate(); } }).catch(() => {});
    }
    done(Boolean(r), r ? `Boss commun : ${formatNumber(r.damage)} dégâts ajoutés à la barre commune` : null, '#f2d083');
    return r;
  },
  globalBossLeft() { return globalBossLeft(state); },
  loadGlobalBoss() {
    if (!BUILD.cloud) return;
    cloud.wbGlobal().then((g) => { ui.globalBoss = g; ui.invalidate(); }).catch(() => { ui.globalBoss = { offline: true }; ui.invalidate(); });
  },
  // v9.3.3 : amélioration d'une compétence d'un héros (allié) ou d'un familier.
  skillUp(id, kind) {
    const lv = upgradeCompanionSkill(state, id, kind);
    done(Boolean(lv), lv ? `Compétence améliorée : niveau ${lv}` : null, '#7fe0a0');
    if (!lv) ui.toast('Ressources insuffisantes.', '#ff8a8a');
  },
  // v9.3.3 : équipement des héros (alliés) et familiers.
  gearDo(kind, unitId, arg) {
    let ok = false, msg = null;
    if (kind === 'equip') { ok = equipGear(state, unitId, arg); msg = ok ? 'Pièce équipée' : 'Pièce incompatible'; }
    else if (kind === 'unequip') ok = unequipGear(state, unitId, arg);
    else if (kind === 'up') { const up = upgradeGear(state, arg, skillKillGold(state)); ok = Boolean(up); msg = ok ? `Amélioration +${up}` : 'Ressources insuffisantes'; }
    else if (kind === 'recycle') { const n = recycleGear(state, arg); ok = n > 0; msg = ok ? `+${n} éclats` : null; }
    if (!ok && msg) ui.toast(msg, '#ff8a8a');
    done(ok, ok ? msg : null, '#7fe0a0');
  },
  enterTower() {
    if (state.dungeon || state.challenge) { ui.toast("Termine d'abord le donjon ou le défi."); return; }
    if (!startTower(state)) { ui.toast('Ascension de la semaine déjà faite (remise à zéro le lundi).', '#ff8a8a'); return; }
    resetWave(world);
    placeTransition('Ascension de la semaine', 'Tour de l\'Éternité', 'Un boss par étage. La tour s\'effondre au bout de 10 h de combat.');
    done(true, 'Ascension de la Tour de l\'Éternité : étage 1 !', '#c9a6ff');
  },
  // v9.1.3 (doc4 lot 6) : mode monde d'un perso de bannière (niveau, palier du boss, score).
  enterWorld(id, kind, n, trial) {
    if (state.dungeon || state.tower || state.challenge) { ui.toast("Termine d'abord le donjon, la Tour ou le défi."); return; }
    const r = startWorldRun(state, world, id, kind, Number(n) || 1, { trial: Boolean(trial) });
    if (!r.ok) {
      ui.toast(r.text ?? (r.error === 'score' ? 'Score : le perso doit être possédé et dans l\'équipe.' : 'Pas encore ouvert.'), '#ff8a8a');
      return;
    }
    const unit = companionById(id);
    placeTransition(kind === 'score' ? 'Score' : kind === 'tier' ? `Palier ${n}` : `Niveau ${n}`, `Monde : ${unit.name}`, '', ZONES[currentEncounter(state).zoneIndex].id);
    ui.openTab('world');
    done(true);
  },
  leaveWorld() {
    const r = endWorldRun(state, 'left');
    resetWave(world);
    if (r) backToCampaign();
    done(Boolean(r));
  },
  setArchiveTarget(id) {
    state.summon.archiveTarget = id;
    done(true);
  },
  leaveTower() {
    const r = endTower(state, { defeated: false });
    resetWave(world);
    if (r) backToCampaign();
    done(Boolean(r), r ? `Ascension terminée à l'étage ${r.floors}.` : null);
  },
  selectStage(stage) {
    if (state.tower || state.challenge) { ui.toast(state.tower ? 'Quitte d\'abord la Tour de l\'Éternité.' : 'Quitte d\'abord le défi de la semaine.'); return; }
    changeStage(state, world, stage);
    save();
    ui.invalidate();
  },
  // Prime du jour : aller sur l'étape du monde visé ; l'avance automatique s'arrête (« Avancer ▶ » pour reprendre).
  goToStage(stage) {
    if (state.tower || state.challenge || state.dungeon || stage > state.maxStage) return;
    state.autoAdvance = false;
    state.farmBoss = null;
    changeStage(state, world, stage);
    done(true, `Étape ${stageLabel(stage)} : le héros y reste. « Avancer ▶ » pour reprendre la progression.`);
  },
  retryBoss() {
    const r = state.bossRetry;
    if (!r) return;
    if (retryHidden(state)) { ui.toast(bossTipText(state), '#ffd35a'); return; } // v10.42 (B-5) : conseil d'abord
    state.bossRetry = null;
    changeStage(state, world, r.stage);
    done(true, 'Le héros retente le boss !', '#ffd35a');
  },
  advance() {
    state.farmBoss = null;
    resumeAdvance(state, world);
    save();
    ui.invalidate();
  },
  setAutoAdvance(value) {
    state.autoAdvance = value;
    if (value) state.farmBoss = null;
    save();
    ui.invalidate();
  },
  // Fusion automatique : activer, ou basculer une rareté fusionnée.
  setAutoFuse(group, value) {
    const rules = { on: false, rarities: ['common'], ...(state.ui.autoFuse ?? {}) };
    if (group === 'on') rules.on = !rules.on;
    else rules.rarities = rules.rarities.includes(value) ? rules.rarities.filter((r) => r !== value) : [...rules.rarities, value];
    state.ui.autoFuse = rules;
    lastSweep = 0; // appliquée tout de suite
    done(true);
  },
  // Règles de recyclage automatique : mode, ou bascule d'une rareté / d'un type d'objet.
  setRecycleRule(group, value) {
    const rules = { keepAffixes: [], ...recycleRules(state) };
    if (group === 'mode') rules.mode = value;
    else rules[group] = rules[group].includes(value) ? rules[group].filter((v) => v !== value) : [...rules[group], value];
    state.ui.recycle = rules;
    // Les nouvelles règles s'appliquent tout de suite aux objets déjà dans le sac.
    const swept = sweepInventory(state);
    done(true, swept.count ? `${swept.count} objet${swept.count > 1 ? 's' : ''} recyclé${swept.count > 1 ? 's' : ''} (+${formatNumber(swept.gold)} or)` : null);
  },
  setLanguage(lang) { setLang(lang); ui.invalidate(); },
  setTheme(id) {
    if (!ownsTheme(state, themeById(id).id)) { done(false, 'Thème de boutique : pas encore possédé'); return; } // v9.2.8
    ui.view.themePreview = null;
    state.ui.theme = themeById(id).id; applyTheme(state.ui.theme).then(() => ui.invalidate()); done(true);
  },
  // v9.2.8 : aperçu d'un thème (boutique) sans l'acheter ni l'équiper ; « Revenir » remet le thème porté.
  previewTheme(id) {
    ui.view.themePreview = id ? themeById(id).id : null;
    applyTheme(ui.view.themePreview ?? wornTheme(state)).then(() => ui.invalidate());
  },
  unequipLook() { done(unequipSkin(state), 'Apparence retirée'); },
  wishToggle(id) { done(toggleWishlist(state, id)); },
  useSsrFragment(id) {
    const r = useSsrFragment(state, id);
    done(Boolean(r), r ? (r.ultimateUnlocked ? 'Fragment utilisé : ultime débloquée' : 'Fragment utilisé : +1 exemplaire') : null, '#f2d083');
  },
  // Aucun fournisseur de paiement branché : purchase() refuse et rien n'est donné.
  async buyOffer(id) {
    const r = await purchase(state, id).catch(() => ({ ok: false, reason: 'error' }));
    // v10.48 (lot 5) : PC (Stripe) : la page de paiement s'ouvre ; l'achat arrive à la synchronisation qui suit le paiement.
    if (!r.ok && r.reason === 'unverified' && paymentKind === 'stripe') { checkoutAt = Date.now(); ui.toast('Paiement ouvert dans ton navigateur : l\'achat arrive dès qu\'il est confirmé', '#7fe0ff'); setTimeout(() => cloudSync(false), 20000); return; }
    if (!r.ok) { ui.toast(r.reason === 'unavailable' ? 'Bientôt disponible : aucun paiement n\'est encore possible' : 'Achat impossible', '#9fb4d8'); return; }
    done(true, 'Achat livré');
  },
  eventFight(n) {
    const hpOf = (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp;
    const r = fightStage(state, n, { dps: computeHeroStats(state).dps, hpOf });
    if (r.error) return r;
    done(true, r.won ? `Étape ${n} réussie` : `Étape ${n} : gardien trop solide`, r.won ? '#7fe0a0' : '#ff8a6a');
    return r;
  },
  // v9.6.2 (7.4) : « Enchaîner » — combat les étapes suivantes tant qu'elles sont gagnées (au plus 50), au lieu de 50 clics.
  eventChain(from) {
    const hpOf = (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp;
    const dps = computeHeroStats(state).dps;
    let n = from, won = 0, coins = 0, last = null;
    for (let i = 0; i < 50; i++) {
      last = fightStage(state, n, { dps, hpOf });
      if (last.error || !last.won) break;
      won += 1; coins += last.reward?.eventCoins ?? 0; n += 1;
    }
    done(won > 0, won ? `${won} étape${won > 1 ? 's' : ''} gagnée${won > 1 ? 's' : ''} : +${formatNumber(coins)} écus` : 'Gardien trop solide : renforce le héros', won ? '#7fe0a0' : '#ff8a6a');
    return { won, coins, stopped: last && !last.won ? n : null };
  },
  // v9.2.9 : World Boss en vrai combat animé (ui/world-boss.js) : la tentative est comptée au départ, le bilan à la fin.
  eventBossStart() { return startWorldBoss(state, () => bossHpForDay(state)); },
  eventBossFinish(setup, result) {
    const r = finishWorldBoss(state, setup, result);
    // v9.3.2 : rapport envoyé au serveur (classement de l'événement, contribution de guilde) ; hors ligne : ignoré.
    if (r && cloud.isLoggedIn?.()) {
      const power = Math.max(1, Math.round(computeHeroStats(state).combatPower ?? 1));
      cloud.wbReport({ mode: 'event', event: String(setup.event ?? 'event'), damage: r.damage, tiers: r.tiers, power }).catch(() => {});
    }
    done(Boolean(r), r ? `World Boss : ${formatNumber(r.damage)} dégâts` : null, '#f2d083');
    return r;
  },
  eventBossLeft() { return worldBossStatus(state)?.left ?? 0; },
  eventBuy(id) { done(Boolean(buyEventItem(state, id)), 'Échange effectué'); },
  eventGoal(id) { done(Boolean(claimEventGoal(state, id)), 'Lanterne allumée'); },
  // v10.6 (partie 3) : carte et échoppe du Marché des Lueurs ; (partie 2) Prime du Héraut.
  lightsStep(i) { const r = claimLightsStep(state, Number(i)); done(Boolean(r), r ? `${r.label} récupéré` : null); return r; },
  lightsAll() { const r = claimLightsAll(state); done(r.length > 0, null); return r; },
  lightsBuy(id) { const r = buyLights(state, id); done(Boolean(r), 'Échange effectué'); return r; },
  // v10.14 : Fêtes du mois (core/fest.js) — Carte du héros, World Boss du thème, missions, jalons, sentier, boutique.
  festFight(n) {
    const hpOf = (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp;
    const r = festFight(state, n, { dps: computeHeroStats(state).dps, hpOf });
    if (r.error) return r;
    done(true, r.won ? (r.replay ? `Étape ${n} rejouée : ${r.stars.stars}/3 étoiles` /* v10.23 lot C-1 */ : `Étape ${n} réussie : +${r.reward.coins}`) : `Étape ${n} : gardien trop solide`, r.won ? '#7fe0a0' : '#ff8a6a');
    return r;
  },
  // v10.23 lot C-1 : Expédition, reliques, défis
  festExpChest(at) { const r = claimExpChest(state, at); done(Boolean(r), r ? `Coffre des ${r.at} étoiles ouvert` : null, '#f2d083'); return r; },
  festRelicEquip(id, slot) { const ok = equipRelic(state, id || null, slot); done(ok, null); return ok; },
  festRelicUp(id) { const r = upgradeRelic(state, id); done(Boolean(r), r ? `Relique niveau ${r.level}` : null, '#f2d083'); return r; },
  festChallenge(id) {
    const hpOf = (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp;
    const r = startEventChallenge(state, id, { dps: computeHeroStats(state).dps, hpOf });
    if (r.error) { if (r.problem) ui.toast(r.problem, '#ff8a6a'); return r; }
    done(true, r.won ? (r.again ? 'Défi déjà réussi' : `Défi réussi : +${r.reward.coins}`) : `Défi : ${r.pct} % des PV du gardien`, r.won ? '#7fe0a0' : '#ff8a6a');
    return r;
  },
  festChain(from) {
    const hpOf = (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp;
    const dps = computeHeroStats(state).dps;
    let n = from, won = 0, coins = 0, last = null;
    for (let i = 0; i < 30; i++) {
      last = festFight(state, n, { dps, hpOf });
      if (last.error || !last.won) break;
      won += 1; coins += last.reward?.coins ?? 0; n += 1;
    }
    done(won > 0, won ? `${won} étape${won > 1 ? 's' : ''} gagnée${won > 1 ? 's' : ''} : +${formatNumber(coins)}` : 'Gardien trop solide : renforce le héros', won ? '#7fe0a0' : '#ff8a6a');
    if (!won) { ui.toast('Gardien trop solide : renforce le héros', '#ff8a6a'); }
    return { won, coins };
  },
  festBossStart(pick = null) { return startFestBoss(state, () => bossHpForDay(state), undefined, pick); }, // v10.22 : `pick` = boss du Festival choisi
  festBossFinish(setup, result) {
    const r = finishFestBoss(state, setup, result);
    done(Boolean(r), r ? `World Boss : ${formatNumber(r.damage)} dégâts · +${r.coins}${r.record ? ' · record !' : ''}` : null, '#f2d083');
    // v10.14.1 : score envoyé comme eventBossFinish (mode « event », identifiant de la fête) pour le classement PAR TRANCHES
    // (10 %, 30 %, 60 %) remis à zéro à chaque fête ; le serveur ne renvoie que la tranche du joueur. Hors ligne : ignoré.
    if (r && cloud.isLoggedIn?.()) {
      const power = Math.max(1, Math.round(computeHeroStats(state).combatPower ?? 1));
      cloud.wbReport({ mode: 'event', event: String(setup.event ?? 'event'), damage: r.damage, tiers: r.tiers, power })
        .then((res) => { if (res?.bracket) { ui.festBracket = { event: setup.event, ...res.bracket }; ui.toast(`Classement de la fête : ${res.bracket.label}`, '#f2d083'); ui.invalidate(); } })
        .catch(() => {});
    }
    return r;
  },
  festBossLeft(pick = null) { return festBossStatus(state, undefined, pick)?.left ?? 0; },
  eventBossTier(at) { const r = claimBossTier(state, at); done(Boolean(r), null); return r; }, // v10.23 lot C-2
  festMission(id) { const r = claimFestMission(state, id); done(Boolean(r), r ? `Mission réussie : +${r.coins}` : null); return r; },
  festMissionsAll(tab = null) { const r = claimFestAll(state, undefined, tab); /* v10.23 lot C-5 : onglet */done(Boolean(r), r ? `Missions : +${r.coins}` : null); return r; },
  festStep(key) { const r = claimFestStep(state, key); done(Boolean(r), null); return r; },
  // v10.24 lot 4bis : quête d'histoire et « Tout récupérer » de l'écran Récompenses de l'événement
  festStory(id) { const r = claimFestMission(state, id); done(Boolean(r), r ? `Quête réussie : +${r.coins}` : null); return r; },
  eventRewardsAll() { const r = claimEventRewardsAll(state); done(Boolean(r), null); return r; },
  festStepsAll() { const r = claimFestSteps(state); done(Boolean(r), null); return r; },
  riftStart() { const r = startRift(state); done(Boolean(r), r ? 'Brèche ouverte : palier 1' : null, '#c9a8ff'); return r; },
  riftFight(quiet = false) {
    const hpOf = (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp;
    const r = riftFight(state, { dps: computeHeroStats(state).dps, hpOf });
    if (r.error) return r;
    const msg = r.won ? `Palier ${r.floor} franchi : +${r.coins}` : r.end ? `Brèche refermée au palier ${r.floor}` : `Palier ${r.floor} : gardien trop solide (${r.hearts} cœur${r.hearts > 1 ? 's' : ''})`;
    // v10.24.4 : quand le combat est montré (ui/fight-show.js), le message attend la fin du combat (r.toast).
    if (quiet) { r.toast = [msg, r.won ? '#7fe0a0' : '#ff8a6a']; done(true, null); } else done(true, msg, r.won ? '#7fe0a0' : '#ff8a6a');
    return r;
  },
  riftPick(id) { const r = riftPick(state, id); done(Boolean(r), null); return r; },
  riftQuit() { const r = riftQuit(state); done(Boolean(r), r ? `Brèche quittée : ${r.cleared} palier${r.cleared > 1 ? 's' : ''}, +${r.coins}` : null); return r; },
  // v10.23 lot C-3 : Survie des Compagnons (core/event-survival.js)
  survivalStart(unitId) { const r = startSurvival(state, unitId); done(Boolean(r), null); return r; },
  survivalFight(quiet = false) {
    const hpOf = (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp;
    const r = survivalFight(state, { dps: computeHeroStats(state).dps, hpOf });
    if (r.error) return r;
    // v10.34.0 : combat continu (plusieurs vagues d'un coup) jusqu'à la chute ou la prochaine amélioration.
    const ok = !r.died;
    const msg = r.died ? `Survie terminée : ${r.end?.waves ?? 0} vague${(r.end?.waves ?? 0) > 1 ? 's' : ''} tenue${(r.end?.waves ?? 0) > 1 ? 's' : ''}${r.record ? ' · nouveau record' : ''}` : `Vague ${r.wave} tenue${r.record ? ' · nouveau record' : ''}`;
    if (quiet) { r.toast = [msg, ok ? '#7fe0a0' : '#ff8a6a']; done(true, null); } else done(true, msg, ok ? '#7fe0a0' : '#ff8a6a');
    return r;
  },
  survivalPick(id) { const r = survivalPick(state, id); done(Boolean(r), null); return r; },
  survivalQuit() { const r = survivalQuit(state); done(Boolean(r), r ? `Survie quittée : ${r.waves} vague${r.waves > 1 ? 's' : ''}` : null); return r; },
  survivalClaim(wave) { const r = claimSurvivalWave(state, wave); done(Boolean(r), null); return r; },
  // fin v10.23 lot C-3
  festBuy(id) { const r = buyFest(state, id); done(Boolean(r), r ? 'Échange effectué' : null); return r; },
  // v10.23 lot D-1 : événement secondaire — Tour des Épreuves (core/event-tower.js) et missions « Semaine 2 ».
  eventTowerStart() { const r = startEventTower(state); done(Boolean(r), r ? 'Tour des Épreuves : étage 1' : null, '#c9a8ff'); return r; },
  eventTowerFight() {
    const hpOf = (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp;
    const r = eventTowerFight(state, { dps: computeHeroStats(state).dps, hpOf });
    if (r.error) return r;
    done(true, r.won ? `Étage ${r.floor} franchi : +${r.coins}` : `Étage ${r.floor} : gardien trop solide, ascension terminée`, r.won ? '#7fe0a0' : '#ff8a6a');
    return r;
  },
  eventTowerQuit() { const r = eventTowerQuit(state); done(Boolean(r), r ? `Ascension terminée : étage ${r.reached}` : null); return r; },
  eventTowerClaim(at) { const r = eventTowerClaim(state, at); done(Boolean(r), null); return r; },
  festWeek2(id) { const r = claimWeek2(state, id); done(Boolean(r), r ? `Mission réussie : +${r.coins}` : null); return r; },
  // fin v10.23 lot D-1
  // v10.22 : Festival des Aurores (core/aurora-fest.js) — Carte des Terres boréales, passe, cadeaux du calendrier.
  auroraChain(max) {
    const hpOf = (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp;
    const r = auroraChain(state, { dps: computeHeroStats(state).dps, hpOf }, undefined, { stopAtBoss: true, max });
    if (!r) return null;
    if (r.stop === 'boss' && !r.won) return r; // v10.22 : le boss de fin de région se joue dans le vrai combat (ui.js)
    const why = r.stop === 'week' ? 'les régions 3 et 4 ouvrent le 21/12' : r.stop === 'lost' ? 'gardien trop solide : renforce le héros' : null;
    done(r.won > 0, r.won ? `${r.won} étape${r.won > 1 ? 's' : ''} : +${formatNumber(r.coins)} Aurores${why ? ` · ${why}` : ''}` : why ?? 'Carte terminée', r.won ? '#7fe0a0' : '#ff8a6a');
    if (!r.won && why) ui.toast(why[0].toUpperCase() + why.slice(1), '#ff8a6a');
    return r;
  },
  // v10.22 (intégration) : boss de fin de région de la Carte = vrai combat de World Boss contre grimgel, brasko, glaceris, aurorax.
  auroraRegionBossStart() {
    const hpOf = (stage) => enemyStats(stage, bossesForStage(stage)[0], true).hp;
    return auroraRegionBossStart(state, { dps: computeHeroStats(state).dps, hpOf });
  },
  auroraRegionBossFinish(setup, result) {
    const r = auroraRegionBossFinish(state, setup, result);
    if (!r) return null;
    const name = grandBoss(r.bossId).name;
    done(Boolean(r.won), r.won ? `${name} vaincu : étape ${r.n} franchie` : null, '#7fe0a0');
    return { carte: true, won: r.won, name, n: r.n, damage: r.damage, coins: r.reward?.coins ?? 0, units: r.reward?.units ?? [], given: r.reward?.given ?? {} };
  },
  // Aurorax : classement à part (core/aurora-boss.js) — 3 essais par jour, meilleur score gardé, tranches 1 / 10 / 50 %.
  auroraxStart() {
    const st = festBossStatus(state, undefined, 'aurorax');
    if (!st?.open) return null;
    return startAurorax(state, () => bossHpForDay(state));
  },
  auroraxFinish(setup, result) {
    const r = finishAurorax(state, setup, result);
    if (!r) return null;
    const rec = auroraRec(state);
    const coins = rec ? festEarn(rec, FEST_RULES.boss.coinsBase + FEST_RULES.boss.coinsPerTier * (r.tiers ?? 0)) : 0;
    const st = auroraxStatus(state);
    done(true, `Aurorax : ${formatNumber(r.damage)} dégâts · +${coins}${r.record ? ' · record !' : ''}`, '#f2d083');
    if (cloud.isLoggedIn?.()) {
      cloud.wbReport(auroraxReport(setup, result, state))
        .then((res) => { if (res?.aurora) { ui.auroraRank = res.aurora; ui.invalidate(); } })
        .catch(() => {});
    }
    return { damage: r.damage, record: r.record, best: r.best, today: r.damage, tiers: r.tiers, coins, left: st.left };
  },
  auroraxLeft() { return auroraxStatus(state).left; },
  auroraxRank() {
    if (!cloud.isLoggedIn?.() || !cloud.wbAurora) return;
    cloud.wbAurora(auroraPeriod()).then((res) => { if (res) { ui.auroraRank = res; ui.invalidate(); } }).catch(() => {});
  },
  auroraPassClaim() { const r = claimAuroraPass(state); done(Boolean(r), null); return r; },
  auroraPremium() { const ok = unlockAuroraPremium(state); done(ok, ok ? 'Passe premium débloqué' : null); if (!ok) ui.toast('Pas assez de gemmes', '#ff8a6a'); return ok; },
  auroraGift() { const r = claimAuroraGift(state); done(Boolean(r), null); return r; },
  bountyClaim() { const r = claimBounty106(state); done(Boolean(r), null); return r; },
  bountyRefuse() { refuseBounty(state); done(true, null); },
  bountyFold() { foldBounty(state); },
  // Vitesses débloquées par code (v8.4) ; ×100 demande une confirmation (effets visuels coupés).
  cycleSpeed() {
    if (state.cheats.skipBattle) {
      state.cheats.skipBattle = false;
      done(true, 'Combats passés désactivés.');
      return;
    }
    const speeds = unlockedSpeeds(state);
    if (speeds.length < 2) return; // secret : rien n'indique que le jeu peut être accéléré
    const next = speeds[(speeds.indexOf(state.ui.speed ?? 1) + 1) % speeds.length];
    if (next >= 100 && !speed100Confirmed) { ui.showSpeedWarning(); return; }
    this.setSpeed(next);
  },
  setSpeed(speed) {
    if (speed >= 100) speed100Confirmed = true;
    state.ui.speed = speed;
    done(true, `Vitesse des combats ×${speed}`);
  },
  // Expéditions (v8.5).
  sendAllExpeditions(type = 'explore') { // v9.6.2 (7.5)
    const n = sendAllExpeditions(state, type);
    done(n > 0, n ? `${n} expédition${n > 1 ? 's' : ''} lancée${n > 1 ? 's' : ''}` : 'Aucune place ou aucun compagnon libre', '#9fe6ff');
  },
  startExpedition(companionId, type, chosen = null) {
    // v9.1.0 : la place choisie dans la liste est respectée (avant : toujours la première libre).
    const slot = Number.isInteger(chosen) && !state.expeditions.slots[chosen] ? chosen : state.expeditions.slots.findIndex((x) => !x);
    const c = companionById(companionId);
    done(startExpedition(state, slot, companionId, type), c ? `${c.name} part en expédition (${expeditionType(type)?.label})` : null, '#9fe6ff');
  },
  claimExpedition(slot) {
    const given = claimExpedition(state, slot, Date.now(), grantReward);
    caravanItem(given);
    done(Boolean(given), given ? `Expédition terminée : ${rewardText(given, formatNumber)}` : null, '#9fe6ff');
  },
  claimAllExpeditions() {
    const total = {};
    let n = 0;
    state.expeditions.slots.forEach((run, slot) => {
      if (!run || Date.now() < run.end) return;
      const given = claimExpedition(state, slot, Date.now(), grantReward);
      caravanItem(given);
      if (given) { mergeReward(total, given); n += 1; }
    });
    done(n > 0, n ? `${n} expédition${n > 1 ? 's' : ''} récupérée${n > 1 ? 's' : ''} : ${rewardText(total, formatNumber)}` : null, '#9fe6ff');
    return n;
  },
  relaunchExpeditions() {
    const n = relaunchExpeditions(state);
    if (!n) ui.toast('Aucune expédition à relancer (place occupée ou compagnon dans l\'équipe).');
    done(n > 0, n ? `${n} expédition${n > 1 ? 's' : ''} relancée${n > 1 ? 's' : ''}` : null, '#9fe6ff');
  },
  recallExpedition(slot) {
    done(claimExpedition(state, slot, Date.now(), grantReward) !== null, 'Compagnon rappelé (expédition abandonnée)');
  },
  // Défi de la semaine (v8.5).
  enterChallenge() {
    if (state.dungeon || state.tower) { ui.toast("Termine d'abord le donjon ou la tour."); return; }
    if (!startChallenge(state)) { ui.toast('Plus de tentative cette semaine (remise à zéro le lundi).', '#ff8a8a'); return; }
    resetWave(world);
    placeTransition('Défi de la semaine', ZONES[state.challenge.zone].name, 'Des vagues toujours plus fortes : tenez le plus longtemps possible.', ZONES[state.challenge.zone].id);
    done(true, 'Défi de la semaine : vague 1 !', '#ffb36b');
  },
  leaveChallenge() {
    const r = endChallenge(state);
    resetWave(world);
    if (r) backToCampaign();
    done(Boolean(r), r ? `Défi terminé : ${r.waves} vague${r.waves > 1 ? 's' : ''} franchie${r.waves > 1 ? 's' : ''}.` : null);
  },
  // Prime du jour (v8.9).
  setBountyZone(zone) { done(setBountyZone(state, zone), 'Monde de la prime choisi'); }, // v9.1.3 (doc3 lot 3)
  claimBounty() {
    const r = claimBounty(state, rng);
    done(Boolean(r), r ? `Prime du jour : ${r.item.name} (${rarityById(r.item.rarity).label}) et +${r.gems} gemmes` : null, '#ffe08a');
  },
  // Coffre (v8.9).
  toStash(id) { done(moveToStash(state, id), 'Rangé dans la Réserve'); },
  fromStash(id) {
    if (!takeFromStash(state, id)) ui.toast('Sac plein.', '#ff8a8a');
    else done(true, 'Repris dans le sac');
  },
  // v9.1.3 : mannequins fondus dans le coffre — « Porter » un ensemble depuis le coffre.
  wearSet(setId) {
    const n = wearSet(state, setId);
    done(n > 0, n ? `${n} pièce${n > 1 ? 's' : ''} d'ensemble équipée${n > 1 ? 's' : ''}` : null, '#ffe08a');
  },
  setAutoMannequin(on) { state.ui.autoMannequin = on; done(true); },
  // Musée (v9.0).
  toMuseum(id) {
    if (!putInMuseum(state, id)) ui.toast('Impossible : pas un objet ancestral, ou sac et Réserve pleins.', '#ff8a8a');
    else done(true, 'Exposé au Musée', '#ffe08a');
  },
  fromMuseum(baseId) {
    if (!takeFromMuseum(state, baseId)) ui.toast('Sac et Réserve pleins.', '#ff8a8a');
    else done(true, 'Repris dans le sac');
  },
  setAutoMuseum(on) {
    state.ui.autoMuseum = on;
    const n = on ? exposeAll(state) : 0;
    done(true, n ? `${n} objet${n > 1 ? 's' : ''} ancestra${n > 1 ? 'ux' : 'l'} exposé${n > 1 ? 's' : ''} au Musée` : null, '#ffe08a');
  },
  recycleMuseumDuplicates() {
    let gold = 0;
    let n = 0;
    for (const item of museumDuplicates(state)) { gold += recycleItem(state, item.id); n += 1; }
    for (const j of journals()) noteRecycled(j, n, gold);
    done(n > 0, n ? `${n} doublon${n > 1 ? 's' : ''} du Musée recyclé${n > 1 ? 's' : ''} : +${formatNumber(gold)} or` : null, '#ffe08a');
  },
  exposeAll() {
    const n = exposeAll(state);
    done(true, n ? `${n} objet${n > 1 ? 's' : ''} ancestra${n > 1 ? 'ux' : 'l'} exposé${n > 1 ? 's' : ''} au Musée` : 'Rien de mieux à exposer (les objets portés restent sur le héros).', '#ffe08a');
  },
  setKeepSets(on) {
    state.ui.keepSets = on;
    lastSweep = 0;
    done(true, on ? 'Pièces d\'ensemble utiles gardées' : 'Pièces d\'ensemble recyclées comme les autres objets');
  },
  markSeen(tab) {
    state.ui.seenTabs = [...new Set([...(state.ui.seenTabs ?? []), tab])];
    done(true);
  },
  setNotify(key, on) { state.ui.notify = { ...state.ui.notify, [key]: on }; done(true); },
  setCinematics(on) { state.ui.cinematics = on; done(true); },
  setShake(on) { state.ui.shake = on; done(true); }, // v9.3.9
  // v9.7.1 : taille des personnages (Auto / Petit / Moyen / Grand) : recadre la scène tout de suite.
  toggleLoadout(id) { if (toggleLoadout(state, id)) done(true); }, // v9.7.1 (lot 6) : 3 compétences actives
  setSkillSlot(id, slot) { if (!setLoadoutSlot(state, id, slot)) return false; done(true); return true; }, // v10.13 (lot 4) : place précise dans la barre (clic ou glisser-déposer)
  setSimple(on) { state.ui.simple = on; document.documentElement.classList.toggle('simple', on); done(true); }, // v9.7.1 (lot 5)
  setCombatAssist(v) { state.ui.combatAssist = ['full', 'manual'].includes(v) ? v : 'mixed'; done(true); }, // v9.7.1 (lot 2)
  setAutoEquip(on) { state.ui.autoEquip = on; done(true); }, // v10.9 (7 ter) : désactivé par défaut
  setSkillNames(on) { state.ui.skillNames = on; SceneRenderer.skillNames = on; done(true); }, // v9.7.1 (lot A)
  setCharSize(v) { state.ui.charSize = ['small', 'medium', 'large'].includes(v) ? v : 'auto'; SceneRenderer.sizePref = state.ui.charSize; resizeScene(); done(true); },
  setBigAuras(on) { state.ui.bigAuras = on; done(true); }, // v9.5.3
  setMetricsOptIn(on) { state.ui.metricsOptIn = on; done(true); if (on) sendMetrics(state, { base: CLOUD_BASE }); }, // v9.6.5 (10.11)
  setRushSlot(i, id) { done(setRushSlot(state, i, id)); }, // v9.6.3 (5.2)
  setOrder(id, order) { if (['ready', 'boss', 'lowhp'].includes(order)) { state.companions.orders = { ...(state.companions.orders ?? {}), [id]: order }; done(true); } }, // v9.6.3 (5.3 bis)
  setFront(id) { if (state.companions.equipped.includes(id)) { state.companions.front = id; done(true); } }, // v9.6.3 (3.5)
  bindBuild(i, ctx) { // v9.6.1 (2.7) : un seul Build par monde ou mode
    const l = state.loadouts[i];
    if (!l) return;
    for (const o of state.loadouts) if (o !== l && o.bind === ctx && ctx) delete o.bind;
    if (ctx) l.bind = ctx; else delete l.bind;
    done(true, ctx ? `Build « ${l.name} » attaché` : null, '#9fe0a0');
  },
  // v9.5.0 (3.6) : place l'équipe conseillée (calculée par core/team-advisor.js) ; l'équipement reste à chacun.
  applyTeam() {
    const adv = teamAdvice(state);
    if (!adv || adv.same) { ui.toast('Ton équipe est déjà la meilleure disponible.', '#9fe0a0'); return; }
    state.companions.equipped = [...adv.team];
    done(true, `Nouvelle équipe : +${Math.round(adv.gain * 100)} % de dégâts`, '#9fe0a0');
  },
  claimSessionChest() { // v9.6.5 (9.5)
    const r = claimSessionChest(state);
    if (!r) return;
    done(true, `Coffre de session : +${r.gems} gemmes, +${r.shards} éclats`, '#ffd54a');
  },
  // v9.7.1 (lot 4) : revanche — face-à-face de fin de monde avec le Colosse.
  revengeStart() { return startRevenge(state); },
  revengeFinish(setup, result) { const sum = finishRevenge(state, setup, result); save(); ui.invalidate(); return sum; },
  // v9.7.1 (lot 2) : actions du joueur en combat (compétence, ultime, parade, point faible) ; aucune n'est obligatoire.
  castSkillNow(id) { playerCast(world, id); },
  castUltNow(id) { playerUltimate(world, id); },
  guardNow() { if (playerGuard(world)) { state.records.guards = (state.records.guards ?? 0) + 1; ui.toast('Parade ! Le boss est affaibli.', '#7fd6ff'); renderer.shake = Math.max(renderer.shake, 3); } },
  weakSpotNow() { if (playerWeakSpot(world)) renderer.shake = Math.max(renderer.shake, 2); },
  // v9.7.1 (lot 1) : revoir le prologue (rien n'est changé à la partie).
  replayPrologue() { ui.closeModal(); ui.closePanel?.(); playPrologue({ state, onDone: () => {} }); },
  startTour() { ui.closeModal(); startTour(ui, state); },
  skipTour() { state.ui.tour = 'done'; state.ui.tourV = TOUR_VERSION; ui.closeModal(); save(); },
  setAutoRecycle(value) {
    state.ui.autoRecycle = value;
    ui.invalidate();
  },
  setFilter(value) {
    state.ui.slotFilter = value;
    ui.invalidate();
  },
  setSort(value) {
    state.ui.sortBy = value;
    ui.invalidate();
  },
  async setAlwaysOnTop(value) {
    if (!window.desktop) return;
    ui.desktop.alwaysOnTop = await window.desktop.setAlwaysOnTop(value);
    ui.invalidate();
  },
  // Mises à jour : la dernière release GitHub est comparée à la version lancée.
  async checkUpdate(quiet = false) {
    if (ui.updateInfo?.busy) return; // v10.27.0 : une seule vérification à la fois
    ui.updateInfo = { ...ui.updateInfo, busy: true };
    ui.invalidate();
    // v10.27.0 (G) : release + tags (version « en préparation »), heure et erreur gardées pour l'affichage.
    const current = ui.desktop?.version ?? GAME_VERSION;
    ui.updateInfo = await runUpdateCheck({
      current, token: githubToken(), fetchJson: fetchJsonWith((u, o) => fetch(u, o)),
      desktopCheck: window.desktop?.checkUpdate ? (t) => window.desktop.checkUpdate(t) : null,
    });
    const st = ui.updateInfo.status;
    if (st === 'available') ui.toast(`Mise à jour ${ui.updateInfo.latest} disponible (Paramètres)`, '#7fe0ff');
    else if (!quiet) ui.toast(updateMessage(ui.updateInfo), st === 'error' ? '#ff8a8a' : '#8ef0a0');
    ui.invalidate();
  },
  async installUpdate() {
    if (!window.desktop?.installUpdate) {
      window.open(ui.updateInfo?.release?.url ?? RELEASES_PAGE, '_blank', 'noopener');
      return;
    }
    save();
    ui.updateInfo = { ...ui.updateInfo, installing: true, error: null };
    ui.invalidate();
    const result = await window.desktop.installUpdate(githubToken());
    ui.updateInfo = { ...ui.updateInfo, installing: result.ok, error: result.ok ? null : result.error };
    if (result.ok) ui.toast(`Installation de la ${result.version}… le jeu va redémarrer.`, '#7fe0ff');
    else ui.toast(`Mise à jour impossible : ${result.error}`, '#ff8a8a');
    ui.invalidate();
  },
  async retryInstaller() {
    save();
    const r = await window.desktop?.retryInstaller?.();
    if (!r?.ok) { ui.toast(r?.error ?? 'Installateur introuvable.', '#ff8a8a'); this.openReleases(); }
  },
  // Jeton GitHub (dépôt privé) : gardé uniquement dans ce navigateur / ce PC, jamais dans la sauvegarde.
  cloudRegister(pseudo, password) { cloudAuth(() => cloud.register(pseudo, password), 'Compte créé, progression envoyée'); },
  // Connexion à un compte existant : la progression du compte remplace celle de l'appareil (copie gardée).
  cloudLogin(pseudo, password) { cloudAuth(() => cloud.login(pseudo, password), 'Connecté : progression du compte chargée', true); },
  // v9.1.1 : invité -> compte joueur (nom + mot de passe), puis changement de nom.
  cloudClaim(pseudo, password, confirm) {
    if (password !== confirm) { setCloudMessage('Les deux mots de passe ne correspondent pas.', true); return; }
    cloudAuth(() => cloud.claim(pseudo, password), `Compte joueur créé : vous êtes maintenant ${pseudo}`);
  },
  cloudRename(pseudo, password) { cloudAuth(() => cloud.rename(pseudo, password), `Nom changé : vous êtes maintenant ${pseudo}`); },
  cloudLogout() {
    if (cloud.isGuest()) { setCloudMessage("Crée d'abord votre compte joueur : sans lui, cette progression ne pourrait plus être retrouvée.", true); return; }
    cloud.logout().then(() => setCloudMessage('Déconnecté. La partie reste sur cet appareil.'));
  },
  cloudResume() { cloudAuth(() => cloud.guest(), 'Sauvegarde en ligne réactivée'); },
  cloudSync() { cloudSync(true); },
  loadRanking(sort = ui.ranking?.sort ?? 'stage', scope = ui.ranking?.scope ?? 'all', world = ui.ranking?.world ?? 2) {
    if (scope === 'friends' && (!cloud.isLoggedIn() || cloud.isGuest())) scope = 'all';
    const same = ui.ranking?.sort === sort && ui.ranking?.scope === scope && ui.ranking?.world === world;
    ui.ranking = { sort, scope, world, players: same ? ui.ranking.players : null, me: same ? ui.ranking.me : null };
    ui.invalidate();
    cloud.leaderboard(sort, scope, world)
      .then((res) => { if (ui.ranking.sort === sort && ui.ranking.scope === scope && ui.ranking.world === world) ui.ranking = { sort, scope, world, players: res.players, me: res.me }; })
      .catch((err) => { ui.ranking = { sort, scope, world, error: err.status ? err.message : 'Serveur injoignable : classement indisponible.' }; })
      .finally(() => ui.invalidate());
    if (scope === 'friends' || !ui.friends) this.loadFriends();
  },
  // v9.3.2 : guilde (Objectifs › Guilde) : sa guilde, la recherche et le classement des guildes.
  loadGuild({ q = ui.view?.guildQ ?? '', mode = ui.guild?.mode ?? 'global' } = {}) {
    if (!cloud.isLoggedIn() || cloud.isGuest()) { ui.guild = { needAccount: true }; ui.invalidate(); return; }
    ui.guild = { ...(ui.guild ?? {}), busy: true, mode, ranking: ui.guild?.mode === mode ? ui.guild.ranking : null };
    ui.invalidate();
    Promise.all([cloud.guild(), cloud.guilds(q), cloud.wbRanking(mode)])
      .then(([data, list, ranking]) => { ui.guild = { ...ui.guild, data, list: list.guilds, ranking, busy: false, error: null }; })
      .catch((err) => { ui.guild = { ...ui.guild, busy: false, error: err.status ? err.message : 'Serveur injoignable.' }; })
      .finally(() => ui.invalidate());
  },
  guildDo(action, body = {}) {
    const call = action === 'create' ? cloud.guildCreate(body) : cloud.guildAction(action, body);
    call.then((res) => { ui.guild = { ...ui.guild, message: action === 'join' && res.status === 'requested' ? 'Demande envoyée au chef de la guilde.' : '', error: null }; this.loadGuild(); })
      .catch((err) => { ui.guild = { ...ui.guild, error: err.status ? err.message : 'Serveur injoignable.' }; ui.invalidate(); });
  },
  loadFriends(message = '', error = false) {
    if (!cloud.isLoggedIn() || cloud.isGuest()) return;
    cloud.friends()
      .then((res) => { ui.friends = { ...res, message, error }; })
      .catch((err) => { ui.friends = { ...(ui.friends ?? { friends: [], incoming: [], outgoing: [] }), message: err.message || 'Amis indisponibles', error: true }; })
      .finally(() => ui.invalidate());
  },
  friendAction(kind, pseudo) {
    const name = String(pseudo ?? '').trim();
    if (!name) return;
    const call = kind === 'add' ? cloud.addFriend(name) : kind === 'accept' ? cloud.acceptFriend(name) : cloud.removeFriend(name);
    call
      .then((res) => {
        const text = kind === 'remove' ? `${name} retiré.` : res?.status === 'friends' ? `Vous êtes maintenant ami avec ${res.pseudo}.` : `Demande envoyée à ${res?.pseudo ?? name}.`;
        ui.typed = {};
        this.loadFriends(text);
        if (ui.ranking?.scope === 'friends') this.loadRanking();
      })
      .catch((err) => { ui.friends = { ...(ui.friends ?? {}), message: err.message || 'Action impossible', error: true }; ui.invalidate(); });
  },
  cloudListed(listed) {
    cloud.setListed(listed)
      .then(() => {
        try { localStorage.setItem('idle-rpg.cloud-listed', listed ? '1' : '0'); } catch { /* indisponible */ }
        setCloudMessage(listed ? 'Vous apparaissez dans le classement.' : 'Vous êtes masqué du classement.');
      })
      .catch((err) => setCloudMessage(err.message || 'Mise à jour impossible', true));
  },
  cloudDelete(password) {
    cloud.deleteAccount(password)
      .then(() => { ui.typed = {}; setCloudMessage('Compte et sauvegarde cloud supprimés. La partie reste sur cet appareil.'); })
      .catch((err) => setCloudMessage(err.message || 'Suppression impossible', true));
  },
  setGithubToken(value) {
    const token = String(value ?? '').trim();
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY);
    } catch { /* stockage indisponible */ }
    ui.toast(token ? 'Jeton GitHub enregistré sur ce PC.' : 'Jeton GitHub supprimé.', '#8ef0a0');
    this.checkUpdate();
  },
  openReleases() {
    if (window.desktop?.openReleases) window.desktop.openReleases();
    else window.open(ui.updateInfo?.release?.url ?? RELEASES_PAGE, '_blank', 'noopener');
  },
  setWindowSize(preset) {
    if (!window.desktop) return;
    ui.forgetSideGrow();
    window.desktop.setSizePreset(preset);
  },
  saveNow() {
    save();
    ui.toast('Partie sauvegardée');
    ui.invalidate();
  },
  // Test des gains hors ligne : version dev seulement (il applique les vrais gains, sans limite).
  simulateAbsence(seconds) {
    if (!BUILD.cheats) return;
    const now = Date.now();
    runOffline(now - seconds * 1000, now);
  },
  // v9.1.0 : réinitialisation confirmée par la saisie de EFFACER (fenêtre du jeu), puis rechargement : journal,
  // état de l'interface, prévision et tutoriel repartent de zéro.
  reset() {
    clearSave(store);
    state = createNewState(Date.now());
    saveGame(state, store, Date.now());
    reloadPage();
  },
  // Export : fichier .json (téléchargé) ou code à copier.
  exportSave(kind = 'file') {
    save();
    const json = store.getItem(SAVE_KEY) ?? JSON.stringify(state);
    if (kind === 'code') {
      const code = encodeSaveCode(json);
      ui.view.exportCode = code;
      navigator.clipboard?.writeText(code).then(() => ui.toast('Code de sauvegarde copié.', '#8ef0a0'), () => ui.toast('Code affiché ci-dessous : copiez-le.'));
      ui.invalidate();
      return;
    }
    const d = new Date();
    const name = `idle-rpg-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-niv${state.level}.json`;
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    ui.toast(`Partie exportée : ${name}`, '#8ef0a0');
  },
  // Import : la partie est validée, l'actuelle est copiée à part, puis le jeu redémarre sur la partie importée.
  importSave(text) {
    const r = parseImport(text, BALANCE, Date.now());
    if (r.error) { ui.toast(r.error, '#ff8a8a'); return false; }
    try {
      if (!writeImported(r.state, store)) throw new Error('écriture');
    } catch {
      ui.toast('Import impossible : stockage plein ou bloqué.', '#ff8a8a');
      return false;
    }
    reloadPage();
    return true;
  },
};

const ui = new UI(document.getElementById('app'), actions);
ui.resizeScene = resizeScene; // v10.0 (1) : la colonne du bas peut demander une scène plus courte
ui.renderer = renderer;
window.__layoutColumn = () => ui.layoutColumn();
if (BUILD.cheats) import('./core/cheat-codes.js').then((m) => { cheatCodes = m; ui.cheatCodes = m; setTestShift(state.cheats?.dayShift ?? 0); ui.invalidate(); }); // v10.24.3 : calendrier de test repris

// Compte et sauvegarde cloud (optionnels) : le jeu fonctionne sans, via localStorage.
const platform = window.desktop ? 'windows' : window.Capacitor?.isNativePlatform?.() ? 'android' : 'web';
const cloud = createCloudClient({ baseUrl: CLOUD_BASE, storage: store, client: { platform, version: GAME_VERSION } });
const cloudView = { busy: false, message: '', error: false, enabled: BUILD.cloud };
// v9.3.0 : LIVE-OPS — config lue sur le serveur au démarrage puis toutes les 5 min (core/live.js, docs/live-ops.md).
// Jamais contre le vrai serveur pendant les tests automatisés (seulement en local, même origine que /play/).
// Tests automatisés seulement : ?livepoll=N (secondes) raccourcit l'intervalle pour la démo de bout en bout.
const livePoll = navigator.webdriver ? Number(new URLSearchParams(location.search).get('livepoll')) * 1000 : 0;
// v10.14 : fin de l'échange d'une Fête → monnaie restante convertie en éclats (une fois par fête).
const settleFestsNow = () => { const s = settleFests(state); if (s > 0) done(true, `Fin de la fête : monnaie restante convertie en ${formatNumber(s)} éclats`, '#7fd4ff'); };
// v10.23 (B3) : écus et Lueurs de l'ancien calendrier changés en éclats, une seule fois (le message ne sort que s'il restait quelque chose).
const settleLegacyNow = () => { const r = settleLegacyEvents(state); if (r.shards > 0) done(true, legacyMessage(r), '#7fd4ff'); };
setInterval(settleLegacyNow, 60000);
setTimeout(settleLegacyNow, 3000);
setInterval(settleFestsNow, 60000);
setTimeout(settleFestsNow, 3000);
startLive({ base: CLOUD_BASE, storage: store, enabled: BUILD.cloud && (!navigator.webdriver || CLOUD_BASE === ''), onChange: () => ui.invalidate(), ...(livePoll >= 1000 ? { every: livePoll } : {}) });
ui.cloud = cloudView;
// v9.1.3 (doc4 lot 7) : score en ligne d'un perso (lu par ui/score-board.js) ; jamais en version dev (cloud coupé).
ui.fetchScores = BUILD.cloud ? (unit) => cloud.scores(unit) : null;
function setCloudMessage(text, error = false) {
  cloudView.busy = false;
  cloudView.loggedIn = cloud.isLoggedIn();
  cloudView.pseudo = cloud.pseudo() ?? '';
  cloudView.guest = cloud.isGuest();
  cloudView.optedOut = cloud.optedOut();
  try { cloudView.listed = localStorage.getItem('idle-rpg.cloud-listed') !== '0'; } catch { cloudView.listed = true; }
  cloudView.message = text;
  cloudView.error = error;
  ui.invalidate();
}
// Recharge la partie depuis le localStorage (après une synchronisation qui a ramené une partie plus récente).
function reloadFromStore() {
  const next = loadGame(store, BALANCE, Date.now());
  if (next.source === 'newer') return;
  state = next.state;
  world = createCombat(state);
  ui.invalidate();
}
// v9.1.1 : au premier lancement, un compte invité « joueurXXXXXX » est créé tout seul et la progression est
// sauvegardée sur le serveur. Pas si le joueur s'est déconnecté exprès (il se reconnecte quand il veut).
// Jamais pendant les tests automatisés (CI, smoke) : ils ne doivent pas créer de comptes sur le vrai serveur.
function canCreateGuest() {
  return !cloud.optedOut() && !navigator.webdriver && !window.desktop?.automated;
}
async function ensureGuest() {
  if (cloud.isLoggedIn() || !canCreateGuest()) return;
  await cloud.guest();
}
// v10.48 (lot 5) : économie serveur. Invité ou serveur sans autorité : tout reste sur l'appareil, comme avant.
let lastSync = null;
let paymentKind = null;
let checkoutAt = 0; // paiement PC ouvert : achats relus à chaque synchronisation pendant 30 min
async function refreshServerEconomy(force = false) {
  if (!cloud.isLoggedIn() || cloud.isGuest()) { setServerEconomy(null); setPaymentProvider(null); paymentKind = null; return; }
  if (!force && Date.now() - serverEconomy.checkedAt < 10 * 60000 && Date.now() - checkoutAt > 30 * 60000) return; // au plus toutes les 10 min
  let info = null;
  try { info = await cloud.economy(); } catch (err) { if (!(err instanceof CloudError) || err.status !== 404) throw err; } // 404 : serveur plus ancien
  setServerEconomy(info);
  const provider = serverPaymentProvider({ cloud, platform, openUrl: (url) => (window.desktop?.openExternal ? window.desktop.openExternal(url) : window.open(url, '_blank', 'noopener')) });
  setPaymentProvider(provider);
  paymentKind = provider?.kind ?? null;
  if (info?.authority || info?.payments?.stripe || info?.payments?.google) {
    const list = await cloud.storePurchases().catch(() => null);
    const got = list ? deliverServerPurchases(state, list.purchases, deliver) : [];
    if (got.length) { save(); ui.toast(`Achat livré : ${got.map((g) => offerName(g.productId)).join(', ')}`, '#7fe0a0'); ui.invalidate(); }
  }
}
const offerName = (id) => { try { return offerById(id)?.name ?? id; } catch { return id; } };

async function cloudSync(manual = false, preferRemote = false) {
  if (!BUILD.cloud || cloudView.busy) return;
  if (!cloud.isLoggedIn() && !canCreateGuest()) return;
  cloudView.busy = true;
  try {
    await ensureGuest();
    if (!cloud.isLoggedIn()) { cloudView.busy = false; return; }
    // Sauvegarde locale juste avant l'envoi (jamais avant le calcul hors ligne du lancement : sans compte et
    // sans invité possible, on est sorti plus haut).
    // v9.1.3 : jamais d'envoi quand l'écriture est bloquée (partie d'une version plus récente) : la partie en
    // mémoire est périmée et écraserait la migration faite ailleurs.
    if (saveBlocked) { cloudView.busy = false; return; }
    save();
    lastSync = await syncOnce({ client: cloud, storage: store, preferRemote, maxSaveVersion: SAVE_VERSION });
    const { action, newerVersion } = lastSync;
    if (action === 'newer') {
      saveBlocked = true;
      cloudView.busy = false;
      setCloudMessage('Votre partie en ligne vient d\'une version plus récente du jeu : mets le jeu à jour. Rien n\'est écrasé.', true);
      ui.showNewerSave(newerVersion);
      return;
    }
    if (action === 'pull') reloadFromStore();
    // v10.48 (lot 5) : sauvegarde corrigée par le serveur (économie serveur) : seul l'écart est appliqué, puis l'état de
    // l'économie (autorité, paiements branchés) et les achats payés ailleurs (PC : page de paiement) sont relus.
    if (lastSync?.corrected) { applyWalletCorrection(state, lastSync); save(); ui.invalidate(); }
    await refreshServerEconomy(manual || action === 'pull').catch(() => {});
    cloudView.busy = false;
    const when = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    setCloudMessage(manual || action !== 'none' ? `Synchronisé à ${when}` : cloudView.message);
  } catch (err) {
    if (err instanceof CloudError && err.status === 401) {
      // Invité expiré : un nouvel invité reprendra la partie de l'appareil au prochain essai.
      if (cloud.isGuest()) { cloud.forget(); setCloudMessage(''); return; }
      cloud.logout();
      setCloudMessage('Session expirée : reconnectez-vous.', true);
    } else {
      // 404 sur /api/guest : serveur pas encore en 9.1.1 (pas de compte automatique) ; il reste la création de compte.
      // Serveur joint mais requête refusée (sauvegarde refusée, 409…) : afficher sa raison, pas « injoignable ».
      const reached = err instanceof CloudError && err.status !== 0;
      setCloudMessage(reached && err.status === 404
        ? 'Compte automatique indisponible sur ce serveur : crée un compte joueur ci-dessous. La partie est sauvegardée sur cet appareil.'
        : reached ? `${err.message}. La partie est sauvegardée sur cet appareil.`
          : 'Serveur injoignable : la partie est sauvegardée sur cet appareil.', true);
    }
  }
}
async function cloudAuth(call, okText, preferRemote = false) {
  cloudView.message = '';
  cloudView.error = false;
  if (cloudView.busy) return;
  cloudView.busy = true;
  ui.invalidate();
  try {
    await call();
  } catch (err) {
    setCloudMessage(err instanceof CloudError && err.status !== 0 ? err.message : 'Serveur injoignable.', true);
    return;
  }
  cloudView.busy = false;
  ui.typed = {}; // formulaire envoyé avec succès : nom et mot de passe ne restent pas dans les champs
  await cloudSync(false, preferRemote);
  if (!cloudView.error) setCloudMessage(okText);
}
// Synchronisation périodique et au retour sur l'onglet ; une fois au lancement si déjà connecté.
setInterval(() => { cloudSync(); sendMetrics(state, { base: CLOUD_BASE }); }, 60 * 1000); // v9.6.5 : mesures anonymes (si acceptées, 1 / h)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cloudSync(); });
// Nom et type de compte à jour (renommé depuis un autre appareil), puis première synchronisation.
// Ne pas effacer un message d'erreur posé par la synchronisation (serveur injoignable, pas à jour…).
const refreshCloudView = () => { if (!cloudView.error) setCloudMessage(''); };
if (BUILD.cloud && cloud.isLoggedIn()) cloud.refresh().catch(() => {}).finally(() => { refreshCloudView(); cloudSync(); actions.loadFriends(); });
else cloudSync().then(refreshCloudView);
// Journal de session (v8.5) : depuis le lancement, et pendant la dernière absence.
const sessionJournal = createJournal(state);
let awayJournal = null;
const journals = () => (awayJournal ? [sessionJournal, awayJournal] : [sessionJournal]);
ui.sessionJournal = () => journalSummary(sessionJournal, state);
// Langue (français / anglais) : la page entière est traduite à la volée.
startAutoTranslate(document.body);
initMarquee(); // v10.17 (C) : les textes trop longs défilent
// v9.1.0 : « Mode concentration » et « Effets animés » deviennent « Réduire les animations » (réglage de l'appareil).
if ((state.ui.focus || state.ui.themeFx === false) && !hasPref('motion')) setPref('motion', 'reduce');
state.ui.focus = false;
delete state.ui.themeFx;
// Thème d'interface (v9.0).
if (wornTheme(state) !== 'knight') applyTheme(wornTheme(state)); // v9.2.8 : thème de boutique seulement s'il est possédé

// Musique et sons (moteur procédural) : démarrés au premier geste du joueur (règle des navigateurs).
const sound = createGameAudio();
ui.sound = sound;
const unlockAudio = () => sound.unlock();
window.addEventListener('pointerdown', unlockAudio, { capture: true });
// v9.3.5 : toucher le combat fait réagir l'écran (étincelle + petit coup), 8 fois par seconde au plus.
let lastTap = 0, combo = 0;
let pendingChest = 0; // v9.3.8 : étape du coffre de fin d'étape en attente (0 = aucun)
document.getElementById('scene')?.addEventListener('pointerdown', (e) => {
  // v9.3.8 (2.1) : plus de bouton « Combat » — toucher la scène ferme le panneau ouvert (sinon : petit coup).
  if (ui.tab) { ui.closePanel(); return; }
  const now = performance.now();
  if (now - lastTap < 125) return;
  combo = now - lastTap < 800 ? combo + 1 : 1; // v9.3.8 (4) : compteur de combo
  lastTap = now;
  const hit = tapHit(state, world, rng);
  if (combo >= 3) {
    const c = document.getElementById('tap-combo') ?? Object.assign(document.createElement('div'), { id: 'tap-combo' });
    if (!c.isConnected) document.getElementById('stage-area')?.appendChild(c);
    c.textContent = `Combo ×${combo}`;
    c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
    clearTimeout(c.hideT); c.hideT = setTimeout(() => c.remove(), 900);
  }
  const fx = document.createElement('span');
  fx.className = 'tap-spark';
  fx.textContent = hit ? formatNumber(Math.max(1, Math.round(hit.damage))) : '';
  fx.style.left = `${e.clientX}px`;
  fx.style.top = `${e.clientY}px`;
  document.body.appendChild(fx);
  setTimeout(() => fx.remove(), 450);
});
window.addEventListener('keydown', unlockAudio, { capture: true });
document.addEventListener('click', (e) => { if (e.target.closest('button')) sound.play('click', { volume: 0.5 }); }, { capture: true });
// v9.5.1 (4.4) : écran Préparation, une fois par monde (arrivée) et une fois avant son boss de fin (étape 20).
// Jamais en mode (donjon, Tour, défi), jamais en test automatisé ; le combat continue derrière.
// v9.6.1 (2.7) : en entrant dans un monde ou un mode, le Build qui y est attaché s'applique tout seul.
let lastBindCtx = null;
function autoBuild(enc) {
  const ctx = bindContext(state, enc.zoneIndex, isBossStage(state.stage));
  if (ctx === lastBindCtx) return;
  lastBindCtx = ctx;
  const i = boundLoadout(state, ctx);
  if (i < 0) return;
  const r = applyLoadout(state, i, BALANCE, itemPower);
  if (r) { ui.toast(`Build « ${state.loadouts[i].name} » appliqué`, '#9fe0a0'); ui.invalidate(); }
}

function preparationCheck(enc) {
  if (state.dungeon || state.tower || state.challenge || state.worldRun || navigator.webdriver || state.ui.prep === false) return;
  if ((state.records?.bossesDefeated ?? 0) < 3 || !Object.keys(state.companions.owned).length) return; // après les premières minutes
  if (Math.max(state.maxStage ?? 1, state.records?.bestStage ?? 1) < 25) return; // v10.33 (A.2) : la Préparation (éléments, +50 %) n'arrive pas avant l'étape 25
  const zi = enc.zoneIndex;
  const bossStage = stageInZone(state.stage) === BALANCE.stages.stagesPerZone;
  const hint = bossStage ? `prep-boss-${zi}` : `prep-${zi}`;
  if ((state.ui.hints ?? []).includes(hint)) return;
  state.ui.hints = [...(state.ui.hints ?? []), hint];
  setTimeout(() => {
    const advice = bestTeam(state);
    ui.showPreparation({ zoneIndex: zi, boss: bossStage ? bossesForStage(state.stage)[0] : ZONES[zi]?.bosses?.[0], advice, kind: bossStage ? 'boss' : 'world' });
  }, bossStage ? 400 : 4600);
}

// v9.3.9 (2.3) : à la mort d'un monstre, ses pièces volent de la scène vers le compteur d'or (au plus ~3 fois par s).
let killFlyAt = 0;
function killCoinsFx(event) {
  const now = performance.now();
  if (now - killFlyAt < 320 || ui.calm || document.hidden) return;
  const d = renderer.deaths?.get(event.enemyId);
  const target = document.querySelector('#topbar [data-currency="gold"]');
  // v10.19 (7.3) : les pièces passent derrière les fenêtres : rien ne vole par-dessus une fenêtre ouverte (modale, ou panneau
  // sur téléphone, qui couvre le chemin de la scène au compteur d'or ; ex. « Niv. 32 » dans Équipement).
  // v10.44 : ce test (sans lecture de taille) passe avant offsetWidth, qui forçait un recalcul des styles sous un menu.
  if (document.querySelector('#modal:not(.hidden)') || (ui.root.classList.contains('m-phone') && ui.root.classList.contains('panel-open'))) return;
  if (!d || !target?.offsetWidth) return;
  killFlyAt = now;
  const r = renderer.canvas.getBoundingClientRect();
  flyTo('gold', [r.left + (d.x * r.width) / renderer.width, r.top + (d.y * r.height) / renderer.height], target, event.boss ? 8 : 2);
}
// v9.3.9 (2.4) : un achat ou une amélioration réussis sonnent ; un bouton grisé touché fait un petit « non ».
addEventListener('idle-sfx', (e) => sound.play(e.detail === 'deny' ? 'error' : 'upgrade', { volume: e.detail === 'deny' ? 0.4 : 0.6 }));

// Version bureau (Electron) : options de fenêtre exposées par desktop/preload.cjs.
if (window.desktop) {
  window.desktop.getInfo().then((info) => {
    ui.desktop = info;
    // v9.0.2 : la dernière mise à jour n'a pas pu s'installer → on le dit et on propose de réessayer.
    if (info.updateFailed) ui.showUpdateFailed(info.updateFailed);
    ui.invalidate();
  });
}
// Vérification discrète des mises à jour au lancement.
// (désactivée pendant les tests automatisés : pas d'appel réseau réel, voir tools/smoke.mjs).
// Jeu du site : toujours à jour, aucune vérification GitHub.
setTimeout(() => { if (!navigator.webdriver && !ui.desktop?.smoke && !playsOnSite(ui)) actions.checkUpdate(true); }, 4000);

// Gains hors ligne depuis la dernière sauvegarde.
// v9.0.3 : exposition auto des objets ancestraux déjà dans le sac ou le coffre.
if (state.ui.autoMuseum !== false) exposeAll(state);
state.sessionGoals = newSessionGoals(state); // v9.6.5 (9.5)
ui.bootState = state; // fenêtre de retour affichée avant le premier rendu (ui.state encore vide)
if (startCatchUp(state, state.lastSaved)) setTimeout(() => ui.toast('Bon retour ! Bonus de rattrapage : or et XP ×1,5 pendant 2 h de jeu', '#ffd54a'), 1500); // v9.6.5 (10.10)
if (loaded.source === 'main' || loaded.source === 'backup') runOffline(state.lastSaved, Date.now());
else save();
// v9.1.0 : le joueur est prévenu quand sa partie n'est pas lue normalement.
if (loaded.source === 'newer') setTimeout(() => ui.showNewerSave(loaded.newerVersion), 300);
else if (loaded.source === 'new' && loaded.damaged) setTimeout(() => ui.showBrokenSave(), 2500); // v10.30 ; v10.48 (n° 15) : fenêtre simple + « Importer une sauvegarde » (avant : nom technique de la clé)
else if (loaded.source === 'backup') setTimeout(() => ui.toast('Sauvegarde principale illisible : la partie a repris sur la copie de secours.', '#ffb36b'), 2500);
if (storageMissing) setTimeout(() => ui.toast('⚠ Stockage indisponible : la partie ne sera pas conservée à la fermeture.', '#ff8a8a'), 3000);

// Cinématiques (v8.1) : au lancement, puis à chaque arrivée dans un nouveau monde (en avançant).
const cinematicsOn = () => state.ui.cinematics !== false && !navigator.webdriver && !ui.desktop?.smoke;
setTimeout(() => {
  if (!cinematicsOn()) return;
  const zone = ZONES[currentEncounter(state).zoneIndex];
  if (loaded.source !== 'new') setTimeout(() => ui.showLoginPopup?.(), 4800); // v9.3.8 (4) : cadeau du jour à l'ouverture
  if (loaded.source !== 'new' && !navigator.webdriver) setTimeout(() => ui.showRift?.(true), 9000); // v9.9 (K10) : Faille du jour, après « Bon retour »
  if (loaded.source === 'new') {
    // v9.3.7 : prologue « La chute du héros » à la toute première connexion (une seule fois), puis le titre.
    const intro = () => playCinematic({ kicker: 'Une nouvelle légende', title: 'Ascendrya', line: 'Tout reprendre, monde après monde.' });
    if ((state.ui.hints ?? []).includes(PROLOGUE_HINT)) intro();
    else {
      // v9.7.1 (lot 1) : prologue jouable ; la sauvegarde n'est écrite qu'au réveil (bénédiction, nom).
      playPrologue({ reduced: matchMedia('(prefers-reduced-motion: reduce)').matches || state.ui.focus === true, state, onDone: (choice = {}) => {
        state.ui.hints = [...(state.ui.hints ?? []), PROLOGUE_HINT];
        if (choice.blessing) grantBlessing(state, choice.blessing);
        if (choice.name) state.heroName = choice.name;
        save();
        renderer.hero.respawn = 1; // il se relève
        playCinematic({ kicker: 'Réveil', title: 'Plaines verdoyantes', line: 'Reprends tout. Reviens plus fort.' });
      } });
    }
  }
  else playCinematic({ kicker: 'Bon retour', title: zone.name, line: `Étape ${stageLabel(state.stage)} — la bataille continue.`, zone: zone.id });
}, 600);
// v8.4 : sauvegarde d'avant le nouvel équilibrage → or des améliorations remboursé, on l'annonce.
// v8.5 : nouvel arbre de talents → fragments de l'ancien rendus, on l'annonce.
if (state.migrationTalentRefund) {
  const refund = state.migrationTalentRefund;
  delete state.migrationTalentRefund;
  save();
  setTimeout(() => ui.showTreeNotice(refund), 1700);
}
if (state.migrationRefund) {
  const refund = state.migrationRefund;
  delete state.migrationRefund;
  save();
  setTimeout(() => ui.showRebalanceNotice(refund), 1500);
}
// v9.7.1 (lot 4) : moments forts — une courte scène (cinématique) et un écran de récompense, une seule fois chacun.
function highlight(id, title, line, { quiet = false } = {}) {
  const seen = state.ui.hints ?? [];
  if (seen.includes(`hl-${id}`)) return;
  state.ui.hints = [...seen, `hl-${id}`].slice(-150);
  state.gems += 25;
  if (quiet) return; // v10.18 (4.5) : marqué vu sans annonce (récompense inchangée)
  if (ui.moment) ui.moment({ kicker: 'Moment fort', title, line }); // v10.16 : file d'annonces (jamais par-dessus une fenêtre)
  else playCinematic({ kicker: 'Moment fort', title, line });
  setTimeout(() => ui.toast(`${title} +25 gemmes`, '#ffd23f'), 2400);
  save();
}
// v9.7.1 (lot 6) : premier jeu ensemble de deux compagnons liés — courte scène (deux répliques), une seule fois.
// v10.33 (B.6) : la scène « Lien » attend que « Bon retour » (fenêtre ou cinématique), les cartes, bulles et panneaux soient
// fermés ; pendant la scène (.cinematic), cartes « Nouveau », bulles et cartes d'objet attendent à leur tour.
const bondBusy = () => !document.getElementById('modal').classList.contains('hidden') || Boolean(ui.tab || ui.howtoOpen || document.querySelector('.learn-card, .howto-card, .res-bubble, .best-card, .tour, .cinematic, .summon-fx, #prologue, .wb-overlay'));
function highlightBond(b) {
  const seen = state.ui.hints ?? [];
  if (seen.includes(`bond-${b.id}`)) return;
  if (bondBusy()) return; // pas marquée vue : elle revient à la seconde suivante
  state.ui.hints = [...seen, `bond-${b.id}`].slice(-150);
  playCinematic({ kicker: 'Lien', title: b.name, line: b.scene.join('  ') });
  [...document.querySelectorAll('#stage-area > .cinematic')].pop()?.classList.add('cine-lien');
  save();
}
// v9.7.1 (lot 3) : partie neuve → systèmes ouverts par mini-quêtes (une ancienne partie garde tout ce qui était ouvert).
// Tests automatisés (navigateur piloté) : tout reste ouvert, comme le tutoriel qui ne s'y lance pas (sauf ?quests).
if (loaded.source === 'new' && !state.unlocks && (!navigator.webdriver || location.search.includes('quests'))) { state.unlocks = { done: [], base: { ...state.records } }; state.ui.simple = true; state.ui.menusOpen = []; } // v9.7.1 : mode simple par défaut ; v10.19 (6.3) : menus du bas ouverts un par un
document.documentElement.classList.toggle('simple', state.ui.simple === true);
// v9.8 (A) : sécurité — un monstre ordinaire qui demanderait plus de 60 s : le héros redescend tout seul au dernier
// endroit rentable (même étape au cycle précédent, sinon l'étape d'avant) et y reste ; bandeau clair.
setInterval(() => {
  if (state.tower || state.challenge || state.dungeon || state.worldRun || state.worldBossRun) return;
  const front = world.enemies.find((e) => !e.boss && e.hp > 0);
  const dps = world.heroStats?.dps ?? 0;
  if (!front || dps <= 0 || front.maxHp / dps <= TOO_LONG) return;
  const per = stagesPerCycle();
  const cycleBack = state.stage > per;
  const back = cycleBack ? state.stage - per : state.stage - 1;
  if (back < 1) return;
  state.autoAdvance = false;
  state.farmBoss = null;
  changeStage(state, world, back);
  const label = cycleBack ? `Cycle ×${Math.floor((back - 1) / per) + 1}` : `l'étape ${stageLabel(back)}`;
  ui.banner(`⚠ Trop dur ici : retour à ${label}`, 'warn');
  state.ui.wallAt = state.playSeconds ?? 0; // v9.8 (I5) : mur détecté → la barre propose de Renaître
  ui.toast('Les monstres demandaient plus d\'une minute chacun. Améliore-toi, puis « Avancer ▶ ».', '#ffb36b');
}, 5000);
const TOO_LONG = 60;
// v9.10 (1) : Veillée automatique (règle dans core/vigil.js).
function vigilAllowed(st) {
  return vigilRule(st, {
    phone: !!window.Capacitor?.isNativePlatform?.() || matchMedia('(pointer: coarse)').matches,
    fullscreen: !!document.fullscreenElement || (innerWidth >= screen.width - 2 && innerHeight >= screen.height - 2),
  });
}
setInterval(() => {
  // v9.7.1 (lot 4) : étoiles des mondes terminés, moments forts (premier monde, premier Légendaire, première Renaissance).
  // v10.18 (4.5) : plusieurs mondes terminés d'un coup : seul le dernier est fêté, une fois ; les autres sont marqués vus.
  const wm = worldMoments(updateStars(state));
  for (const w of wm.quiet) highlight(`world-${w}`, `Monde ${w + 1} terminé !`, '', { quiet: true });
  if (wm.show !== null) { const w = wm.show; highlight(`world-${w}`, `Monde ${w + 1} terminé !`, `${worldStars(state, w).filter(Boolean).length} étoile(s) sur 3. Le Colosse t'attend pour un face-à-face.`); }
  if (state.records.rebirths > 0) highlight('first-rebirth', 'Première Renaissance !', 'Tu repars plus fort : tes compagnons, tes talents et tes ensembles restent.');
  for (const b of activeBonds(state)) highlightBond(b); // v9.7.1 (lot 6) : liens entre compagnons
  // v9.9 (K12) : Veillée automatique après 5 minutes sans toucher (réglable dans Paramètres).
  // v10.44 : vigilAllowed (matchMedia, taille de l'écran : recalcul des styles forcé) n'est évalué qu'en dernier, quand le reste est vrai.
  if (!ui.sleeping && !document.hidden && performance.now() - (ui.userAt ?? 0) > 300000 && performance.now() > 300000 && vigilAllowed(state)
    && document.getElementById('modal').classList.contains('hidden') && !ui.tab && !navigator.webdriver && !document.querySelector('.wb-overlay, #prologue')) ui.sleepMode(true);
  // v9.9 (K8) : rencontre de route (jeu actif : fenêtre visible et une action du joueur depuis moins de 5 minutes).
  const active = !document.hidden && performance.now() - (ui.userAt ?? -1e9) < 300000 && (!navigator.webdriver || location.search.includes('road'));
  if (state.road?.open && !document.querySelector('.road-bubble')) ui.showEncounter(encounterView(state));
  else if (active && roadDue(state) && document.getElementById('modal').classList.contains('hidden') && !document.querySelector('#prologue, .cinematic, .wb-overlay')) ui.showEncounter(rollEncounter(state, rng));
  // v9.8 (0.7) : premier monde d'un autre élément : la roue apparaît, expliquée en une bulle.
  if (state.unlocks && !state.unlocks.legacy && wheelShown(state)) highlight('element-wheel', 'Nouvel élément : l\'Eau', 'Feu > Nature > Eau > Feu : +50 % contre le bon élément. La roue est dans Équipement.');
  // v10.1 (P1 §2.1) : « Comment jouer » (3 cartes, une seule fois, partie neuve), puis les cartes de déblocage.
  if (!navigator.webdriver || location.search.includes('learn')) {
    if (!state.unlocks?.legacy && !(state.ui.hints ?? []).includes('howto') && (state.records?.bossesDefeated ?? 0) < 1 && !ui.howtoOpen && !document.querySelector('#prologue, .cinematic, .tour, #modal:not(.hidden)')) showHowTo(ui); // v10.33 : pas pendant la visite guidée ni une fenêtre
    else maybeLearnCard(ui, state);
    maybeBastionCard(ui, state); // v10.3 (partie 10) : une carte par bâtiment qui arrive
  }
  // v10.2 (P3) : meilleure étape du jour (courbe des Statistiques), 60 jours gardés.
  { const d = new Date().toISOString().slice(0, 10), rb = (state.records.dayBest ??= {}); rb[d] = Math.max(rb[d] ?? 0, state.records.bestStage ?? state.maxStage ?? 1);
    const ks = Object.keys(rb); if (ks.length > 60) for (const k of ks.sort().slice(0, ks.length - 60)) delete rb[k]; }
  // v10.1 (P1 §2.3) : première apparition d'une ressource → une bulle « ce que c'est », une seule fois.
  firstResourceBubble(ui, state);
  const q = advanceUnlocks(state);
  if (!q) return;
  ui.unlockFly?.(q.id); // v9.8 (G6)
  ui.celebrate?.(`unlock-${q.id}`, 'Nouveau !', q.label);
  ui.toast(`${q.label} : débloqué !${q.story ? ` ${companionById(q.story)?.name ?? ''} te rejoint.` : ''}`, '#7fe0a0');
  save();
  ui.invalidate();
}, 1000);
// v9.0.6 : découverte guidée — après la cinématique et une fois les fenêtres d'accueil (absence, annonces) fermées.
// Jamais pendant les tests automatisés (sauf ?tour dans l'adresse).
if ((state.ui.tour !== 'done' || (state.ui.tourV ?? 1) < TOUR_VERSION) && (!navigator.webdriver || location.search.includes('tour'))) {
  let waited = 0;
  const tryTour = () => {
    waited += 1;
    // v9.7.1 : jamais pendant le prologue (la bulle bloquait « Passer ⏭ ») ni avant qu'il ait été vu sur une partie neuve.
    const prologuePending = loaded.source === 'new' && cinematicsOn() && !(state.ui.hints ?? []).includes(PROLOGUE_HINT);
    const busy = prologuePending || !document.getElementById('modal').classList.contains('hidden') || document.querySelector('.cinematic, .summon-fx, #prologue');
    if (busy && waited < 300) { setTimeout(tryTour, 1000); return; }
    maybeStartTour(ui, state);
  };
  setTimeout(tryTour, navigator.webdriver ? 300 : 4200);
}
announceSynergies(); // mémorise les synergies du chargement (seules les nouvelles seront annoncées)
let lastZoneKey = null;
let lastCinematicAt = -Infinity;
// v8.9 : transition en nuages à chaque changement de lieu (campagne ↔ donjon, tour, défi), au plus une toutes les 8 s.
function placeTransition(kicker, title, line = '', zone = null) {
  const now = performance.now();
  if (!cinematicsOn() || now - lastCinematicAt < 8000) return;
  lastCinematicAt = now;
  playTransition({ kicker, title, line, zone, duration: 3000 });
}
function backToCampaign() {
  const zone = ZONES[currentEncounter(state).zoneIndex];
  placeTransition('Retour à la campagne', zone.name, `Étape ${stageLabel(state.stage)}`, zone.id);
}
const RETURN_EVENTS = new Set(['dungeonComplete', 'dungeonFailed', 'towerFailed', 'towerCollapsed', 'challengeFailed', 'worldEnded']);
// Animation de changement de monde : en campagne (nouveau monde en avançant) et, v8.7, dans la Tour de
// l'Éternité (nouveau décor tous les 10 étages). Au plus une toutes les 15 s (combats passés, ×100…).
function watchWorldChange() {
  if (state.dungeon) return;
  const enc = currentEncounter(state);
  const key = state.tower ? `tower:${enc.zoneIndex}` : state.challenge ? `challenge:${enc.zoneIndex}` : `${cycleForStage(state.stage)}:${enc.zoneIndex}`;
  const forward = state.tower ? true : state.stage > (watchWorldChange.lastStage ?? 0);
  const now = performance.now();
  if (lastZoneKey !== null && key !== lastZoneKey && forward && !state.challenge && cinematicsOn() && now - lastCinematicAt > 15000) {
    lastCinematicAt = now;
    if (state.tower) {
      playTransition({ kicker: `Tour de l'Éternité · étage ${state.tower.floor}`, title: ZONES[enc.zoneIndex].name, line: 'Les murs de la tour changent : un nouveau monde s\'élève.', zone: ZONES[enc.zoneIndex].id, duration: 3200 });
    } else {
      const cycle = cycleForStage(state.stage);
      worldCinematic(ZONES[enc.zoneIndex], cycle ? ` · difficulté ×${cycle + 1}` : '');
    }
  }
  lastZoneKey = key;
  preparationCheck(enc);
  watchWorldChange.lastStage = state.stage;
}

// Simulation à pas fixe, pilotée par l'horloge murale pour rattraper les retards
// (onglet en arrière-plan, minuterie ralentie). Une longue interruption (veille)
// est traitée comme une absence hors ligne.
// v8.5 (anti-gel) : chaque appel ne calcule qu'au plus TICK_BUDGET_MS de simulation ; le retard qui
// dépasse MAX_BACKLOG_SECONDS (temps réel) est abandonné au lieu d'être rattrapé d'un bloc. Avant, une
// fenêtre ralentie par Windows pouvait demander des centaines de milliers de pas d'un coup → écran noir.
const TICK_BUDGET_MS = 25;
const MAX_BACKLOG_SECONDS = 1;
let lastWall = Date.now();
let accumulator = 0;
let lastMissionCheck = 0;
let lastSweep = 0;
let awaySeconds = 0; // fenêtre masquée et minuterie très ralentie : crédité en gains hors ligne au retour
const perf = { simulated: 0, real: 0, effective: 1, worstTickMs: 0, stalls: 0, lastStall: null, steps: 0, fps: 0 };
ui.perf = perf;
function tick() {
  const now = Date.now();
  // Réinitialisations journalières / hebdomadaires / mensuelles et connexion du jour.
  if (now - lastMissionCheck >= 1000) {
    lastMissionCheck = now;
    refreshMissions(state, now);
    // v10.3 (partie 10) : le Bastion avance (chantiers, recherches, commandes), même fenêtre masquée ; ce qui finit
    // pendant que le joueur regarde est annoncé d'un message, le reste attend son retour (Carnet, Sceau).
    const bastionEvents = bastionTick(state, now, { away: document.visibilityState === 'hidden' });
    noteAway(state, bastionEvents, now); // v10.4 (6) : « Pendant ton absence »
    maybeBastionAway(ui, state);
    for (const e of bastionEvents) {
      if (e.type === 'opened') ui.news?.('Le Bastion ouvre ses portes : Équipe › Bastion', '#ffd24a', 1);
      else if (e.type === 'delivered') ui.toast(`Commande livrée dans le coffre de butin : ${e.item.name}`, '#7fe0a0');
      else if (!e.away) { ui.toast(`${e.type === 'build' ? 'Chantier terminé' : e.type === 'research' ? 'Recherche terminée' : 'Commande prête'} : ${e.text}`, '#ffd24a'); sound.play('claim', { volume: 0.7 }); }
      ui.invalidate();
    }
    for (const n of takeNotices(state)) ui.toast(workerNoticeText(n), '#ffb36b');
    // v9.1.3 (doc4 lot 4) : cadeau de sortie (ancien « 30 tickets d'événement », en gemmes), une fois par bannière.
    const gift = claimReleaseGift(state, now);
    if (gift) { ui.toast(`Nouvelle bannière : +${formatNumber(gift)} gemmes`, '#9fd8ff'); ui.invalidate(); }
  }
  let dt = (now - lastWall) / 1000;
  lastWall = now;
  if (dt < 0) dt = 0; // horloge reculée : on ignore
  // v9.3.9 (3.7) : pendant le prologue, la partie est en pause (rien n'avance, pas de niveau 4 avant la fin).
  if (document.getElementById('prologue')) { accumulator = 0; return; }
  if (dt > BALANCE.simulation.maxCatchUpSeconds) {
    accumulator = 0;
    // Fenêtre masquée : on garde ce temps pour le rapport de retour (un seul, au lieu d'un par minute).
    if (document.visibilityState === 'hidden') awaySeconds += dt;
    else runOffline(now - dt * 1000, now);
    return;
  }
  // Vitesse des combats choisie par le joueur (×1 ; ×2, ×5, ×10, ×100 par code).
  const speed = simSpeed(state);
  // Combats passés (code SKIPBATTLE) : moitié moins de temps de calcul par appel, pour garder l'affichage fluide.
  const budget = state.cheats.skipBattle ? TICK_BUDGET_MS / 2 : TICK_BUDGET_MS;
  accumulator += dt * speed;
  const stepSeconds = BALANCE.simulation.tickSeconds;
  const t0 = performance.now();
  let steps = 0;
  while (accumulator >= stepSeconds) {
    world.viewEdgeX = renderer.viewEdgeX; // v9.3.9 : entrée des ennemis au bord droit de la scène
    step(state, world, stepSeconds, rng);
    accumulator -= stepSeconds;
    steps += 1;
    if ((steps & 7) === 0 && performance.now() - t0 > budget) break;
  }
  // Le PC ne suit pas : le retard au-delà de ce plafond est abandonné (la vitesse réelle baisse, sans gel).
  accumulator = state.cheats.skipBattle ? 0 : Math.min(accumulator, Math.max(BALANCE.simulation.maxCatchUpSeconds, MAX_BACKLOG_SECONDS * speed));
  // v9.2.4 : fraction du pas en cours, pour que le rendu interpole ennemis et décor entre deux pas (20 pas/s) :
  // sans elle, tout avançait par bonds de 3 images à 60 i/s (marche des ennemis saccadée).
  world.alpha = Math.max(0, Math.min(1, accumulator / stepSeconds));
  const spent = performance.now() - t0;
  perf.steps = steps;
  perf.simulated += steps * stepSeconds;
  perf.real += dt;
  perf.worstTickMs = Math.max(perf.worstTickMs * 0.995, spent);
  if (perf.real >= 2) {
    perf.effective = perf.simulated / perf.real;
    perf.simulated = 0;
    perf.real = 0;
  }
  world.heroStats = computeHeroStats(state);
  // Recyclage « au ramassage » : le sac est trié toutes les 3 s (objets devenus moins bons que l'équipement).
  if (now - lastSweep >= 3000) {
    lastSweep = now;
    // Fusion automatique d'abord (5 objets identiques → rareté supérieure), puis recyclage.
    const fused = autoFuse(state, rng, isUpgrade);
    if (fused.length) {
      for (const j of journals()) noteFused(j, fused.length);
      ui.invalidate();
    }
    const swept = sweepInventory(state);
    if (swept.count) {
      for (const j of journals()) noteRecycled(j, swept.count, swept.gold);
      ui.invalidate();
    }
  }
  if (now - lastSave >= BALANCE.autosaveSeconds * 1000) save();
}
setInterval(tick, SIM_INTERVAL_MS);

let lastFrame = performance.now();
let coveredAt = 0; // v10.24.4 : dernière mise à jour du HUD sous un écran plein cadre
// v10.31 (E1) : sous une page plein écran, seule la petite vignette est visible (la simulation, elle, tourne à plein régime).
// v10.34.0 : 12 dessins/s faisaient « ramer » le combat visible au-dessus des menus (Compagnons, Améliorations…) :
// 30 dessins/s, la bande recopie chaque image neuve (ui/page.js), et les lectures de mise en page par image sont retirées.
const PAGE_SCENE_FPS = 30;
const PAGE_HUD_MS = 200; // v10.43 : HUD caché sous une page, remis à jour 5 fois par seconde
let sceneDrewLast = false; // v10.43 : la scène a été dessinée à l'image précédente (sous une page)
// v10.43 : zone de la scène recopiée dans la bande du téléphone (ui/page.js, copyBand), en pixels du jeu, avec 4 px de marge.
function sceneBandClip(r) {
  const top = r.groundY + 8 - bandHeight(r.scale) / r.scale;
  return { y0: Math.floor(top - 4), y1: Math.ceil(r.groundY + 12) };
}
let sceneDt = 0; // v10.4 : temps à rattraper par le dessin de la scène (une image sur deux pendant une page)
// v10.44 : qualité automatique de la scène (render/scene-quality.js). Seul l'AFFICHAGE change : la toile du combat a moins
// de pixels quand les images/s restent sous 30 pendant 5 s en combat. tick() et la simulation n'en dépendent jamais.
const quality = createQualityGovernor();
let qualityToldAt = 0;
let qualityPref = null;
function applySceneQuality(level, auto) {
  if ((renderer.qualityLevel ?? 0) === level) return;
  const lower = level > (renderer.qualityLevel ?? 0);
  renderer.qualityLevel = level;
  sceneQualityNow.level = level;
  renderer.frameKey = null; // la toile est refaite à la bonne densité (même taille à l'écran, même cadrage)
  resizeScene();
  if (auto && lower && performance.now() - qualityToldAt > 600000) { // dit au plus une fois toutes les 10 min
    qualityToldAt = performance.now();
    ui.toast('Scène allégée pour garder le jeu fluide (Paramètres › Interface › Qualité de la scène).', '#9fd6ff');
  }
}
window.__sceneQuality = () => ({ level: renderer.qualityLevel ?? 0, auto: fixedLevel(devicePref('sceneQuality')) === null, k: renderer.k, canvas: `${renderer.canvas.width}x${renderer.canvas.height}`, changes: quality.changes }); // (outils de mesure)
function frame(ts) {
  const gap = ts - lastFrame;
  const dt = Math.min(0.1, gap / 1000);
  lastFrame = ts;
  // Témoin de performances : images par seconde et « gels » (image affichée plus de 0,5 s après la précédente).
  perf.fps = perf.fps ? perf.fps * 0.95 + (1000 / Math.max(1, gap)) * 0.05 : 60;
  if (gap > 500 && document.visibilityState === 'visible' && ts > 5000) {
    perf.stalls += 1;
    perf.lastStall = { at: Date.now(), ms: gap };
  }
  perf.enemies = world.enemies.length;
  // Fenêtre visible : la simulation avance à chaque image (la minuterie reste le relais
  // quand la fenêtre est masquée et que requestAnimationFrame s'arrête).
  tick();
  for (const event of world.events) {
    // Vitesse ×100 : plus d'effets visuels (flashs, chiffres, secousses) ni de bannières.
    if (simSpeed(state) < 100) renderer.handleEvent(event, world);
    if (event.type === 'kill' && simSpeed(state) < 10) killCoinsFx(event); // v9.3.9 (2.3) : pièces vers le compteur d'or
    ui.handleEvent(event, state);
    if (event.type === 'drop' && event.item?.rarity === 'legendary') highlight('first-legendary', 'Premier Légendaire !', event.item.name); // v9.7.1 (lot 4)
    if (event.type === 'drop') for (const j of journals()) noteDrop(j, event);
    if (RETURN_EVENTS.has(event.type)) backToCampaign();
    sound.handleEvent(event);
  }
  sound.update(state, world, currentEncounter(state).zoneIndex, dt);
  world.events.length = 0;
  watchWorldChange();
  renderer.calm = ui.calm;
  if (!state.dungeon && !state.tower && !state.challenge && !state.worldRun) tickTeamAdvice(state); // v9.5.0 : un pas de calcul par image
  autoBuild(currentEncounter(state)); // v9.6.1 : Build attaché au monde ou au mode
  if (state.sealNews) { ui.toast(`Sceau du monde ${state.sealNews.zone + 1} gagné : son boss de fin est ouvert`, '#ffd24a'); state.sealNews = undefined; } // v9.6.2
  // v9.6.0 (6.3) : première rencontre d'un comportement de monstre → carte courte (une fois par partie).
  for (const e of world.enemies) {
    if (!e.behavior || (state.ui.hints ?? []).includes(`beh-${e.behavior}`)) continue;
    state.ui.hints = [...(state.ui.hints ?? []), `beh-${e.behavior}`];
    ui.showBehaviorCard(e.behavior, Boolean(world.parries?.[e.behavior]));
    break;
  }
  // v9.9 (K12) : Veillée au Camp — le rendu du combat est coupé (seule la simulation tourne), l'écran se met à jour à bas régime.
  if (ui.sleeping) { ui.updateVigil?.(); requestAnimationFrame(frame); return; }
  // v10.2 (P6) : pendant l'Arène sur la carte (plein écran), la scène de campagne n'est pas dessinée (la simulation tourne).
  // v10.4 (partie 1) : page plein écran ouverte → la scène, voilée et recopiée en petit, est dessinée à ≈ 30 i/s.
  // v10.24.4 : idem sous un écran plein cadre opaque (écran de la fête, écran Événements, combat de World Boss) : la scène
  // n'y est pas visible, et la dessiner à 60 i/s derrière faisait chauffer et ramer le téléphone.
  // v10.28 (A) : le combat de World Boss est posé dans <body>, hors de #app : `ui.root.querySelector` ne le trouvait
  // jamais, et la scène de campagne continuait d'être dessinée derrière lui.
  const covered = ui.arenaOpen || Boolean(ui.festHub || ui.events || document.querySelector('.wb-overlay'));
  // v10.43 : menu ouvert en page (#app.page-ui) — seule la vignette (PC) ou la bande (téléphone) montre le combat.
  // La SIMULATION ne change pas (tick() plus haut, chaque image) : seul l'affichage est allégé.
  const paged = !covered && ui.root.classList.contains('page-ui');
  const band = paged && ui.root.classList.contains('page-narrow');
  // Mode « scène voilée » : pas de chiffres de dégâts ni de particules décoratives (même chemin que « Réduire les animations ») ;
  // téléphone : la scène n'est dessinée que dans la bande recopiée (le reste est sous un fond opaque).
  renderer.veiled = paged;
  renderer.viewClip = band && renderer.scale ? sceneBandClip(renderer) : null;
  sceneDt = covered ? 0 : sceneDt + dt;
  // v10.43 : sous une page, au plus PAGE_SCENE_FPS dessins/s ET jamais deux images de suite : sur un téléphone lent (6 à 12 i/s),
  // le menu récupère au moins une image sur deux au lieu de partager chaque image avec le dessin du combat.
  // v10.44 : l'image où le panneau va être redessiné après un geste du joueur (ouverture, achat) ne dessine pas la scène : le
  // menu s'affiche une image plus tôt sur un téléphone lent ; la scène est dessinée à l'image suivante (temps rattrapé).
  const panelDue = paged && ui.dirty && Boolean(ui.tab) && performance.now() - (ui.userAt ?? 0) < 400;
  const sceneDue = !paged || (sceneDt >= 1 / PAGE_SCENE_FPS && !sceneDrewLast && !panelDue);
  { // v10.44 : qualité de la scène, mesurée et changée en combat seulement (aucun menu ouvert, rien qui couvre la scène) :
    // la toile n'est jamais refaite sous un menu (le cadrage du combat y est figé, voir resizeScene).
    const inCombat = !covered && !paged && !ui.tab && !ui.sleeping && document.visibilityState === 'visible';
    const qp = devicePref('sceneQuality') ?? 'auto';
    if (qp !== qualityPref) { qualityPref = qp; quality.reset(); if (fixedLevel(qp) === null) quality.level = 0; } // retour en automatique : on repart de la meilleure qualité
    const fixed = fixedLevel(qp);
    if (fixed !== null) quality.level = fixed;
    else { const next = quality.sample(gap, inCombat, ts); if (next !== null) quality.level = next; }
    if (inCombat && quality.level !== (renderer.qualityLevel ?? 0)) applySceneQuality(quality.level, fixed === null);
  }
  sceneDrewLast = false;
  if (!covered && sceneDue) { renderer.render(state, world, sceneDt); sceneDt = 0; sceneDrewLast = paged; }
  // v10.24.4 : sous un écran plein cadre, le HUD caché n'est remis à jour que 5 fois par seconde (avant : 60, une dizaine
  // d'éléments réécrits à chaque image) ; l'écran de la fête, lui, garde sa propre cadence (ui.update).
  // v10.24.4 (contrôle) : 1 fois par seconde au repos, 150 ms après un changement (ui.dirty) pour que l'écran réponde vite.
  // v10.43 : idem sous une page (le HUD du combat y est caché) : 5 fois par seconde, mais tout de suite après un geste du
  // joueur (appui, achat maintenu) pour que le menu réponde à l'image près. Avant : 60 fois par seconde, avec des lectures
  // de mise en page qui recalculaient tout le menu ouvert à chaque image (1re cause des saccades dans les menus sur PC).
  const userNow = (ui.dirty && performance.now() - (ui.userAt ?? 0) < 400) || document.body.classList.contains('hold-repeating') || Boolean(ui.pointerDown || ui.dragSkill);
  const hudGap = covered ? (ui.dirty ? 150 : 1000) : paged && !userNow ? PAGE_HUD_MS : 0;
  if (ts - coveredAt >= hudGap) {
    coveredAt = ts;
    if (!covered && !paged) placeWeakSpot(); // v9.7.1 (lot 2)
    ui.update(state, world);
  }
  if (!covered) animateMenus(document.body, state, ts); // portraits animés des menus : leur propre cadence (animator.js)
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Retour après une absence (fenêtre réduite ou masquée) : le temps non simulé est crédité en gains
// hors ligne, et le journal de l'absence est affiché si elle a duré au moins 5 minutes (v8.5).
const AWAY_JOURNAL_SECONDS = 300;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    save();
    sound.suspend();
    awayJournal = createJournal(state);
  } else {
    sound.resume();
    const journal = awayJournal;
    awayJournal = null;
    const now = Date.now();
    lastWall = now;
    const away = awaySeconds;
    awaySeconds = 0;
    const long = journal && (now - journal.start.at) / 1000 >= AWAY_JOURNAL_SECONDS;
    if (away > 0) runOffline(now - away * 1000, now, long ? journal : null);
    else if (long) ui.showJournal(journalSummary(journal, state, now), 'away');
  }
});
window.addEventListener('pagehide', save);

// Points d'accès pour les tests automatisés (tools/smoke.mjs, desktop/main.cjs --smoke).
// v9.1.0 : la version publique n'expose que la sauvegarde (appelée par la version bureau à la fermeture),
// l'origine de la partie et une copie des compteurs (test de l'exe) ; l'état et les actions restent réservés
// à la version dev et aux tests automatisés (navigateur piloté).
const DEV_ACCESS = BUILD.cheats || navigator.webdriver === true;
setupNotifications(() => state, () => ui.tabVisible?.event !== false); // v9.8 (H8) : Android seulement
const perfHud = setupPerfHud(() => (ui.events ? 'event' : ui.tab)); // v10.34 : page des événements = « Événement »
window.__idle = {
  loadSource: loaded.source,
  perfHud,
  save,
  get records() { return { ...state.records }; },
};
if (DEV_ACCESS) {
  Object.defineProperties(window.__idle, {
    state: { get: () => state },
    world: { get: () => world },
  });
  Object.assign(window.__idle, {
    ui,
    renderer, // v9.0.6 : rendu de la scène (tests, captures)
    actions,
    addItem(baseId, rarity = 'common', level = 1) {
      const item = makeItem(state, baseId, rarity, level);
      addToInventory(state, item);
      ui.invalidate();
      return item;
    },
    addRandomItem(minRarity = 'common') {
      const item = generateItem(state, rng, { level: state.stage, minRarity });
      addToInventory(state, item);
      ui.invalidate();
      return item;
    },
  });
}

// Interface DOM : barre du haut (monnaies, contrats, récompenses, paramètres), surimpressions légères
// de la scène, HUD, onglets débloqués progressivement et panneaux (un module par panneau dans ./panels).
// L'interface ne modifie jamais l'état directement : elle appelle les actions fournies par main.js.
import { closeFestHub, festHubAction, festHubHelp, festHubTab, openFestHub, renderFestHub } from './fest-hub.js'; // v10.14 : écran de la fête · v10.27.0 : festHubAction (combats à l'écran, Défis)
import { festMissionsTab, foldMissions, riftEnd, riftQuitAsk } from './fest-tabs.js'; // v10.14.1 : Brèche, Missions (v10.23 lot C-5 : festMissionsTab)
import { survivalEnd } from './event-survival.js'; // v10.23 lot C-3
import { openExpSide, refreshExpSide } from './event-expedition.js'; // v10.23 lot C-1
import { towerEnd } from './event-tower.js'; // v10.23 lot D-1 : Tour des Épreuves (événement secondaire)
import { auroraAction } from './panels/aurora-modes.js'; // v10.22 (3.5) : modes du Festival des Aurores
import campPanel, { bastionAction, bastionBadge, bastionLiveKey, openBastion, tradeRows } from './panels/camp.js'; // v9.7.1 (lot 6) · v10.3 : le Bastion
import { keepTabsVisible } from './keep-tabs.js'; // v10.36 (test des menus)
import './icon-sharp.js'; // v10.40 : icônes réduites lissées (plus de contours en pointillés)
import { HudQuests } from './hud-quests.js'; // v10.6 (partie 2)
import { buildCombatConsole, placeBoostGroup } from './combat-console.js'; // v10.13 (lot 8) : console du bas de l'écran de combat
import { equipFly } from './equip-fx.js'; // v10.6 (parties 4 et 6)
import { updateBastionTower } from './bastion-tower.js'; // v10.4 (6) : la tour du Bastion sur la scène
import { GLOSSARY, GLOSSARY_TERMS, RESOURCES } from '../data/glossary.js'; // v9.7.1 (lot 5)
import { rageFree } from '../core/combat.js'; // v9.7.1 (lot 3)
import { isUnlocked } from '../core/unlock-quests.js'; // v9.7.1 (lot 3)
import { COMBO_STEP_PCT, interactiveCooldown, skillQueued } from '../core/combat.js'; // v9.7.1 (lot 2)
import { activeSkills, classSkills } from '../core/skills.js'; // v9.7.1 (lot 2) ; v10.47 : classSkills (emplacements libres)
import { LootBag } from './loot-bag.js'; // v9.7.1
import { worldOpensAt } from '../core/seals.js'; // v9.6.5
import { sessionGoalsHtml, sessionGoalsPill } from './session-goals.js';
import { sessionDone } from '../core/session-goals.js'; // v9.8 // v9.6.5
import { teamAdvice as teamAdviceV965 } from '../core/team-advisor.js';
import { BALANCE } from '../data/balance.js';
import { BOSSES, ENEMIES } from '../data/enemies.js';
import { bossTrait } from '../core/boss-traits.js';
import { DUNGEONS } from '../data/dungeons.js';
import { envLine, envChipText } from '../core/environment.js'; // v9.2.1
import { bossTierForStage, currentEncounter, currentEnvironment, difficultyForStage, isBossStage, stageLabel, zoneForStage, zoneIndexForStage } from '../core/combat.js';
import { eventLabel } from '../core/events.js';
import { SUMMON_POOLS, normalizePool } from '../core/gacha.js';
import { formatDecimal, formatDuration, formatNumber, setNumberFormat } from '../core/format.js';
import { xpForLevel } from '../core/level.js';
import { rarityById } from '../core/loot.js';
import { maxCharges, powerById } from '../core/powers.js';
import { markInvUsed, openUpgrades } from '../core/unlocks.js';
import { buyTalentsCheapest, canRebirth, fragmentsSpent, rebirthBlocked, rebirthGain, rebirthReward, respecCost } from '../core/rebirth.js';
import { REBIRTH, TALENT_BRANCHES } from '../data/rebirth.js';
import { keptRebirthShare, transcendReward } from '../core/transcend.js';
import { TRANSCEND } from '../data/transcend.js';
import { rewardText } from '../core/rewards.js';
import { skillCooldown, skillPointsAvailable } from '../core/skills.js'; // v10.17 (E) : points à dépenser sur « Héros »
import { computeHeroStats } from '../core/stats.js';
import { KEY_LABELS, boostKeys, cycleSub, focusables, installShortcuts, keyConflict, keyLabel, setCustomKeys, setMenuCount, shortcutsHtml } from './shortcuts.js';
import { installHoldToRepeat, selectorFor, holdFiredRecently } from './hold.js';
import { installTips } from './tip.js';
import { playSummonReveal } from './summon-fx.js';
import { TOAST_MS, pushRewardToast } from '../core/reward-toasts.js'; // v10.42 (B-7)
import { bossWarningPlan, showBossWarning } from './boss-warning.js'; // v9.1.9
import { AnnounceQueue, PORTAL_MS, MOMENT_MS } from './announce-queue.js'; // v10.16
import { playCinematic, stopCinematic } from './cinematic.js'; // v10.16 : « Moment fort » par la file d'annonces
import { queueSkinReveals } from './skin-reveal.js'; // v9.1.9
import { waveCount, waveIndex, waveMode } from '../core/combat.js'; // v9.3.8
import { nextMilestone } from '../core/unlocks.js';
import { UNLOCK_QUESTS, currentQuest, questSteps } from '../core/unlock-quests.js';
// v9.8 (G6) : onglet ouvert par chaque mini-quête (icône du parchemin, icône qui vole vers le menu).
const QUEST_SYS = { equipment: 'inventory', upgrades: 'upgrades', skills: 'skills', companion: 'companions', forge: 'forge', summon: 'summon', dungeons: 'dungeons', talents: 'tree', challenges: 'tower', rebirth: 'tree' };
// v9.11 (3) : actions du Sceau qui font progresser (doigt) ; texte court de la version réduite (icône + 1 ou 2 mots).
// v9.11 (1) : couleur de chaque compétence (élément de la classe, sinon son type) pour des icônes vives.
const CLASS_COLOR = { pyromancer: '#ff6a2a', stormcaller: '#7fd6ff', necromancer: '#b46bff', paladin: '#ffe27a', archer: '#5fd06a', assassin: '#c86bff',
  knight: '#7fb8ff', berserker: '#ff4a4a', lancer: '#ffb84a', crossbowman: '#a8e07a' };
const TYPE_COLOR = { hit: '#ff9a4a', aoe: '#c86bff', buff: '#ffc23a', holy: '#ffe680' };
const skillColor = (sk) => CLASS_COLOR[sk.id.split('_')[0]] ?? TYPE_COLOR[sk.type] ?? '#9fc3ff';
// v10.0 (2) : actions sans doigt, et écran ouvert par chaque action du Sceau (un écran jamais ouvert = guidage).
// v10.13 (9) : cette action conseillée ouvre-t-elle un autre écran que celui où le joueur se trouve ? (acheter, répartir, placer… se font sur place)
const leavesScreen = (n, tab) => { const s = adviceScreen(n); return Boolean(s) && s !== tab && (!n.action || n.action === 'equip-best' || n.action === 'equip-unit'); };
const NO_FINGER = new Set(['claim', 'lootbag', 'level', 'mentor', 'retry', 'goal', 'advance']);
const SEAL_TAB = { upgrade: 'upgrades', skills: 'skills', equip: 'inventory', place: 'companions', team: 'companions', rebirth: 'tree', forge: 'forge' };
// v10.1 : bouton à entourer quand le Sceau ouvre un écran : [sélecteur, consigne d'une ligne].
const RING_OF = {
  summon: ['[data-action="summon"]:not([disabled])', 'Touche Invoquer ×1'],
  keys: ['[data-action="enter-dungeon"], [data-action="dungeon-enter"]', 'Touche Entrer'],
  fusion: ['[data-action="fuse"]:not([disabled]), [data-action="fuse-all"]:not([disabled])', 'Touche Fusionner'],
  rebirth: ['[data-action="rebirth"]', 'Touche Renaître'],
  seal: ['[data-action="enter-dungeon"], [data-action="tower-start"]', 'Lance un donjon ou la Tour'],
};
const RING_TAB = {
  upgrades: ['[data-action="buy"][data-key="damage"]', 'Touche Dégâts'],
  skills: ['[data-action="learn-skill"]:not([disabled])', 'Touche Apprendre'],
  inventory: ['[data-action="eq-quick"], [data-action="equip"]', 'Touche Équiper'], // v10.3 (8) : Équipement rapide
  forge: ['[data-action="recycle-useless"]:not([disabled]), [data-action="fuse"]:not([disabled])', 'Touche le bouton doré'],
  companions: ['[data-action="toggle-companion"]', 'Touche Placer'],
  summon: ['[data-action="summon"]:not([disabled])', 'Touche Invoquer ×1'],
  dungeons: ['[data-action="enter-dungeon"], [data-action="dungeon-enter"]', 'Touche Entrer'],
  campaign: ['[data-action="retry-boss"], [data-action="advance"]', 'Touche pour avancer'],
};
const QUEST_ICONS = { login: 'icon_book', kills: 'weapon_sword', bosses: 'icon_boss', recycle: 'icon_anvil', summons: 'icon_summon', dungeons: 'icon_dungeon', rareLoot: 'icon_bag', upgrades: 'icon_upgrade' };
function sealShort(n) {
  const num = n.text.match(/\((\d+)\)/)?.[1];
  const S = { claim: `🎁 ${num ?? 'Récupérer'}`, equip: '⬆ Équiper', upgrade: '⬆ Améliorer', skills: '✦ Compétence', rebirth: '♻ Renaître', quest: '★ Quête',
    mentor: '💡 Conseil', place: '➕ Placer', team: '➕ Équipe', level: '⬆ Niveau', lootbag: 'Coffre', retry: '⚔ Boss', goal: '⚔ Objectif' };
  return S[n.id] ?? `› ${n.text.split(/\s+/).slice(0, 2).join(' ')}`;
}
const QUEST_TAB_UI = { equipment: [null, null, 'inventory'], upgrades: [null, 'upgrades', null], skills: [null, 'skills', null], forge: ['inventory', 'inventory', null] };
import { loginTab } from './panels/contracts.js';
import { loginPending } from '../core/missions.js';
import { morph } from './morph.js'; // v9.3.9
import { suggestedTalent } from '../core/rebirth.js'; // v9.3.9
import { ADV, elementBadge, elementWheel, strongAgainst } from '../core/elements.js'; // v9.5.1
import { companionById, equippedCompanions } from '../core/companions.js'; // v9.5.1 ; v10.24.4 : équipe du combat de la Brèche
import { COMPANION_ROLES, ROLES } from '../data/synergies.js'; // v10.1
import { dormantResources } from '../core/daybook.js';
import { openArenaMap, survivalAsCards } from './arena-map.js'; // v10.2 (P6)
import { openBossArena } from './arena-boss.js'; // v10.3.1 : Boss commun dans l'écran de l'Arène
import { startVignettes } from './vignettes.js';
import { DOORS, dungeonStars, roman } from '../core/dungeon-plus.js';
const DIFF_LABEL = { easy: 'Facile', normal: 'Normal', hard: 'Difficile' };
const RAR10 = ['common', 'R', 'rare', 'SR', 'epic', 'SSR', 'legendary', 'UR', 'mythic'];
import { BOSS_TRAITS, TRAITS } from '../core/boss-traits.js'; // v9.5.1
import { BEHAVIORS, zoneBehaviors } from '../data/behaviors.js'; // v9.6.0
import { climbsLeft } from '../core/tower.js'; // v9.6.2
import { guideDay } from '../core/guide.js'; // v9.6.2
import { rushSlots } from '../core/rushes.js'; // v9.6.3
import { dungeonRooms } from '../core/dungeon.js'; // v9.6.2
import { RESOURCE_WHERE, SKILL_RESOURCES } from '../data/progression.js'; // v9.3.9 (2.6)
import { coin, effectText, escapeHtml, fold, glyph, hdArt, icon, img, itemFrame, markHtml, missingText, rewardIcons } from './common.js';
import { CHEST_SRC, GLOW, RANK } from '../render/loot-chest.js'; // v10.39 (E)
import { setSmartHunt, smartHuntView } from '../core/smart-hunt.js'; // v10.39 (F)
import { GAME_VERSION } from '../version.js';
import { mutationById } from '../core/mutations.js';
import boss from './panels/boss.js';
import encyclopedia from './panels/encyclopedia.js';
import { encyclopediaProgress } from '../core/encyclopedia.js';
import campaign from './panels/campaign.js';
import companions from './panels/companions.js';
import expeditions from './panels/expeditions.js';
import contracts from './panels/contracts.js';
import daybook from './panels/daybook.js'; // v9.8 (H1)
import { WHEEL_SLICES, wheelReady } from '../core/wheel.js'; // v9.8 (H4)
import { quickHuntReady } from '../core/quick-hunt.js'; // v9.8 (H3)
import { duelOutcome } from '../core/ranks.js'; // v9.8 (H6)
import { betterForSlot, betterItems, isUpgrade, teamUpgradeFor } from '../core/inventory.js';
import { canEquip as canEquipHero } from '../core/classes.js';
import { mentorTips, sealMentorTip } from '../core/mentor.js'; // v9.9 (K4) ; v10.19 (6.2)
import { firstWaveDone, menuOpen, menusGated, syncMenus } from '../core/menu-gates.js'; // v10.19 (6.3, 6.4) : menus un par un ; « Tout récupérer » après la 1re vague
import { teamChips } from './team-chips.js'; // v9.9 (K16)
import { boonById, rarityOf } from '../core/boons.js'; // v9.9 (K7)
import { TITAN_TIERS, titanToday, titanTriesLeft } from '../core/titan.js'; // v9.8 (H7)
import { MISSION_PERIODS } from '../data/missions.js';
import { missionOpen, missionStatus, openMissions } from '../core/missions.js';
import dungeons from './panels/dungeons.js';
import tower from './panels/tower.js';
import arena from './panels/arena.js'; // v9.3.2 : modes compagnons
import guild from './panels/guild.js'; // v9.3.2 : guildes
import forgePanel, { canForgeSomething } from './panels/forge.js'; // v9.3.4
import { updateTutorial } from './tutorial.js'; // v9.3.4 (h)
import { recycleRules } from '../core/inventory.js';
import { invFeatureOpen as forgeOpen } from '../core/unlocks.js';
import { arenaUnlocked, survivalTriesLeft } from '../core/arena.js';
import worldPanel from './panels/world.js';
import { BANNER_RULES, UNITS } from '../data/banners.js';
import { TOWER, towerTimeLeft } from '../core/tower.js';
import { cheatTimes, simSpeed, unlockedSpeeds } from '../core/cheats.js';
import { PRESTIGE } from '../data/prestige.js';
import { PANEL_HELP, betterItem, nextAction, bestOpenUpgrade, adviceScreen } from '../core/guide.js';
import hero from './panels/hero.js';
import looks from './panels/looks.js'; // v9.2.2
import inbox from './panels/inbox.js';
import ranking from './panels/ranking.js';
import stats from './panels/stats.js';
import inventory, { visibleItems } from './panels/inventory.js';
import options from './panels/options.js';
import skills from './panels/skills.js';
import summon from './panels/summon.js';
import shop from './panels/shop.js'; // v9.2.8
import { shopFreeAvailable } from '../core/store.js'; // v9.2.9 : pastille du bouton Boutique
import { openWorldBoss } from './world-boss.js'; // v9.2.9 : World Boss
import { openEventBoss } from './event-boss.js'; // v10.23 lot C-2 : World Boss du mois
// v10.23 lot E : écran Événements et page du grand événement
import { closeEventsScreen, openEventPage, openEventsScreen, renderEventsScreen } from './events-screen.js';
import { currentFest } from '../core/fest.js'; // v10.24.3 : onglet Événement → page du grand événement
import { riftFoes, showFight } from './fight-show.js';
import { festBattleOpen, openFestBattle } from './fest-battle.js'; // v10.39 : la Brèche dans la scène de l'Expédition
import { playSurvivalRun } from './survival-arena.js'; // v10.31 M : Survie sur une vraie carte // v10.24.4 : combats visibles (Brèche, Survie)
import { survivalStatus } from '../core/event-survival.js'; // v10.24.4
import { rewardsHtml as eventRewardsHtml } from './event-page.js';
// fin v10.23 lot E
import eventPanel from './panels/event.js'; // v9.2.8
import tree, { DEFAULT_ZOOM as TREE_ZOOM, keepResetLists, recenterTree, transcendKeepResetLists } from './panels/tree.js';
import upgrades, { upgradesLiveKey } from './panels/upgrades.js';
import { earlyBoost } from '../core/boost.js';
import { RUSHES } from '../data/rushes.js';
import { SKILLS } from '../data/skills.js';
import { rushUnlocked } from '../core/rushes.js';
import { newItemsInBag } from '../core/journal.js';
import { measureFarmRate } from '../core/offline.js';
import { claimables, claimablesByTab } from '../core/claimables.js';
import { isPhone, pref, reduceMotion, setPref } from './prefs.js';
import { interfaceExtraPhone, mpFold } from './panels/profile-m.js'; // v10.12 (mpFold : v10.13)
import { mBtn } from './mobile-kit.js'; // v10.13
import { mountShowcase } from './showcase.js';
import { showHowTo } from './learn.js'; // v10.1
import { HERALD_TASKS, chronicleNow, heraldState, heraldTask } from '../core/chronicles.js'; // v9.11 (7)
import * as uiFx from './ui-vfx.js'; // v9.2.6 : effets visuels de l'interface
import { openSearch } from './search.js';
import { setById } from '../core/sets.js';
import { availableForExpedition, readyExpeditions } from '../core/expeditions.js';
import { CHALLENGE, bossEvery, challengeUnlocked } from '../core/challenge.js';
import { ZONES } from '../data/zones.js';
import { CURRENCIES, currencyAmount } from '../data/currencies.js';
import { MENUS, SUB_LABELS, SUB_SHORT, TAB_LEAD, navPath, hostMenu, badgeText } from './nav.js';
import { explainDisabled } from './why-off.js'; // v10.16 (B5)
import { ELEMENTS, zoneElement } from '../core/elements.js'; // v9.3.1 : types
import { syncPage } from './page.js'; // v10.4 (partie 1) : pages plein écran
import { afterPaint, setVar } from './after-paint.js'; // v10.44 : mesures après l'image
import { newsShown, otherCardOpen } from './news-line.js'; // v10.33 (B.3, B.1)
import { withPrimary } from './primary-action.js'; // v10.31 (J) : un bouton doré d'action principale par écran
import { dockGold, fillDock, footDock, dedupeWhy } from './gold-dock.js'; // v10.17.1 (6) : bouton doré principal en bas du cadre

export { MENUS };

const PANELS = Object.fromEntries([campPanel, upgrades, inventory, forgePanel, hero, looks, companions, expeditions, skills, tree, campaign, dungeons, tower, arena, boss, encyclopedia, summon, shop, eventPanel, contracts, daybook, inbox, ranking, guild, stats, options, worldPanel]
  .map((p) => [p.id, p]));
const SUB_ICONS = { // v9.4.0 : une icône par onglet (PixelLab), plus aucune partagée
  upgrades: 'tab_upgrades', skills: 'tab_skills', tree: 'tab_talents', hero: 'icon_hero', inventory: 'tab_equipment', looks: 'tab_looks',
  companions: 'tab_companions', expeditions: 'tab_expeditions', summon: 'tab_summon', shop: 'top_shop', event: 'tab_event', campaign: 'tab_map', dungeons: 'tab_dungeons', tower: 'tab_challenges', arena: 'tab_arena', forge: 'tab_forge',
  camp: 'tab_bastion', boss: 'tab_boss', encyclopedia: 'tab_collections', contracts: 'tab_missions', daybook: 'icon_trophy', inbox: 'icon_mail', ranking: 'tab_ranking', guild: 'tab_guild', stats: 'tab_stats',
};
// v9.1.0 : présentation courte en haut de l'onglet, à sa première ouverture (plus de bulle « Nouveau »).
const UNLOCK_INFO = { // v9.3.4 (h) : une ligne courte par onglet
  companions: 'ils combattent à tes côtés.',
  summon: 'tickets et gemmes invoquent des compagnons.',
  shop: 'les offres ; achats pas encore ouverts.',
  event: 'objectifs et récompenses pendant deux semaines.', // v9.8 (C2) : vrai pour les deux sortes d'événements
  expeditions: 'tes compagnons libres partent en mission.',
  tree: 'les fragments achètent des talents permanents.',
  dungeons: 'une clé par combat de boss.',
  boss: 'chaque boss vaincu laisse un pouvoir.',
  tower: 'un défi par semaine, des records récompensés.',
  forge: 'recycle en éclats, puis forge mieux.',
  arena: 'tes compagnons combattent sans le héros.',
  encyclopedia: 'chaque découverte rapporte une récompense.',
  inbox: 'tout ce qui est prêt, au même endroit.',
};
const TOWER_UNLOCK = TOWER.unlockStage;
export const menuOf = (tab) => MENUS.find((m) => m.tabs.includes(tab)) ?? null;
const TALL_MIN_HEIGHT = 420;
const STRIP_MAX_HEIGHT = 190; // en dessous : mode barre (seulement la scène, comme une barre des tâches)
const WIDGET_MAX = { h: 259, w: 360 }; // v9.7.1 : widget (320×180) — sous 260 px de haut dans une fenêtre étroite // en dessous : mode barre (seulement la scène, comme une barre des tâches)
const BULK_CONFIRM_MS = 4000;
// Panneaux dont le contenu évolue pendant le farm : réaffichés au plus une fois par seconde.
// v9.3.5 : nom court sous l'icône des boosts ; touches affichées seulement avec souris et clavier.
const RUSH_SHORT = { rage: 'Rage', frenzy: 'Frénésie', midas: 'Midas', hunter: 'Chasseur', phantom: 'Fantôme' };
const hasKeyboard = () => typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
const LIVE_PANELS = new Set(['guild', 'camp', 'inventory', 'forge', 'daybook', 'arena', 'world', 'contracts', 'dungeons', 'tower', 'skills', 'boss', 'hero', 'looks', 'upgrades', 'companions', 'expeditions', 'encyclopedia', 'inbox', 'ranking', 'stats']);

// Renaissance : choix du seul pouvoir ancestral conservé.
function powerChoice(state) {
  const ids = Object.keys(state.powers);
  if (ids.length <= 1) return '';
  // v9.3.5 : pouvoir conseillé = celui qui donne le plus de dégâts (sinon le premier actif) ; coché par défaut.
  const dmg = (id) => Object.entries(powerById(state.powers[id].current)?.effects ?? {}).filter(([k]) => /damage|Dmg|dps/i.test(k)).reduce((a, [, v]) => a + (Number(v) || 0), 0);
  const advised = [...ids].sort((a, b) => dmg(b) - dmg(a))[0];
  const first = dmg(advised) > 0 ? advised : state.equippedPowers[0] ?? ids[0];
  return `<div class="keep-power"><div class="section-title">Pouvoir conservé (un seul)</div>${ids.map((id) => {
    const p = powerById(state.powers[id].current);
    return `<label class="toggle"><input type="radio" name="keep-power" value="${id}" ${id === first ? 'checked' : ''}>
      <b>${BOSSES[id].name}</b> : ${p ? `${p.name} (${effectText(p.effects)})` : '—'}${id === first ? ' <span class="good">Conseillé</span>' : ''}</label>`;
  }).join('')}</div>`;
}

// Lignes du journal de session (seules les valeurs non nulles).
export function journalHtml(j) {
  const rows = [
    j.stages && ['icon_map', 'Étapes conquises', `+${formatNumber(j.stages)} (record ${stageLabel(j.maxStage)})`],
    j.levels && ['icon_upgrade', 'Niveaux du héros', `+${formatNumber(j.levels)}`],
    j.bosses && ['icon_skull', 'Boss vaincus', formatNumber(j.bosses)],
    j.kills && ['icon_damage', 'Ennemis vaincus', formatNumber(j.kills)],
    j.gold && ['icon_gold', 'Or gagné', `+${formatNumber(j.gold)}`],
    j.items && ['icon_bag', 'Objets ramassés', `${formatNumber(j.items)} — ${formatNumber(j.inBag)} encore dans le sac`],
    j.recycled && ['icon_shard', 'Objets recyclés', `${formatNumber(j.recycled)} (+${formatNumber(j.recycledGold)} or)`],
    j.fused && ['icon_anvil', 'Fusions automatiques', formatNumber(j.fused)],
    j.tower && ['icon_tower', 'Tour de l\'Éternité', `+${j.tower} étage${j.tower > 1 ? 's' : ''} de record`],
  ].filter(Boolean);
  if (!rows.length) return '<p class="muted">Rien de notable pour l\'instant.</p>';
  return `<div class="journal">${rows.map(([ic, label, value]) => `<div class="journal-row">${img(ic)}<span>${label}</span><b>${value}</b></div>`).join('')}</div>`;
}

// Disposition téléphone : écran tactile étroit (boosts regroupés, fiche en bas, action collée en bas).
function phoneLayout() {
  return isPhone() || (typeof document !== 'undefined' && Boolean(document.getElementById('app')?.classList.contains('m-phone') || document.getElementById('app')?.classList.contains('hud-narrow'))); // v10.13 : une fenêtre étroite (kit téléphone) range aussi les boosts derrière « Boosts »
}

function boostDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
}

// Très grands multiplicateurs (codes de la version dev) : v10.16 (B4) le format commun, plus de « 1e60 » à part.
function formatMult(n) {
  return n >= 1000 ? formatNumber(n) : n.toFixed(1).replace('.', ',');
}

// v10.33 (A.4) : PC, le badge dit ce qu'il multiplie vraiment : l'or et l'XP (les mêmes facteurs), ou l'or seul si une bénédiction les sépare.
function boostText(b, word = false) {
  const parts = [`${word ? (Math.abs(b.gold - b.xp) < 0.005 ? 'Or et XP ' : 'Or ') : ''}×${formatMult(b.gold)}`];
  if (b.secondsLeft > 0) parts.push(boostDuration(b.secondsLeft));
  else if (b.weekend) parts.push('Week-end');
  else if (b.rush > 1) parts.push('Élan'); // v10.48.4 : élan de Renaissance
  return parts.join(' · ');
}

const RENDER_THROTTLE_MS = 1000;
// v10.43 : taille de la fenêtre lue au redimensionnement seulement (lire innerWidth à chaque image peut forcer une mise en page).
// v10.48 (audit v10.47, n° 10) : texte posé sans remplacer le nœud quand c'est possible, et seulement s'il change. Remplacer un
// nœud texte (textContent) relance le calcul des styles de toute la page (règles :has() sur body) : ≈ 20 ms à ×4 à chaque fois.
function putText(el, text) {
  if (!el) return;
  const s = String(text);
  const o = el.firstChild;
  if (s && o && o === el.lastChild && o.nodeType === 3) { if (o.nodeValue !== s) o.nodeValue = s; return; }
  if (el.textContent !== s) el.textContent = s;
}
const putTitle = (el, t) => { if (el && el.getAttribute('title') !== t) el.setAttribute('title', t); };
const viewSize = { w: typeof innerWidth === 'number' ? innerWidth : 0, h: typeof innerHeight === 'number' ? innerHeight : 0 };
if (typeof addEventListener === 'function') addEventListener('resize', () => { viewSize.w = innerWidth; viewSize.h = innerHeight; });
const SIDE_PANEL_W = 440; // largeur du menu sur le côté (petite fenêtre)
const SIDE_MIN_WIDTH = 760; // navigateur : menu sur le côté à partir de cette largeur (étape 3 : 900 → 760, la scène reste visible en 820×380)
const RAIL_W = 80; // barre des menus verticale (petite fenêtre)
const STRIP_MENU_HEIGHT = 400; // mode barre : hauteur de la fenêtre quand le menu est ouvert
// v10.18 (4.4) : 2e ligne de la barre du boss sur téléphone : PV restants (format court) et compte à rebours de la rage.
export function bossPhoneLine(hpShort, rageLeft) {
  const rage = rageLeft === null || rageLeft === undefined ? '' : rageLeft > 0 ? ` · Rage dans ${Math.ceil(rageLeft)} s` : ' · EN RAGE';
  return `${hpShort} PV${rage}`;
}

export class UI {
  constructor(root, actions) {
    this.root = root;
    this.actions = actions;
    this.$ = (id) => root.querySelector(`#${id}`);
    // v9.1.1 : nom tapé dans un formulaire de compte, conservé au redessin du panneau.
    this.cloudDraft = (id) => {
      if (!this.cloud) return;
      this.cloud.draft = { ...(this.cloud.draft ?? {}), [id]: this.$(id)?.value ?? '' };
    };
    this.tab = null;
    this.layout = null;
    this.dirty = true;
    this.state = null;
    this.desktop = null; // renseigné par main.js dans la version bureau
    this.lastHud = {};
    this.newTabs = new Set();
    this.lastLive = 0;
    // v8.0 : le panneau n'est pas redessiné pendant un clic, ni quand une liste déroulante est ouverte,
    // et au plus une fois par seconde quand le jeu (et non le joueur) le demande (vitesse ×10 : butin incessant).
    this.lastRender = 0;
    this.userAt = 0;
    this.pointerDown = false;
    root.addEventListener('pointerdown', () => { this.pointerDown = true; this.userAt = performance.now(); }, { capture: true });
    window.addEventListener('pointerup', () => { this.pointerDown = false; this.userAt = performance.now(); }, { capture: true });
    window.addEventListener('pointercancel', () => { this.pointerDown = false; });
    root.addEventListener('keydown', () => { this.userAt = performance.now(); }, { capture: true });
    // v10.13 (lot 4) : Compétences sur PC — glisser une carte (ou une place) sur une place de la barre de combat.
    root.addEventListener('dragstart', (e) => {
      const el = e.target instanceof Element ? e.target.closest('[data-skill-drag]') : null;
      if (!el) return;
      this.dragSkill = el.dataset.skillDrag; this.pointerDown = false;
      e.dataTransfer?.setData('text/plain', `skill:${this.dragSkill}`);
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
      el.classList.add('dragging');
    });
    root.addEventListener('dragend', () => { this.dragSkill = null; root.querySelectorAll('.dragging, .drop-on').forEach((n) => n.classList.remove('dragging', 'drop-on')); this.invalidate(); });
    root.addEventListener('dragover', (e) => {
      const el = this.dragSkill && e.target instanceof Element ? e.target.closest('[data-slot-drop]') : null;
      if (!el) return;
      e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      root.querySelectorAll('.drop-on').forEach((n) => { if (n !== el) n.classList.remove('drop-on'); });
      el.classList.add('drop-on');
    });
    root.addEventListener('drop', (e) => {
      const el = this.dragSkill && e.target instanceof Element ? e.target.closest('[data-slot-drop]') : null;
      if (!el) return;
      e.preventDefault();
      const id = this.dragSkill; this.dragSkill = null;
      if (this.actions.setSkillSlot?.(id, Number(el.dataset.slotDrop))) { this.view.skillSlot = null; this.view.skillSel = `s:${id}`; this.invalidate(); }
      else this.toast('Apprends d\'abord cette compétence (1 point)', '#ffb36b');
    });
    // v9.0 : liste déroulante ouverte = aucun redessin du panneau (avant, un monstre tué juste après le clic
    // d'ouverture redessinait le panneau et refermait la liste). Elle est « fermée » au choix ou en la quittant.
    this.selectOpenAt = 0;
    const isSelect = (e) => e.target instanceof HTMLSelectElement;
    root.addEventListener('pointerdown', (e) => { this.selectOpenAt = isSelect(e) ? performance.now() : 0; }, { capture: true });
    root.addEventListener('keydown', (e) => {
      if (!isSelect(e)) return;
      if ([' ', 'F4'].includes(e.key) || (e.altKey && e.key.startsWith('Arrow'))) this.selectOpenAt = performance.now();
      else if (['Escape', 'Enter', 'Tab'].includes(e.key)) this.selectOpenAt = 0;
    }, { capture: true });
    for (const type of ['change', 'blur', 'focusout']) {
      root.addEventListener(type, (e) => {
        if (!isSelect(e)) return;
        this.selectOpenAt = 0;
        // Le choix dans la liste native ne produit pas toujours de « pointerup » dans la page.
        if (type === 'change') { this.pointerDown = false; this.userAt = performance.now(); }
      }, { capture: true });
    }
    this.view = {
      closed: new Set(), // sections repliées (missions…)
      open: new Set(), // v9.1.0 : blocs repliés par défaut que le joueur a ouverts
      upgradeCat: 'all', invTab: 'bag', selectedItemId: null, bulkRarity: 'common', bulkArmed: false,
      heroSel: null, companionSel: null, talentSel: null, zoneSel: null,
      oddsOpen: new Set(), lastSummon: null,
    };

    root.querySelectorAll('img[data-icon]').forEach((el) => { el.src = icon(el.dataset.icon); });
    // Mode barre : ☰ et ⤢ agrandissent la fenêtre bureau ; en navigateur, ils n'ont pas de sens (v9.1.0 : les deux retirés).
    if (!window.desktop) root.querySelectorAll('.strip-btn').forEach((b) => b.remove());
    this.lastSub = {}; // dernier sous-onglet ouvert de chaque menu
    this.scrollMem = {}; // position de défilement de chaque onglet
    this.claims = []; // v9.1.0 : à récupérer (core/claimables.js), recalculé avec les pastilles
    this.seenItemsUntil = null; // objets « neufs » : ceux trouvés depuis la dernière visite d'Équipement
    this.tabVisible = {};
    this.tabBadges = {};
    root.querySelectorAll('#tabs button').forEach((btn) => btn.addEventListener('click', () => this.toggleMenu(btn.dataset.menu)));
    root.querySelectorAll('[data-menu-open]').forEach((btn) => btn.addEventListener('click', () => this.toggleMenu(btn.dataset.menuOpen))); // v9.3.5 : Profil
    this.$('panel-subtabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sub]');
      if (b) { this.userAt = performance.now(); this.openTab(b.dataset.sub); }
    });
    root.querySelectorAll('[data-open]').forEach((btn) => btn.addEventListener('click', () => this.toggleTab(btn.dataset.open)));
    this.$('panel-close').addEventListener('click', () => this.closePanel());
    this.$('next-action').addEventListener('click', () => this.runNextAction());
    // v9.11 (4) : un clic sur le fond assombri ferme la fenêtre (menu ☰, Roue, Carnet, Aide…), sauf les fenêtres de
    // confirmation ou de choix (marquées data-lock, ou qui demandent de confirmer).
    this.$('modal').addEventListener('click', (ev) => {
      if (ev.target !== this.$('modal')) return;
      const card = this.$('modal-card');
      if (card.querySelector('[data-lock], .wheel-spinning') || /\bconfirm|rebirth-go|prologue|name-hero|choose|pick|offline|fw-prize|boon/i.test(card.innerHTML.match(/data-action="[^"]*"/g)?.join(' ') ?? '')) return;
      this.closeModal();
    });
    root.querySelectorAll('[data-currency]').forEach((btn) => btn.addEventListener('click', () => this.showCurrency(btn.dataset.currency)));
    this.$('panel-fold')?.addEventListener('click', () => this.togglePanelLow());
    this.$('panel-help').addEventListener('click', () => {
      this.view.helpOpen = this.view.helpOpen === this.tab ? null : this.tab;
      this.userAt = performance.now();
      this.invalidate();
    });
    root.addEventListener('click', (e) => uiFx.clickFx(this, e, () => this.onClick(e)));
    root.addEventListener('pointerdown', (e) => uiFx.deniedFx(e.target)); // v9.3.9 : bouton grisé = il tremble et dit pourquoi // v9.2.6 : effet selon le résultat
    uiFx.initIcons(root); // v9.2.6 : icônes animées des menus au survol
    root.addEventListener('change', (e) => this.onChange(e));
    // Saisie d'une nouvelle touche (Paramètres › Interface) : capturée avant les raccourcis.
    window.addEventListener('keydown', (e) => {
      const action = this.view.keyCapture;
      if (!action) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Escape') { this.view.keyCapture = null; this.invalidate(); return; }
      if (e.key.length !== 1) return;
      const key = e.key.toLowerCase();
      const conflict = keyConflict(action, key);
      if (conflict) { this.toast(`${conflict}.`, '#ff8a8a'); return; }
      setPref('keys', { ...(pref('keys') ?? {}), [action]: key });
      setCustomKeys(pref('keys'));
      this.view.keyCapture = null;
      delete this.lastHud.rushTime;
      this.invalidate();
    }, { capture: true });
    // v9.1.3 : texte tapé dans un champ du panneau (nom, mot de passe, recherche…), remis en place après chaque
    // redessin. Sans cela, le redessin périodique vidait les champs dès qu'ils perdaient le focus : on cliquait
    // « Créer mon compte joueur » avec des champs vides.
    this.typed = {};
    root.addEventListener('input', (e) => {
      const f = e.target;
      if (f.id && (f.tagName === 'TEXTAREA' || (f.tagName === 'INPUT' && /^(text|password|search|email|number)$/.test(f.type))) && this.$('panel-body')?.contains(f)) {
        this.typed[f.id] = f.value;
      }
      if (e.target.id === 'reset-confirm') this.$('confirm-reset').disabled = !/^(EFFACER|ERASE)$/i.test(e.target.value.trim());
    });
    // Entrée dans un formulaire de compte = clic sur son bouton (jamais pour la suppression du compte).
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
      const form = { 'friend-pseudo': 'friend-add', 'cloud-claim-': 'cloud-claim', 'cloud-rename-': 'cloud-rename', 'cloud-pseudo': null, 'cloud-password': null };
      const prefix = Object.keys(form).find((p) => e.target.id.startsWith(p));
      if (!prefix) return;
      const action = form[prefix] ?? (e.target.closest('.row')?.parentElement?.querySelector('[data-action="cloud-login"], [data-action="cloud-register"]')?.dataset.action);
      const button = action && this.$('panel-body')?.querySelector(`[data-action="${action}"]`);
      if (!button || button.disabled) return;
      e.preventDefault();
      button.click();
    });
    // v10.44 : la taille de #app est relue ici (après la mise en page : lecture gratuite) et gardée pour rootBox().
    new ResizeObserver(() => { this._rootBox = { w: root.clientWidth, h: root.clientHeight }; this.updateLayout(); }).observe(root);
    this.updateLayout();
    this.watchSheets(); // v10.12
    // v10.44 : position de défilement du panneau suivie par l'événement scroll (lu là, la mise en page est à jour : gratuit).
    // renderPanel s'en sert pour ne pas relire ni réécrire scrollTop pour rien (chaque accès forçait un recalcul complet).
    { const body = this.$('panel-body'); body?.addEventListener('scroll', () => { this.bodyScrollY = body.scrollTop; }, { passive: true }); }
    setMenuCount(MENUS.length);
    setCustomKeys(pref('keys'));
    this.restoreNav();
    this.applyPrefs();
    window.addEventListener('pagehide', () => this.saveNav());
    window.addEventListener('resize', () => { if (pref('uiScale') === 'auto') this.applyZoom(); });
    root.querySelectorAll('#tabs button').forEach((b) => { b.dataset.key = String(MENUS.findIndex((m) => m.id === b.dataset.menu) + 1); });
    installShortcuts(this);
    this.lootBag = new LootBag(this); // v9.7.1 : sac de butin dans la scène
    this.hudQuests = new HudQuests(this); // v10.6 (partie 2) : quêtes et événements toujours visibles
    buildCombatConsole(this); // v10.13 (8.4) : sorts, vague, PV, Sceau et coffre dans une seule console
    installHoldToRepeat(root);
    installTips(root);
    // Balayage horizontal entre onglets (tactile seulement), hors carte, arbre et barre d'onglets.
    let swipe = null;
    this.$('panel-body').addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      swipe = e.touches.length === 1 && !e.target.closest('.map-viewport, .tree-viewport, #panel-subtabs, input, select, textarea') ? { x: t.clientX, y: t.clientY } : null;
      // v10.19 (2.1, 2.2) : un geste qui commence dans une rangée défilant à l'horizontale (places de la Forge, filtres…) la fait défiler
      // sans changer d'onglet. On mémorise les scrollLeft des ancêtres pour ignorer aussi le geste si l'un d'eux a bougé.
      if (swipe) {
        const body = this.$('panel-body'); const scrollers = [];
        for (let el = e.target instanceof Element ? e.target : null; el && el !== body.parentElement; el = el.parentElement) {
          const ox = getComputedStyle(el).overflowX;
          if (el.scrollWidth > el.clientWidth + 2 && (ox === 'auto' || ox === 'scroll')) { swipe = null; break; }
          scrollers.push([el, el.scrollLeft]);
          if (el === body) break;
        }
        if (swipe) swipe.scrollers = scrollers;
      }
    }, { passive: true });
    this.$('panel-body').addEventListener('touchend', (e) => {
      if (!swipe) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - swipe.x;
      const dy = t.clientY - swipe.y;
      const moved = swipe.scrollers?.some(([el, left]) => el.scrollLeft !== left);
      swipe = null;
      if (moved) return; // v10.19 (2.2) : un défilement horizontal a eu lieu pendant le contact
      if (holdFiredRecently()) return; // v9.1.3 : la fin d'un appui maintenu ne change pas d'onglet
      if (Math.abs(dx) > 60 && Math.abs(dy) < 40) cycleSub(this, dx < 0 ? 1 : -1);
    }, { passive: true });
  }


  // v8.4 : annonce du nouvel équilibrage (or des améliorations remboursé).
  showRebalanceNotice(refund) {
    this.openModal(`<h2>⚖ Nouvel équilibrage (v8.4)</h2>
      <p>Le jeu ne bloque plus : les améliorations coûtent moins cher en fin de partie (paliers ×1,75 tous les 25 niveaux),
        les objets grandissent bien plus avec leur niveau, la Renaissance <b>multiplie</b> tes dégâts, PV et or, et le niveau
        maximum du héros passe à ${BALANCE.level.maxLevel}.</p>
      <p>Vos améliorations ont été remboursées : <b class="gold-text">+${formatNumber(refund)} or</b>. Rachète-les au nouveau prix
        (bouton « Max » dans Améliorer) — tu iras bien plus loin qu'avant.</p>
      <div class="detail-actions"><button class="btn btn-gold" data-action="close-modal">C'est parti !</button></div>`);
  }

  // v8.5 : annonce du nouvel arbre (fragments de l'ancien rendus).
  showTreeNotice(refund) {
    this.openModal(`<h2>🌳 Un arbre mastodonte (v8.5)</h2>
      <p>L'arbre de talents passe de 25 à plus de 500 talents : 6 régions autour du Cœur, des branches
        qui se divisent et se rejoignent, des ponts entre régions, des notables et des clés de voûte.</p>
      <p>Tes anciens talents ont été remboursés : <b class="gold-text">+${formatNumber(refund)} fragments anciens</b>. Replante-les où tu veux !</p>
      <div class="detail-actions"><button class="btn btn-gold" data-action="open-tab" data-value="tree">Voir l'arbre</button></div>`);
  }

  showSpeedWarning() {
    this.openModal(`<h2>${glyph('icon_alert')} Vitesse ×100</h2>
      <p>À cette vitesse, les combats défilent extrêmement vite. Pour éviter les clignotements (personnes sensibles
        à l'épilepsie photosensible), <b>les effets visuels sont coupés</b> : plus de flashs, de chiffres de dégâts,
        de secousses ni de bannières.</p>
      <div class="detail-actions"><button class="btn" data-action="close-modal">Annuler</button>
        <button class="btn btn-danger" data-action="confirm-speed100">Activer ×100</button></div>`);
  }


  // v9.0.2 : mise à jour lancée mais version inchangée au redémarrage.
  showUpdateFailed(info) {
    this.openModal(`<h2>${glyph('icon_alert')} La mise à jour n'a pas pu s'installer</h2>
      <p>La version ${escapeHtml(info.version)} a été téléchargée, mais le jeu est toujours en version ${escapeHtml(GAME_VERSION)}.</p>
      <p class="muted">Causes possibles : place disque insuffisante, antivirus qui bloque l'installateur, ou fermeture
      de l'installateur. Relance-le : cette fois sa fenêtre s'affiche et indique le problème éventuel. Votre partie est conservée.</p>
      <div class="detail-actions">${info.file ? '<button class="btn btn-gold" data-action="retry-installer">Relancer l\'installateur</button>' : ''}
        <button class="btn" data-action="open-releases">Page des versions</button>
        <button class="btn" data-action="close-modal">Plus tard</button></div>`);
  }
  showShortcuts() {
    this.openModal(`<h2>Raccourcis clavier</h2>${shortcutsHtml()}
      <p class="muted">Astuce : maintiens le clic sur un bouton (acheter, améliorer…) — quand l'anneau est plein, il est cliqué en continu jusqu'à ce que vous bouges la souris.</p>
      <div class="detail-actions"><button class="btn btn-primary" data-action="close-modal">OK</button></div>`);
  }

  // --- Réglages de l'appareil (v9.1.0) -------------------------------------------------------------------
  applyPrefs() {
    const root = document.documentElement;
    this.compact = pref('compact') === true;
    setNumberFormat(pref('numFormat')); // v10.16 (B4) : un seul format de nombre partout
    this.phone = isPhone();
    this.syncMPhone();
    this.root.classList.toggle('compact', this.compact);
    this.root.classList.toggle('color-aid', pref('colorAid') === true);
    root.classList.toggle('contrast-high', pref('contrast') === true);
    root.classList.toggle('combat-full', pref('combat') === 'full');
    if (pref('bossFocus') === false) delete this.root.dataset.bossFocus;
    this.updatePanelLow?.();
    this.applyZoom();
    delete this.lastHud.rushTime;
    delete this.lastHud.skillTime;
    this.invalidate();
  }

  // Taille de l'interface : Auto (plus grand sur très grand écran), 100 à 200 %. Bureau : facteur de zoom de la
  // fenêtre ; navigateur : zoom CSS de la page.
  applyZoom() {
    const v = pref('uiScale');
    const auto = window.screen?.width >= 2400 && window.innerWidth >= 2000 ? 1.5 : window.innerWidth >= 1800 && window.innerHeight >= 1000 ? 1.25 : 1;
    const zoom = v === 'auto' || !Number(v) ? auto : Number(v) / 100;
    if (zoom === this.uiZoom) return;
    this.uiZoom = zoom;
    if (window.desktop?.setZoom) window.desktop.setZoom(zoom);
    else {
      document.documentElement.style.zoom = zoom === 1 ? '' : String(zoom);
      // v9.2.5 : sous zoom CSS, 100vw / 100vh sont multipliés par le zoom (scène 2291 px pour 1920) : #app s'y divise.
      document.documentElement.style.setProperty('--ui-zoom', String(zoom));
    }
  }

  setDevicePref(name, value) {
    setPref(name, value);
    this.applyPrefs();
  }

  // Mémoire de navigation (v9.1.0, clé locale) : dernier onglet de chaque menu, filtres, tris, quantités, blocs
  // ouverts et position de défilement. Une valeur inconnue revient au défaut.
  restoreNav() {
    const nav = pref('nav') ?? {};
    const okTab = (t) => typeof t === 'string' && PANELS[t];
    for (const [menu, tab] of Object.entries(nav.lastSub ?? {})) if (MENUS.some((m) => m.id === menu && m.tabs.includes(tab))) this.lastSub[menu] = tab;
    const v = nav.view ?? {};
    const pick = (key, allowed) => { if (allowed(v[key])) this.view[key] = v[key]; };
    // v9.2.8 : « Combat » était le filtre par défaut (et mémorisé comme tel) : les PV, l'armure et la régénération
    // restaient cachés. Le filtre mémorisé avant la 9.2.8 est oublié une fois (retour à « Toutes »).
    if (v.upgCatV === 928) pick('upgradeCat', (x) => ['combat', 'survival', 'resources', 'all'].includes(x));
    pick('upgradeSort', (x) => ['profit', 'cost'].includes(x));
    pick('buyAmount', (x) => ['1', '10', '100', 'max'].includes(x));
    pick('missionTab', (x) => ['today', 'weekly', 'week', 'achievements'].includes(x));
    pick('invTab', (x) => ['bag', 'stash'].includes(x));
    pick('encSec', (x) => ['monsters', 'bosses', 'mutations', 'items', 'companions', 'museum'].includes(x));
    pick('summonPool', (x) => SUMMON_POOLS.includes(x));
    pick('treeSeg', (x) => ['tree', 'region', 'rebirth'].includes(x));
    pick('heroTab', (x) => ['hero', 'class', 'look', 'records'].includes(x));
    pick('optTab', (x) => ['general', 'interface', 'sound', 'window'].includes(x));
    pick('encSlot', (x) => typeof x === 'string' && x.length < 16);
    pick('compTab', (x) => ['ally', 'pet'].includes(x)); // v9.7.1 : onglet interne de l'écran Équipe
    if (Array.isArray(nav.open)) this.view.open = new Set(nav.open.filter((x) => typeof x === 'string').slice(0, 64));
    if (Array.isArray(nav.closed)) this.view.closed = new Set(nav.closed.filter((x) => typeof x === 'string').slice(0, 64));
    for (const [tab, top] of Object.entries(nav.scroll ?? {})) if (okTab(tab) && Number.isFinite(top)) this.scrollMem[tab] = top;
  }

  saveNav() {
    if (this.tab) this.scrollMem[this.tab] = this.$('panel-body').scrollTop;
    const keys = ['upgradeCat', 'upgradeSort', 'buyAmount', 'missionTab', 'invTab', 'encSec', 'summonPool', 'treeSeg', 'heroTab', 'optTab', 'encSlot', 'compTab'];
    setPref('nav', {
      lastSub: this.lastSub,
      view: { ...Object.fromEntries(keys.filter((k) => this.view[k] !== undefined && this.view[k] !== null).map((k) => [k, this.view[k]])), upgCatV: 928 },
      open: [...(this.view.open ?? [])], closed: [...this.view.closed],
      scroll: this.scrollMem,
    });
  }

  // Paramètres › Interface : réglages propres à cet appareil (mode compact, combat, animations, taille…).
  interfaceExtra() {
    // v10.13 (lot profil) : le PC aussi en kit (puces et interrupteurs, plus de liste déroulante) ; mêmes réglages, mêmes actions (device-pref via mp-pick).
    const base = interfaceExtraPhone(pref);
    if (this.root.classList.contains('m-phone') || isPhone()) return base;
    const keys = Object.keys(KEY_LABELS).map((action) => `<div class="mp-key"><span>${KEY_LABELS[action]}</span>
      ${mBtn(this.view.keyCapture === action ? 'Appuie sur une touche…' : keyLabel(action), { action: 'capture-key', value: action, cls: `auto mp-keybtn${this.view.keyCapture === action ? ' armed' : ''}` })}</div>`).join('');
    return `${base}${mpFold(this, 'keys', 'Raccourcis clavier : changer une touche', `<div class="m-card"><div class="mp-note">Clique une touche puis appuie sur la nouvelle. Une touche déjà utilisée est refusée.</div>
        <div class="mp-keys">${keys}</div>${mBtn('Touches par défaut', { action: 'reset-keys' })}</div>`)}`;
  }

  openSearch() {
    openSearch(this);
  }

  // Touche G : tout ce qui est réclamable d'un coup.
  claimEverything() {
    this.actions.claimEverything?.();
  }

  // v9.1.3 (lot F, « À récupérer fondu dans Missions ») : la vue d'ensemble de tout ce qui est prêt reste, en fenêtre.
  openClaims(state = this.state) {
    if (!state) return;
    this.openModal(`<h2>À récupérer</h2><div class="claims-window">${inbox.render(this, state)}</div>
      <div class="detail-actions"><button class="btn btn-primary" data-action="close-modal">Fermer</button></div>`);
    this.claimsOpen = true;
  }

  // v9.1.0 : réinitialisation isolée — ce qui est perdu, export proposé, bouton actif après la saisie de EFFACER.
  showResetConfirm() {
    this.openModal(`<h2>${glyph('icon_alert')} Réinitialiser la partie</h2>
      <p>Tout est effacé sur cet appareil : niveau, or, gemmes, objets, compagnons, talents, Renaissances, records et la copie de
        secours. <b class="bad">C'est définitif.</b></p>
      <div class="options-row"><button class="btn small" data-action="export-save" data-value="file">Exporter ma partie d'abord</button></div>
      <p>Pour confirmer, tape <b>EFFACER</b> :</p>
      <input id="reset-confirm" class="confirm-input" type="text" autocomplete="off" spellcheck="false" maxlength="12" aria-label="Tape EFFACER pour confirmer">
      <div class="detail-actions"><button class="btn btn-primary" data-action="close-modal">Annuler</button>
        <button class="btn btn-danger" data-action="confirm-reset" id="confirm-reset" disabled>Tout effacer</button></div>`);
    setTimeout(() => this.$('reset-confirm')?.focus(), 30);
  }

  // v9.1.0 : sauvegarde écrite par une version plus récente : rien n'est chargé ni écrasé.
  showNewerSave(version) {
    this.openModal(`<h2>Sauvegarde d'une version plus récente</h2>
      <p>Votre partie a été enregistrée par une version plus récente du jeu (format ${escapeHtml(String(version))}). Cette version ne sait pas
        la lire. <b>Rien n'a été effacé</b> : mets le jeu à jour pour la retrouver.</p>
      <p class="muted">En attendant, la partie affichée n'est pas sauvegardée.</p>
      <div class="detail-actions"><button class="btn btn-gold" data-action="check-update">Chercher la mise à jour</button>
        <button class="btn" data-action="close-modal">Fermer</button></div>`);
  }

  // v10.48 (audit v10.47, n° 15) : sauvegarde illisible (principale et secours) : une phrase simple, sans nom technique, et un
  // bouton pour importer une sauvegarde exportée. La copie illisible reste gardée à part (save.js, BROKEN_KEY).
  showBrokenSave() {
    // Le prologue d'une partie neuve passe devant tout : la fenêtre attend qu'il soit fini.
    if (typeof document !== 'undefined' && document.querySelector('.prologue2:not(.out)')) { setTimeout(() => this.showBrokenSave(), 1000); return; }
    this.openModal(`<h2>Sauvegarde illisible</h2>
      <p>Ta sauvegarde n'a pas pu être lue. Une copie est gardée.</p>
      <p class="muted">Une nouvelle partie commence en attendant. Si tu as exporté ta partie (fichier ou code), importe-la ici.</p>
      <div class="detail-actions"><button class="btn btn-gold" data-action="broken-import">Importer une sauvegarde</button>
        <button class="btn" data-action="close-modal">Continuer</button></div>`);
  }

  // Import depuis l'onglet Général : fichier choisi, sinon le texte collé.
  importFromPanel() {
    const file = this.$('import-file')?.files?.[0];
    if (file) {
      if (file.size > 20e6) { this.toast('Fichier trop gros pour une sauvegarde.', '#ff8a8a'); return; }
      file.text().then((text) => this.actions.importSave(text));
      return;
    }
    this.actions.importSave(this.$('import-text')?.value ?? '');
  }

  // --- Disposition selon la taille de la fenêtre ---
  // v10.12 : classe `m-phone` sur #app (kit mobile, src/ui/mobile-kit.css) : fenêtre de 600 px ou moins, ou téléphone tactile.
  // Pose aussi les bornes verticales des fiches plein écran (sous la bande de scène, au-dessus de la barre du bas).
  syncMPhone() {
    // v10.48 (n° 16) : essai du panneau Équipement bleu nuit, désactivé par défaut (v1048-equipement-nuit.css).
    if (this.equipNight === undefined) { try { this.equipNight = localStorage.getItem('idle-rpg.equip-nuit') === '1'; } catch { this.equipNight = false; } this.root.classList.toggle('equip-nuit', this.equipNight); }
    const on = (this.rootBox().w || window.innerWidth) <= 600 || isPhone();
    if (on !== this.root.classList.contains('m-phone')) this.root.classList.toggle('m-phone', on);
    if (!on) return;
    // v10.44 : bornes des fiches mesurées tout de suite la première fois seulement ; ensuite après l'image (la mise en page
    // est faite, la lecture est gratuite). Avant : 2 recalculs forcés au début de chaque ouverture de menu (≈ 35 ms ×4).
    // Même forme d'écran (taille, classes de #app et du panneau) déjà mesurée il y a moins de 10 s : rien à refaire.
    const shape = `${this.rootBox().w}x${this.rootBox().h}|${this.root.className}|${this.$('panel')?.className ?? ''}`;
    if (this.sheetBoundsDone && this.sheetShapes?.get(shape) > performance.now() - 10000) return;
    if (this.sheetBoundsDone) afterPaint('sheet-bounds', () => this.measureSheetBounds(shape));
    else this.measureSheetBounds(shape);
  }

  measureSheetBounds(shape = null) {
    if (!this.root.classList.contains('m-phone')) return;
    if (shape) { const m = (this.sheetShapes ??= new Map()); if (m.size > 60) m.clear(); m.set(shape, performance.now()); }
    const panel = this.$('panel');
    const shown = panel && !panel.classList.contains('hidden');
    const top = shown ? parseFloat(getComputedStyle(panel).top) || 0 : 0; // `top` calculé : insensible à l'animation d'ouverture
    const tabs = this.$('tabs')?.getBoundingClientRect();
    if (shown) this.sheetBoundsDone = true;
    if (top > 0) setVar(this.root, '--m-sheet-top', `${Math.round(top)}px`);
    if (tabs?.height) setVar(this.root, '--m-sheet-bottom', `${Math.round(window.innerHeight - tabs.top)}px`);
  }

  // v10.44 : taille de #app (relue par le ResizeObserver du constructeur). Avant : root.clientWidth/clientHeight relus
  // pendant l'ouverture d'un menu, juste après des changements de classes → recalcul complet des styles à chaque fois.
  rootBox() {
    return (this._rootBox ??= { w: this.root.clientWidth, h: this.root.clientHeight });
  }

  // v10.12 : #panel-body est un conteneur (container-type) : un `position: fixed` y resterait prisonnier et défilerait avec lui.
  // Les fiches `.m-sheet` rendues dans le corps sont donc déplacées dans #panel, après chaque rendu du corps ; si le rendu n'en
  // contient plus, la fiche déplacée disparaît. Une fiche doit donc faire partie du HTML rendu (état de vue), jamais être ajoutée à la main.
  watchSheets() {
    const body = this.$('panel-body');
    if (!body || typeof MutationObserver === 'undefined') return;
    // v10.12 : seul un rendu du corps (enfants directs) déplace les fiches ; un minuteur qui change un détail ne doit pas les fermer.
    this.sheetObs = new MutationObserver((muts) => { if (muts.some((m) => m.target === body)) this.syncSheets(); });
    this.sheetObs.observe(body, { childList: true, subtree: true });
  }

  // Déplace les fiches rendues dans le corps vers #panel et retire celles qui ne sont plus rendues (appelée après chaque rendu).
  syncSheets() {
    const body = this.$('panel-body');
    const panel = this.$('panel');
    if (!body || !panel) return;
    const fresh = [...body.querySelectorAll('.m-sheet')];
    const old = [...panel.querySelectorAll(':scope > .m-sheet')];
    if (!fresh.length && !old.length) return;
    this.sheetObs?.disconnect();
    // v10.37.1 : on garde aussi la position des zones qui défilent DANS la fiche (ex. le corps de « Détails de l'équipement »,
    // qui défile d'un bloc depuis la v10.36) : sinon chaque rendu (toutes les secondes, ou après « Améliorer ») la remontait en haut.
    const scroll = new Map(old.map((x) => [x.id || 'm', sheetScrolls(x)]));
    old.forEach((x) => x.remove());
    // v10.37.1 : une fiche déjà ouverte qui est seulement redessinée ne rejoue pas son entrée (glissement + fondu de 0,18 s) :
    // avant, elle « disparaissait et se décalait » à chaque rendu (après « Améliorer », au fil du combat).
    fresh.forEach((x) => { const k = x.id || 'm'; if (scroll.has(k)) x.style.animation = 'none'; panel.appendChild(x); restoreSheetScrolls(x, scroll.get(k)); });
    this.sheetObs?.observe(body, { childList: true, subtree: true });
  }

  updateLayout() {
    this.syncMPhone();
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    // Jeu en bandeau en haut, onglets dessous, interface en dessous ; panneau superposé si la fenêtre est basse.
    const layout = h >= TALL_MIN_HEIGHT ? 'tall' : h <= STRIP_MAX_HEIGHT || (h <= WIDGET_MAX.h && w <= WIDGET_MAX.w) ? 'strip' : 'mini';
    if (layout !== this.layout) {
      this.root.classList.remove('layout-mini', 'layout-tall', 'layout-strip');
      if (layout === 'strip') this.closePanel();
      this.root.classList.add(`layout-${layout}`);
      this.layout = layout;
      this.invalidate();
    }
    // v9.9 (K1) : plus de panneau latéral — en disposition haute (PC comme téléphone), les menus s'ouvrent dans un
    // panneau en bas ; le combat reste visible au-dessus.
    // v9.10 (2) : sur PC (fenêtre plus large que haute, ou plus de 900 px), les menus reviennent en volet latéral
    // (460-600 px) : la scène reste à gauche, le contenu d'un onglet tient sans défilement.
    const side = layout === 'tall' && !isPhone() && (w > 900 || w > h);
    this.root.classList.toggle('wide', side);
    this.root.classList.toggle('side-ui', side);
    this.root.classList.toggle('bottom-ui', layout === 'tall');
    this.root.classList.toggle('panel-tall', this.panelTallFor());
    const phone = isPhone();
    if (phone !== this.phone) { this.phone = phone; this.invalidate(); delete this.lastHud.rushTime; }
    if (layout === 'mini') {
      // Le panneau recouvre la scène mais laisse la barre du haut et les onglets visibles.
      const rootTop = this.root.getBoundingClientRect().top;
      const top = this.$('topbar').getBoundingClientRect().bottom - rootTop;
      const tabsTop = h; // v9.0.6 : la barre des menus est sur le côté ; le panneau descend jusqu'en bas
      this.root.style.setProperty('--panel-top', `${Math.round(top)}px`);
      this.root.style.setProperty('--panel-bottom', `${Math.round(h - tabsTop)}px`);
    }
    this.lastHud.tabs = null;
    syncPage(this); // v10.4
  }

  // Un menu ouvre son dernier onglet (ou le premier disponible) ; un second clic le referme.
  // v9.1.0 : plus de saut vers l'onglet qui a une récompense (la pastille suffit).
  toggleMenu(id) {
    this.userAt = performance.now();
    if (id === 'fight') { if (this.tab) this.closePanel(); return; } // v9.3.5 : bouton Combat
    const menu = MENUS.find((m) => m.id === id);
    if (!menu) return;
    if (this.tab && menu.tabs.includes(this.tab)) { this.closePanel(); return; }
    const visible = menu.tabs.filter((t) => this.tabVisible[t] !== false);
    // v9.9 (K6) : menu encore fermé — il reste visible avec un cadenas et dit ce qui l'ouvre.
    if (!visible.length) { this.toast(`🔒 ${this.lockReason(menu.tabs[0])}`, '#ffcf6a'); return; }
    this.openTab(visible.includes(this.lastSub[id]) ? this.lastSub[id] : visible[0] ?? menu.tabs[0]);
  }

  // v9.9 (K6) : condition d'ouverture d'un onglet, en une ligne.
  lockReason(tab) {
    const st = this.state;
    const qid = Object.entries(QUEST_SYS).find(([, t]) => t === tab)?.[0];
    const q = qid && UNLOCK_QUESTS.find((x) => x.id === qid);
    if (q && st?.unlocks && !st.unlocks.legacy && !st.unlocks.done.includes(q.id)) return `Termine la mini-quête « ${q.label} »`;
    const R = {
      tree: `S'ouvre à l'étape ${stageLabel(10)}`, daybook: `S'ouvre à l'étape ${stageLabel(10)}`,
      dungeons: `S'ouvre à l'étape ${stageLabel(DUNGEONS[0].unlockStage)}`, tower: `S'ouvre à l'étape ${stageLabel(Math.min(TOWER_UNLOCK, CHALLENGE.unlockStage))}`,
      event: 'S\'ouvre en finissant le monde 2', expeditions: 'S\'ouvre avec 5 compagnons',
      summon: 'S\'ouvre après le boss du monde 1', shop: 'S\'ouvre après le boss du monde 1', companions: 'S\'ouvre après le boss du monde 1',
      encyclopedia: 'S\'ouvre après ton premier boss', boss: 'S\'ouvre après ton premier boss', contracts: 'S\'ouvre à ta première récompense',
      stats: `S'ouvre à l'étape ${stageLabel(40)}`, ranking: `S'ouvre à l'étape ${stageLabel(40)}`, guild: `S'ouvre à l'étape ${stageLabel(40)}`,
      forge: 'Termine la mini-quête « Forge »',
      arena: `S'ouvre à l'étape ${stageLabel(25)}, avec un compagnon`, // v10.3 (audit 2.1)
    };
    return R[tab] ?? 'Bientôt';
  }

  // v9.9 (K6) : tiroir ☰ — tout ce qui n'est pas dans les 5 onglets du bas.
  openDrawer() {
    const E = [['daybook', 'icon_trophy', 'Objectifs'], ['encyclopedia', 'tab_collections', 'Collections'],
      ['forge', 'tab_forge', 'Forge'], ['boss', 'tab_boss', 'Pouvoirs des boss'], ['camp', 'tab_bastion', 'Bastion'], ['looks', 'top_profile', 'Apparences'],
      ['ranking', 'tab_ranking', 'Classement'], ['guild', 'tab_guild', 'Guilde'], ['stats', 'tab_stats', 'Statistiques']];
    const row = ([tab, ic, label]) => {
      const open = this.tabVisible[tab] !== false;
      const n = this.tabBadges?.[tab] ?? 0;
      return `<button class="drawer-row${open ? '' : ' locked'}" data-action="${open ? 'open-tab' : 'locked-tab'}" data-value="${tab}">${img(ic)}<b>${label}</b>${open ? (n ? `<i class="drawer-badge">${badgeText(n)}</i>` : '') : `<small>🔒 ${escapeHtml(this.lockReason(tab))}</small>`}</button>`;
    };
    this.openModal(`<div class="drawer"><button class="btn small drawer-close" data-action="close-modal" aria-label="Fermer">✕</button><h2 id="modal-title">Menu</h2>
      <div class="drawer-list">${E.map(row).join('')}
        <button class="drawer-row" data-action="events-open" data-value="now">${img('icon_star')}<b>Événements</b></button>${'' /* v10.23 lot E */}
        <button class="drawer-row" data-action="open-claims">${img('icon_mail')}<b>Courrier et récompenses</b></button>
        <button class="drawer-row" data-action="open-tab" data-value="hero">${img('icon_hero')}<b>Fiche du héros</b></button>
        <button class="drawer-row" data-action="sleep-mode">${img('icon_star')}<b>Veillée au Camp</b></button>
        <button class="drawer-row" data-action="open-tab" data-value="options">${img('icon_gear')}<b>Réglages</b></button>
        <button class="drawer-row" data-action="howto">${img('icon_book')}<b>Comment jouer</b></button>
        <button class="drawer-row" data-action="show-shortcuts">${img('icon_book')}<b>Aide</b></button></div></div>`);
  }

  // Onglets du menu courant, en haut du panneau. Marques (v9.1.0, une seule règle) : pastille rouge = à récupérer ;
  // point or = l'action conseillée (une seule) ; « nouveau » = onglet qui vient de s'ouvrir.
  renderSubtabs() {
    const menu = menuOf(this.tab);
    const el = this.$('panel-subtabs');
    const tabs = menu ? menu.tabs.filter((t) => this.tabVisible[t] !== false) : [];
    const locked = menu ? menu.tabs.filter((t) => this.tabVisible[t] === false) : []; // v9.9 (K6) : visibles avec un cadenas
    // v9.1.3 : plus de point or « conseillé » (aucune recommandation) : rouge = à récupérer, anneau = nouveau.
    const mark = (t) => (this.tabBadges[t] ? 'red' : this.newTabs.has(t) ? 'new' : '');
    // v9.1.3 (S5, décision 7) : le prochain onglet de ce menu qui s'ouvre à une étape est annoncé, en texte neutre.
    const STAGE_UNLOCKS = { tree: 10, dungeons: DUNGEONS[0].unlockStage, tower: CHALLENGE.unlockStage };
    const nextTab = menu?.tabs.find((t) => this.tabVisible[t] === false && STAGE_UNLOCKS[t]);
    const next = ''; // v9.8 (B6) : le prochain déblocage n'est plus annoncé ici (barre sous la scène seulement)
    const key = `${this.tab}|${tabs.join()}|${tabs.map(mark).join()}|${nextTab}|${locked.join()}`;
    if (this.lastHud.subtabs === key) return;
    this.lastHud.subtabs = key;
    el.classList.toggle('hidden', tabs.length + locked.length < 2 && !next);
    el.setAttribute('role', 'tablist');
    el.innerHTML = tabs.map((t) => {
      const m = mark(t);
      const badge = m === 'red' ? '<i class="badge" aria-label="À récupérer"></i>'
        : m === 'new' ? '<i class="badge badge-ring" aria-label="Nouveau"></i>' : '';
      return `<button class="subtab${t === this.tab ? ' active' : ''}" role="tab" aria-selected="${t === this.tab}" data-sub="${t}">
      <img class="px" src="${icon(SUB_ICONS[t])}" data-icon="${SUB_ICONS[t]}" alt=""><span class="sub-long">${SUB_LABELS[t]}</span><span class="sub-short">${SUB_SHORT[t] ?? SUB_LABELS[t]}</span>${badge}</button>`;
    }).join('') + locked.map((t) => `<button class="subtab locked" data-action="locked-tab" data-value="${t}" title="${escapeHtml(this.lockReason(t))}">
      <img class="px" src="${icon(SUB_ICONS[t])}" data-icon="${SUB_ICONS[t]}" alt=""><span class="sub-long">🔒 ${SUB_LABELS[t]}</span><span class="sub-short">🔒 ${SUB_SHORT[t] ?? SUB_LABELS[t]}</span></button>`).join('') + next;
    afterPaint('sync-icons', () => uiFx.syncIcons(this.root)); // v9.2.6 (v10.44 : après l'image, voir ui-vfx.js)
    // v10.13.2 : téléphone — jusqu'à 5 onglets se partagent la largeur ; un nom trop long prend sa forme courte (jamais coupé au bord).
    if (this.root.classList.contains('m-phone')) {
      const all = [...el.querySelectorAll('.subtab')];
      el.classList.toggle('m-many', all.length > 5);
      // v10.28.0 E : la rangée qui défile montre une flèche (‹ ou ›) tant qu'il reste des onglets cachés de ce côté.
      // Simple repère (on fait glisser la rangée) : elle ne prend pas les touches et ne recouvre aucun onglet cliquable.
      const host = el.parentElement;
      if (!host.querySelector(':scope > .sub-arrow')) host.insertAdjacentHTML('beforeend', '<i class="sub-arrow l" aria-hidden="true">‹</i><i class="sub-arrow r" aria-hidden="true">›</i>');
      const arrows = host.querySelectorAll(':scope > .sub-arrow');
      const [l, r] = arrows;
      const edgeKey = () => `${key}|${this.rootBox().w}`;
      const putEdge = (e) => {
        l.style.top = e.top; r.style.top = e.top; l.style.left = e.left; r.style.left = e.right;
        l.hidden = e.lh; r.hidden = e.rh;
        el.classList.toggle('sub-more-l', !e.lh); el.classList.toggle('sub-more-r', !e.rh);
      };
      const edge = (store = true) => {
        const many = el.classList.contains('m-many') && el.scrollWidth > el.clientWidth + 4;
        const e = { top: `${el.offsetTop + el.offsetHeight / 2}px`, left: `${el.offsetLeft}px`, right: `${el.offsetLeft + el.offsetWidth - 26}px`,
          lh: !many || el.scrollLeft <= 4, rh: !many || el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 };
        putEdge(e);
        if (store === true && el.clientWidth > 0) { const m = (this.subtabEdge ??= new Map()); if (m.size > 200) m.clear(); m.set(edgeKey(), e); } // v10.44 : pas pendant un défilement du joueur
      };
      for (const b of el.querySelectorAll('.subtab.locked span')) b.textContent = b.textContent.replace(/^🔒\s*/, ''); // le cadenas passe en pastille (CSS) : il ne mange plus la largeur du nom
      // v10.44 : les noms courts (use-short) déjà trouvés pour cette rangée et cette largeur sont reposés sans mesurer ; la
      // mesure (lectures de taille) est faite d'abord toutes ensemble, puis les écritures, et refaite après l'image.
      const memoKey = `${key}|${this.rootBox().w}`;
      const memo = (this.subtabFit ??= new Map());
      const fit = () => {
        const wide = all.map((b) => { const long = b.querySelector('.sub-long'); return Boolean(long && b.clientWidth > 0 && long.scrollWidth > b.clientWidth - 4); });
        all.forEach((b, i) => { if (wide[i]) b.classList.add('use-short'); });
        if (all.every((b) => b.isConnected) && all.some((b) => b.clientWidth > 0)) { if (memo.size > 120) memo.clear(); memo.set(memoKey, all.map((b) => b.classList.contains('use-short'))); }
      };
      const known = memo.get(memoKey);
      if (known && known.length === all.length) all.forEach((b, i) => { if (known[i]) b.classList.add('use-short'); });
      else fit();
      el.onscroll = () => edge(false);
      // (la position de défilement est reposée plus bas : les flèches sont reprises après, voir `center`)
      this.subtabEdgeFn = () => { const e = this.subtabEdge?.get(edgeKey()); if (e) putEdge(e); else edge(); };
      afterPaint('subtabs-fit', () => { fit(); edge(); }); setTimeout(() => { fit(); edge(); }, 400); // le panneau peut encore s'ouvrir (largeur nulle) au premier passage
    }
    // v10.12 : sur téléphone la rangée défile : l'onglet choisi reste visible.
    // v10.18 (3.1) : mesuré à l'écran (offsetLeft partait du panneau, pas de la rangée), et repris quand le panneau a sa largeur.
    const act = el.querySelector('.subtab.active');
    const center = () => {
      if (!act?.isConnected) return;
      if (el.scrollWidth <= el.clientWidth) { if (el.clientWidth > 0) { (this.subtabScroll ??= new Map()).set(`${key}|${this.rootBox().w}`, el.scrollLeft); this.subtabScrollSet = el.scrollLeft; } return; } // v10.44 : « rien à centrer » aussi retenu
      const er = el.getBoundingClientRect(), ar = act.getBoundingClientRect();
      el.scrollLeft = Math.max(0, el.scrollLeft + (ar.left - er.left) - (er.width - ar.width) / 2);
      (this.subtabScroll ??= new Map()).set(`${key}|${this.rootBox().w}`, el.scrollLeft); this.subtabScrollSet = el.scrollLeft;
    };
    // v10.44 : position déjà connue pour cette rangée et cette largeur → reposée sans mesurer, vérifiée après l'image.
    const knownScroll = this.subtabScroll?.get(`${key}|${this.rootBox().w}`);
    if (knownScroll == null) center();
    else if (knownScroll !== this.subtabScrollSet) el.scrollLeft = knownScroll; // (écrire scrollLeft force une mise en page : seulement s'il change)
    this.subtabScrollSet = knownScroll ?? null;
    if (this.root.classList.contains('m-phone')) { this.subtabEdgeFn?.(); this.subtabEdgeFn = null; }
    if (act) { afterPaint('subtabs-center', center); setTimeout(center, 350); }
  }

  // Aucun onglet ouvert par défaut : un clic ouvre l'onglet, un second clic le referme.
  toggleTab(tab) {
    this.userAt = performance.now();
    if (this.tab === tab) this.closePanel();
    else this.openTab(tab);
  }

  // v8.9 : petite fenêtre → le menu s'ouvre sur le côté (la fenêtre bureau s'élargit d'autant) au lieu de
  // recouvrir la scène ; en navigateur, seulement si la fenêtre est assez large.
  sidePanel(open) {
    // v9.0.6 : le menu s'ouvre à gauche de la scène ; la fenêtre bureau s'agrandit vers la GAUCHE (la scène ne
    // bouge pas à l'écran). Depuis le mode barre, elle grandit aussi vers le haut pour que le menu soit lisible.
    const fromStrip = open && this.layout === 'strip' && Boolean(window.desktop?.growLeft);
    const want = open && (this.layout === 'mini' || fromStrip) && (Boolean(window.desktop?.growLeft) || this.root.clientWidth >= SIDE_MIN_WIDTH);
    if (want === this.root.classList.contains('side-open') && !fromStrip) return;
    this.root.classList.toggle('side-open', want);
    if (window.desktop?.growLeft) {
      if (want && !this.sideGrown) {
        this.sideGrown = true;
        const dh = fromStrip ? Math.max(0, STRIP_MENU_HEIGHT - this.root.clientHeight) : 0;
        window.desktop.growLeft(SIDE_PANEL_W + RAIL_W * (fromStrip ? 1 : 0), dh);
      } else if (!want && this.sideGrown) { this.sideGrown = false; window.desktop.restoreGrow(); }
    }
  }

  // Préréglage de fenêtre choisi : l'agrandissement du menu est oublié (la fenêtre a sa nouvelle taille).
  forgetSideGrow() {
    this.sideGrown = false;
    this.root.classList.remove('side-open');
  }

  // `view` (v9.1.0) : vue à montrer (segment, objet choisi…) — un conseil arrive ainsi au bon endroit.
  // v10.13 (lot 6) : Équipement ne se fait que dans Héros › Équipement ; ouvre l'onglet avec ce personnage choisi dans la rangée « qui »
  // (mêmes champs que l'action gear-who).
  openGearFor(id) {
    this.openTab('inventory', { gearWho: id, sheetOpen: null, selectedItemId: null, eqSlot: null, eqChange: false, eqQuick: null, eqTab: 'gear' });
  }

  openTab(tab, view = null) {
    if (tab !== 'dungeons') { if (this.view) this.view.dungeonSheet = false; this.dgSheet?.(''); } // v10.1
    this.layerHost?.('unit-host', '');
    // v9.1.3 (lot F) : « À récupérer » n'est plus un onglet, c'est une fenêtre (touche N, bouton de Missions).
    if (tab === 'inbox') { this.openClaims(); return; }
    // v10.3 (audit 2.1) : l'Arène est un vrai onglet de Combat (Carte, Donjons, Arène, Défis, Événement). Avant, le
    // bouton « Arène » renvoyait à Défis › Arène (titre « Défis », onglet Défis allumé). L'ancien chemin y mène encore.
    if (tab === 'tower' && view?.defiTab === 'arena') { tab = 'arena'; view = { ...view, defiTab: null }; }
    // v10.16 (B1) : Missions, Chroniques et hauts faits sont la partie « Plus tard » de l'écran Objectifs.
    if (tab === 'contracts') { view = { ...(view ?? {}), objFocus: view?.missionTab === 'today' ? 'today' : 'later' }; tab = 'daybook'; }
    if (!PANELS[tab] || this.tabVisible[tab] === false) return;
    // v10.24.3 : pendant un grand événement, l'onglet Événement ouvre directement sa page complète (Expédition, World Boss,
    // Survie, Défis, Missions, Boutique) ; la croix de la page ramène au jeu. `view.eventDoors` garde l'ancienne page d'entrée.
    if (tab === 'event' && !view?.eventDoors && typeof document !== 'undefined' && currentFest()?.kind === 'grand') {
      if (this.tab) this.closePanel();
      openEventPage(this, { direct: true });
      return;
    }
    // v10.24.3 : de même, pendant le Festival des Aurores, l'onglet ouvre directement l'écran du Festival (sa croix ramène au jeu).
    if (tab === 'event' && !view?.eventDoors && typeof document !== 'undefined' && currentFest()?.kind === 'aurora') {
      if (this.tab) this.closePanel();
      openFestHub(this);
      return;
    }
    if (this.view.themePreview && tab !== 'shop') this.actions.previewTheme(null); // v9.2.8 : fin de l'aperçu du thème
    this.sidePanel(true);
    if (tab === 'inventory') this.seenItemsUntil = this.state?.nextItemId ?? this.seenItemsUntil;
    if (tab === 'camp' && this.tab !== 'camp') this.actions.bastion?.('seen'); // v10.3 : Bastion ouvert → ses nouvelles sont dites
    if (this.state?.ui) { const seen = (this.state.ui.seenTabs ??= []); if (!seen.includes(tab)) seen.push(tab); } // v10.0 (2)
    if (view) Object.assign(this.view, view);
    // Chaque onglet retrouve sa position de défilement (v9.1.0, mémoire de navigation).
    if (tab !== this.tab) {
      if (this.tab === 'daybook') this.actions.bastion?.('book'); // v10.3 : « Le Bastion a fini… » lu dans le Carnet
      this.typed = {};
      if (this.tab) this.scrollMem[this.tab] = this.bodyScrollY ?? this.$('panel-body').scrollTop; // v10.44 : position déjà connue
      this.pendingScroll = view ? 0 : this.scrollMem[tab] ?? 0;
    }
    if (tab === 'ranking' || tab === 'guild') (this.loadSince ??= {})[tab] = Date.now(); // v10.16 (B6) : « Impossible de charger » au bout de 5 s
    if (tab === 'ranking') this.actions.loadRanking?.();
    if (tab === 'guild') this.actions.loadGuild?.(); // v9.3.2
    if (tab === 'arena') this.actions.loadGlobalBoss?.(); // v9.3.5 (v10.3 : onglet Arène)
    // v9.2.6 : ouverture du panneau (ou changement d'onglet) animée, liste en cascade au prochain rendu.
    if (tab !== this.tab) { uiFx.panelOpenFx(this.$('panel'), !this.tab); this.vfxCascade = true; }
    this.tab = tab;
    this.view.bulkArmed = false;
    this.newTabs.delete(tab);
    this.clearNewsLine(tab); // v10.33 (B.3)
    this.$('panel').classList.remove('hidden');
    this.root.classList.add('panel-open');
    this.syncMPhone();
    this.$('panel-title').textContent = SUB_LABELS[tab] ?? PANELS[tab].title;
    this.$('panel-icon').src = icon(PANELS[tab].icon);
    const menu = menuOf(tab);
    if (menu) this.lastSub[menu.id] = tab;
    this.lastOpened = tab;
    const host = hostMenu(tab); // v10.16 (B2) : l'onglet du bas de l'écran s'allume, même pour la fiche du héros ou les Paramètres
    this.root.querySelectorAll('#tabs button').forEach((b) => {
      b.classList.toggle('active', b.dataset.menu === host?.id);
      if (b.dataset.menu === host?.id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    this.renderSubtabs();
    this.root.querySelectorAll('[data-open]').forEach((b) => b.classList.toggle('active', b.dataset.open === tab));
    afterPaint('sync-icons', () => uiFx.syncIcons(this.root)); // v9.2.6 : l'icône du menu choisi s'anime (v10.44 : après l'image)
    this.lastHud.tabs = null;
    this.updatePanelLow();
    syncPage(this); // v10.4 : Équipement, Forge… en page plein écran
    this.invalidate();
  }

  // v9.1.3 (essai, doc1 4a) : panneau à deux hauteurs. ▼ rétracte le panneau (scène agrandie), choix mémorisé par
  // écran ; sans le réglage, la bande actuelle reste la seule hauteur.
  updatePanelLow() {
    // v9.9 (K1) : panneau du bas à deux hauteurs (45 % / 70 %), ⤢ bascule, choix gardé (préférence locale).
    if (this.root.classList.contains('bottom-ui')) {
      const tall = this.panelTallFor();
      this.root.classList.toggle('panel-tall', tall);
      const b = this.$('panel-fold');
      if (b) { b.classList.remove('hidden'); b.textContent = tall ? '⤡' : '⤢'; b.setAttribute('aria-label', tall ? 'Réduire le panneau' : 'Déplier le panneau'); b.setAttribute('aria-pressed', String(tall)); }
      return;
    }
    const on = pref('panelFold') === true;
    const low = on && Boolean(this.tab) && pref('panelLow')?.[this.tab] === true;
    this.root.classList.toggle('panel-low', low);
    const b = this.$('panel-fold');
    if (b) {
      b.classList.toggle('hidden', !on);
      b.textContent = low ? '▲' : '▼';
      b.setAttribute('aria-label', low ? 'Agrandir le panneau' : 'Rétracter le panneau (agrandir la scène)');
      b.setAttribute('aria-pressed', String(low));
    }
  }

  panelTallFor(tab = this.tab) {
    const m = pref('panelTallMap');
    if (m && tab && tab in m) return m[tab] === true;
    // v10.3 (8, 9) : sur téléphone, Équipement et Forge prennent le grand panneau par défaut (les 6 places visibles). Sur PC,
    // le volet s'élargit seul (equip.css) sans passer en grand : le Sceau et la barre de compétences restent en vue.
    // Le Bastion aussi : sur téléphone le bouton ⤢ est caché, et la liste des bâtiments demande de la hauteur.
    if ((tab === 'inventory' || tab === 'forge' || tab === 'camp') && !this.root?.classList.contains('side-ui')) return true;
    // v9.10 (2) : fenêtre basse (moins de 800 px) → panneau grand par défaut, pour voir l'essentiel sans défiler.
    return pref('panelTall') === true || (this.root ? this.rootBox().h : 1000) < 800; // v10.44 : hauteur gardée en mémoire
  }

  togglePanelLow() {
    if (!this.tab) return;
    if (this.root.classList.contains('bottom-ui')) {
      // v9.10 (2) : choix ⤢ mémorisé par écran.
      const map = { ...(pref('panelTallMap') ?? {}) };
      map[this.tab] = !this.panelTallFor();
      setPref('panelTallMap', map); this.updatePanelLow(); this.layoutChanged?.(); return;
    }
    const map = { ...(pref('panelLow') ?? {}) };
    if (map[this.tab]) delete map[this.tab]; else map[this.tab] = true;
    setPref('panelLow', map);
    this.updatePanelLow();
    this.layoutChanged?.();
  }

  closePanel() {
    if (this.view) this.view.dungeonSheet = false; this.dgSheet?.(''); this.layerHost?.('unit-host', ''); // v10.1
    this.ring = null; document.getElementById('ring-tip')?.remove(); // v10.1
    if (this.tab === 'daybook') this.actions.bastion?.('book'); // v10.3
    if (!this.root.classList.contains('page-ui')) uiFx.panelCloseFx(this.$('panel')); // v9.2.6 : le panneau s'efface (copie figée, les clics passent)
    this.sidePanel(false);
    this.tab = null;
    syncPage(this); // v10.4 : la page se ferme, tout revient comme avant
    this.$('panel').classList.add('hidden');
    this.root.classList.remove('panel-open');
    this.updatePanelLow();
    this.root.querySelectorAll('#tabs button, [data-open]').forEach((b) => { b.classList.remove('active'); b.removeAttribute('aria-current'); });
    afterPaint('sync-icons', () => uiFx.syncIcons(this.root)); // v9.2.6 (v10.44 : après l'image)
    this.lastHud.tabs = null;
  }

  invalidate() {
    this.dirty = true;
  }

  // v10.22 (intégration) : boss de fin de région de la Carte du Festival → vrai combat de World Boss (ui/world-boss.js).
  auroraRegionBoss() {
    const a = this.actions;
    openWorldBoss(this.state, { start: () => a.auroraRegionBossStart(), finish: (s, r) => {
      const res = a.auroraRegionBossFinish(s, r);
      if (res?.won && res.units?.length) this.toast(res.units.map((u) => `${u.name}${u.isNew ? ' rejoint la troupe !' : ` : ${u.stars}★`}`).join(' · '), '#7fe0a0');
      return res;
    }, left: () => 1, closed: () => this.invalidate() });
  }

  // --- Actions de l'interface ---
  onClick(event) {
    // v9.7.1 (lot 5) : lexique — un terme touché affiche sa phrase d'explication.
    // v10.1 (P4) : un appui sur une carte sans action la retourne (verso : ses sorts).
    const pc = event.target.closest('.pcard');
    if (pc && !pc.dataset.action && !event.target.closest('[data-action]')) { pc.classList.toggle('flipped'); return; }
    const lex = event.target.closest('.lex');
    if (lex && GLOSSARY[lex.dataset.lex]) { event.stopPropagation(); this.glossCard(null, lex.dataset.lex); return; }
    // v10.1 (P1 §2.3) : toucher une icône de ressource ouvre sa carte de glossaire.
    const gl = event.target.closest('[data-gloss]');
    if (gl && !event.target.closest('[data-action]:not([data-gloss])')) {
      const key = gl.dataset.gloss ?? gl.dataset.currency;
      if (RESOURCES[key]) { event.stopPropagation(); this.glossCard(key); return; }
    }
    const el = event.target.closest('[data-action]');
    if (!el || el.disabled) return;
    // v10.35 : un onglet interne (role="tab") touché dans le panneau : la nouvelle partie s'ouvre en haut (voir renderPanel).
    if (el.matches('[role="tab"]') && !el.classList.contains('active') && el.closest('#panel-body')) this.modeSwitch = { at: performance.now(), sel: el.closest('[role="tablist"]')?.className ?? '' };
    const { action, key, id, stage, seconds, value, preset, boss: bossId, currency } = el.dataset;
    const v = this.view;
    const a = this.actions;
    const local = (fn) => { fn(); this.invalidate(); };
    if (action.startsWith('bastion-')) { if (el.closest('#modal')) this.closeModal(); bastionAction(this, action, value); return; } // v10.3 (partie 10)
    switch (action) {
      case 'buy': { // v9.9 (K3) : un petit « +N » monte du bouton à chaque achat
        const lv = this.state.upgrades[key] ?? 0;
        a.buy(key, el.dataset.amount ?? '1');
        const d = (this.state.upgrades[key] ?? 0) - lv;
        if (d > 0 && !this.calm && typeof document !== 'undefined') { const r = el.getBoundingClientRect(); const f = document.createElement('span'); f.className = 'buy-float'; f.textContent = `+${d}`; f.style.left = `${Math.round(r.left + r.width / 2 - 8)}px`; f.style.top = `${Math.round(r.top - 6)}px`; document.body.appendChild(f); setTimeout(() => f.remove(), 750); }
        break;
      }
      case 'buy-amount': local(() => { v.buyAmount = value; v.qtyOpen = false; }); break;
      case 'skill-sel': { // v9.1.3 : case de la grille · v10.13 (lot 4) : sur PC, la carte reste choisie ; avec une place de la barre armée, elle s'y met
        const [kind, sid] = String(value).split(':');
        if (v.skillSlot != null && kind === 's') {
          // v10.30 : compétence pas encore apprise → on l'apprend (s'il y a des points) puis on la pose dans la place choisie.
          if (!a.setSkillSlot?.(sid, v.skillSlot) && a.learnSkill?.(sid) !== false && a.setSkillSlot?.(sid, v.skillSlot)) this.toast('Compétence apprise et placée', '#7ee08a');
          if (activeSkills(this.state).some((s) => s.id === sid)) v.skillSlot = null; else this.toast('Pas assez de points pour apprendre cette compétence', '#ffb36b');
        }
        local(() => { v.skillSel = value; v.mDSkMode = kind === 'r' ? 'r' : 's'; });
        break;
      }
      case 'skill-slot-pick': local(() => { v.skillSlot = v.skillSlot === Number(value) ? null : Number(value); }); break; // v10.13 (lot 4) : arme une place de la barre
      case 'skill-slot-set': { const [sid, n] = String(value).split('|'); if (a.setSkillSlot?.(sid, Number(n))) local(() => { v.skillSlot = null; }); break; } // v10.13 (lot 4) : « Mettre dans la barre »
      case 'qty-toggle': local(() => { v.qtyOpen = !v.qtyOpen; }); break; // v9.1.3 (A22)
      case 'upgrade-cat': local(() => { v.upgradeCat = value; }); break;
      case 'inv-tab': if (value === 'stash') markInvUsed(this.state, 'stash'); local(() => { v.invTab = value; }); break;
      case 'craft-tier': local(() => { v.craftTier = value; }); break;
      case 'select-item': this.deskDetPending = true; local(() => { v.selectedItemId = id; v.sheetOpen = 'item'; v.eqSlot = null; v.eqChange = false; v.eqQuick = null; v.itemTab = null; v.itemMore = null; v.itemPop = el.closest('.eq-bag-grid') ? id : null; }); break; // v10.3 (8) ; v10.6 (4) : fenêtre de l'objet à côté de lui
      case 'find-better': this.findBetter(value); break; // v10.13 (§ 2) : « Trouver mieux » d'un objet dépassé
      case 'open-better': this.openBetterItem(); break; // v10.9 (7 ter)
      case 'item-pop-close': local(() => { v.itemPop = null; }); break;
      case 'auto-recycle-yes': this.closeModal(); a.setRecycleRule('mode', 'pickup'); break; // v9.3.4 : proposé au 1er sac plein
      case 'recycle-useless': a.recycleUseless(); local(() => { v.forgeFx = 'recycle'; }); setTimeout(() => { v.forgeFx = null; this.invalidate(); }, 700); break; // v9.3.4
      case 'item-more': local(() => { v.itemMore = value || null; }); break; // v9.3.4
      case 'herald-claim': { const g = a.claimHerald(value); if (g) this.chestReveal(g, 'Tâche accomplie !'); break; } // v9.11 (7)
      case 'chronicle-claim': { const r = a.claimChronicle(); if (r) this.chestReveal(r.given, r.title, r.prize); break; }
      case 'howto': this.closeModal(); showHowTo(this, 0); break; // v10.1
      case 'elements-help': this.elementsHelp(); break; // v9.11 (5)
      case 'item-plus': local(() => { v.itemPlus = value || null; }); break; // v9.11 (5)
      case 'bag-menu': local(() => { v.bagMenu = !v.bagMenu; }); break;
      case 'inv-view': if (value) markInvUsed(this.state, value); local(() => { v.invView = value || null; }); break;
      case 'apply-build': v.buildSel = Number(value); a.applyLoadout(Number(value)); break; // v9.1.3 : cartes de builds
      case 'item-tab': this.itemDockPending = true; local(() => { v.itemTab = value; v.itemMore = null; }); break; // v9.1.3 : onglets de la fiche d'objet ; v10.42 : le « ⋯ » se referme
      case 'fuse-all':
        if (!v.fuseArmed) { local(() => { v.fuseArmed = true; }); clearTimeout(this.fuseTimer); this.fuseTimer = setTimeout(() => { v.fuseArmed = false; this.invalidate(); }, BULK_CONFIRM_MS); break; }
        clearTimeout(this.fuseTimer); v.fuseArmed = false; a.fuseAll(); break;
      case 'rename-build': local(() => { v.buildRename = v.buildRename === Number(value) ? null : Number(value); }); break;
      case 'confirm-rename-build': a.renameLoadout(Number(value), this.$('build-name')?.value); v.buildRename = null; break;
      case 'equip': { // v10.6 (4 et 6) : l'objet vole dans sa case, la Puissance défile jusqu'à sa nouvelle valeur (0,6 s)
        const from = el.closest('.eq-itempop, .eq-pop, .eq-side-sheet')?.querySelector('.ip-art img, .eq-tile img') ?? this.root.querySelector(`.eq-bag-grid [data-id="${CSS.escape(id ?? '')}"] img`);
        const r0 = from?.getBoundingClientRect(), src0 = from?.src;
        const pw = this.root.querySelector('.eq-power b'), before = this.state ? computeHeroStats(this.state).combatPower : 0;
        v.itemPop = null;
        a.equip(id);
        if (r0?.width && !uiFx.calm()) setTimeout(() => equipFly(this.root, src0, r0, id, pw ? before : null, this.state), 60);
        break;
      }
      case 'recycle': {
        const list = visibleItems(this.state);
        const index = list.findIndex((i) => i.id === id);
        a.recycle(id);
        v.selectedItemId = list[index + 1]?.id ?? list[index - 1]?.id ?? null;
        break;
      }
      case 'filter': a.setFilter(value); break;
      case 'bulk-recycle': this.onBulkRecycle(); break;
      case 'equip-best': a.equipBest(); break;
      case 'goto':
        if (el.dataset.value === 'museum') this.openTab('encyclopedia', { encSec: 'museum' }); else this.openTab(el.dataset.value);
        break;
      case 'lock': a.toggleLock(id); break;
      case 'upgrade-item': a.upgradeItem(id); break;
      case 'fuse': { // v9.1.3 (doc3 lot 2) : mise choisie (data-stake), 5 par défaut ; l'inclusion retombe après
        const [slot, rarity] = value.split('|');
        const inh = v.fuseSet?.[value]; // v9.1.3 (doc3 lot 5) : ensemble hérité choisi ('none' = Aucun)
        a.fuse(slot, rarity, Number(el.dataset.stake) || undefined, Boolean(v.fusionInclude?.[value]), inh === 'none' ? null : inh ?? 'auto');
        if (v.fusionInclude) delete v.fusionInclude[value];
        break;
      }
      case 'fuse-open': local(() => { v.fuseOpen = v.fuseOpen === value ? null : value; }); break; // v9.1.3 (doc3 lot 2)
      case 'fuse-set': local(() => { v.fuseSet = { ...(v.fuseSet ?? {}), [value]: el.dataset.set }; }); break; // v9.1.3 (doc3 lot 5)
      case 'fuse-include': local(() => { v.fusionInclude = { ...(v.fusionInclude ?? {}), [value]: !v.fusionInclude?.[value] }; }); break;
      case 'reforge': a.reforge(id); break;
      case 'rf-pick': local(() => { v.rfPickOpen = v.rfPickOpen === value ? null : value; }); break; // v10.13 : « Choisir… » ouvre la liste des effets (Relance orientée)
      case 'reforge-keep': local(() => { v.rfPrev = null; }); break; // v10.13 : « Garder » le nouvel effet
      case 'reforge-revert': a.reforgeRevert(id); break; // v10.13 : « Revenir » à l'ancien effet
      case 'retype-item': a.retypeItem(id); break; // v10.13 : Reforger › Changer le type
      case 'target-reroll': { // v9.1.3 (doc3 lot 3) : relance orientée, 1er appui arme, 2e confirme
        const k = `${id}|${value}`;
        if (v.rerollArmed !== k) { local(() => { v.rerollArmed = k; }); clearTimeout(this.rerollTimer); this.rerollTimer = setTimeout(() => { v.rerollArmed = null; this.invalidate(); }, BULK_CONFIRM_MS); break; }
        clearTimeout(this.rerollTimer); v.rerollArmed = null; a.targetReroll(id, value); break;
      }
      case 'craft': a.craft(value, el.dataset.tier); break;
      case 'stage': a.selectStage(Number(stage)); break;
      case 'zone-sel': local(() => { v.zoneSel = Number(value); }); break;
      case 'tower-info': local(() => { v.towerInfo = !v.towerInfo; }); break; // v10.12 : fiche des règles (Défis, téléphone)
      case 'close-panel': this.closePanel(); break; // v10.12 : ✕ du cartouche de l'Arène (téléphone)
      case 'cycle-pick': local(() => { v.cycleSel = Number(value); v.zoneSel = null; }); break; // v10.12 : difficulté de la Carte en puces (téléphone)
      case 'retry-boss': a.retryBoss(); break;
      case 'advance': a.advance(); break;
      case 'toggle-auto': a.setAutoAdvance(!this.state.autoAdvance); break;
      case 'learn-skill': a.learnSkill(key); break;
      case 'skill-loadout': a.toggleLoadout?.(key); break; // v9.7.1 (lot 6)
      case 'hero-sel': local(() => { v.heroSel = value; }); break;
      case 'set-hero': a.setHero(value); break;
      case 'companion-sel': local(() => { v.companionSel = value; v.sheetOpen = 'companion'; v.skillPop = null; v.unitTab = 'skills'; v.unitShow = null; }); break;
      // v9.3.4 : popup de détail d'un compagnon.
      case 'comp-tab': local(() => { v.compTab = value; }); break;
      case 'comp-fmenu': local(() => { v.compFMenu = !v.compFMenu; }); break; // v10.17.1 (3) : menu « Filtrer » des Compagnons
      case 'comp-filter': local(() => { const [k, x] = String(value).split('|'); if (k === 'rar') v.compRar = x === 'all' ? null : x; else if (k === 'el') v.compEl = x === 'all' ? null : x; else if (k === 'role') v.compRole = x === 'all' ? null : x; }); break; /* v10.27.0 (D) : + rôle (« Préparer l'équipe » des Défis) */ // v10.13 (lot 6) : filtres Rareté / Élément en puces
      case 'gear-for': this.openGearFor(value); break; // v10.13 (lot 6) : « Objets portés › » (fiche d'un compagnon) → Héros › Équipement, ce compagnon choisi
      case 'skill-pop': local(() => { v.skillPop = value || null; }); break;
      case 'unit-tab': local(() => { v.unitTab = value; v.skillPop = null; }); break;
      case 'unit-show': local(() => { v.unitShow = value; }); break;
      case 'look-show': local(() => { v.lookShow = value; }); break; // v9.2.7 : vitrine d'une apparence
      case 'toggle-companion': a.toggleCompanion(value); break;
      case 'summon-place': this.closeModal(); if (!this.state.companions.equipped.includes(value)) a.toggleCompanion(value); if (this.state.companions.equipped.includes(value)) this.toast('Placé dans l\'équipe !', '#7fe0a0'); break;
      case 'upgrade-companion': a.upgradeCompanion(value); break;
      case 'buy-best': if (this.view.buyAllArmed) { this.state.ui.buyAllOk = true; this.view.buyAllArmed = false; } a.buyBest(); break; // v9.3.5
      case 'buy-all-arm': local(() => { v.buyAllArmed = true; }); break; // v9.9 (K15)
      case 'distribute-skills': a.distributeSkills(); break; // v9.3.8 (3a)
      case 'offline-double': if (this.lastOffline && this.canDoubleOffline(this.lastOffline)) { a.doubleOffline(this.lastOffline); this.lastOffline = null; this.closeModal(); } break; // v9.3.8 (4)
      case 'arena-edit': local(() => { v.arenaEdit = true; }); break; // v9.3.5
      case 'load-retry': (this.loadSince ??= {})[value] = Date.now(); if (value === 'guild') this.actions.loadGuild?.(); else this.actions.loadRanking?.(); this.invalidate(); break; // v10.16 (B6)
      case 'open-tab': if (el.closest('#modal')) this.closeModal(); if (el.closest('.ev1023, .fest-hub')) { closeFestHub(this); this.events = null; this.root?.querySelector('.ev1023')?.remove(); } /* v10.27 : « Invoquer › » de la page Événement passait sous l'écran de l'événement */ this.openTab(value, el.dataset.view ? JSON.parse(el.dataset.view) : null); break; // v10.3 (9) : data-view = vue à montrer
      case 'session-goals': this.openModal(`${sessionGoalsHtml(this.state)}<div class="detail-actions"><button class="btn btn-primary" data-action="close-modal">OK</button></div>`); break; // v9.8 (C1)
      case 'cast-skill': a.castSkillNow?.(el.dataset.skill); break; // v9.7.1 (lot 2)
      case 'cast-ult': a.castUltNow?.(value); break;
      case 'guard': a.guardNow?.(); break;
      case 'weak-spot': a.weakSpotNow?.(); break;
      case 'ranking-sort': this.actions.loadRanking(value); break;
      // v9.3.2 : guilde.
      case 'guild-rank': this.actions.loadGuild({ mode: value }); break;
      case 'guild-emblem': this.view.guildEmblem = value; this.invalidate(); break;
      case 'guild-search': this.view.guildQ = this.root.querySelector('[data-guild="q"]')?.value ?? ''; this.actions.loadGuild({ q: this.view.guildQ }); break;
      case 'guild-create': this.actions.guildDo('create', { name: this.root.querySelector('[data-guild="name"]')?.value, description: this.root.querySelector('[data-guild="desc"]')?.value,
        emblem: this.view.guildEmblem ?? 'weapon_sword', open: this.root.querySelector('[data-guild="open"]')?.checked !== false }); break;
      case 'guild-join': this.actions.guildDo('join', { name: value }); break;
      case 'guild-accept': this.actions.guildDo('accept', { pseudo: value }); break;
      // v10.20 : fenêtres du jeu à la place de confirm() du navigateur.
      case 'guild-kick': this.openModal(`<h2>${glyph('icon_alert')} Exclure ${escapeHtml(value)} ?</h2>
        <p>${escapeHtml(value)} quittera la guilde.</p>
        <div class="detail-actions"><button class="btn" data-action="close-modal">Annuler</button>
          <button class="btn btn-danger" data-action="guild-kick-ok" data-value="${escapeHtml(value)}">Exclure</button></div>`); break;
      case 'guild-kick-ok': this.closeModal(); this.actions.guildDo('kick', { pseudo: value }); break;
      case 'guild-role': { const [pseudo, role] = value.split('|'); this.actions.guildDo('role', { pseudo, role }); break; }
      case 'guild-leave': this.openModal(`<h2>${glyph('icon_alert')} Quitter la guilde ?</h2>
        <p>Vos contributions de la semaine restent à la guilde.</p>
        <div class="detail-actions"><button class="btn" data-action="close-modal">Annuler</button>
          <button class="btn btn-danger" data-action="guild-leave-ok">Quitter</button></div>`); break;
      case 'guild-leave-ok': this.closeModal(); this.actions.guildDo('leave'); break;
      case 'open-account': {
        this.openTab('options', { optTab: 'general' });
        // Après le dessin du panneau : jusqu'au formulaire de compte.
        setTimeout(() => {
          const field = this.$('cloud-claim-pseudo') ?? this.$('cloud-pseudo');
          field?.scrollIntoView({ block: 'center' });
          field?.focus({ preventScroll: true });
        }, 250);
        break;
      }
      case 'stats-zone': this.view.statsZone = value; this.pendingScroll = 0; this.invalidate(); break;
      case 'ranking-scope': this.actions.loadRanking(undefined, value); break;
      case 'friend-add': this.actions.friendAction('add', this.$('friend-pseudo')?.value); break;
      case 'friend-accept': this.actions.friendAction('accept', value); break;
      case 'friend-remove': this.actions.friendAction('remove', value); break;
      case 'summon': {
        // v10.48 (lot 5) : tirage en ligne (économie serveur) : la réponse arrive plus tard.
        const show = (res) => { if (res) {
          v.lastSummon = res; v.summonPool = normalizePool(el.dataset.pool); playSummonReveal(res);
          // v10.1 (P1 §2.8) : nouveau compagnon → grande carte (illustration 300 px, rôle, « Placer dans l'équipe »).
          const fresh = res.filter((r) => r.isNew && companionById(r.id)).sort((x, y) => RAR10.indexOf(y.rarity) - RAR10.indexOf(x.rarity))[0];
          if (fresh && (!navigator.webdriver || location.search.includes('reveal'))) setTimeout(() => { if (this.$('modal').classList.contains('hidden')) this.summonCard(fresh.id); }, 1600);
          queueSkinReveals(res, () => this.state, (id) => { a.setHero(id); this.invalidate(); }); // v9.1.9
        }
        this.invalidate(); };
        const out = a.summon(Number(value), currency, el.dataset.pool);
        if (out && typeof out.then === 'function') out.then(show); else show(out);
        break;
      }
      case 'summon-pool': local(() => { v.summonPool = value; v.lastSummon = null; }); break;
      // v9.2.8 : économie (wishlist, fragments SSR, boutique sans paiement réel, aperçus, événement).
      case 'wish-toggle': a.wishToggle(value); break;
      case 'use-fragment': a.useSsrFragment(value); break;
      case 'shop-cat': local(() => { v.shopCat = value; }); break;
      case 'buy-offer': a.buyOffer(value); break;
      case 'theme-preview': a.previewTheme(value || null); break;
      case 'look-preview': v.lookShow = value; this.openTab('looks'); break;
      case 'unequip-look': a.unequipLook(); break;
      case 'open-shop-skins': v.shopCat = 'skins'; this.openTab('shop'); break;
      case 'event-chain': { // v9.6.2 (7.4)
        const r = a.eventChain(Number(value));
        v.eventLast = r.won ? `${r.won} étape${r.won > 1 ? 's' : ''} gagnée${r.won > 1 ? 's' : ''} : +${formatNumber(r.coins)} écus${r.stopped ? ` · arrêt à l'étape ${r.stopped}` : ''}` : 'Défaite : renforce le héros puis réessaie.';
        this.invalidate();
        break;
      }
      case 'event-fight': {
        const r = a.eventFight(Number(value));
        if (r && !r.error) v.eventLast = r.won ? `Victoire : +${r.reward.eventCoins} écus${r.reward.ssrFragment ? ' · fragment Légendaire universel' : ''}` : 'Défaite : renforce le héros puis réessaie.';
        this.invalidate();
        break;
      }
      case 'global-boss': // v9.3.2 : Boss commun (même écran, barre commune côté serveur)
        // v10.3.1 (6.2) : joué dans l'écran de l'Arène (ArenaBossScene), mêmes règles, score et bilan.
        openBossArena(this, { start: () => a.globalBossStart(), finish: (setup, r) => a.globalBossFinish(setup, r), left: () => a.globalBossLeft(), closed: () => this.invalidate(), offline: () => Boolean(this.globalBoss?.offline) });
        break;
      case 'event-boss': // v9.2.9 : vrai combat animé (ui/world-boss.js)
        openWorldBoss(this.state, { start: () => a.eventBossStart(), finish: (setup, r) => a.eventBossFinish(setup, r), left: () => a.eventBossLeft(), closed: () => this.invalidate() });
        break;
      case 'revenge': // v9.7.1 (lot 4) : face-à-face de fin de monde avec le Colosse (moteur des grands boss)
        if (el.closest('#modal')) this.closeModal();
        { let sum = null; openWorldBoss(this.state, { start: () => a.revengeStart(), finish: (setup, r) => (sum = a.revengeFinish(setup, r)), left: () => 0, closed: () => { this.invalidate(); if (sum && !sum.success) setTimeout(() => this.mentorScreen('Pas encore…', sum.text), 300); } }); } // v9.9 (K4)
        break;
      case 'event-buy': a.eventBuy(value); break;
      case 'event-goal': a.eventGoal(value); break;
      // v10.6 : Marché des Lueurs (carte, échoppe) et Prime du Héraut.
      case 'lights-step': { const r = a.lightsStep(value); if (r) this.chestReveal(r.given, r.label, r.companion ? 'Fée des lueurs' : null); break; }
      case 'lights-all': { const r = a.lightsAll(); if (r?.length) this.chestReveal(Object.assign({}, ...r.map((x) => x.given)), 'Lanternes'); break; }
      case 'lights-buy': { const g = a.lightsBuy(value); if (g) this.chestReveal(g, 'Échoppe des Lueurs'); break; }
      // v10.14 : Fêtes du mois (ui/panels/event.js, core/fest.js) ; écran à part (ui/fest-hub.js) et Brèche.
      case 'fest-hub-open': if (el.closest('#modal')) this.closeModal(); if (el.closest('#panel') && (this.root?.classList?.contains('m-phone') || this.root?.classList?.contains('page-ui'))) this.closePanel(); /* v10.23 : sur PC aussi, le panneau pleine page (z 50) cachait l'écran de la fête (z 9) */ /* v10.14.1 : sur téléphone le panneau flotte au-dessus de l'écran de la fête */ openFestHub(this, value || null); break;
      case 'fest-hub-tab': festHubTab(this, value); break;
      // v10.23 lot E : écran Événements (En cours / À venir / Calendrier) et page du grand événement.
      case 'events-open': case 'event-page-open': {
        if (el.closest('#modal')) this.closeModal();
        if (el.closest('#panel') && (this.root?.classList?.contains('m-phone') || this.root?.classList?.contains('page-ui'))) this.closePanel();
        if (action === 'event-page-open') openEventPage(this); else openEventsScreen(this, value || 'now');
        break;
      }
      case 'events-close': closeEventsScreen(this); this.invalidate(); break;
      case 'event-page-rewards': this.openModal(eventRewardsHtml(this.state)); break;
      // v10.24 lot 4bis : quête d'histoire (copie du héros gratuit à la quête 7) et « Tout récupérer » des Récompenses
      case 'fest-story': { const r = a.festStory(value); if (r) this.chestReveal(r.given, 'Quête de l\'histoire', (r.units ?? []).map((u) => `${u.name}${u.isNew ? ' rejoint l\'équipe !' : ` : ${u.stars}★`}`).join(' · ') || null); break; }
      case 'event-rewards-all': { const r = a.eventRewardsAll(); if (r) { this.closeModal(); this.chestReveal(r.given, 'Récompenses de l\'événement', r.units.map((u) => `${u.name}${u.isNew ? ' rejoint l\'équipe !' : ` : ${u.stars}★`}`).join(' · ') || null); } break; }
      // fin v10.23 lot E
      // v10.23 lot C-1 : Expédition (coffres d'étoiles, boutons latéraux), reliques, défis
      case 'fest-exp-chest': { const r = a.festExpChest(Number(value)); if (r) this.chestReveal(r.given, `Coffre des ${r.at} étoiles`, r.relic ? `Relique trouvée : ${r.relic.name}` : null); break; }
      case 'fest-exp-side': if (value === 'challenges') { if (el.closest('#modal')) this.closeModal(); festHubAction(this, 'fest-challenge', ''); break; } openExpSide(this, value); break; // v10.27.0 (D) : les Défis sont une page de la fête
      case 'fest-relic-equip': { const [id, slot] = String(value).split('|'); a.festRelicEquip(id, Number(slot)); refreshExpSide(this); break; }
      case 'fest-relic-up': a.festRelicUp(value); refreshExpSide(this); break;
      case 'fest-challenge': case 'fest-quick': case 'fest-stage-sel': case 'fest-team-prep': if (el.closest('#modal')) this.closeModal(); festHubAction(this, action, value); break; // v10.27.0 (B, D) : combats à l'écran, Combat rapide, page des Défis
      // v10.23 lot D-1 : événement secondaire (jours 15 à 28) : onglet du mode (Faille = Brèche, Tour des Épreuves), Semaine 2.
      case 'fest-secondary': if (el.closest('#modal')) this.closeModal(); if (el.closest('#panel') && (this.root?.classList?.contains('m-phone') || this.root?.classList?.contains('page-ui'))) this.closePanel(); openFestHub(this, 'secondary'); break;
      case 'fest-tower': {
        const [op, arg] = String(value ?? '').split('|');
        if (op === 'claim') { const r = a.eventTowerClaim(Number(arg)); if (r) this.chestReveal(r.given, `Tour des Épreuves · étage ${r.at}`); break; }
        if (op === 'start') { a.eventTowerStart(); break; }
        if (op === 'quit') { const r = a.eventTowerQuit(); if (r) towerEnd(this, r); break; }
        if (op === 'fight' && this.festHub && !festBattleOpen()) { // v10.39 : l'étage se joue dans la scène de l'Expédition ; la fin d'ascension ouvre toujours « Ascension terminée »
          const ob = openFestBattle(this, { kind: 'tower' }, { done: (r0) => { if (r0?.end) towerEnd(this, r0.end); this.invalidate(); renderFestHub(this); } });
          if (!ob?.error) { renderFestHub(this); break; }
        }
        if (op === 'fight') { const r = a.eventTowerFight(); if (r?.error === 'pause') this.toast('Échange en cours : la Tour est fermée.'); if (r?.end) towerEnd(this, r.end); }
        break;
      }
      case 'fest-week2': a.festWeek2(value); break;
      // fin v10.23 lot D-1
      // v10.22 : Festival des Aurores (ui/aurora-hub.js). Points d'entrée des modes livrés à part : aurora-rift, aurora-fishing,
      // aurora-story, aurora-missions (écran choisi : registerAuroraScreen dans ui/aurora-hub.js).
      case 'aurora-tab': festHubTab(this, value || 'home'); break;
      case 'aurora-summon': closeFestHub(this); this.view.summonPool = 'limited'; this.openTab('summon'); break;
      case 'aurora-shop-week': if (this.festHub) { this.festHub.shopWeek = Number(value); renderFestHub(this); } break;
      case 'aurora-boss-view': if (this.festHub) { this.festHub.auroraBoss = value; this.festHub.bossReport = null; } if (value === 'aurorax') a.auroraxRank?.(); festHubTab(this, 'boss'); break;
      case 'aurora-boss-sel': if (value === 'aurorax') a.auroraxRank?.(); if (this.festHub) { this.festHub.auroraBoss = value; this.festHub.bossReport = null; renderFestHub(this); } break; // v10.22 : l'un des 4 boss
      case 'aurora-boss': { // v10.22 : vrai combat contre grimgel, brasko, glaceris ; Aurorax : son classement (core/aurora-boss.js)
        const hub = this.festHub;
        const fin = (res) => { if (res && hub) hub.bossReport = { ...res, boss: value }; return res; };
        if (value === 'aurorax') openWorldBoss(this.state, { start: () => a.auroraxStart(), finish: (s, r) => fin(a.auroraxFinish(s, r)), left: () => a.auroraxLeft(), closed: () => this.invalidate() });
        else openWorldBoss(this.state, { start: () => a.festBossStart(value), finish: (s, r) => fin(a.festBossFinish(s, r)), left: () => a.festBossLeft(value), closed: () => this.invalidate() });
        break;
      }
      case 'aurora-region-boss': this.auroraRegionBoss(); break;
      case 'aurora-chain': { const r = a.auroraChain(this.root?.classList?.contains('m-phone') ? undefined : 1); /* v10.25.0 : PC, une étape par « Combattre » */ if (r?.stop === 'boss' && !r.won) { this.auroraRegionBoss(); break; } if (r && (r.units.length || Object.keys(r.given).length)) this.chestReveal(r.given, 'Terres boréales', r.units.map((u) => `${u.name}${u.isNew ? ' rejoint la troupe !' : ` : ${u.stars}★`}`).join(' · ') || null); this.invalidate(); break; }
      case 'aurora-pass-claim': { const r = a.auroraPassClaim(); if (r) this.chestReveal(r.given, 'Passe du Festival'); break; }
      case 'aurora-premium': a.auroraPremium(); break;
      case 'aurora-gift': { const r = a.auroraGift(); if (r) this.chestReveal(r.given, 'Cadeau de Noël'); break; }
      // v10.22 (3.5) : modes du Festival des Aurores (ui/panels/aurora-modes.js) ; sans valeur : ouvre l'écran.
      case 'aurora-rift': auroraAction(this, 'rift', value); break;
      case 'aurora-fishing': auroraAction(this, 'fishing', value); break;
      case 'aurora-story': auroraAction(this, 'story', value); break;
      case 'aurora-missions': auroraAction(this, 'missions', value); break;
      case 'fest-hub-help': festHubHelp(this); break;
      case 'fest-hub-close': closeFestHub(this); this.invalidate(); break;
      case 'rift-start': if (el.closest('#modal')) this.closeModal(); a.riftStart(); break;
      case 'rift-fight': { // v10.14.1 : fin de course → fenêtre « Brèche terminée » (palier, record, « Encore une fois »)
        if (this.root?.querySelector('.fs-overlay') || festBattleOpen()) break; // v10.24.4 : un combat est déjà à l'écran
        // v10.39 : grand événement : la Brèche se joue dans la même scène que l'Expédition (ui/fest-battle.js, décor et
        // monstres de la région du mois) ; la fin de course ouvre toujours « Brèche terminée ».
        if (this.festHub) {
          const ob = openFestBattle(this, { kind: 'rift' }, { done: (r0) => {
            if (r0?.end) riftEnd(this, r0.end, r0.given);
            this.invalidate();
            renderFestHub(this);
          } });
          if (!ob?.error) { renderFestHub(this); break; }
        }
        const r = a.riftFight(true);
        if (!r || r.error) break;
        const after = () => {
          if (r.toast) this.toast(...r.toast);
          if (r.end) riftEnd(this, r.end, r.given);
          else if (r.given && Object.keys(r.given).length) this.chestReveal(r.given, `Brèche · palier ${r.floor} pour la première fois`);
          this.invalidate();
        };
        // v10.24.4 : le combat se voit (ui/fight-show.js), puis la suite habituelle (bénédiction, fin de course).
        showFight(this, { title: `Brèche · palier ${r.floor}`, sub: r.won ? '' : `${Math.max(0, r.hearts ?? 0)} cœur${(r.hearts ?? 0) > 1 ? 's' : ''} restant${(r.hearts ?? 0) > 1 ? 's' : ''}`,
          allies: ['hero_idle', ...equippedCompanions(this.state).map((c) => c.sprite)], foes: riftFoes(r.floor), foeName: `Gardien du palier ${r.floor}`,
          dealt: r.dealt, hp: r.hp, won: r.won, loseText: '−1 cœur', accent: currentFest()?.accent }, after);
        break;
      }
      case 'rift-pick': a.riftPick(value); break;
      // v10.23 lot C-3 : Survie des Compagnons (onglet « Survie » de l'écran de la fête) ; sans valeur : ouvre l'onglet.
      case 'fest-survival': {
        const [op, arg] = String(value ?? '').split('|');
        // v10.34.0 : vraie survie. Choisir le compagnon lance le combat continu ; choisir une amélioration le relance.
        const fight = () => {
          if (this.root?.querySelector('.fs-overlay')) return;
          const run0 = survivalStatus(this.state)?.run;
          const unit = UNITS.find((u) => u.id === run0?.unit);
          const r = a.survivalFight(true);
          if (!r || r.error) return;
          playSurvivalRun(this, { unit: { sprite: unit?.sprite ?? 'hero_idle', name: unit?.name ?? 'Compagnon' }, waves: r.waves, died: r.died, accent: currentFest()?.accent },
            () => { if (r.toast) this.toast(...r.toast); if (r.end) survivalEnd(this, r.end); this.invalidate(); });
        };
        if (op === 'start') { if (a.survivalStart(arg)) fight(); }
        else if (op === 'fight') fight();
        else if (op === 'pick') { if (a.survivalPick(arg)) fight(); }
        else if (op === 'quit') { const r = a.survivalQuit(); if (r) survivalEnd(this, r, true); }
        else if (op === 'claim') { const r = a.survivalClaim(Number(arg)); if (r) this.chestReveal(r.given, `Survie · vague ${r.wave}`); }
        else festHubTab(this, 'survival');
        break;
      }
      // fin v10.23 lot C-3
      case 'rift-quit-ask': riftQuitAsk(this); break;
      case 'rift-quit': { if (el.closest('#modal')) this.closeModal(); const r = a.riftQuit(); if (r) riftEnd(this, r); break; }
      case 'fest-go':
        if (el.closest('#modal')) this.closeModal();
        if (String(value).startsWith('hub:')) { festHubTab(this, String(value).slice(4)); break; } // v10.23 lot C-5 : « Aller » vers une partie de l'événement
        closeFestHub(this); this.events = null; this.root?.querySelector('.ev1023')?.remove(); this.openTab(value); break; // « Y aller » ferme l'écran de la fête (v10.39 : et la page Événement, sinon la scène reste figée)
      case 'fest-fold': foldMissions(value); renderFestHub(this); break;
      // v10.23 lot C-5 : onglets des missions et « Tout récupérer » de l'onglet
      case 'fest-missions-tab': festMissionsTab(value); renderFestHub(this); break;
      case 'fest-mission-all': { const r = a.festMissionsAll(value || null); if (r && Object.keys(r.given).length) this.chestReveal(r.given, 'Missions de l\'événement'); break; }
      // fin v10.23 lot C-5
      case 'fest-run': festHubAction(this, 'fest-run', value); break; // v10.28.0 B2 : course continue de l'Expédition
      case 'fest-fight': festHubAction(this, 'fest-fight', value); break; // v10.27.0 (B1) : vrai combat à l'écran (fest-battle.js)
      case 'fest-chain': { const r = a.festChain(Number(value)); if (r && this.festHub) this.festHub.lost = { n: Number(value) + (r.won ?? 0), at: Date.now() }; this.invalidate(); break; } // la chaîne s'arrête sur le gardien trop solide
      case 'fest-hub-go': closeFestHub(this); this.events = null; this.root?.querySelector('.ev1023')?.remove(); this.openTab(value); break; // v10.14.1 : ferme l'écran de la fête puis ouvre l'onglet (Forge, Invocation, Compagnons)
      case 'fest-boss':
        openWorldBoss(this.state, { start: () => a.festBossStart(), finish: (setup, r) => { const res = a.festBossFinish(setup, r); if (res && this.festHub) this.festHub.bossReport = res; return res; }, left: () => a.festBossLeft(), closed: () => this.invalidate() });
        break;
      // v10.23 lot C-2 : World Boss du mois (PV cumulés sur 14 jours) : fenêtre, essai, paliers, classement local.
      case 'fest-boss14': openEventBoss(this); break;
      case 'fest-boss14-rank': openEventBoss(this, 'rank'); break;
      case 'fest-boss14-tier': { const r = a.eventBossTier(Number(value)); if (r) { this.closeModal(); this.chestReveal(r.given, 'Palier du World Boss'); } break; }
      case 'fest-boss14-fight':
        if (el.closest('#modal')) this.closeModal();
        openWorldBoss(this.state, { start: () => a.festBossStart(), finish: (setup, r) => { const res = a.festBossFinish(setup, r); if (res && this.festHub) this.festHub.bossReport = res; return res; }, left: () => a.festBossLeft(), closed: () => { this.invalidate(); openEventBoss(this); } });
        break;
      case 'fest-mission': a.festMission(value); break;
      case 'fest-missions-all': a.festMissionsAll(); break;
      case 'fest-step': { const r = a.festStep(value); if (r) this.chestReveal(r.given, 'Récompense de la fête', r.units.map((u) => `${u.name}${u.isNew ? ' rejoint l\'équipe !' : ` : ${u.stars}★`}`).join(' · ') || null); break; }
      case 'fest-steps-all': { const r = a.festStepsAll(); if (r) this.chestReveal(r.given, 'Récompenses de la fête', r.units.map((u) => `${u.name}${u.isNew ? ' rejoint l\'équipe !' : ` : ${u.stars}★`}`).join(' · ') || null); break; }
      case 'fest-buy': { const r = a.festBuy(value); if (r) this.chestReveal(r.given, 'Boutique de la fête', r.look ? (r.look === 'frame_frost' ? 'Cadre « Givre » obtenu' : 'Apparence « Aurore » obtenue') : r.units.map((u) => `${u.name}${u.isNew ? ' rejoint l\'équipe !' : ` : ${u.stars}★`}`).join(' · ') || null); break; }
      case 'bounty-claim': { const g = a.bountyClaim(); if (g) this.chestReveal(g, 'Prime du Héraut'); break; }
      case 'bounty-refuse': a.bountyRefuse(); this.hudQuests?.update(this.state, true); break;
      case 'summon-odds': local(() => { v.summonOdds = v.summonOdds === value ? null : value; }); break; // v9.1.3 : « ? » d'un bassin
      case 'power-pity': local(() => { v.powerPity = v.powerPity === value ? null : value; }); break; // v9.1.3 : garantie derrière « ? »
      case 'talent-sel': local(() => { v.talentSel = value; }); break;
      case 'buy-talent': a.buyTalent(key); break;
      case 'rebirth': this.showRebirthConfirm(this.state); break;
      case 'confirm-rebirth': {
        const keep = this.$('modal-card').querySelector('input[name="keep-power"]:checked')?.value;
        this.closeModal();
        a.rebirth(keep);
        break;
      }
      case 'buy-perk': a.buyPerk(key); break;
      case 'ask-replace': local(() => { v.replaceFor = value || null; }); break;
      case 'replace-companion': { const [n, o] = value.split('|'); a.replaceCompanion(n, o); break; }
      case 'save-loadout': a.saveLoadout(Number(value)); break;
      case 'apply-loadout': a.applyLoadout(Number(value)); break;
      case 'claim-collection': a.claimCollection(value); break;
      case 'boss-sel': local(() => { v.bossSel = value; v.sheetOpen = 'boss'; }); break; // v9.1.3 : fiche en feuille du bas
      case 'enc-sec': local(() => { v.encSec = value; }); break;
      case 'enc-sel': local(() => { v.encSel = value; }); break;
      case 'enc-slot': local(() => { v.encSlot = value; }); break;
      case 'enc-claim': a.claimEncyclopedia(); break;
      case 'recycle-toggle': a.setRecycleRule(el.dataset.group, value); break;
      case 'mission-tab': local(() => { v.missionTab = value; }); break;
      case 'claim-peek': local(() => { v.claimPeek = !v.claimPeek; }); break; // v9.2.5 : liste de « Tout récupérer »
      case 'exp-dur': local(() => { v.expDur = value; }); break; // v9.1.3 : durée commune des expéditions
      case 'exp-per-slot': local(() => { v.expPerSlot = !v.expPerSlot; }); break;
      // v10.12 (téléphone) : la place d'expédition s'ouvre en fiche (compagnons libres en cases, durée en puces), plus de <select>.
      case 'exp-open': local(() => { v.expSheet = Number(value); }); break;
      case 'exp-close': local(() => { v.expSheet = null; }); break;
      case 'exp-pick-tile': local(() => { const [sl, cid] = value.split('|'); v.expPick = { ...(v.expPick ?? {}), [sl]: cid }; }); break;
      case 'exp-slot-dur': local(() => { const [sl, ty] = value.split('|'); v.expPerSlot = true; v.expDurSlot = { ...(v.expDurSlot ?? {}), [sl]: ty }; }); break;
      case 'gear-filter-set': local(() => { const [k, val] = value.split('|'); v.gearFilter = { ...(v.gearFilter ?? { slot: 'all', rarity: 'all', compat: true }), [k]: k === 'compat' ? val === 'true' : val }; }); break; // v10.12 : filtres d'équipement de compagnon en puces
      case 'defi-tab': if (value === 'arena') { this.openTab('arena'); break; } local(() => { v.defiTab = value; }); break; // v9.1.3 : Défis › Tour / Défi de la semaine (v10.3 : l'Arène a son onglet)
      case 'lang': a.setLanguage(value); break;
      case 'theme': a.setTheme(value); break;
      case 'speed': a.cycleSpeed(); break;
      case 'autofuse': a.setAutoFuse(el.dataset.group, value); break;
      case 'check-update': a.checkUpdate(); break;
      case 'enter-tower': a.enterTower(); break;
      case 'skill-up': { const [id, kind] = value.split('|'); a.skillUp(id, kind); break; } // v9.3.3
      case 'gear-who': local(() => { v.gearWho = value; v.sheetOpen = null; v.selectedItemId = null; v.eqSlot = null; v.eqChange = false; v.eqQuick = null; if (v.eqTab === 'skills') v.skillPop = 'active'; }); break; // v9.3.4 (f) · v10.3 (8)
      case 'bag-all': local(() => { v.bagAll = Boolean(value); }); break; // v9.3.8 (2.4)
      case 'gear-equip': { const [id, item] = value.split('|'); a.gearDo('equip', id, item); break; }
      case 'gear-unequip': { const [id, slot] = value.split('|'); a.gearDo('unequip', id, slot); break; }
      case 'gear-up': a.gearDo('up', null, value); break;
      case 'gear-recycle': a.gearDo('recycle', null, value); break;
      // v9.3.2 : Arène des compagnons.
      case 'arena-mode': this.view.arenaMode = value; this.invalidate(); break;
      case 'arena-pick': this.view.arenaPick = value; this.invalidate(); break;
      case 'arena-team': {
        const t = [...(this.view.arenaTeam ?? [])];
        this.view.arenaTeam = t.includes(value) ? t.filter((x) => x !== value) : [...t, value].slice(0, 3);
        this.invalidate(); break;
      }
      // v9.10 (7) : combat joué en grand par-dessus la scène, puis écran de fin (Retenter).
      case 'arena-survival': this.arenaRun('survival'); break;
      // v10.1 (P4) : Arène à cartes.
      case 'card-slot': local(() => { v.cardSlot = v.cardSlot === Number(value) ? null : Number(value); }); break;
      case 'card-place': if (v.cardSlot != null) { a.cardPlace(v.cardSlot, value || null); v.cardSlot = null; } break;
      case 'card-auto': a.cardAuto(); break;
      case 'card-floor': local(() => { v.cardFloor = Number(value); }); break;
      case 'card-fight': this.arenaFight(Number(value)); break; // v10.2 (P6) : le combat se joue sur la carte
      case 'card-sweep': a.cardSweep(Number(value)); break;
      case 'card-chest': a.cardChest(); break;
      case 'card-season': a.cardSeason(Number(value)); break;
      // v9.1.3 (doc4 lots 4 à 6) : Archives, mode monde, essai gratuit, score.
      case 'archive-target': a.setArchiveTarget(value); break;
      case 'open-world': this.openTab('world', { worldSel: value }); break;
      case 'enter-world': a.enterWorld(el.dataset.unit, el.dataset.kind, el.dataset.n, el.dataset.trial === '1'); break;
      case 'leave-world': a.leaveWorld(); break;
      case 'leave-tower': a.leaveTower(); break;
      case 'leave-mode':
        if (this.state.tower) a.leaveTower();
        else if (this.state.challenge) a.leaveChallenge();
        else if (this.state.dungeon) a.abandonDungeon();
        else if (this.state.farmBoss) a.stopFarmBoss();
        break;
      case 'github-token': a.setGithubToken(this.$('github-token')?.value); break;
      case 'cloud-register': this.cloudDraft('cloud-pseudo'); a.cloudRegister(this.$('cloud-pseudo')?.value, this.$('cloud-password')?.value); break;
      // Garde le nom tapé si le panneau est redessiné (message d'erreur) ; jamais les mots de passe.
      case 'cloud-login': this.cloudDraft('cloud-pseudo'); a.cloudLogin(this.$('cloud-pseudo')?.value, this.$('cloud-password')?.value); break;
      case 'cloud-claim': this.cloudDraft('cloud-claim-pseudo'); a.cloudClaim(this.$('cloud-claim-pseudo')?.value?.trim(), this.$('cloud-claim-password')?.value, this.$('cloud-claim-confirm')?.value); break;
      case 'cloud-rename': this.cloudDraft('cloud-rename-pseudo'); a.cloudRename(this.$('cloud-rename-pseudo')?.value?.trim(), this.$('cloud-rename-password')?.value); break;
      case 'cloud-resume': a.cloudResume(); break;
      case 'cloud-logout': a.cloudLogout(); break;
      case 'cloud-sync': a.cloudSync(); break;
      case 'cloud-delete': a.cloudDelete(this.$('cloud-delete-password')?.value); break;
      case 'install-update': a.installUpdate(); break;
      case 'retry-installer': this.closeModal(); a.retryInstaller(); break;
      case 'open-releases': a.openReleases(); break;
      case 'cheat':
        v.cheatCode = this.$('cheat-code')?.value ?? '';
        v.cheatTimes = this.$('cheat-times')?.value ?? '1';
        a.cheat(v.cheatCode, v.cheatTimes);
        break;
      case 'cheat-remove': a.removeCheat(value, el.dataset.times === 'all' ? Infinity : cheatTimes(this.$('cheat-times')?.value)); break;
      case 'cheat-reset': a.cheat('RESETCODES'); break;
      case 'rush': {
        const rush = RUSHES.find((r) => r.id === value);
        if (rush && !rushUnlocked(this.state, rush)) this.toast(`${rush.name} : débloqué au niveau ${rush.unlockLevel} du héros.`);
        else a.activateRush(value);
        break;
      }
      case 'upgrade-rush': a.upgradeRush(key); break;
      case 'reroll': a.rerollPower(bossId); break;
      case 'keep-power': a.resolvePower(bossId, false); break;
      case 'take-power': a.resolvePower(bossId, true); break;
      case 'toggle-power': a.togglePower(bossId); break;
      case 'rechallenge': a.rechallenge(bossId); break;
      case 'claim-mastery': a.claimMastery(bossId); break;
      case 'show-odds': local(() => { if (v.oddsOpen.has(bossId)) v.oddsOpen.delete(bossId); else v.oddsOpen.add(bossId); }); break;
      case 'dungeon-slot': local(() => { v.dungeonSlot = value; }); break;
      // v10.1 (P3) : feuille de donjon, Cauchemar, Balayer ×N / tout, portes de salles.
      case 'dungeon-close': local(() => { v.dungeonSheet = false; }); this.dgSheet(''); break;
      case 'dungeon-nm': local(() => { v.dungeonNm = Number(value) || 0; }); break;
      case 'sweep-n': { const [id, diff, n] = value.split('|'); this.closeModal(); v.dungeonSheet = false; a.sweepDungeonN(id, diff, Number(n) || 1); break; }
      // v10.2 (1.5) : « Balayer tout » — confirmation avec le total exact, puis balayage réparti.
      case 'sweep-all-ask': {
        const pv = a.sweepAllPreview();
        if (!pv) break;
        this.openModal(`<div class="victory-screen"><h2 id="modal-title">Balayer tout</h2>
          <p><b>${pv.keys} clé${pv.keys > 1 ? 's' : ''}</b>, réparties sur tes donjons terminés (chacun à sa plus haute difficulté) :</p>
          <ul class="sweep-plan">${pv.plan.map((p) => `<li>${escapeHtml(p.name)} · ${escapeHtml(DIFF_LABEL[p.difficulty] ?? p.difficulty)} × ${p.n}</li>`).join('')}</ul>
          <p>Tu gagneras :</p><div class="victory-rewards">${rewardIcons(pv.earned, 'rw-big')}</div><p class="muted">+ ${pv.items} objet${pv.items > 1 ? 's' : ''} d'ensemble Épique ou mieux</p>
          <div class="detail-actions"><button class="btn btn-gold" data-action="sweep-all-go">⚡ Balayer (${pv.keys} clé${pv.keys > 1 ? 's' : ''})</button><button class="btn" data-action="close-modal">Annuler</button></div></div>`);
        break;
      }
      case 'sweep-all-go': this.closeModal(); v.dungeonSheet = false; a.sweepAllRun(); break;
      case 'pick-door': { // v10.3 (audit 3) : la porte choisie s'ouvre (0,4 s) avant la salle — aussi au toucher, pas seulement au survol
        if (this.doorPicked) break;
        clearInterval(this.doorTimer);
        const go = () => { this.doorPicked = false; this.closeModal(); a.chooseDoor(value); this.showBoons(); };
        const card = el.closest?.('.door-card');
        if (card && !reduceMotion()) { this.doorPicked = true; card.classList.add('opening'); setTimeout(go, 400); } else go();
        break;
      }
      case 'dungeon-path-pre': local(() => { v.dungeonPath = value; a.rememberDungeonChoice('path', value); }); break;
      case 'dungeon-path': a.setDungeonPath(value); break;
      case 'sweep-dungeon': this.closeModal(); a.sweepDungeon(value, v.dungeonSlot ?? this.state.ui.dungeonSlot ?? 'any', v.dungeonPath ?? this.state.ui.dungeonPath ?? 'gold', el.dataset.diff ?? v.dungeonDiff ?? 'easy'); break; // v9.8 (H2)
      case 'enter-dungeon': this.closeModal(); v.dungeonSheet = false; a.enterDungeon(value, v.dungeonSlot ?? this.state.ui.dungeonSlot ?? 'any', v.dungeonPath ?? this.state.ui.dungeonPath ?? 'gold', el.dataset.diff ?? v.dungeonDiff ?? 'easy', v.dungeonRoute ?? 'normal', Number(el.dataset.nm) || 0); break;
      case 'dungeon-route': local(() => { v.dungeonRoute = value; }); break; // v9.6.2
      case 'dungeon-sel': local(() => { v.dungeonSel = value; v.dungeonDiff = null; v.dungeonSheet = true; v.dungeonNm = 0; v.dungeonHelp = false; }); break;
      case 'dungeon-help': local(() => { v.dungeonHelp = !v.dungeonHelp; }); break; // v10.4 : « ? » de la page du donjon
      case 'dungeon-diff': local(() => { v.dungeonDiff = value; }); break;
      case 'abandon-dungeon': a.abandonDungeon(); break;
      case 'claim-contract': a.claimContract(Number(value)); break;
      case 'claim-mission': { const [period, id] = value.split('|'); a.claimMission(period, id); break; }
      case 'claim-mission-bonus': a.claimMissionBonus(value); break;
      case 'claim-track': a.claimTrack(); break;
      case 'claim-login': a.claimLogin(); if (el.closest('#modal')) this.closeModal(); break;
      case 'claim-all': a.claimAll(); break;
      case 'claim-everything': a.claimEverything(); break;
      case 'session-return': this.closeModal(); a.sessionReturn(); break;
      case 'currency': this.showCurrency(value); break;
      case 'res-info': this.showResource(value); break; // v9.3.9 (2.6)
      case 'res-go': this.closeModal(); this.view.sheetOpen = null; this.openTab(value); break;
      case 'currency-go': { const c = CURRENCIES[value]; this.closeModal(); if (c) this.openTab(c.tab, c.view ?? null); break; }
      case 'claim-achievement': a.claimAchievement(value); break;
      case 'map-zoom': local(() => { v.mapZoom = value === 'reset' ? 1 : Math.min(2.5, Math.max(0.5, (v.mapZoom ?? 1) * (value === 'in' ? 1.25 : 0.8))); }); break;
      case 'tree-zoom': local(() => {
        if (value === 'reset') recenterTree();
        v.treeZoom = value === 'reset' ? TREE_ZOOM : Math.min(2, Math.max(0.3, (v.treeZoom ?? TREE_ZOOM) * (value === 'in' ? 1.25 : 0.8)));
      }); break;
      case 'buy-talent-max': a.buyTalentMax(key); break;
      case 'buy-talents-all': this.closeModal(); a.buyTalentsAll(value || null); break;
      case 'ask-buy-talents': this.showBuyTalents(value || null); break;
      case 'tree-seg': local(() => { v.treeSeg = value; }); break;
      case 'quick-hunt': a.quickHunt(); break; // v9.8 (H3)
      case 'gear-best': a.gearBest(value); break; // v9.8 (I6)
      case 'gear-team': a.gearTeam(); break; // v9.10 (5)
      case 'rank-duel': this.rankDuel(); break; // v9.8 (H6)
      case 'drawer': this.openDrawer(); break; // v9.9 (K6)
      case 'rush-lock': { const m = (this.state.rushes.manual ??= {}); if (m[value]) delete m[value]; else m[value] = true; this.invalidate(); break; } // v9.9 (K16)
      case 'road-choice': clearTimeout(this.roadTimer); el.closest('.road-bubble')?.remove(); a.roadChoice(Number(value)); break; // v9.9 (K8)
      case 'pick-boon': clearInterval(this.boonTimer); a.pickBoon(Number(value)); this.closeModal(); break; // v9.9 (K7)
      case 'mentor-tip': this.followTip(this.mentorTipsShown?.[Number(value)]); break; // v9.9 (K4)
      case 'locked-tab': this.toast(`🔒 ${this.lockReason(value)}`, '#ffcf6a'); break;
      case 'open-claims': this.closeModal(); this.openClaims(); break;
      case 'sleep-mode': this.closeModal(); this.closePanel?.(); this.sleepMode(true); break; // v9.8 (H9)
      case 'fw-day': local(() => { v.fwDay = value; }); break; // v9.8 (H5)
      case 'fw-claim': a.firstWeekClaim(Number(value)); break;
      case 'fw-all': a.firstWeekAll(); break; // v9.9 (K9)
      case 'fw-prize': a.firstWeekPrize(value); break;
      case 'rift-open': this.showRift(false); break;
      case 'titan-start-modal': this.closeModal(); // v9.9 (K10) : depuis la carte de la Faille
      // falls through
      case 'titan-start': // v9.8 (H7)
        { let sum = null; openWorldBoss(this.state, { start: () => a.titanStart(), finish: (setup, r) => (sum = a.titanFinish(setup, r)), left: () => titanTriesLeft(this.state), closed: () => { this.invalidate(); if (sum && sum.tier !== 'Top 10 %') setTimeout(() => this.mentorScreen(sum.tier, `Barre vidée : ${Math.round(sum.ratio * 100)} %`, { element: titanToday().element ?? null }), 300); } }); } // v9.9 (K4)
        break;
      case 'wheel-open': this.showWheel(); break; // v9.8 (H4)
      case 'wheel-spin': this.spinWheel(); break;
      case 'daybook-chest': a.daybookChest(); break; // v9.8 (H1)
      case 'offline-claim': this.closeModal(); this.adviceArrow(); break; // v9.8 (C1) : le conseil devient une flèche dorée
      case 'forge-seg': local(() => { v.forgeSeg = value; }); break; // v9.8 (C2)
      case 'forge-rar': local(() => { v.forgeRar = value; }); break; // v10.14.2 (B2) : filtre de rareté du Recycler (téléphone)
      // --- v10.3 (parties 8 et 9) : Équipement (places, onglets du personnage, Équipement rapide) et Forge ---
      case 'eq-slot': local(() => { v.selectedItemId = id || null; v.eqSlot = value; v.sheetOpen = 'item'; v.eqChange = false; v.eqQuick = null; v.itemPop = null; v.itemMore = null; if (!['gear', 'up', 'reforge', 'sets'].includes(v.eqTab)) v.eqTab = 'gear'; if (this.state?.ui && value) this.state.ui.slotFilter = value; }); break; // v10.6 (4) : toucher une case filtre le sac sur cette place
      case 'eq-tab': local(() => { v.eqTab = value; v.eqQuick = null; v.eqChange = false; v.skillPop = value === 'skills' ? 'active' : null; }); break;
      case 'eq-change': local(() => { v.eqChange = Boolean(value); v.eqSetFilter = null; }); break;
      case 'eq-setf': local(() => { v.eqSetFilter = value || null; }); break;
      case 'eq-quick': local(() => { v.eqQuick = value || null; if (value) v.sheetOpen = 'item'; }); break;
      case 'eq-quick-ok': v.eqQuick = null; v.sheetOpen = null; a.quickEquip(value); break;
      case 'eq-unequip': v.selectedItemId = null; v.eqSlot = value; a.unequip(value); break;
      case 'forge-up-sel': local(() => { v.forgeUpSel = id; }); break;
      case 'craft-slot': local(() => { v.craftSlot = value; }); break;
      case 'forge-go': this.closeModal(); this.openTab('forge', { forgeSeg: value || 'recycle' }); break;
      // --- fin v10.3 (parties 8 et 9) ---
      case 'talent-branch': a.buyTalentStep(value); break; // v9.3.9 : vue simple des Talents
      case 'talent-best': a.buyTalentsAll(null); break;
      case 'apply-team': a.applyTeam(); break; // v9.5.0
      case 'claim-session-chest': a.claimSessionChest(); break; // v9.6.5
      case 'set-front': a.setFront(value); break; // v9.6.3 (3.5)
      case 'ult-order': { const [id, o] = value.split('|'); a.setOrder(id, o); break; } // v9.6.3
      case 'rush-slot': { const [i, id] = value.split('|'); a.setRushSlot(Number(i), id); break; } // v9.6.3
      case 'equip-for': a.equipFor(value); break; // v9.5.2
      case 'prep-apply': this.closeModal(); a.applyTeam(); break; // v9.5.1
      // v9.1.3 (A18) : une clé de voûte de la vue Région ouvre l'arbre centré sur elle.
      case 'region-key': local(() => { v.talentSel = value; v.treeSeg = 'tree'; recenterTree(); }); break;
      case 'buy-tperk': a.buyTranscendPerk(key); break;
      case 'buy-tperk-max': a.buyTranscendPerk(key, true); break;
      case 'transcend': this.showTranscendConfirm(this.state); break;
      case 'confirm-transcend': {
        const keep = this.$('modal-card').querySelector('input[name="keep-power"]:checked')?.value;
        this.closeModal();
        a.transcend(keep);
        break;
      }
      case 'send-all-expeditions': a.sendAllExpeditions(value || 'explore'); break; // v9.6.2
      case 'start-expedition': { const [cid, type, slot] = value.split('|'); a.startExpedition(cid, type, slot === undefined ? null : Number(slot)); break; }
      case 'claim-all-expeditions': a.claimAllExpeditions(); break;
      case 'relaunch-expeditions': a.relaunchExpeditions(); break;
      case 'claim-expedition': a.claimExpedition(Number(value)); break;
      case 'recall-expedition': a.recallExpedition(Number(value)); break;
      case 'enter-challenge': a.enterChallenge(); break;
      case 'leave-challenge': a.leaveChallenge(); break;
      case 'to-stash': a.toStash(id); break;
      case 'from-stash': a.fromStash(id); break;
      case 'stash-sel': local(() => { v.stashSel = id; v.sheetOpen = 'item'; }); break;
      case 'hero-tab': local(() => { v.heroTab = value; }); break;
      case 'measure-farm': local(() => { v.farmRate = measureFarmRate(this.state, BALANCE, 120); }); break;
      case 'set-class': a.setHeroClass(value); break;
      case 'tour-full': a.startTour(); break;
      case 'replay-prologue': a.replayPrologue(); break; // v9.7.1 (lot 1)
      case 'tour-later': a.skipTour(); break;
      case 'open-summon-hero': local(() => { v.summonPool = 'hero'; }); this.openTab('summon'); break;
      case 'open-looks': if (el.closest('#modal')) this.closeModal(); this.openTab('looks'); break; // v9.2.2 : sous-onglet Héros › Apparences
      case 'claim-bounty': a.claimBounty(); break;
      case 'bounty-go': a.goToStage(Number(value)); break;
      case 'toggle-view': local(() => { v[value] = v[value] === false; }); break; // v10.30 : Essai gratuit du World Boss
      case 'toggle-tips': event.preventDefault(); local(() => { v.tipsOpen = v.tipsOpen === false; }); break;
      case 'wear-set': a.wearSet(value); break; // v9.1.3 : mannequins fondus dans le coffre
      case 'auto-mannequin': a.setAutoMannequin(this.state.ui.autoMannequin === false); break;
      case 'to-museum': a.toMuseum(id); break;
      case 'from-museum': a.fromMuseum(value); break;
      case 'auto-museum': a.setAutoMuseum(this.state.ui.autoMuseum === false); break;
      case 'expose-all': a.exposeAll(); break;
      case 'recycle-museum-dupes': a.recycleMuseumDuplicates(); break;
      case 'keep-sets': a.setKeepSets(this.state.ui.keepSets === false); break;
      case 'auto-useless': a.setAutoUseless(this.state.ui.autoUseless === false); break; // v9.3.8 (3d)
      case 'buy-talent-path': a.buyTalentPath(key); break;
      case 'respec-talents': this.showRespecConfirm(this.state); break;
      case 'confirm-respec': this.closeModal(); a.respecTalents(); break;
      case 'cycle-sel': local(() => { v.cycleSel = Number(value); v.zoneSel = null; }); break;
      case 'claim-all-events': a.claimAllEvents(); break;
      case 'toggle-section': local(() => {
        v.open ??= new Set();
        const expanded = el.dataset.expanded === undefined ? !v.closed.has(value) : el.dataset.expanded === 'true';
        if (expanded) { v.closed.add(value); v.open.delete(value); } else { v.closed.delete(value); v.open.add(value); }
      }); break;
      case 'claim-event': a.claimEvent(Number(value)); break;
      case 'buy-merchant': a.buyMerchant(Number(value)); break;
      case 'dismiss-event': a.dismissEvent(Number(value)); break;
      case 'save': a.saveNow(); break;
      case 'simulate': a.simulateAbsence(Number(seconds)); break;
      case 'reset': this.showResetConfirm(); break;
      case 'confirm-reset':
        if (/^(EFFACER|ERASE)$/i.test(this.$('reset-confirm')?.value.trim() ?? '')) { this.closeModal(); a.reset(); }
        break;
      case 'opt-tab': local(() => { v.optTab = value; v.importOpen = false; v.exportCode = null; }); break;
      case 'capture-key': local(() => { v.keyCapture = v.keyCapture === value ? null : value; }); break;
      case 'reset-keys': setPref('keys', {}); setCustomKeys({}); this.invalidate(); break;
      case 'export-save': a.exportSave(value); break;
      case 'import-open': local(() => { v.importOpen = !v.importOpen; }); break;
      case 'import-save': this.importFromPanel(); break;
      case 'broken-import': this.closeModal(); v.optTab = 'general'; v.importOpen = true; this.openTab('options'); this.invalidate(); break; // v10.48 (n° 15)
      case 'close-modal': this.closeModal(); break;
      case 'm-help': this.$('panel-help').click(); break; // v10.12 : « ? » du cartouche du kit mobile = l'aide du panneau
      case 'm-set': if (/^(m[A-Z]\w*|upgradeSort)$/.test(key ?? '')) local(() => { v[key] = value === undefined || value === '' ? null : value; }); break; // v10.12 (hero) : état de vue d'un mode / d'une fiche (data-key = nom commençant par « m », ou upgradeSort)
      case 'm-sheet-x': { const k = el.closest('.m-sheet')?.id; if (/^m[A-Z]\w*$/.test(k ?? '')) local(() => { v[k] = null; }); else el.closest('.m-sheet')?.remove(); break; } // v10.12 (hero) : ferme une fiche dont l'id est son état de vue
      case 'm-sheet-close': el.closest('.m-sheet')?.remove(); break; // v10.12 : ferme une fiche du kit (un panneau qui garde l'état passe sa propre action dans mSheet)
      // v10.12 (profil) : fiches .m-sheet des onglets du profil (état de vue v.mSheet), puces qui remplacent les <select>
      case 'mp-open': local(() => { v.mSheet = value || null; }); break;
      case 'mp-shut': local(() => { v.mSheet = null; }); break;
      case 'mp-rank': v.mSheet = null; this.actions.loadRanking(value); break;
      case 'mp-world': v.mSheet = null; this.actions.loadRanking(undefined, undefined, Number(value)); break;
      case 'mp-pick': this.onChange({ target: { dataset: { action: el.dataset.for, key: el.dataset.key }, value, checked: true } }); this.invalidate(); break;
      case 'rebirth-talent': this.closeModal(); this.openTab('tree'); break; // v9.3.5
      case 'open-claims': this.openClaims(); break;
      case 'show-boost': this.showBoost(this.state); break;
      case 'toggle-boosts': this.boostsOpen = !this.boostsOpen; delete this.lastHud.rushTime; break;
      case 'close-sheet': local(() => { v.sheetOpen = null; }); break;
      // v10.12 (Équipement, téléphone) : les choix qui étaient des <select> deviennent des puces ; « Tout améliorer ».
      case 'upgrade-all': a.upgradeAll(value); break;
      case 'stash-pick': local(() => { v.stashSel = id; }); break; // Réserve : choisir un objet sans ouvrir la fiche
      case 'sort-menu': local(() => { v.sortMenu = !v.sortMenu; }); break;
      case 'sort-set': a.setSort(value); break;
      case 'rarity-set': local(() => { this.state.ui.rarityFilter = value; }); break;
      case 'reroll-pick': local(() => { v.rerollType = value; v.rerollArmed = null; }); break;
      case 'bulk-rarity-set': local(() => { v.bulkRarity = value; v.bulkArmed = false; }); break;
      case 'recycle-mode-set': a.setRecycleRule('mode', value); break;
      case 'bind-set': a.bindBuild(Number(value), el.dataset.bind); break;
      case 'stash-set-pick': local(() => { v.stashSet = value || null; v.stashSel = null; }); break;
      case 'intro-seen': a.markSeen(value); break;
      case 'show-shortcuts': this.showShortcuts(); break;
      case 'show-journal': this.showJournal(this.sessionJournal?.() ?? {}); break;
      case 'confirm-speed100': this.closeModal(); a.setSpeed(100); break;
      case 'window-size': a.setWindowSize(preset); break;
      case 'strip-menu': this.toggleMenu(menuOf(this.lastOpened)?.id ?? MENUS[0].id); break;
      default: break;
    }
  }

  onChange(event) {
    const el = event.target;
    const action = el.dataset.action;
    if (action === 'sort') this.actions.setSort(el.value);
    if (action === 'gear-filter') { const f = { slot: 'all', rarity: 'all', compat: true, ...this.view.gearFilter }; f[el.dataset.key] = el.dataset.key === 'compat' ? el.value === 'true' : el.value; this.view.gearFilter = f; this.invalidate(); } // v9.3.3
    if (action === 'rarity-filter') { this.state.ui.rarityFilter = el.value; this.invalidate(); } // v9.3.2
    if (action === 'filter-select') this.actions.setFilter(el.value);
    if (action === 'upgrade-cat-select') { this.view.upgradeCat = el.value; this.invalidate(); }
    if (action === 'upgrade-sort') { this.view.upgradeSort = el.value || null; this.invalidate(); }
    if (action === 'zone-select') { this.view.zoneSel = Number(el.value); this.invalidate(); }
    if (action === 'cycle-select') { this.view.cycleSel = Number(el.value); this.view.zoneSel = null; this.invalidate(); }
    if (action === 'dungeon-team-select') { if (el.value !== '') this.actions.applyLoadout(Number(el.value)); this.invalidate(); } // v10.4 : équipes enregistrées en menu déroulant
    if (action === 'dungeon-slot-select') { this.view.dungeonSlot = el.value; this.actions.rememberDungeonChoice('slot', el.value); this.invalidate(); }
    if (action === 'skill-details') { this.view.open ??= new Set(); if (el.checked) this.view.open.add('skill-details'); else this.view.open.delete('skill-details'); this.invalidate(); }
    if (action === 'device-pref') {
      const name = el.dataset.key;
      this.setDevicePref(name, el.type === 'checkbox' ? el.checked : el.value);
    }
    if (action === 'tree-buyable') { this.view.treeBuyable = el.checked; this.invalidate(); }
    if (action === 'ranking-world') this.actions.loadRanking(undefined, undefined, Number(el.value));
    if (action === 'stats-zone-select') { this.view.statsZone = el.value; this.invalidate(); }
    if (action === 'enc-slot-select') { this.view.encSlot = el.value; this.invalidate(); }
    if (action === 'reroll-type') { this.view.rerollType = el.value; this.view.rerollArmed = null; this.invalidate(); } // v9.1.3 (doc3 lot 3)
    if (action === 'bounty-zone') this.actions.setBountyZone(Number(el.value)); // v9.1.3 (doc3 lot 3)
    if (action === 'craft-slot') { this.view.craftSlot = el.value; this.invalidate(); }
    if (action === 'stash-set') { this.view.stashSet = el.value || null; this.view.stashSel = null; this.invalidate(); } // v9.1.3
    if (action === 'build-select') { this.view.buildSel = Number(el.value); this.actions.applyLoadout(Number(el.value)); }
    if (action === 'auto') this.actions.setAutoAdvance(el.checked);
    if (action === 'on-top') this.actions.setAlwaysOnTop(el.checked);
    if (action === 'skill-auto') this.actions.setSkillAuto(el.checked);
    if (action === 'rush-auto') this.actions.setRushAuto(el.checked);
    if (action === 'skills-auto-all') { this.actions.setSkillAuto(el.checked); this.actions.setRushAuto(el.checked); } // v9.1.3 : un seul Auto (grille)
    if (action === 'volume') this.sound?.setVolume(el.dataset.kind, Number(el.value) / 100);
    if (action === 'mute') this.sound?.setMuted(el.checked);
    if (action === 'notify') this.actions.setNotify(el.dataset.key, el.checked);
    if (action === 'cloud-listed') this.actions.cloudListed(el.checked);
    if (action === 'cinematics') this.actions.setCinematics(el.checked);
    if (action === 'screen-shake') this.actions.setShake(el.checked); // v9.3.9
    if (action === 'simple-mode') this.actions.setSimple(el.checked); // v9.7.1 (lot 5)
    if (action === 'smart-hunt') { setSmartHunt(this.state, el.checked); this.invalidate(); } // v10.39 : réglage ⚙ « Chasse intelligente »
    if (action === 'combat-assist') this.actions.setCombatAssist(el.value); // v9.7.1 (lot 2)
    if (action === 'auto-equip') this.actions.setAutoEquip(el.checked); // v10.9 (7 ter)
    if (action === 'skill-names') this.actions.setSkillNames(el.checked); // v9.7.1 (lot A)
    if (action === 'vigil-auto') { if (['never', 'phone', 'always'].includes(el.value)) this.state.ui.vigil = el.value; } // v9.10 (1)
    if (action === 'gain-feed') { if (el.checked) delete this.state.ui.feed; else this.state.ui.feed = false; } // v9.9 (K11)
    if (action === 'char-size') this.actions.setCharSize(el.value); // v9.7.1
    if (action === 'num-format') { this.setDevicePref('numFormat', el.value); this.lastHud = {}; this.invalidate?.(); } // v10.16 (B4)
    if (action === 'big-auras') this.actions.setBigAuras(el.checked); // v9.5.3
    if (action === 'metrics-opt-in') this.actions.setMetricsOptIn(el.checked); // v9.6.5
    if (action === 'bind-build') this.actions.bindBuild(Number(el.dataset.value), el.value); // v9.6.1
    if (action === 'auto-recycle') this.actions.setAutoRecycle(el.value);
    if (action === 'recycle-mode') this.actions.setRecycleRule('mode', el.value);
    if (action === 'exp-dur-slot') { this.view.expDurSlot = { ...(this.view.expDurSlot ?? {}), [el.dataset.slot]: el.value }; this.invalidate(); }
    if (action === 'exp-pick') {
      this.view.expPick = { ...(this.view.expPick ?? {}), [el.dataset.slot]: el.value };
      this.invalidate();
    }
    if (action === 'bulk-rarity') {
      this.view.bulkRarity = el.value;
      this.view.bulkArmed = false;
      this.invalidate();
    }
  }

  // Recyclage groupé en deux temps : un premier clic arme le bouton, le second confirme.
  onBulkRecycle() {
    if (!this.view.bulkArmed) {
      this.view.bulkArmed = true;
      this.invalidate();
      clearTimeout(this.bulkTimer);
      this.bulkTimer = setTimeout(() => {
        this.view.bulkArmed = false;
        this.invalidate();
      }, BULK_CONFIRM_MS);
      return;
    }
    clearTimeout(this.bulkTimer);
    this.view.bulkArmed = false;
    this.actions.recycleBulk(this.view.bulkRarity);
  }

  // --- Événements de la simulation : bandeaux courts, fil d'actualité, pastilles ---
  handleEvent(event, state) {
    this.state = state;
    switch (event.type) {
      case 'drop': {
        // v9.1.0 : le fil ne montre plus que les objets Rare ou mieux ; les objets neufs sont comptés sur le menu
        // Héros (+N), recyclage et fusions vont au journal de session.
        const rarity = rarityById(event.item.rarity);
        const added = !event.autoRecycled || event.mannequin || event.museum;
        // v9.7.1 : objet dans le sac de butin de la scène → plus de ligne « Butin : … » (le sac la remplace).
        if (event.bagged) { { const r = this.renderer, cv = document.getElementById('scene'); const fx = r && cv && event.x != null ? r.wx(event.x) * (cv.clientWidth / Math.max(1, r.width)) : null; this.lootBag?.bump(event.item, fx); } if (event.item.rarity === 'legendary') this.announce(`Objet légendaire : ${event.item.name}`); break; }
        // v9.8.1 (0) : premiers objets — bulle « Nouvel objet ! » sur la scène avec un bouton « Équiper » direct.
        // v9.9 (K5) : carte « Meilleur objet » sur la scène (héros, ou compagnon de la bonne classe), dès le premier objet.
        if (added && state.inventory.some((i) => i.id === event.item.id)) {
          const forHero = isUpgrade(state, event.item) || ((state.records?.equips ?? 0) < 1 && canEquipHero(state, event.item));
          const unit = forHero ? null : teamUpgradeFor(state, event.item);
          if (forHero || unit) this.bestItemCard(event.item, unit);
        }
        if (added && event.item.rarity !== 'common') {
          this.news(event.museum ? `${event.item.name} exposé au Musée`
            : event.mannequin ? `${event.item.name} rangé dans la Réserve (ensemble « ${setById(event.item.set)?.name ?? ''} »)`
              : `Butin : ${event.item.name} (${rarity.label})`, rarity.color);
          if (event.item.rarity === 'legendary') this.announce(`Objet légendaire : ${event.item.name}`);
        }
        if (this.tab === 'inventory' || this.tab === 'hero') this.invalidate();
        break;
      }
      case 'bossSummon':
        this.banner(`${BOSSES[event.master]?.name ?? ''} invoque ${(BOSSES[event.kind] ?? ENEMIES[event.kind])?.name ?? 'des serviteurs'} !`, 'boss tier-hard');
        break;
      case 'bossEnrage':
        this.banner(`${BOSSES[event.kind].name} enrage !`, 'boss tier-mega');
        break;
      case 'bossLoot':
        this.news(`Butin du boss : +${event.shards} éclats`, '#e27bff');
        break;
      case 'bossSpawn':
      {
        if (state.ui.notify?.boss === false) break;
        const tier = BOSSES[event.kind].tier ?? 'mega';
        const label = { mini: 'Mini-boss', mid: 'Boss', hard: 'Boss redoutable', mega: 'MÉGA BOSS' }[tier];
        // v9.0.6 : mécanique du boss annoncée (et ce qui la contre) dans les nouvelles.
        const trait = bossTrait(event.kind);
        // v9.1.9 : alerte « ⚠ BOSS / DANGER » sur la scène (une par arrivée, courte en boucle, sobre si animations réduites).
        this.bossMemory ??= {};
        const plan = bossWarningPlan(this.bossMemory, { tier, kind: event.kind, enemyId: event.enemyId, name: BOSSES[event.kind].name,
          mode: state.dungeon ? 'dungeon' : state.tower ? 'tower' : 'stage', now: Date.now(), calm: reduceMotion(), fast: (this.speed ?? 1) >= 100,
          phone: typeof document !== 'undefined' && Boolean(document.getElementById('app')?.classList.contains('m-phone')) }); // v10.18 (4.3)
        // v10.16 : arrivée du boss (portail), puis alerte : l'une après l'autre, jamais avec un « Moment fort ».
        this.queueAnnounce({ kind: 'portal', ms: PORTAL_MS });
        if (plan) this.queueAnnounce({ kind: 'danger', ms: plan.ms, plan });
        if (trait) this.news(`${BOSSES[event.kind].name} — ${trait.name} : ${trait.short}`, trait.color, 2);
        if (tier === 'mega' || tier === 'hard') this.announce(`${label} : ${BOSSES[event.kind].name}`);
        // v10.16 : plus d'assombrissement rouge de la scène (#boss-flash) à l'arrivée d'un boss.
      }
        break;
      case 'worldClosed': { // v9.6.5 (10.3)
        const t = worldOpensAt(zoneIndexForStage(event.stage));
        if (t) this.news(`Prochain monde ouvert dans ${formatDuration((t - Date.now()) / 1000)}`, '#ffd54a');
        break;
      }
      case 'eliteSpawn':
        this.news('Une élite errante approche !', '#ff9a3d');
        this.banner('Élite !', 'boss'); // v9.6.4 (6.5) : annoncée sur la scène
        break;
      case 'mutantSpawn': {
        const m = mutationById(event.mutation);
        if (m && !state.ui.focus) { this.news(`Ennemi muté — ${m.name} : ${m.text} (or ×3, objet garanti)`, m.color); this.banner('Vague mutante !', 'boss'); }
        break;
      }
      case 'mutantSplit':
        if (!state.ui.focus) this.news('Le mutant se dédouble !', '#7fe07a');
        break;
      case 'eliteDefeated':
        this.news(`Élite vaincue : +${event.gems} gemmes`, '#6fd6ff');
        break;
      case 'bossDefeated':
        this.banner('Boss vaincu !', 'win');
        break;
      case 'powerUnlocked': {
        const power = powerById(event.powerId);
        this.banner(`Pouvoir : ${power.name}`, 'win');
        this.news(`${BOSSES[event.bossId].name} : ${power.name} (${effectText(power.effects)}) · +${BALANCE.summon.firstBossGems} gemmes`, '#e8b64a');
        this.newTabs.add('boss');
        if (this.tab === 'boss') this.invalidate();
        break;
      }
      case 'rerollCharge': {
        const entry = state.powers[event.bossId];
        this.news(`${BOSSES[event.bossId].name} réaffronté : charge de relance ${entry.charges}/${maxCharges(state)}`, '#f2d083');
        if (this.tab === 'boss') this.invalidate();
        break;
      }
      case 'levelUp':
        this.banner(`Niveau ${event.level} !`, 'win');
        uiFx.levelUpFx(); // v9.2.6
        this.news(`Niveau ${event.level} : +1 point de compétence`, '#f2d083');
        if (event.level % 10 === 0) this.news(`Palier de puissance ${Math.floor(event.level / 10)} : +3 % de dégâts`, '#ffd54a'); // v9.6.5 (9.7)
        break;
      case 'worldEvent': {
        const texts = {
          chest: ['Coffre découvert : il t\'attend dans les récompenses', '#f2d083'],
          merchant: ['Un marchand ambulant propose un objet (récompenses)', '#f2d083'],
          gems: ['Gemmes trouvées (récompenses)', '#6fd6ff'],
          portal: ['Un portail vers une salle au trésor ! (récompenses)', '#c9a6ff'],
          wanderer: ['Un boss errant a été vaincu ! (récompenses)', '#ff6b7d'],
          wave: ['Vague spéciale : or ×2 pendant 15 ennemis', '#f2d083'],
          elite: ['Une élite errante approche !', '#ff9a3d'],
        };
        const [text, color] = texts[event.eventType] ?? [eventLabel(event.eventType), null];
        if (state.ui.notify?.events !== false && !state.ui.focus) this.news(text, color);
        if (this.tab === 'inbox') this.invalidate();
        break;
      }
      case 'stage': {
        // v9.2.0 : annonce « Nouvelle amélioration » quand une ligne s'ouvre (étape record ou premier boss).
        const openUp = openUpgrades(state, BALANCE);
        if (this.knownUpgrades) {
          for (const k of openUp.filter((x) => !this.knownUpgrades.includes(x))) this.news(`Nouvelle amélioration : ${BALANCE.upgrades[k].label}`, '#f2d083');
          if (openUp.length !== this.knownUpgrades.length && this.tab === 'upgrades') this.invalidate();
        }
        this.knownUpgrades = openUp;
        // v9.3.8 (4) : coffre de fin d'étape (après une étape ordinaire gagnée) — un toucher l'ouvre, sinon il s'ouvre seul.
        if (!event.boss && state.stage === state.maxStage) this.dropChest(event.stage);
        // v9.3.8 : nouveau monde atteint (une seule fois par monde).
        if (event.zoneChanged && state.stage === state.maxStage) { const z = zoneForStage(state.stage); this.celebrate(`world-${zoneIndexForStage(state.stage)}`, 'Nouveau monde !', z.name); }
      }
        if (event.zoneChanged) {
          const d = difficultyForStage(event.stage);
          uiFx.worldTransitionFx(); // v9.2.6
          this.banner(`Monde ${zoneIndexForStage(event.stage) + 1} — ${zoneForStage(event.stage).name}${d > 1 ? ` · Faille ${d - 1} (échos : +${(d - 1) * 10} % d'or)` : ''}`, 'zone'); // v9.6.5 (10.4)
          // v9.2.1 : malus d'environnement du monde, dans le fil (priorité des messages d'action).
          const env = currentEnvironment(state);
          if (env) this.news(envChipText(env), '#f0a860', 1);
        }
        if (this.tab === 'campaign') this.invalidate();
        break;
      case 'unlock':
        if (this.tab === 'campaign') this.invalidate();
        break;
      case 'dungeonRoom':
        this.news(`Salle terminée : ${rewardText(event.reward, formatNumber)}`, '#9cf08a');
        // v10.1 (P3) : une porte ou une bénédiction encore ouverte quand la salle suivante tombe est choisie d'office.
        { const mc = this.$('modal-card');
          if (mc?.querySelector('.door-screen')) { clearInterval(this.doorTimer); this.closeModal(); this.actions.chooseDoor(null); this.showBoons(); }
          else if (mc?.querySelector('.boon-screen')) { clearInterval(this.boonTimer); this.actions.pickBoon(null); this.closeModal(); this.showDoors(); }
          else if (!this.showDoors()) this.showBoons(); } // v10.1 (P3) : portes, puis v9.9 (K7) bénédictions
        break;
      case 'dungeonComplete': {
        this.banner(event.sweep ? 'Donjon balayé !' : 'Donjon terminé !', 'win');
        this.news(`Donjon terminé : ${event.item.name} (${rarityById(event.item.rarity).label})`, rarityById(event.item.rarity).color);
        if (event.first) this.celebrate('first-dungeon', 'Premier donjon gagné !', '');
        // v9.3.5 : écran de victoire — butin, couronnes de la difficulté, Rejouer.
        const crowns = `<span class="dg-stars big">${'★'.repeat(dungeonStars(this.state, event.id))}<i>${'★'.repeat(3 - dungeonStars(this.state, event.id))}</i></span>${event.nightmare ? ` <b>Cauchemar ${roman(event.nightmare)}</b>` : ''}`;
        const keys = this.state.keys ?? 0;
        const bossArt = { crypt: 'boss_spectral_queen', sanctuary: 'boss_rotting_dryad', furnace: 'boss_magma_colossus', glacier: 'boss_frost_wyrm', citadel: 'boss_obsidian_tyrant' }[event.id];
        this.openModal(`<div class="victory-screen has-fallen">${bossArt ? `<img class="px victory-fallen" src="assets/ui/art102/${bossArt}.png" alt="">` : ''}<h2 id="modal-title">Victoire !</h2><div class="victory-crowns" aria-label="Difficulté">${crowns}</div>
          <div class="victory-loot">${itemFrame(event.item, { tag: 'div' })}<b class="r-${event.item.rarity} rarity-text">${escapeHtml(event.item.name)}</b></div>
          ${event.chest ? `<div class="victory-chest">${img('icon_chest')}<b>Gros coffre du premier passage !</b>${rewardIcons(event.chest, 'named')}</div>` : ''}
          ${event.earned ? `<div class="victory-rewards"><small>Total gagné</small>${rewardIcons(event.earned, 'rw-big')}</div>` : ''}
          <div class="detail-actions"><button class="btn" data-action="close-modal">Fermer</button>
            ${keys > 0 ? `<button class="btn" data-action="enter-dungeon" data-value="${event.id}" data-diff="${event.difficulty}">Rejouer (${keys} clé${keys > 1 ? 's' : ''})</button>
              <button class="btn btn-gold" data-action="sweep-dungeon" data-value="${event.id}" data-diff="${event.difficulty}">⚡ Balayer · 1 ${img('icon_key')}</button>` : ''}</div></div>`);
        // v10.2 (1.6) : en mode automatique, la victoire se referme seule après 8 s (sauf si le joueur la touche).
        { const card = this.$('modal-card'); clearTimeout(this.victoryTimer); let touched = false; card?.addEventListener('pointerdown', () => { touched = true; }, { once: true });
          if (this.state.autoAdvance !== false) this.victoryTimer = setTimeout(() => { if (!touched && card?.isConnected && card.querySelector('.victory-screen')) this.closeModal(); }, 8000); }
        this.invalidate();
        break;
      }
      case 'towerFloor':
        this.banner(`Étage ${event.floor} franchi !`, 'win');
        uiFx.stageFx('floor_up'); // v9.2.6
        this.news(event.record || event.weekly
          ? `${event.record ? 'Nouveau record' : 'Meilleur étage de la semaine'} dans la tour : étage ${event.floor} · ${rewardText(event.reward, formatNumber)}`
          : `Tour : étage ${event.floor} franchi.`, '#c9a6ff');
        this.invalidate();
        break;
      case 'challengeWave':
        this.banner(`Vague ${event.wave} franchie !`, 'win');
        this.news(event.record || event.weekly
          ? `${event.record ? 'Nouveau record absolu' : 'Meilleur score de la semaine'} au défi : vague ${event.wave} · ${rewardText(event.reward, formatNumber)}`
          : `Défi : vague ${event.wave} franchie.`, '#ffb36b');
        if (this.tab === 'dungeons') this.invalidate();
        break;
      case 'challengeFailed':
        this.banner('Défi terminé', 'lose');
        setTimeout(() => this.mentorScreen('Défi terminé', `${event.waves} vague${event.waves > 1 ? 's' : ''} · record ${state.challengeBest ?? 0}`), 1500); // v9.9 (K4)
        this.news(`${event.timeout ? 'Temps écoulé ! ' : ''}Défi de la semaine : ${event.waves} vague${event.waves > 1 ? 's' : ''} franchie${event.waves > 1 ? 's' : ''}. Record de la semaine : ${state.challengeWeek?.best ?? 0} · absolu : ${state.challengeBest ?? 0}.`, '#ffb36b');
        this.invalidate();
        break;
      case 'worldEnded': { // v9.1.3 (doc4 lot 6)
        if (!event.unit) break;
        const what = event.kind === 'score' ? 'Score' : event.kind === 'tier' ? `Palier ${event.n}` : `Niveau ${event.n}`;
        this.banner(event.won ? `${what} réussi !` : `${what} terminé`, event.won || event.kind === 'score' ? 'win' : 'lose');
        if (event.score) this.news(`Score : ${formatNumber(event.score.damage)} dégâts en ${BANNER_RULES.scoreSeconds} s${event.record ? ' · nouveau record personnel' : ''}`, '#9fd8ff');
        else if (event.reward && Object.keys(event.reward).length) this.news(`${what} : ${rewardText(event.reward, formatNumber)}`, '#9fd8ff');
        this.invalidate();
        break;
      }
      case 'sealEarned': this.toast(`Sceau du monde ${event.zone + 1} accordé : son boss de fin est ouvert`, '#ffd24a'); break; // v9.6.2
      case 'towerCollapsed':
        this.banner('La tour s\'effondre !', 'lose');
        setTimeout(() => this.showTowerEnd(state), 1200); // v9.6.2 (7.3)
        this.news(`Tour de l'Éternité : temps écoulé, la tour s'effondre à l'étage ${event.floors + 1}. Record : ${state.towerBest}.`, '#c9a6ff');
        this.invalidate();
        break;
      case 'towerFailed':
        this.banner('Ascension terminée', 'lose');
        setTimeout(() => this.showTowerEnd(state), 1200); // v9.6.2 (7.3)
        this.news(`Tour de l'Éternité : vaincu à l'étage ${event.defeatedAt}${event.bossHpPct !== null && event.bossHpPct !== undefined ? ` (boss à ${formatNumber(event.bossHpPct)} % de PV)` : ''}. Record : ${state.towerBest}.`, '#c9a6ff');
        this.invalidate();
        break;
      case 'dungeonFailed':
        this.banner('Tentative échouée', 'lose');
        setTimeout(() => this.mentorScreen('Défaite', event.bossHpPct != null ? `Boss final à ${formatNumber(event.bossHpPct)} % de PV` : `Salle ${event.room} atteinte`), 1200); // v9.9 (K4)
        this.news(`Défaite ${event.bossHpPct !== null && event.bossHpPct !== undefined ? `face au boss final (encore ${formatNumber(event.bossHpPct)} % de PV)` : `en salle ${event.room}`}. Conservé : ${rewardText(event.earned, formatNumber) || 'rien'} — détails dans l'onglet Donjons.`);
        this.invalidate();
        break;
      case 'heroDeath':
        this.banner(`Vaincu… retour à l'étape ${stageLabel(event.to)}`, 'lose');
        // v9.9 (K4) : défaite contre un boss d'étape → Conseil du mentor (au plus une fois toutes les 3 minutes).
        // v10.45 (P1 n° 6) : une seule fenêtre par boss (la 1re défaite) ; ensuite le conseil chiffré du Sceau et de la Carte prend le relais.
        if (event.boss && (state.bossTip?.losses ?? 1) <= 1 && performance.now() - (this.mentorAt ?? -1e9) > 180000) { this.mentorAt = performance.now(); setTimeout(() => this.mentorScreen('Défaite', `Record : étape ${stageLabel(state.maxStage)}`, { boss: true }), 1500); } // v10.46 : le conseil du boss
        if (smartHuntView(state)) break; // v10.39 (F) : pendant la Chasse intelligente, le bandeau de la scène explique ; pas de message « Le héros reste… » ni « refait l'étape précédente »
        this.news(state?.autoAdvance === false ? 'Le héros reste sur l\'étape : améliore-le puis appuie sur « Avancer ».'
          : event.boss ? 'Normal : le héros s\'entraîne à l\'étape d\'avant et retentera le boss quand il sera 15 % plus fort. Pour aller plus vite : améliore tes dégâts.'
            : 'Le héros refait l\'étape précédente puis retente automatiquement.', null, 2);
        if (this.tab === 'campaign') this.invalidate();
        break;
      default:
        break;
    }
  }

  // Fil d'actualité : un seul message affiché par image (le dernier) — avant, chaque butin forçait un
  // recalcul de mise en page (des centaines par seconde à grande vitesse).
  // Un message d'action (toast) n'est pas écrasé par le butin de la même image.
  news(text, color = null, priority = 0, tab = null) {
    if (this.pendingNews && this.pendingNews[2] > priority) return;
    this.pendingNews = [text, color, priority, tab];
  }

  // v10.33 (B.3) : la ligne d'info s'efface seule (NEWS_TTL_MS) ; « Nouvel onglet : … » dès que cet onglet a été ouvert.
  clearNewsLine(openedTab = null) {
    if (!this.newsEntry) return;
    if (!newsShown(this.newsEntry, { now: performance.now(), openedTab })) { this.newsEntry = null; this.$('news')?.classList.add('empty'); }
  }

  flushNews() {
    if (!this.pendingNews) { this.clearNewsLine(); return; }
    const [text, color, , tab] = this.pendingNews;
    this.pendingNews = null;
    this.newsEntry = { tab, at: performance.now() };
    const el = this.$('news-text');
    el.textContent = text;
    el.style.color = color ?? '';
    el.parentElement.classList.remove('empty'); // v9.8 (E4)
    const now = performance.now();
    if (now - (this.lastHud.newsFlash ?? 0) < 300) return;
    this.lastHud.newsFlash = now;
    el.parentElement.classList.remove('flash');
    void el.offsetWidth; // relance l'animation CSS
    el.parentElement.classList.add('flash');
    uiFx.newsFx(el.parentElement); // v9.2.6
  }

  // Les actions de main.js signalent leurs résultats par un message court dans le fil.
  toast(text, color = null) {
    this.news(text, color, 1);
  }

  // Témoin de performances (v8.5, touche F9) : images par seconde, coût de la simulation, vitesse réelle.
  togglePerf() {
    this.perfOn = !this.perfOn;
    let el = this.$('perf-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'perf-overlay';
      this.$('stage-area').appendChild(el);
    }
    el.classList.toggle('hidden', !this.perfOn);
    this.lastHud.perfAt = 0;
  }

  updatePerf() {
    const p = this.perf ?? { effective: this.state?.ui?.speed ?? 1, steps: 0, worstTickMs: 0, stalls: 0, fps: 0 };
    const now = performance.now();
    // Vitesse réelle : affichée sur le bouton quand le PC ne suit pas la vitesse choisie.
    const speed = this.state?.ui?.speed ?? 1;
    const lag = speed > 1 && p.effective < speed * 0.8;
    const real = p.effective >= 10 ? formatNumber(Math.round(p.effective)) : p.effective.toFixed(1).replace('.', ',');
    this.setText('speed-toggle', this.state?.cheats?.skipBattle ? `⏭ Combats passés (×${real})`
      : `⏩ ×${speed}${lag ? ` (réel ×${real})` : ''}`);
    if (!this.perfOn || now - (this.lastHud.perfAt ?? 0) < 500) return;
    this.lastHud.perfAt = now;
    this.$('perf-overlay').textContent = [
      `${Math.round(p.fps)} img/s · pas/tick ${p.steps}`,
      `vitesse ×${speed} → réelle ×${p.effective.toFixed(1)}`,
      `pire tick ${p.worstTickMs.toFixed(1)} ms · gels ${p.stalls}${p.lastStall ? ` (dernier ${Math.round(p.lastStall.ms)} ms)` : ''}`,
      `sac ${this.state?.inventory.length ?? 0} · ennemis ${p.enemies ?? 0}`,
    ].join('\n');
  }

  banner(text, kind) {
    if ((this.speed ?? 1) >= 100) return; // ×100 : pas de bannières clignotantes
    const el = this.$('banner');
    el.className = kind;
    el.textContent = text;
    void el.offsetWidth;
    el.classList.remove('hidden');
  }

  // --- Mise à jour à chaque image ---
  update(state, world) {
    this.knownUpgrades ??= openUpgrades(state, BALANCE); // v9.2.0 : base de l'annonce « Nouvelle amélioration »
    this.state = state;
    this.updateRushBar(state, world);
    this.updateSkillBar(state, world);
    this.lootBag?.update(state);
    // v9.8 (C1) : objectifs de session en pastille au bord de la scène.
    const pill = this.$('goals-pill');
    if (pill) { const h = sessionGoalsPill(state); if (pill.dataset.h !== h) { pill.dataset.h = h; pill.innerHTML = h; pill.classList.toggle('ready', sessionDone(state)); } pill.classList.toggle('hidden', !h || Boolean(this.hudQuests?.objective && !this.hudQuests.root.classList.contains('hidden'))); } // v10.16 (B1) : une seule carte d'objectif
    // v10.6 (partie 2) : Chemin du héros, Carnet en 3 lignes, colonne d'événements et Prime du Héraut. Ils prennent la
    // place du bandeau de quête, de la puce « Faille du jour » et de la tour du Bastion posée sur la scène.
    this.hudQuests?.update(state);
    if (this.hudQuests && !this.hudQuests.root.classList.contains('hidden')) {
      for (const id of ['quest-banner', 'rift-chip', 'bastion-tower']) this.$(id)?.classList.add('hidden');
    } else {
      this.updateQuestBanner(state); // v9.8 (J2)
      updateBastionTower(this, state); // v10.4 (6)
      this.$('rift-chip')?.classList.toggle('hidden', this.tabVisible.event === false || titanTriesLeft(state) <= 0); // v9.9 (K10)
    }
    const stats = world.heroStats ?? computeHeroStats(state);
    this.setText('gold', formatNumber(state.gold));
    this.setText('strip-gold', formatNumber(state.gold));
    if (this.layout === 'strip') this.setText('strip-info', `Niv. ${state.level} · Étape ${state.stage}`); // v9.7.1 : ligne compacte
    this.setText('gems', formatNumber(state.gems));
    // v10.17 (C) : PV actuels et maximum dans deux morceaux (la colonne de combat étroite n'affiche que les PV actuels)
    this.setText('hp-cur', formatNumber(Math.max(0, world.hero.hp)));
    this.setText('hp-max', ` / ${formatNumber(stats.maxHp)}`);
    { // PV qui ne tiennent pas dans leur barre : les PV actuels seuls (mesuré au plus une fois par seconde)
      const t = performance.now();
      if (t - (this._hpFitAt ?? 0) > 1000) {
        this._hpFitAt = t;
        // v10.44 : mesuré après l'image (avant : au milieu de l'image, juste après les compteurs réécrits → recalcul forcé chaque seconde)
        afterPaint('hp-fit', () => {
          const chip = this.$('hp-chip');
          if (chip?.isConnected && chip.clientWidth) { const short = chip.classList.contains('hp-short'); if (short) chip.classList.remove('hp-short'); const over = chip.scrollWidth > chip.clientWidth + 1; if (over || short) chip.classList.toggle('hp-short', over); }
        });
      }
    }
    { const hf = this.$('hp-fill'); if (hf) { const w = `${Math.round(Math.max(0, Math.min(1, world.hero.hp / Math.max(1, stats.maxHp))) * 1000) / 10}%`; if (hf.style.width !== w) hf.style.width = w; } } // v10.13 : barre de PV de la console
    this.setText('level-badge', `Niv. ${state.level}`);
    const xpRatio = state.xp / xpForLevel(state.level);
    if (Math.abs(xpRatio - (this.lastHud.xp ?? -1)) > 0.002) {
      this.$('xp-fill').style.width = `${Math.min(100, xpRatio * 100)}%`;
      this.$('top-xp').style.width = `${Math.min(100, xpRatio * 100)}%`;
      this.lastHud.xp = xpRatio;
    }
    this.setText('top-level', `Niv. ${state.level}`);
    this.setText('auto-toggle', state.autoAdvance ? '▶\uFE0E Avance auto' : '❚❚ Reste sur l\'étape');
    this.speed = simSpeed(state);
    this.$('speed-toggle').classList.toggle('hidden', unlockedSpeeds(state).length < 2 && !state.cheats.skipBattle);
    this.root.classList.toggle('speed-max', simSpeed(state) >= 100);
    // v9.1.3 (doc3 lot 4) : mode débutant (aucun boss vaincu, comme Améliorations) : le mot reste visible à côté des icônes seules.
    this.root.classList.toggle('beginner', (state.records?.bossesDefeated ?? 0) === 0);
    // v9.1.0 : « Réduire les animations » (réglage de l'appareil, sinon préférence du système) coupe aussi les
    // animations de l'interface, le flash des boss et le décor des thèmes ; ×100 fait de même.
    this.calm = reduceMotion() || simSpeed(state) >= 100;
    document.documentElement.classList.toggle('fx-calm', this.calm || pref('contrast') === true);
    document.documentElement.classList.toggle('reduce-motion', this.calm);
    if (!this.booted) { this.booted = true; uiFx.bootDone(); uiFx.startAmbient(); } // v9.2.6 : écran de chargement
    uiFx.resourcesFx(state); // v9.2.6 : l'or brille quand il augmente
    uiFx.speedFx(this.$('speed-toggle')); // v9.2.7 : flamme retirée
    this.$('speed-toggle').classList.toggle('fast', simSpeed(state) > 1);
    this.$('auto-toggle').classList.toggle('off', !state.autoAdvance);
    this.$('auto-toggle').classList.toggle('hidden', Boolean(state.dungeon || state.tower || state.challenge));

    this.updateZoneCard(state);
    this.updateEnvChip(state); // v9.2.1
    this.updateProgress(state, world);
    this.$('advance-btn').classList.toggle('hidden', state.autoAdvance || Boolean(state.dungeon || state.tower || state.challenge));
    // v8.7 : sortie toujours visible quand on est dans la Tour, le défi ou un donjon.
    // v9.0.4 : boss réaffronté en boucle depuis le Codex → bouton pour reprendre la progression.
    const farm = !state.tower && !state.challenge && !state.dungeon && !state.autoAdvance && state.farmBoss && BOSSES[state.farmBoss];
    const mode = state.tower ? 'Quitter la Tour' : state.challenge ? 'Abandonner le défi' : state.dungeon ? 'Abandonner le donjon'
      : farm ? `Arrêter : ${BOSSES[state.farmBoss].name} en boucle` : '';
    this.$('leave-mode').classList.toggle('hidden', !mode);
    if (mode) this.setText('leave-mode', `⟲ ${mode}`);
    this.updateBadges(state);
    this.updateTabs(state);
    this.updateNextAction(state);
    this.flushNews();
    this.updatePerf();

    const now0 = performance.now();
    const userRecent = now0 - this.userAt < 400;
    const holding = document.body.classList.contains('hold-repeating');
    const pointer = (this.pointerDown || !!this.dragSkill) && !holding;
    // Liste ouverte (au plus 60 s, au cas où sa fermeture n'aurait pas été vue).
    const selectOpen = this.selectOpenAt > 0 && now0 - this.selectOpenAt < 60000;
    const busy = pointer || selectOpen;
    // v10.14 : écran de la fête ouvert → redessiné quand l'interface change (au plus toutes les 150 ms), ou chaque seconde (minuteurs).
    if (this.festHub && !pointer && ((this.dirty && now0 - (this.festHubAt ?? 0) >= 150) || now0 - (this.festHubAt ?? 0) >= 1000)) {
      this.festHubAt = now0;
      renderFestHub(this);
      if (!this.tab) this.dirty = false;
    }
    // v10.23 lot E : écran Événements ouvert (sous l'écran de la fête) : minuteurs et pastilles chaque seconde.
    if (this.events && !this.festHub && !pointer && ((this.dirty && now0 - (this.eventsAt ?? 0) >= 150) || now0 - (this.eventsAt ?? 0) >= 1000)) {
      this.eventsAt = now0;
      renderEventsScreen(this);
      if (!this.tab) this.dirty = false;
    }
    if (this.dirty && this.tab && !pointer && !selectOpen && (holding || userRecent || now0 - this.lastRender >= RENDER_THROTTLE_MS)) {
      this.renderPanel(state);
      this.dirty = false;
    } else if (this.tab && !this.dirty) {
      this.refreshCosts(state);
      const now = performance.now();
      // Panneaux vivants : redessinés au plus une fois par seconde (v10.3.1 : plus de relecture d'Arène dans le panneau).
      const every = 1000;
      if (LIVE_PANELS.has(this.tab) && now - this.lastLive > every) {
        this.lastLive = now;
        if (!busy && this.liveKey(state) !== this.lastHud.live) this.renderPanel(state);
        else PANELS[this.tab]?.tick?.(this, state); // v10.3 : minuteurs du Bastion, sans redessin
      }
    }
  }

  // Empreinte du contenu d'un panneau « vivant » (évite de le redessiner pour rien).
  liveKey(state) {
    switch (this.tab) {
      case 'camp': return bastionLiveKey(this, state); // v10.3
      case 'daybook': case 'contracts': return JSON.stringify(state.chronicles ?? null) + JSON.stringify(state.daybook ?? null) + // v10.16 (B1) : Objectifs = Carnet + Missions
         state.contracts.map((c) => `${c.id}:${c.progress}`).join() + JSON.stringify(state.missions);
      // v9.1.3 (doc4 lot 6) : temps restant et ennemis vaincus pendant un essai dans un monde.
      case 'world': return `${state.worldRun ? `${state.worldRun.kills}|${Math.ceil(state.worldRun.deadline - (state.playSeconds ?? 0))}` : ''}|${JSON.stringify(state.worlds)}|${state.companions.equipped.join()}`;
      case 'dungeons': return `${JSON.stringify(state.dungeon)}|${JSON.stringify(state.challenge)}|${state.challengeWeek?.best}`;
      // Expéditions : la barre de progression avance (au plus une fois toutes les 30 s) et « Récupérer » apparaît.
      case 'expeditions': return `${Math.floor(Date.now() / 30000)}|${readyExpeditions(state)}|${state.expeditions.slots.map((x) => x?.companionId ?? '').join()}`;
      case 'companions': return `${state.companions.equipped.join()}|${Object.keys(state.companions.owned).length}`;
      // v10.3 (8, 9) : « tu as … / il manque … » suit l'or (par paliers de 6 %), les éclats et le sac.
      case 'inventory': case 'forge': return `${Math.floor(Math.log10(state.gold + 1) * 40)}|${state.materials.shards}|${state.inventory.length}|${state.maxStage}`;
      case 'inbox': return this.claims.map((c) => c.key).join() + (state.inbox.length);
      case 'arena': return JSON.stringify(state.arena) + Object.keys(state.companions.owned).length;
      case 'tower': return this.view.defiTab === 'arena' ? (JSON.stringify(state.arena) + Object.keys(state.companions.owned).length) // v9.3.5 : Arène dans Défis
        : `${JSON.stringify(state.tower)}|${state.towerBest}|${JSON.stringify(state.challenge)}|${state.challengeWeek?.best}`;
      // Achat « Max » : le nombre de niveaux abordables change avec l'or.
      // v10.48 (audit v10.47, n° 13) : redessiné seulement quand le nombre de niveaux abordables d'une ligne en « Max » change
      // (avant : à chaque hausse de 33 % de l'or, même sans rien de changé, et jamais en « Max » par défaut, chiffres périmés).
      // Le redessin passe par morph() : seules les lignes dont le contenu change sont touchées. Prix et boutons : refreshCosts.
      case 'upgrades': return upgradesLiveKey(this, state);
      case 'skills': return `${state.level}|${Math.floor(state.xp)}|${Object.values(state.rushes.active).map(Math.ceil).join()}|${Object.values(state.rushes.cooldown).map((c) => Math.ceil(c / 10)).join()}`;
      case 'boss': return Object.values(state.powers).map((p) => `${p.victories}${p.charges}${p.pending}`).join();
      case 'looks': return `${state.heroes.active}|${Object.entries(state.heroes.owned).map(([k, o]) => `${k}${o.stars}`).join()}`; // v9.2.2
      case 'hero': return `${state.level}|${Math.floor(state.xp / 5)}|${state.heroes.active}|${Object.keys(state.heroes.owned).length}`;
      case 'encyclopedia': return String(encyclopediaProgress(state).found);
      case 'stats': return String(Math.floor(Date.now() / 5000));
      case 'ranking': return `${JSON.stringify(this.friends ?? null)}|${this.cloud?.guest}|${this.cloud?.loggedIn}|${this.ranking?.scope}|${this.ranking?.sort}|${this.ranking?.world}|${this.ranking?.players?.length ?? -1}|${this.ranking?.error ?? ''}|${this.ranking?.players?.[0]?.updatedAt ?? ''}|${Date.now() - (this.loadSince?.ranking ?? 0) >= 5000}`;
      case 'guild': return `${Boolean(this.guild?.data)}|${this.guild?.needAccount}|${this.cloud?.loggedIn}|${this.cloud?.guest}|${Date.now() - (this.loadSince?.guild ?? 0) >= 5000}`; // v10.16 (B6)
      default: return '';
    }
  }

  // v9.1.0 : protégé — un élément retiré de la page n'est plus une erreur à chaque image.
  // v10.18 (4.4) : barre du boss sur téléphone, sur 2 lignes (chaque ligne est un nœud texte : traduite à part).
  setBossLines({ name, line }) {
    const key = `${name}\n${line}`;
    if (this.lastHud['progress-text'] === key) return;
    const el = this.$('progress-text');
    if (!el) return;
    let n = el.querySelector(':scope > .pb-name'), l = el.querySelector(':scope > .pb-line');
    if (!n || !l) { el.textContent = ''; n = document.createElement('span'); n.className = 'pb-name'; l = document.createElement('span'); l.className = 'pb-line'; el.append(n, l); }
    if (n.textContent !== name) n.textContent = name;
    l.textContent = line;
    this.lastHud['progress-text'] = key;
  }
  setText(id, text) {
    if (this.lastHud[id] === text) return;
    this.lastHud[id] = text;
    const el = this.$(id);
    if (!el) return;
    // v10.48 (n° 10) : un seul nœud texte → on change sa valeur au lieu de le remplacer. Remplacer un nœud (textContent) relançait
    // le calcul des styles de toute la page à cause des règles :has() posées sur body (or, PV, compteurs : plusieurs fois par seconde).
    const only = el.firstChild;
    if (only && only === el.lastChild && only.nodeType === 3 && text !== '') { if (only.nodeValue !== text) only.nodeValue = text; }
    else el.textContent = text;
  }

  // Annonce polie pour les lecteurs d'écran : seulement les événements importants (boss, objet légendaire).
  announce(text) {
    const el = this.$('live');
    if (!el) return;
    el.textContent = '';
    setTimeout(() => { el.textContent = text; }, 30);
  }

  // v9.2.1 : icône du malus d'environnement sur la scène (en bas à gauche, au-dessus des PV) : part contrée, infobulle complète,
  // appui = Carte (fiche du monde). Rien dans le monde 1, la Tour et le mode monde.
  updateEnvChip(state) {
    const now = performance.now();
    if (now - (this.lastHud.envAt ?? 0) < 400) return;
    this.lastHud.envAt = now;
    const env = currentEnvironment(state);
    let el = this.$('env-chip');
    if (!el) {
      el = document.createElement('button');
      el.id = 'env-chip';
      el.dataset.open = 'campaign';
      el.addEventListener('click', () => this.toggleTab('campaign'));
      (this.console?.querySelector('.cc-wave') ?? this.$('stage-area')).appendChild(el); // v10.13 : dans la console du bas
    }
    const key = env ? `${env.zone}|${Math.round(env.countered)}|${Math.round(env.pct * 10)}` : '';
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    el.classList.toggle('hidden', !env);
    if (!env) return;
    const done = env.countered >= 100;
    el.classList.toggle('countered', done);
    el.title = envLine(env);
    el.setAttribute('aria-label', envLine(env));
    el.innerHTML = `${img(env.icon, 'ico16')}<span>${envChipText(env)}</span>`;
  }

  updateZoneCard(state) {
    const key = `${state.stage}|${state.maxStage}|${JSON.stringify(state.dungeon)}|${state.tower?.floor}|${state.tower ? Math.ceil(towerTimeLeft(state) / 60) : ''}|${state.challenge?.wave}`;
    if (this.lastHud.zone === key) return;
    this.lastHud.zone = key;
    if (state.challenge) {
      const w = state.challenge.wave;
      const every = bossEvery(state);
      const first = Math.floor((w - 1) / every) * every + 1;
      this.$('zone-name').textContent = `Défi · ${ZONES[state.challenge.zone]?.name ?? ''} · vague ${w}`;
      this.$('stage-pips').innerHTML = this.pips(first, first + every - 1, w, w - 1, (i) => i % every === 0);
      return;
    }
    if (state.tower) {
      const f = state.tower.floor;
      const first = Math.floor((f - 1) / 10) * 10 + 1;
      this.$('zone-name').textContent = `Tour · étage ${f} · ⌛ ${formatDuration(towerTimeLeft(state))}`;
      this.$('stage-pips').innerHTML = this.pips(first, first + 9, f, f - 1, (i) => i % 10 === 0);
      return;
    }
    if (state.dungeon) {
      const d = DUNGEONS.find((x) => x.id === state.dungeon.id);
      this.$('zone-name').textContent = d.name;
      this.$('stage-pips').innerHTML = this.pips(1, dungeonRooms(state, d), state.dungeon.room, state.dungeon.room - 1, (i) => i === dungeonRooms(state, d));
      return;
    }
    const zone = zoneForStage(state.stage);
    // v9.3.1 : type des ennemis du monde (icône), pour composer l'équipe.
    const ze = ELEMENTS[zoneElement(ZONES.indexOf(zone))];
    // v10.13 (8.2) : titre en 3 morceaux (crâne, nom, pastille « ×2 ☾ ») : la carte de zone a trois lignes.
    const [labelBase, labelMult] = String(stageLabel(state.stage)).split(' ×');
    this.$('zone-name').innerHTML = `<img class="px zn-skull" src="${icon('icon_skull', 2)}" alt=""><span class="zn-t">${zone.name} <span class="zn-n">${labelBase}</span></span>${labelMult || ze ? `<i class="zn-x">${labelMult ? `×${labelMult}` : ''}${ze ? ` ${ze.icon}` : ''}</i>` : ''}`;
    this.$('zone-name').title = ze ? `Ennemis de type ${ze.name}` : '';
    const every = BALANCE.stages.bossEvery;
    const first = Math.floor((state.stage - 1) / every) * every + 1;
    this.$('stage-pips').innerHTML = this.pips(first, first + every - 1, state.stage, state.maxStage - 1, (s) => isBossStage(s));
  }

  pips(from, to, current, doneUpTo, isBoss) {
    const parts = [];
    for (let s = from; s <= to; s++) {
      const status = s === current ? 'current' : s <= doneUpTo ? 'done' : '';
      if (s > from) parts.push(`<i class="pip-link ${s <= doneUpTo + 1 ? 'done' : ''}"></i>`);
      parts.push(isBoss(s)
        ? `<img class="px pip-boss ${status}" src="${icon('icon_skull', 2)}" alt="Boss">`
        : `<i class="pip ${status}"></i>`);
    }
    return parts.join('');
  }

  // v10.13.1 (téléphone) : le bout de phrase « · Boss dans N étapes » de la barre de vague (vide si le boss est l'étape en cours ou si aucun boss n'est proche).
  bossIn(state) {
    for (let n = 1; n <= BALANCE.stages.bossEvery; n++) if (isBossStage(state.stage + n)) return ` · Boss dans ${n} étape${n > 1 ? 's' : ''}`;
    return '';
  }

  updateProgress(state, world) {
    const enc = currentEncounter(state);
    const progress = this.$('progress');
    let ratio;
    let text;
    let phoneBoss = null; // v10.18 (4.4)
    // v9.1.3 (doc1 « Combat », essai) : mode boss réduit — pendant un boss, les boutons autour de la scène s'estompent
    // (opacité seulement : aucun saut de mise en page) ; effet complet au méga boss. Auto, vitesse, Boosts et sortie restent.
    const focusBoss = enc.boss && pref('bossFocus') !== false ? world.enemies.find((e) => e.boss) : null;
    const focus = !enc.boss || pref('bossFocus') === false ? ''
      : (BOSSES[focusBoss?.type]?.tier === 'mega' || (!state.tower && !state.dungeon && !state.challenge && bossTierForStage(state.stage) === 'mega')) ? 'mega' : 'boss';
    this.bossFight = Boolean(enc.boss && world.enemies.some((e) => e.boss)); // v10.20 (7.1) : « Moment fort » en attente
    if (this.root.dataset.bossFocus !== focus) { if (focus) this.root.dataset.bossFocus = focus; else delete this.root.dataset.bossFocus; }
    if (enc.boss) {
      const b = world.enemies.find((e) => e.boss);
      progress.classList.add('boss');
      ratio = b ? b.hp / b.maxHp : 1;
      text = b ? `${BOSSES[b.type].name} — ${formatNumber(Math.max(0, b.hp))} / ${formatNumber(b.maxHp)} PV` : 'Le boss arrive…';
      // v9.3.8 (4) : compte à rebours rouge jusqu'à la rage du boss (même seuil que le moteur : aucun changement d'équilibrage).
      const left = b && !b.worldBoss && !rageFree(state) ? Math.max(0, BALANCE.stages.enrageSeconds - (b.age ?? 0)) : null; // v9.7.1 : pas de rage aux mondes 1-2
      const timer = this.$('boss-timer');
      if (timer) {
        timer.classList.toggle('hidden', left === null);
        if (left !== null) { timer.style.width = `${(left / BALANCE.stages.enrageSeconds) * 100}%`; timer.classList.toggle('enraged', left <= 0); }
      }
      if (left !== null) text += left > 0 ? ` · rage dans ${Math.ceil(left)} s` : ' · EN RAGE';
      // v10.18 (4.4) : sur téléphone, 2 lignes : le nom, puis les PV en format court et « Rage dans 12 s ».
      if (b && this.root.classList.contains('m-phone')) phoneBoss = { name: BOSSES[b.type].name, line: bossPhoneLine(formatNumber(Math.max(0, b.hp)), left) };
    } else {
      progress.classList.remove('boss');
      this.$('boss-timer')?.classList.add('hidden');
      const kills = state.challenge ? state.challenge.kills : state.dungeon ? state.dungeon.kills : state.kills;
      ratio = kills / enc.killsNeeded;
      text = state.challenge
        ? `Vague ${state.challenge.wave} · ${state.challenge.kills}/${enc.killsNeeded} · ${Math.max(0, Math.ceil(CHALLENGE.waveSeconds - (state.challenge.time ?? 0)))} s`
        : state.dungeon
        ? `Salle ${state.dungeon.room}/${dungeonRooms(state, enc.dungeon)} · ${kills}/${enc.killsNeeded}`
        : waveMode(enc) ? (this.root.classList.contains('m-phone') ? `Vague ${waveIndex(state)} / ${waveCount()}${this.bossIn(state)}` : `Vague ${waveIndex(state)}/${waveCount()}`) // v9.3.8 : vagues groupées ; v10.13.1 (téléphone) : « Vague 2 / 5 · Boss dans 3 étapes »
        : `Ennemis vaincus ${kills}/${enc.killsNeeded}`;
    }
    // v9.9 (K11) : frise de l'étape — la vague en cours (entourée), les 2 suivantes et le boss, en petites icônes.
    const fr = this.$('wave-frieze');
    if (fr) {
      const camp = !state.challenge && !state.dungeon && !state.tower && waveMode(enc);
      const cur = camp ? waveIndex(state) : 0, tot = camp ? waveCount() : 0;
      const fkey = `${camp}|${cur}|${tot}|${state.stage}`;
      if (this.lastHud.frieze !== fkey) {
        this.lastHud.frieze = fkey;
        const zone = zoneForStage(state.stage);
        const sp = (i) => ENEMIES[zone.enemies[(state.stage + i) % zone.enemies.length]]?.sprite ?? 'icon_skull';
        const items = camp ? Array.from({ length: Math.min(3, tot - cur + 1) }, (_, i) => `<img class="px wf-wave${i === 0 ? ' cur' : ''}" src="${icon(sp(cur + i), 1)}" alt="">`) : [];
        if (camp && isBossStage(state.stage)) items.push(`<img class="px wf-boss" src="${icon('icon_skull', 1)}" alt="">`);
        fr.innerHTML = items.join('<i class="wf-link"></i>');
      }
    }
    if (ratio !== this.lastHud.ratio) {
      this.$('progress-fill').style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
      this.lastHud.ratio = ratio;
    }
    this.$('progress')?.classList.toggle('boss2', Boolean(phoneBoss)); // v10.18 (4.4)
    if (phoneBoss) this.setBossLines(phoneBoss);
    else this.setText('progress-text', text);
  }

  // Boosts regroupés sur la scène (v9.1.0) : seulement ceux débloqués (un boost apparaît à son déblocage), avec leur
  // touche d'origine (Q W E R T), et le bonus du moment (démarrage, week-end) avec sa durée. Rien = groupe masqué.
  // Téléphone : regroupés derrière un bouton « Boosts ».
  updateRushBar(state, world = null) {
    this.bossWeak = Boolean(world?.enemies?.some((e) => e.boss && e.weakUntil > world.time)); // v9.6.3
    const now = performance.now();
    if (now - (this.lastHud.rushTime ?? 0) < 200) return;
    this.lastHud.rushTime = now;
    const bar = this.$('rush-bar');
    const full = pref('combat') === 'full';
    const boost = earlyBoost(state);
    const boostOn = boost.secondsLeft > 0 || boost.weekend || boost.cheat > 1 || boost.rush > 1; // v10.48.4 : élan de Renaissance
    // v9.6.3 (5.2) : seulement les 3 compétences manuelles choisies (emplacements), en gros boutons.
    const slotIds = rushSlots(state);
    const open = slotIds.map((id, i) => [RUSHES.find((r) => r.id === id), i]).filter(([r]) => r);
    const key = `${open.map(([r]) => (rushUnlocked(state, r) ? r.id : `-${r.id}`)).join()}|${boostOn}|${phoneLayout()}|${JSON.stringify(state.rushes.manual ?? {})}|${state.rushes.auto}`;
    if (bar.dataset.key !== key) {
      bar.dataset.key = key;
      bar.innerHTML = open.map(([r, i]) => {
        const unlocked = rushUnlocked(state, r);
        return `<button class="rush-btn${unlocked ? '' : ' locked'}" data-action="rush" data-value="${r.id}" style="--rush:${r.color}"
          title="${r.name} — ${r.text}. ${unlocked ? `Touche ${boostKeys()[i]}.` : `Débloqué au niveau ${r.unlockLevel} du héros.`}" aria-label="${r.name}">${img(r.icon)}
          ${phoneLayout() || !hasKeyboard() ? '' : `<span class="rush-key">${boostKeys()[i]}</span>`}<span class="rush-time"></span><span class="rush-name">${RUSH_SHORT[r.id] ?? ''}</span></button>${unlocked && state.rushes.auto ? `<button class="rush-lock${state.rushes.manual?.[r.id] ? ' open' : ''}" data-action="rush-lock" data-value="${r.id}" title="${state.rushes.manual?.[r.id] ? 'À la main (touche pour qu\'il parte tout seul)' : 'Part tout seul (touche pour le lancer à la main)'}" aria-label="Auto">${state.rushes.manual?.[r.id] ? '🔓' : '🔒'}</button>` : ''}`; // v9.9 (K16) : cadenas doré
      }).join('') + (boostOn ? `<button class="boost-chip" data-action="show-boost" id="boost-chip">${img('icon_bolt', 'ico20')}<span id="boost"></span></button>` : '');
      delete this.lastHud.boost;
    }
    uiFx.speedFx(this.$('boost-chip')); // v9.2.7 : flamme retirée
    const group = this.$('boost-group');
    const any = open.length > 0 || boostOn;
    group.classList.toggle('hidden', !any);
    const phone = phoneLayout();
    this.$('boost-toggle').classList.toggle('hidden', !phone || !any);
    group.classList.toggle('collapsed', phone && !this.boostsOpen);
    this.$('boost-toggle').setAttribute('aria-expanded', String(phone && Boolean(this.boostsOpen)));
    for (const btn of bar.querySelectorAll('.rush-btn:not(.locked)')) {
      const rush = RUSHES.find((r) => r.id === btn.dataset.value);
      const active = state.rushes.active[rush.id] ?? 0;
      const cd = state.rushes.cooldown[rush.id] ?? 0;
      btn.classList.toggle('active', active > 0);
      btn.classList.toggle('ready', !active && !cd);
      btn.classList.toggle('weak-window', !active && !cd && this.bossWeak); // v9.6.3 : boss affaibli → bon moment
      btn.style.setProperty('--cd', active > 0 ? 0 : cd / rush.cooldown);
      btn.querySelector('.rush-time').textContent = active > 0 ? `${Math.ceil(active)}` : cd > 0 ? (cd >= 60 ? `${Math.ceil(cd / 60)}m` : `${Math.ceil(cd)}`) : '';
    }
    if (boostOn) this.setText('boost', boostText(boost, !this.root?.classList.contains('m-phone')));
  }

  // Compétences sur la scène : elles se lancent TOUTES SEULES ; le cadran montre leur recharge, un clic ouvre leur
  // écran. v9.1.0 : seulement celles apprises, et la barre n'apparaît qu'après le premier mini-boss.
  // v10.17 (B) : retour visible à chaque appui sur une touche d'attaque : elle s'enfonce (80 ms), vibration courte sur
  // téléphone (sauf « Réduire les animations »). Écouteur posé une fois sur la barre (les touches restent les mêmes).
  bindSkillPress(bar) {
    if (bar.dataset.press) return;
    bar.dataset.press = '1';
    bar.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest?.('.skill-btn, .ult-btn, .guard-btn');
      if (!btn) return;
      btn.classList.remove('pressed');
      void btn.offsetWidth;
      btn.classList.add('pressed');
      clearTimeout(btn.pressT);
      btn.pressT = setTimeout(() => btn.classList.remove('pressed'), 80);
      if (this.phone && !reduceMotion()) { try { navigator.vibrate?.(12); } catch { /* sans vibreur */ } }
    });
  }

  // v10.47 : places libres de la barre (jusqu'à 3) : 0 = un sort appris attend d'être placé, sinon le niveau du prochain sort.
  emptySkillSlots(state, list) {
    const free = Math.max(0, 3 - list.length);
    if (!free) return [];
    const used = new Set(list.map((sk) => sk.id));
    const rest = classSkills(state).filter((sk) => !used.has(sk.id));
    const ready = rest.filter((sk) => state.level >= sk.unlockLevel).length;
    const locked = rest.filter((sk) => state.level < sk.unlockLevel).map((sk) => sk.unlockLevel).sort((a, b) => a - b);
    return Array.from({ length: free }, (_, i) => (i < ready ? 0 : locked[i - ready] ?? 0));
  }

  updateSkillBar(state, world) {
    const now = performance.now();
    if (now - (this.lastHud.skillTime ?? 0) < 100) return;
    this.lastHud.skillTime = now;
    const bar = this.$('skill-bar');
    if (!bar) return;
    // v9.7.1 (lot 2) : trois gros boutons sous la scène (touches 1, 2, 3), Parer (D) pendant l'annonce d'un coup lourd,
    // ultimes prêts des compagnons sur leur portrait, compteur d'enchaînement. Rien n'est obligatoire.
    const list = activeSkills(state).slice(0, 3);
    const team = (state.companions?.equipped ?? []).map(companionById).filter(Boolean);
    const ready = new Set(Object.keys(world.ultReady ?? {}).map((k) => k.split('#')[0]));
    const show = list.length > 0 || ready.size > 0;
    bar.classList.toggle('hidden', !show);
    if (!show) return;
    // v10.17 (B) : la barre n'est plus reconstruite en entier (innerHTML) quand un Ultime est prêt ou que « Parer » apparaît :
    // un appui pendant la reconstruction était perdu. Les touches d'attaque restent les mêmes éléments ; seuls les boutons
    // Ultime et Parer sont ajoutés ou retirés.
    // v10.47 : les trois emplacements restent toujours visibles. Une place libre montre le niveau du prochain sort (cadenas)
    // ou « + » (sort à apprendre ou à placer) ; un appui ouvre Héros › Compétences. Elle n'a pas la classe .skill-btn :
    // les touches 1, 2, 3 et le tutoriel (« lance un sort ») ne visent que les vrais sorts.
    const empties = list.length ? this.emptySkillSlots(state, list) : [];
    const skillKey = list.map((sk) => sk.id).join() + '|' + empties.join();
    if (bar.dataset.skills !== skillKey) {
      bar.dataset.skills = skillKey;
      for (const old of bar.querySelectorAll('.skill-btn, .skill-empty')) old.remove();
      bar.insertAdjacentHTML('afterbegin', list.map((sk, i) => `<button class="skill-btn big" style="--sc:${skillColor(sk)}" data-action="cast-skill" data-skill="${sk.id}" title="${escapeHtml(sk.name)} (${i + 1})" aria-label="${escapeHtml(sk.name)}">${img(sk.icon)}<i class="cd"></i>${this.phone ? '' : `<kbd>${i + 1}</kbd>`}<b class="sk-queued" aria-hidden="true">✓</b></button>`).join('')
        + empties.map((lv) => `<button class="skill-empty${lv ? ' locked' : ''}" type="button" data-action="open-tab" data-value="skills" title="${lv ? `Emplacement libre : prochain sort au niveau ${lv}` : 'Emplacement libre : choisir un sort'}" aria-label="${lv ? `Emplacement libre, prochain sort au niveau ${lv}` : 'Emplacement libre, choisir un sort'}">${lv ? `<i aria-hidden="true">🔒</i><small>Niv. ${lv}</small>` : '<i aria-hidden="true">+</i>'}</button>`).join(''));
      this.bindSkillPress?.(bar);
    }
    // v9.8 (E5) : un seul bouton Ultime (portraits empilés, compteur) ; un appui lance la première prête.
    const r = team.filter((c) => ready.has(c.id));
    const ultKey = r.map((c) => c.id).join();
    let ult = bar.querySelector('.ult-btn');
    if ((ult?.dataset.key ?? '') !== ultKey) {
      if (!r.length) ult?.remove();
      else {
        const html = `<span class="ult-stack">${r.slice(0, 3).map((c) => img(c.sprite)).join('')}</span><b>Ultime${r.length > 1 ? ` ×${r.length}` : ''}</b>`;
        if (!ult) { ult = document.createElement('button'); ult.className = 'ult-btn'; ult.dataset.action = 'cast-ult'; bar.querySelector('.guard-btn') ? bar.insertBefore(ult, bar.querySelector('.guard-btn')) : bar.appendChild(ult); }
        ult.dataset.key = ultKey;
        ult.dataset.value = r[0].id;
        ult.title = `Ultime : ${r.map((c) => c.name).join(', ')}`;
        ult.setAttribute('aria-label', `Ultime de ${r[0].name}`);
        ult.innerHTML = html;
      }
    }
    const guard = bar.querySelector('.guard-btn');
    if (world.guard && !guard) bar.insertAdjacentHTML('beforeend', `<button class="guard-btn" data-action="guard" aria-label="Parer">🛡 Parer${this.phone ? '' : ' <kbd>D</kbd>'}</button>`);
    else if (!world.guard && guard) guard.remove();
    const bonus = (world.heroStats ?? computeHeroStats(state)).bonus;
    for (const btn of bar.querySelectorAll('.skill-btn')) {
      const sk = SKILLS.find((x) => x.id === btn.dataset.skill);
      const left = Math.max(0, world.skillTimers?.[sk.id] ?? 0);
      // v10.48 (n° 10) : recharge arrondie au 1/90 de tour (4°) et écrite seulement quand elle change (avant : à chaque image,
      // valeur exacte → style et dégradé conique recalculés à chaque image pour chaque bouton).
      const cd = String(Math.round(Math.min(1, left / interactiveCooldown(sk, bonus)) * 90) / 90);
      if (btn.style.getPropertyValue('--cd') !== cd) btn.style.setProperty('--cd', cd);
      btn.classList.toggle('ready', left <= 0.05);
      // v10.17 (B) : appui gardé (recharge, ou pas d'ennemi à portée) → « ✓ en attente » ; il part dès que possible.
      const q = skillQueued(world, sk.id); // v10.18 (2.1) : coche ronde (CSS) ; « en attente » reste dans l'aria-label
      if (btn.classList.contains('queued') !== q) { btn.classList.toggle('queued', q); btn.setAttribute('aria-label', q ? `${sk.name} : en attente` : sk.name); }
      // v9.11 (1) : un sort de ralliement montre sa durée restante sur l'icône (le bonus reste visible).
      const buff = sk.type === 'buff' ? Math.ceil(world.buffs?.cry ?? 0) : 0;
      let tag = btn.querySelector('.buff-left');
      if (buff > 0) { if (!tag) { tag = document.createElement('b'); tag.className = 'buff-left'; btn.appendChild(tag); } putText(tag, `${buff}s`); }
      else tag?.remove();
    }
    const combo = world.combo?.n ?? 0;
    const chip = this.$('combo-chip');
    if (chip) { chip.classList.toggle('hidden', combo < 2); if (combo >= 2) chip.textContent = `Combo ×${combo} · +${combo * COMBO_STEP_PCT} %`; }
  }

  // v9.3.4 : au premier sac plein, proposer le recyclage automatique des Communs moins bons (une seule fois).
  offerAutoRecycle(state) {
    if (state.inventory.length < BALANCE.loot.inventorySize || (state.ui.hints ?? []).includes('auto-recycle')) return;
    if (recycleRules(state).mode !== 'off' || !this.$('modal').classList.contains('hidden')) return;
    state.ui.hints = [...(state.ui.hints ?? []), 'auto-recycle'];
    this.openModal(`<h2>${img('icon_bag')} Sac plein</h2><p>Recycler automatiquement les objets Communs moins bons que les vôtres ?</p>
      <div class="options-row"><button class="btn btn-gold" data-action="auto-recycle-yes">Oui</button><button class="btn" data-action="close-modal">Plus tard</button></div>`);
  }

  // Marques (v9.1.0, une seule règle) : pastille rouge = à récupérer (core/claimables.js) ; point or = l'action
  // conseillée du moment (une seule) ; compteur +N sur Héros = objets neufs dans le sac ; « nouveau » = onglet ouvert.
  // v9.3.8 (4) : bandeau « Prochain déblocage » sous la scène, avec une barre qui se remplit.
  // v10.1 (P1 §2.1) : 10 premières minutes d'une partie neuve — un seul appel à l'action à la fois. La bulle de
  // tutoriel (ou une carte « Comment jouer » / de déblocage) passe avant tout ; carte de quête et bandeau « Prochain »
  // n'arrivent qu'à l'étape 3.
  calmStart(state = this.state) {
    if (!state || state.unlocks?.legacy || (state.playSeconds ?? 0) >= 600) return { early: false, busy: false };
    const busy = typeof document !== 'undefined' && [...document.querySelectorAll('#tuto-layer .tuto-finger:not([hidden]), #tuto-layer .tuto-bubble, .howto-card, .learn-card')]
      .some((e) => !e.hidden && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05); // seulement ce qui se voit
    // early : les 3 premières minutes (et avant l'étape 3), seule la scène et le Sceau parlent (carte de quête cachée).
    return { early: (state.records?.bestStage ?? state.maxStage ?? 1) < 3 || (state.playSeconds ?? 0) < 180, busy };
  }

  updateNextUnlock(state) {
    const el = this.$('next-unlock');
    if (!el) return;
    { const c = this.calmStart(state); if (c.early || c.busy) { el.classList.add('hidden'); return; } }
    // v9.8 (0.4) : suit la mini-quête en cours (consigne courte + barre), sinon le prochain palier d'étape.
    const q = currentQuest(state);
    let m = null;
    if (q) {
      const st = questSteps(state, q);
      const i = st.findIndex((x) => !x.done);
      m = { quest: q.id, text: `${q.label} (${Math.max(0, i) + 1}/3) : ${st[Math.max(0, i)].text}`, ratio: st.filter((x) => x.done).length / st.length, tab: QUEST_TAB_UI[q.id]?.[i] ?? null };
    } else {
      const n = nextMilestone(state);
      if (n) m = { text: `Prochain : ${n.label} à l'étape ${stageLabel(n.stage)}`, ratio: n.ratio };
    }
    // v10.41 (5) : la petite consigne se cache quand le gros bouton doré (le Sceau) dit déjà la même chose.
    if (m?.quest) { const seal = this.$('next-action'); const said = seal && !seal.classList.contains('hidden') ? (this.$('next-action-text')?.textContent ?? '') : ''; const step = m.text.split(' : ').slice(1).join(' : '); if (step && said.includes(step)) m = null; }
    el.classList.toggle('hidden', !m);
    if (!m) return;
    // v9.8 (G6) : mini-quête en parchemin, avec l'icône du système qu'elle ouvre.
    el.classList.toggle('parchment', Boolean(m.quest));
    const ico = m.quest ? icon(SUB_ICONS[QUEST_SYS[m.quest]] ?? 'icon_star') : '';
    if (el.dataset.ico !== ico) { el.dataset.ico = ico; el.style.setProperty('--qico', ico ? `url("${ico}")` : 'none'); }
    if (m.tab) { el.dataset.action = 'open-tab'; el.dataset.value = m.tab; el.style.cursor = 'pointer'; } else { delete el.dataset.action; el.style.cursor = ''; }
    const txt = m.text;
    if (this.lastHud.nextUnlock !== txt) { this.lastHud.nextUnlock = txt; this.$('next-unlock-text').textContent = txt; }
    this.$('next-unlock-fill').style.width = `${Math.round(m.ratio * 100)}%`;
    // v10.12 : sur téléphone, la consigne se pose juste sous la carte de l'étape (elle passait dessus quand la rangée
    // Roue / Coffre poussait la carte vers le bas).
    // v10.41 (5) : PC aussi : sous la carte de l'étape et le Chemin du héros (la carte cachait la consigne à 1366×768).
    if (typeof document !== 'undefined') {
      const sa = this.$('stage-area')?.getBoundingClientRect();
      const below = ['zone-card', 'hq-left'].map((id) => document.getElementById(id)?.getBoundingClientRect()).filter((b) => b?.height);
      if (sa && below.length) el.style.setProperty('top', `${Math.round(Math.max(...below.map((b) => b.bottom)) - sa.top + 6)}px`, 'important'); // v10.11.4 : sous la carte de l'étape et le Chemin du héros
    } else el.style.removeProperty('top');
  }

  dropChest(stage) {
    const host = this.$('stage-area');
    if (!host || typeof document === 'undefined') return;
    this.actions.stageChest?.(stage);
    host.querySelector('.stage-chest')?.remove();
    const el = document.createElement('button');
    el.className = 'stage-chest';
    el.type = 'button';
    el.setAttribute('aria-label', 'Ouvrir le coffre');
    el.innerHTML = img('icon_chest');
    const open = () => { if (el.dataset.open) return; el.dataset.open = '1'; el.classList.add('open'); this.actions.openStageChest?.(); setTimeout(() => el.remove(), 500); };
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); open(); });
    host.appendChild(el);
    setTimeout(open, 3000); // mode idle : ouverture automatique
  }

  // v9.3.8 (4) : grand moment fêté en plein écran, 2 s, une seule fois (mémorisé dans state.ui.hints).
  // v10.16 : file d'annonces (announce-queue.js) : portail d'arrivée, « DANGER » et « Moment fort » l'un après l'autre ;
  // un moment fort attend qu'aucune fenêtre (onglet, modale) ne soit ouverte.
  queueAnnounce(item) {
    (this.announcer ??= new AnnounceQueue()).push(item);
    this.pumpAnnounce();
    if (!this.announceTimer) this.announceTimer = setInterval(() => this.pumpAnnounce(), 150);
  }
  pumpAnnounce() {
    const q = this.announcer;
    if (!q) return;
    const modal = typeof document !== 'undefined' && document.getElementById('modal');
    const panelOpen = Boolean(this.tab) || Boolean(modal && !modal.classList.contains('hidden'));
    const cardOpen = typeof document !== 'undefined' && Boolean(document.querySelector('.learn-card, .howto-card, .res-bubble, .best-card, .tour, .road-bubble, .beh-card, #tuto-layer .tuto-bubble')); // v10.33 (B.6, B.1) : le moment fort attend toute carte d'info
    const { stop, start } = q.tick(Date.now(), { panelOpen, bossFight: Boolean(this.bossFight), cardOpen }); // v10.20 (7.1)
    if (stop?.cine) stopCinematic();
    if (stop?.box) stop.box.remove();
    if (start?.kind === 'danger') showBossWarning(start.plan);
    else if (start?.kind === 'moment') {
      if (start.cine) playCinematic({ ...start.cine, light: true, banner: true, duration: start.ms });
      else if (start.render) q.current.box = start.box = start.render();
    }
    if (!q.busy && !q.size) { clearInterval(this.announceTimer); this.announceTimer = null; }
  }
  // « Moment fort » (cinématique légère) mis en file.
  moment(cine) { this.queueAnnounce({ kind: 'moment', ms: cine.duration ?? MOMENT_MS, cine }); }

  celebrate(id, title, sub = '') {
    const st = this.state;
    if (!st?.ui || (st.ui.hints ?? []).includes(`cele-${id}`) || typeof document === 'undefined') return;
    st.ui.hints = [...(st.ui.hints ?? []), `cele-${id}`].slice(-150);
    if (navigator.webdriver) return; // vérifications automatiques : pas de rideau par-dessus le jeu
    this.queueAnnounce({ kind: 'moment', ms: 2100, banner: true, render: () => this.celebrateNow(title, sub) }); // v10.16 : par la file
  }
  celebrateNow(title, sub) {
    const el = document.createElement('div');
    el.className = 'celebrate';
    el.innerHTML = `<div class="cele-box"><b>${escapeHtml(title)}</b>${sub ? `<span>${escapeHtml(sub)}</span>` : ''}</div>`;
    el.addEventListener('click', () => el.remove());
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 1700);
    setTimeout(() => el.remove(), 2100);
    return el;
  }

  updateBadges(state) {
    const now = performance.now();
    if (now - (this.lastHud.badgeTime ?? 0) < 500) return;
    this.lastHud.badgeTime = now;
    this.claims = claimables(state);
    this.updateNextUnlock(state); // v9.3.8
    // v9.3.9 (3.7) : le tutoriel ne commence qu'à la fin du prologue (et du titre qui le suit).
    const cutscene = document.getElementById('prologue') || document.querySelector('#stage-area .cinematic');
    if (cutscene) document.getElementById('tuto-layer')?.remove();
    else try { updateTutorial(state, this.root, state.inventory.length >= BALANCE.loot.inventorySize, Boolean(this.tab), undefined, (this.sealAction?.id === 'claim' ? this.sealBase : this.sealAction) ?? this.hereAction ?? null); } catch { /* le tutoriel ne bloque jamais le jeu */ }
    // v9.1.3 : fenêtre « À récupérer » ouverte → mise à jour quand la liste change.
    const claimsKey = this.claims.map((c) => c.key).join() + state.inbox.length;
    if (this.claimsOpen && claimsKey !== this.claimsKey && !this.$('modal').classList.contains('hidden')) this.openClaims(state);
    this.claimsKey = claimsKey;
    const byTab = claimablesByTab(this.claims);
    if (byTab.contracts) { byTab.daybook = (byTab.daybook ?? 0) + byTab.contracts; delete byTab.contracts; } // v10.16 (B1) : Missions dans Objectifs
    this.tabBadges = byTab;
    this.offerAutoRecycle(state); // v9.3.4
    if (this.tabVisible.forge !== false && canForgeSomething(state)) this.tabBadges = { ...byTab, forge: 1 }; // v9.3.4 : de quoi forger
    if (this.tabVisible.tree !== false && suggestedTalent(state)) this.tabBadges = { ...this.tabBadges, tree: 1 }; // v9.3.9 : un talent à apprendre
    // v9.8 (E7) : des clés de donjon en réserve → pastille sur Aventure (le joueur ne savait pas qu'il pouvait y aller).
    if (this.tabVisible.dungeons !== false && (state.keys ?? 0) > 0 && !state.dungeon) { this.tabBadges = { ...this.tabBadges, dungeons: 1 }; byTab.dungeons = byTab.dungeons ?? 1; }
    // v9.8 (H1/J1) : Carnet du jour — Roue ou Chasse rapide prêtes.
    { const n = (wheelReady(state) ? 1 : 0) + (quickHuntReady(state) ? 1 : 0) + dormantResources(state, (id) => this.tabVisible?.[id] !== false).length; if (n && this.tabVisible.daybook !== false) { byTab.daybook = n; this.tabBadges = { ...this.tabBadges, daybook: n }; } }
    { const n = bastionBadge(state); if (n) { byTab.camp = n; this.tabBadges = { ...this.tabBadges, camp: n }; } } // v10.3 : commande prête, stock plein
    const current = computeHeroStats(state);
    // v10.1 : consignes mises de côté (revenues 3 fois sans être faites) pendant 10 min.
    const nowMs = Date.now();
    const aside = new Set(Object.entries(this.sealAside ?? {}).filter(([, t]) => t > nowMs).map(([id]) => id));
    const nctx = { claims: firstWaveDone(state) ? this.claims : [], visible: this.tabVisible, fusionReady: this.tabBadges.forge === 1, aside, tab: this.tab, learned: state.unlocks && !state.unlocks.legacy ? (state.ui.learned ?? []) : null };
    this.nctx = nctx;
    this.next = nextAction(state, nctx);
    this.hereAction = nctx.here ?? null; // v10.13 (9) : conseil dont l'écran est déjà ouvert (le doigt du tutoriel s'y règle)
    this.wantLearn = nctx.wantLearn ?? null; // v10.2 (4.1) : la carte de cette notion passe en premier // v9.3.5
    for (const menu of MENUS) {
      const red = menu.tabs.some((t) => byTab[t] && this.tabVisible[t] !== false);
      const el = this.$(menu.id === 'shop' ? 'badge-shop-tab' : `badge-${menu.id}`);
      if (el) {
        // v9.8 (J1/J2) : le chiffre dit combien de choses attendent (plus un simple point).
        const n = menu.tabs.reduce((t, x) => t + (this.tabVisible[x] !== false ? byTab[x] ?? 0 : 0), 0);
        // v9.9 (K6) : une seule pastille rouge (là où mène le Sceau d'action) ; ailleurs, une petite étoile dorée.
        const sealTab = this.sealAction?.tab ?? (this.sealAction?.id === 'claim' ? null : undefined);
        const main = sealTab ? menu.tabs.includes(sealTab) : this.sealAction?.id === 'claim' && menu.id === 'goals';
        el.classList.toggle('hidden', !red);
        el.classList.toggle('count', n > 0 && main);
        el.classList.toggle('star', red && !main);
        el.textContent = n > 0 && main ? badgeText(n) : ''; // v10.16 (B2) : « 9+ » au plus
        el.setAttribute('aria-label', red ? `${n} à récupérer` : '');
      }
    }
    // v10.16 (B2) : la pastille du ☰ ne compte que ce qui est vraiment à récupérer (récompenses non bloquées), « 9+ » au plus.
    const drawerN = this.claims.filter((c) => !c.blocked).length;
    const dEl = this.$('badge-drawer');
    if (dEl) { dEl.classList.toggle('hidden', !drawerN); dEl.classList.add('count'); putText(dEl, badgeText(drawerN)); dEl.setAttribute('aria-label', drawerN ? `${drawerN} à récupérer` : ''); }
    // v9.2.9 : bouton Boutique de la barre du haut : pastille si une offre gratuite ou quotidienne attend.
    this.$('badge-shop')?.classList.toggle('hidden', !shopFreeAvailable(state));
    // Objets neufs : trouvés depuis la dernière ouverture d'Équipement (et encore dans le sac).
    if (this.seenItemsUntil === null) this.seenItemsUntil = state.nextItemId;
    const fresh = newItemsInBag(state, this.seenItemsUntil);
    const count = this.$('count-hero');
    if (count) {
      count.classList.toggle('hidden', !fresh || this.tab === 'inventory');
      putText(count, this.phone ? (fresh > 99 ? '99+' : String(fresh)) : `${fresh > 99 ? '99+' : fresh} ${fresh > 1 ? 'objets' : 'objet'}`); // v10.11.4 : téléphone, le chiffre seul (la légende passait sur l'icône Héros) // v9.3.5 : chiffre avec sa légende
      putTitle(count, `${fresh} objet${fresh > 1 ? 's' : ''} neuf${fresh > 1 ? 's' : ''} dans le sac`);
      count.setAttribute('aria-label', `${fresh} objet${fresh > 1 ? 's' : ''} neuf${fresh > 1 ? 's' : ''}`);
    }
    // v10.9 (7 ter) : pastille verte « ▲ » quand un objet meilleur attend dans le sac (le joueur équipe lui-même).
    const better = this.$('better-hero');
    if (better) { const k = (this._betterAt ?? 0) < performance.now() - 2000 ? (this._better = betterItems(state).length, this._betterAt = performance.now(), this._better) : this._better; better.classList.toggle('hidden', !k); }
    // v10.17 (E) : points de compétence à dépenser : pastille « ✦ 152 » sur le bouton Héros du bas.
    const ptsEl = this.$('pts-hero');
    if (ptsEl) {
      const p = this.tabVisible.skills !== false && this.tab !== 'skills' ? skillPointsAvailable(state) : 0;
      ptsEl.classList.toggle('hidden', p <= 0);
      putText(ptsEl, p > 0 ? `✦ ${p > 999 ? '999+' : p}` : '');
      const pt = p > 0 ? `${p} point${p > 1 ? 's' : ''} de compétence à dépenser` : '';
      putTitle(ptsEl, pt); ptsEl.setAttribute('aria-label', pt);
    }
    if (this.tab) this.renderSubtabs();
  }

  // Bouton « Prochaine action » sous le combat : un seul conseil, cliquable (bon onglet, bonne vue, ou action).
  // v9.9 (K2) : Sceau d'action — un seul gros bouton au bas de la scène, même liste de priorités que la carte
  // « Prochaine étape » : mini-quête, récompense, objet meilleur, amélioration, contenu du jour, mur (Renaître).
  // Couleur selon l'action ; disparaît quand rien d'utile n'est à faire ; doigt animé les 30 premières minutes.
  // v10.13 (9) : le conseil du Sceau pour un candidat donné (mini-quête, mentor) — une seule fonction, lue par le Sceau comme par le doigt.
  resolveSeal(n, st) {
    const q = st && currentQuest(st);
    // v10.33.0 (D.4) : une récompense qui attend depuis plus d'une minute garde le Sceau sur « Récupérer » (rien ne passe devant).
    const waitingN = (this.nctx?.claims ?? []).filter((c) => !c.blocked).length;
    if (waitingN) this.claimSince ??= Date.now(); else this.claimSince = null;
    const longWait = waitingN > 0 && n?.id === 'claim' && Date.now() - this.claimSince > 60000;
    // v10.1 (P1) : une consigne de quête mise de côté (revenue 3 fois) ne repasse pas devant pendant 10 minutes.
    if (q && !longWait && !((this.sealAside?.quest ?? 0) > Date.now())) {
      // v9.10 (4) : une mini-quête en cours passe avant « Tout récupérer » ; « Équipe un objet » équipe d'un appui.
      const steps = questSteps(st, q);
      const i = steps.findIndex((x) => !x.done);
      // Une étape sans écran à ouvrir (« Bats 10 monstres ») laisse la place à l'action suivante : la carte la montre déjà.
      if (i >= 0 && QUEST_TAB_UI[q.id]?.[i]) {
        const n0 = n;
        n = { id: 'quest', text: steps[i].text, tab: QUEST_TAB_UI[q.id][i] };
        if (q.id === 'equipment' && QUEST_TAB_UI[q.id][i] === 'inventory' && st.inventory?.some((it) => isUpgrade(st, it))) n = { id: 'quest', text: 'Héros › Équiper le nouvel objet', action: 'equip-best' };
        // v9.11 (5) : « Renforce ton arme » ouvre directement la fenêtre de l'arme portée (Renforcer visible).
        if (q.id === 'forge' && i === 1 && st.equipment?.weapon) n = { id: 'quest', text: 'Héros › Renforcer ton arme', tab: 'inventory', view: { selectedItemId: st.equipment.weapon.id, sheetOpen: 'item', gearWho: 'hero', eqTab: 'gear', eqChange: false, eqQuick: null }, ring: ['[data-action="upgrade-item"]', 'Touche Renforcer'] };
        // v10.1 (P1) : « Lance une compétence à la main » : le Sceau la lance lui-même (le joueur voit le geste).
        if (q.id === 'skills' && i === 2) n = { id: 'quest', text: 'Lance une compétence à la main', action: 'cast-first' };
        // v10.1 (P1) : l'écran de la quête est déjà ouvert → le Sceau propose l'action utile suivante (amélioration…).
        // v10.13 (9) : …sauf si cette autre action ferait quitter l'écran de la quête (le Sceau envoyait Compétences ↔ Équipement
        // en boucle) : elle attend que la quête soit faite, ou qu'elle puisse se faire ici (acheter, répartir…).
        if (n.tab === this.tab && !n.action && !n.view && n0 && !leavesScreen(n0, this.tab)) n = n0;
      }
    }
    // v9.9 (K2/K4) : plus de progrès depuis 10 minutes → la première carte du Conseil du mentor.
    const stalled = st && ((st.playSeconds ?? 0) - (st.recordAt ?? st.playSeconds ?? 0) > 600 || (st.playSeconds ?? 0) - (st.ui?.wallAt ?? -1e9) < 1800);
    if (stalled && n && !longWait && ['goal', 'advance', 'claim', 'rebirth'].includes(n.id)) {
      const t = sealMentorTip(st, (st.ui.mentorSummon ??= {})); // v10.19 (6.2) : « compagnon de Feu » au plus une fois / 10 min, 2 fois sans effet au plus
      if (t) n = { id: 'mentor', text: t.text, tab: t.tab, view: t.view, point: t.point };
    }
    return n;
  }

  // Bouton « Prochaine action » (suite) : voir le commentaire plus haut.
  updateNextAction() {
    const btn = this.$('next-action');
    if (!btn) return;
    const st = this.state;
    let n = this.resolveSeal(this.next, st);
    // v10.13 (9) : derrière « Tout récupérer » (un appui, sur place), le conseil de fond que le doigt du tutoriel doit suivre.
    // v10.48 (audit v10.47, n° 10) : le conseil de fond n'est recalculé que quand le conseil change (toutes les 500 ms au plus,
    // dans updateBadges). Avant : nextAction() à chaque image tant que « Tout récupérer » était proposé (≈ 10 % du processeur en combat).
    if (n?.id === 'claim' && this.nctx) {
      const tb = performance.now();
      if (this.sealBaseFor?.id !== this.next?.id || this.sealBaseFor?.text !== this.next?.text || tb - (this.sealBaseAt ?? 0) >= 2000) {
        this.sealBaseFor = this.next; this.sealBaseAt = tb; this.sealBaseRaw = nextAction(st, { ...this.nctx, claims: [], here: undefined });
      }
      this.sealBase = this.resolveSeal(this.sealBaseRaw, st);
    } else this.sealBase = null;
    // v10.13 (9) : de l'or attend (une amélioration abordable) et le même conseil reste affiché sans être suivi depuis 40 s :
    // il laisse la place 60 s, « Améliore tes Dégâts » reprend la main (jamais 60 s sans conseil utile).
    if (n && st) {
      const waits = this.tabVisible?.upgrades !== false && (() => { const u = bestOpenUpgrade(st); return Boolean(u) && u.cost <= st.gold; })();
      const same = this.sealStale?.key === n.id ? this.sealStale : (this.sealStale = { key: n.id, since: Date.now() });
      if (waits && n.id !== 'upgrade' && !['claim', 'goal', 'advance', 'retry', 'mode-dungeon', 'mode-tower', 'mode-world', 'mode-challenge'].includes(n.id) && Date.now() - same.since > 40000
        && !this.calmStart(st).busy) {
        (this.sealAside ??= {})[n.id] = Date.now() + 60000; this.sealStale = null; this.lastHud.badgeTime = 0;
      }
    } else this.sealStale = null;
    this.sealAction = n;
    const useless = !n || ['advance', 'mode-dungeon', 'mode-tower', 'mode-world', 'mode-challenge'].includes(n.id) || (n.id === 'quest' && n.action === 'none')
      || this.calmStart(st).busy; // v10.1 : le Sceau reste caché tant qu'une bulle de tutoriel est ouverte
    btn.classList.toggle('hidden', useless);
    this.sealWhy = { n: n?.id, useless, busy: this.calmStart(st).busy }; // diagnostic (tests)
    // v10.43 : la colonne sous le sol n'est rangée que si quelque chose a changé (Sceau, texte, disposition, taille de la
    // fenêtre), sinon 4 fois par seconde au plus. Avant : à chaque image, avec une mise en page forcée (clientHeight après
    // des écritures de style) : 6 % du processeur en combat sur téléphone, davantage avec un menu ouvert.
    { const lk = `${useless}|${n?.id}|${n?.text}|${this.root?.className}|${viewSize.w}x${viewSize.h}`, tl = performance.now();
      // v10.48 (audit v10.47, n° 10) : sans changement, une fois par seconde (avant 4) : chaque passage force une mise en page
      // (clientHeight) qui coûtait encore ≈ 8 % du processeur en combat sur téléphone lent (×4).
      if (lk !== this.colKey || tl - (this.colAt ?? 0) >= 1000) { this.colKey = lk; this.colAt = tl; this.layoutColumn(); } }
    if (useless) { this.sealIgnored(null); return; }
    // v9.11 (3) : une proposition = une sorte d'action (« Tout récupérer (4) » puis « (5) » : la même) ; le texte se met
    // à jour sans compter de nouveau.
    const key = n.id;
    if (this.lastHud.nextText !== n.text) { this.lastHud.nextText = n.text; this.setText('next-action-text', n.text); }
    // v10.1 (P1 §2.2) : une ligne « pourquoi » sous chaque consigne.
    const why = n.why ?? (n.id === 'quest' ? 'Termine-la : une nouvelle fonction s\'ouvre' : '');
    if (this.lastHud.nextWhy !== why) { this.lastHud.nextWhy = why; this.setText('next-action-why', why); }
    if (this.lastHud.next !== key) {
      this.sealIgnored(key);
      if (key === 'bastion') this.actions.bastion?.('shown'); // v10.3 : dit une seule fois par retour
      this.lastHud.next = key;
      this.sealShownAt = performance.now();
      btn.dataset.kind = n.id;
      const tone = n.id === 'claim' || n.id === 'quest' ? 'gold' : ['upgrade', 'equip', 'skills', 'place', 'team', 'level', 'lootbag'].includes(n.id) ? 'green'
        : ['goal', 'retry', 'seal'].includes(n.id) ? 'red' : ['rebirth', 'mentor'].includes(n.id) ? 'violet' : 'blue';
      btn.className = btn.className.replace(/\bna-(gold|green|red|violet|blue)\b/g, '').trim();
      btn.classList.add(`na-${tone}`);
      const counts = (st.ui.sealCount ??= {});
      const session = (this.sealSession ??= new Set());
      if (!session.has(n.id)) { session.add(n.id); counts[n.id] = (counts[n.id] ?? 0) + 1; }
    }
    // v10.0 (2) : le doigt sert seulement à guider — une mini-quête ou un tutoriel, un écran jamais ouvert (première
    // compétence, première Forge, premier compagnon à placer…), ou les 30 premières minutes. Jamais sur Récupérer,
    // le butin, le niveau, un conseil ou « Réessayer » (la couleur et le chiffre suffisent). Suivi ou ignoré 2 fois :
    // il ne revient plus pour cette sorte d'action (state.ui.fingerDone, gardé dans la sauvegarde).
    const tabOf = n.tab ?? SEAL_TAB[n.id] ?? null;
    const seen = st.ui.seenTabs ?? [];
    const done = (st.ui.fingerDone ??= []).includes(n.id);
    const guide = n.id === 'quest' || (tabOf && !seen.includes(tabOf)) || (st.playSeconds ?? 0) < 1800;
    const finger = !NO_FINGER.has(n.id) && !n.content && !done && guide && !this.calm;
    btn.querySelector('.na-finger')?.classList.toggle('hidden', !finger);
    this.fingerOn = finger ? n.id : null;
    this.$('next-later')?.remove(); // v10.0 (2) : « Plus tard » retiré (il était caché sous le Sceau)
    // v9.11 (3) : version réduite = une icône et 1 ou 2 mots, jamais une flèche seule.
    const mini = (st.ui.sealMiniUntil ?? 0) > (st.playSeconds ?? 0) && n.id !== 'quest';
    btn.classList.toggle('na-mini', mini);
    { const sh = sealShort(n); if (btn.dataset.short !== sh) btn.dataset.short = sh; } // v10.48 (n° 10) : écrit seulement s'il change
    this.fitSeal(btn, n); // v10.33 (B.4)
  }

  // v10.33 (B.4) : le conseil du gros bouton n'est jamais coupé : 2 lignes au plus ; si le texte ne tient pas, le bouton garde
  // un mot court (« Conseil ») et le texte entier passe dans l'infobulle / le « ? » (title, aria-label).
  fitSeal(btn, n) {
    const t = this.$('next-action-text');
    if (!t || btn.classList.contains('hidden') || this.root?.classList.contains('page-ui')) return; // v10.43 : Sceau caché sous une page : rien à mesurer
    const now = performance.now();
    // v10.34.0 : la largeur du bouton n'est lue qu'après le délai de 400 ms (avant : à chaque image → mise en page forcée).
    if (now - (this.sealFit?.at ?? 0) < 400) return;
    // v10.48 (audit v10.47, n° 10) : même texte, même fenêtre, même disposition : la largeur n'est relue que toutes les 3 s
    // (chaque lecture force une mise en page : ≈ 3 % du processeur en combat sur téléphone lent).
    const cheap = `${n.text}|${viewSize.w}x${viewSize.h}|${this.root?.className}`;
    if (this.sealFit?.cheap === cheap && now - (this.sealFit.read ?? 0) < 3000) return;
    const key = `${n.text}|${btn.clientWidth}`;
    if (this.sealFit?.key === key) { this.sealFit.at = now; this.sealFit.read = now; this.sealFit.cheap = cheap; return; }
    this.sealFit = { key, at: now, read: now, cheap };
    const put = (x) => { if (t.textContent !== x) t.textContent = x; };
    put(n.text);
    const over = () => t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1;
    if (over() && !sealShort(n).startsWith('›')) { put(sealShort(n).replace(/^\S+\s/, '')); btn.title = n.text; btn.setAttribute('aria-label', n.text); } else { btn.removeAttribute('title'); btn.removeAttribute('aria-label'); }
  }

  // Un Sceau qui change sans avoir été touché compte comme ignoré ; 3 fois → réduit 1 heure.
  sealIgnored(nextKey) {
    const st = this.state;
    if (!st || this.lastHud.next === nextKey) return;
    { const prevId = this.lastHud.next;
      // v10.1 (P1) : une consigne n'apparaît pas plus de 3 fois en 10 minutes, même suivie : la 4ᵉ fois, elle s'efface 10 min.
      // Seules les consignes qui ne font rien d'elles-mêmes (ouvrir un écran, « Affronter ») comptent : une amélioration,
      // un équipement ou une récompense qui reviennent sont des actions nouvelles.
      if (nextKey != null && (!this.next?.action || nextKey === 'lootbag' || (nextKey === 'quest' && !this.sealAction?.action)) && !['claim', 'advance'].includes(nextKey)) {
        const now = Date.now(), shows = (this.sealShows ??= {});
        shows[nextKey] = [...(shows[nextKey] ?? []).filter((t) => now - t < 600000), now];
      }
      // La 3ᵉ apparition est la dernière : quand elle s'en va, la consigne est mise de côté 10 minutes.
      if (prevId != null && (this.sealShows?.[prevId]?.length ?? 0) >= 3 && !['claim', 'advance', 'upgrade', 'equip', 'level', 'skills'].includes(prevId)) { (this.sealAside ??= {})[prevId] = Date.now() + 600000; this.sealShows[prevId] = []; }
    }
    if (this.lastHud.next == null) return;
    // v9.11 (3) : touché, ou action faite ailleurs (le joueur a agi pendant que le Sceau la proposait) = suivi.
    const prevId = this.lastHud.next;
    const fd = (st.ui.fingerDone ??= []);
    if (this.sealClicked || (this.userAt ?? 0) > (this.sealShownAt ?? 0)) {
      this.sealClicked = false; st.ui.sealIgnores = 0;
      if (this.sealRepeat) this.sealRepeat[prevId] = 0;
      if (this.fingerOn === prevId && !fd.includes(prevId)) fd.push(prevId); // doigt suivi : il ne revient plus
      return;
    }
    if (this.fingerOn === prevId) { const ig = (this.fingerIgnores ??= {}); ig[prevId] = (ig[prevId] ?? 0) + 1; if (ig[prevId] >= 2 && !fd.includes(prevId)) fd.push(prevId); }
    // v10.1 : une consigne revenue 3 fois sans être faite est mise de côté 10 min (la suivante est proposée).
    // (un Sceau resté moins de 8 s à l'écran n'a pas été « ignoré » : il a juste laissé la place)
    const rep = (this.sealRepeat ??= {});
    if (performance.now() - (this.sealShownAt ?? 0) >= 8000) rep[prevId] = (rep[prevId] ?? 0) + 1;
    if (rep[prevId] >= 3 && !['claim', 'goal', 'advance', 'quest'].includes(prevId)) { (this.sealAside ??= {})[prevId] = Date.now() + 600000; rep[prevId] = 0; }
    if (performance.now() - (this.sealShownAt ?? 0) < 20000) return; // trop bref pour compter
    st.ui.sealIgnores = (st.ui.sealIgnores ?? 0) + 1;
    if (st.ui.sealIgnores >= 3) { st.ui.sealIgnores = 0; st.ui.sealMiniUntil = (st.playSeconds ?? 0) + 3600; }
    if (nextKey == null) this.lastHud.next = null;
  }

  // v10.0 (1) : colonne sous le sol — bandeau de vague, barre de compétences, Sceau — empilés dans cet ordre (8 px
  // d'écart), jamais les uns sur les autres ni sur la barre d'onglets. Hauteur trop juste : compétences et Sceau sur
  // la même ligne (compétences à gauche) ; toujours trop juste : la scène rétrécit (sol plus haut).
  layoutColumn() {
    const area = this.$('stage-area'), play = this.$('play');
    if (!area || !play || typeof getComputedStyle === 'undefined') return;
    // v10.32 : une page couvre le combat (téléphone) : rien à ranger sous le sol. Avant : relu à chaque image (clientHeight,
    // getComputedStyle) → mise en page forcée à chaque image, la 1re cause des saccades dans les menus du téléphone.
    // v10.43 : idem sur PC (la page cache aussi la console et le Sceau : #stage-area > :not(#scene) invisible).
    if (this.root?.classList.contains('page-ui')) { this.columnDirty = true; return; }
    this.columnDirty = false;
    placeBoostGroup(this); // v10.13.1 : téléphone seulement (« Boosts » dans la console)
    const bar = this.$('skill-bar'), seal = this.$('next-action'), hud = this.$('hud'), boost = this.$('boost-group');
    const later = this.$('next-later');
    const shown = (el) => el && !el.classList.contains('hidden') && el.offsetParent !== null;
    const reset = (el) => { if (el) { el.style.top = ''; el.style.bottom = ''; el.style.left = ''; el.style.transform = ''; } };
    [bar, seal, boost].forEach(reset);
    // v10.1 (P5) : scène courte (< 300 px) → la carte de quête devient une icône (le texte au survol / appui).
    play.classList.toggle('quest-mini', area.clientHeight < 300);
    hud?.classList.remove('seal-over');
    play.classList.remove('col-row');
    if (this.layout === 'strip') { play.classList.remove('band109'); return; }
    const ground = parseFloat(getComputedStyle(play).getPropertyValue('--ground-px')) || 0;
    // v10.13 (8.4) : console du bas (combat-console.js). Les éléments sont rangés par le CSS : on ne place plus rien à la
    // main ; on règle seulement la hauteur du sol pour que la console tienne juste dessous (ni chevauchement, ni mur vide).
    const cc = this.console;
    if (cc?.isConnected) {
      // Scène étroite sur PC (panneau ouvert à côté, moins de 820 px) : même mise en page compacte que le téléphone (classe hud-narrow).
      // v10.48 (audit v10.47, n° 11) : fenêtre PC basse (moins de 700 px de haut, 1024×600…) : même logique compacte (cartes du haut
      // réduites, console plus basse) ; la scène gardait à peine 60 px entre les cartes et la console. 1366×768 et plus : rien ne change.
      const narrow = !this.root.classList.contains('m-phone') && (area.clientWidth < 820 || window.innerHeight < 700);
      if (narrow !== this.root.classList.contains('hud-narrow')) { this.root.classList.toggle('hud-narrow', narrow); this.hudQuests?.update(this.state, true); }
      const phoneMode = (area.clientWidth < 560 && area.clientHeight > area.clientWidth) || narrow;
      play.classList.toggle('phone-band', phoneMode); play.classList.toggle('band109', !phoneMode);
      for (const el of [this.$('env-chip'), this.$('scene-bottom'), this.$('loot-bag'), hud]) {
        if (el && (el.style.top || el.style.left || el.style.width)) for (const k of ['top', 'left', 'right', 'bottom', 'width', 'height', 'transform', 'maxWidth']) el.style[k] = '';
      }
      const A0 = area.getBoundingClientRect();
      const kz = A0.width / Math.max(1, area.clientWidth);
      let H0 = area.clientHeight;
      const tb = this.$('tabs');
      if (tb?.offsetParent) { const t = (tb.getBoundingClientRect().top - A0.top) / kz; if (t > 0 && t < H0) H0 = t; }
      // v10.47 : téléphone, 14 px au-dessus de la barre d'onglets : le compteur « ✦ n » posé au-dessus de l'onglet Héros ne touche plus la console.
      const bottomPad = this.root.classList.contains('m-phone') ? 14 : 8;
      cc.style.bottom = `${Math.round(area.clientHeight - H0 + bottomPad)}px`;
      const r0 = this.renderer;
      if (r0 && this.resizeScene && !r0.liftShrinking && area.clientHeight > 0 && ground && cc.offsetHeight > 0) { // console cachée (page plein écran) : le sol ne bouge pas
        const depth = Math.max(0, ground - (r0.groundY ?? 0) * (r0.scale ?? 1));
        const top = H0 - bottomPad - cc.offsetHeight; // haut de la console (px CSS de la scène)
        const cap = Math.max(0.5, Math.min(0.9, (top + 6 - depth) / area.clientHeight));
        const cur = r0.liftCap ?? 1;
        if (Math.abs(cap - cur) > 0.01) { r0.liftCap = cap; r0.liftShrinking = true; this.resizeScene(); setTimeout(() => { r0.liftShrinking = false; this.layoutColumn(); }, 0); }
      }
      return;
    }
    const place0 = (el, top) => { el.style.top = `${Math.round(top)}px`; el.style.bottom = 'auto'; el.style.left = '50%'; el.style.transform = 'translateX(-50%)'; };
    // Limite basse : le bas de la scène, ou le haut de la barre d'onglets si elle passe par-dessus.
    const aTop = area.getBoundingClientRect().top;
    let H = area.clientHeight;
    for (const id of ['tabs', 'hud']) {
      const el = this.$(id);
      if (!el || !el.offsetParent || (id === 'hud' && play.classList.contains('wide-scene'))) continue;
      const t = el.getBoundingClientRect().top - aTop;
      if (t > ground && t < H) H = t;
    }
    if (!ground || !H) return;
    // v10.8 (7) / 10.7 (6 ter) : téléphone vertical — bande du bas en grille fixe : les puces d'état sur une ligne, puis
    // sorts, Ultime et Boosts en cases de même taille côte à côte, le coffre à droite, « Tout récupérer » dessous.
    if (area.clientWidth < 560 && area.clientHeight > area.clientWidth) {
      const bottom = this.$('scene-bottom');
      const set = (el, top, left, extra = {}) => { if (!el) return; el.style.top = `${Math.round(top)}px`; el.style.bottom = 'auto'; el.style.left = `${Math.round(left)}px`; el.style.transform = 'none'; Object.assign(el.style, extra); };
      play.classList.add('phone-band'); play.classList.remove('band109');
      if (bottom) set(bottom, ground + 6, 8, { right: 'auto' });
      const row = ground + 34;
      let x = 8;
      if (shown(bar)) { set(bar, row, x); x += bar.offsetWidth + 8; }
      if (shown(boost)) { set(boost, row, x, { right: 'auto', width: 'auto' }); }
      if (shown(seal)) set(seal, row + 70, 8, { maxWidth: `${Math.max(160, area.clientWidth - 8 - 112)}px` });
      { const chest = this.$('loot-bag'); if (chest) set(chest, row + 70 + (shown(seal) ? (seal.offsetHeight - 64) / 2 : 0), area.clientWidth - 8 - 76, { right: 'auto', width: '76px', height: '64px' }); } // v10.9 : coffre toujours visible
      if (later && shown(seal)) { const b = seal.getBoundingClientRect(), a = area.getBoundingClientRect(); later.style.top = `${b.top - a.top + (b.height - later.offsetHeight) / 2}px`; later.style.left = `${b.right - a.left + 8}px`; }
      return;
    }
    play.classList.remove('phone-band');
    // v10.9 (partie 4) : une place fixe pour chaque chose, la même dans toutes les tailles de fenêtre.
    // Sous la barre de vague : les puces d'état (effet du monde, PV) sur une ligne, puis une grille de 3 colonnes :
    // sorts | Sceau | coffre de butin (toujours visible). Les boosts restent dans la bande d'en-tête (CSS layout109.css).
    play.classList.add('band109');
    const A = area.getBoundingClientRect();
    if (play.classList.contains('wide-scene') && shown(hud)) hud.style.top = `${ground + 8}px`;
    const k = A.width / Math.max(1, area.clientWidth); // zoom de l'interface (rects à l'écran / px CSS)
    const hudBottom = shown(hud) ? (hud.getBoundingClientRect().bottom - A.top) / k : ground;
    const env = this.$('env-chip'), bottom = this.$('scene-bottom'), chest = this.$('loot-bag');
    const pin = (el, top, left, extra = {}) => { if (!el) return; Object.assign(el.style, { top: `${Math.round(top)}px`, bottom: 'auto', left: `${Math.round(left)}px`, right: 'auto', transform: 'none' }, extra); };
    let y = hudBottom + 6;
    let x = 8;
    if (shown(env)) { pin(env, y, x); x += env.offsetWidth + 8; }
    if (bottom) pin(bottom, y, x, { width: 'auto' });
    y += 28;
    const rowH = 64;
    const chestW = 76;
    // v10.11 (4) : grand écran — la rangée d'actions est centrée, 1200 px au plus (plus d'élément isolé contre un bord).
    const rowW = Math.min(area.clientWidth - 16, 1200);
    const x0 = Math.round((area.clientWidth - rowW) / 2);
    if (x0 > 8) { if (shown(env)) env.style.left = `${x0}px`; if (bottom) bottom.style.left = `${x0 + (shown(env) ? env.offsetWidth + 8 : 0)}px`; }
    if (shown(bar)) { this.barH = bar.offsetHeight; pin(bar, y + (rowH - bar.offsetHeight) / 2, x0); }
    const left = x0 + Math.max(shown(bar) ? bar.offsetWidth : 0, this.barH ? 52 : 0) + 12;
    const right = x0 + rowW - chestW - 12;
    if (shown(seal)) pin(seal, y + (rowH - seal.offsetHeight) / 2, left, { maxWidth: `${Math.max(160, right - left)}px` });
    if (chest) pin(chest, y + (rowH - 64) / 2, x0 + rowW - chestW, { width: `${chestW}px`, height: '64px' });
    if (later && shown(seal)) { const b = seal.getBoundingClientRect(); later.style.top = `${(b.top - A.top) / k + (b.height / k - later.offsetHeight) / 2}px`; later.style.left = `${(b.right - A.left) / k + 8}px`; }
    // v10.11 (4) : le sol se place pour que la bande du bas (barre de vague, puces, rangée d'actions) tienne juste en
    // dessous — ni chevauchement, ni grand mur vide. Le réglage peut monter comme descendre (plus de plafond figé).
    const r = this.renderer;
    if (r && this.resizeScene && !r.liftShrinking && area.clientHeight > 0) {
      const hudH = shown(hud) && !play.classList.contains('wide-scene') ? hud.offsetHeight + 8 : (shown(hud) ? hud.offsetHeight + 8 : 0);
      const need = hudH + 6 + 28 + rowH + 22;
      const cap = Math.max(0.55, Math.min(0.86, (H - need) / area.clientHeight));
      const cur = r.liftCap ?? 1;
      if (Math.abs(cap - cur) > 0.01) { r.liftCap = cap; r.liftShrinking = true; this.resizeScene(); setTimeout(() => { r.liftShrinking = false; this.layoutColumn(); }, 0); }
    }
  }

  // v10.1 (P1 §2.8) : grande carte d'un compagnon obtenu.
  summonCard(id) {
    const c = companionById(id);
    if (!c || !this.state) return;
    const role = ROLES[COMPANION_ROLES[id]];
    const placed = this.state.companions.equipped.includes(id);
    this.openModal(`<div class="summon-card r-${c.rarity}"><div class="sc-art">${hdArt(c, 'sc-hd') || img(c.sprite ?? c.id)}</div>
      <h2 id="modal-title" class="rarity-text">${escapeHtml(c.name)}</h2>
      ${role ? `<p class="sc-role" style="color:${role.color}"><b>${escapeHtml(role.label)}</b> — ${escapeHtml(role.does)}</p><p class="muted">${escapeHtml(role.good)}</p>` : ''}
      <div class="detail-actions">${placed ? '<span class="good">Déjà dans l\'équipe</span>' : `<button class="btn btn-gold" data-action="summon-place" data-value="${id}">Placer dans l'équipe</button>`}<button class="btn" data-action="close-modal">Plus tard</button></div></div>`);
  }

  // v10.1 (P1 §2.3) : carte de glossaire — ressource (image, à quoi ça sert, où en gagner, « Y aller ») ou mot.
  glossCard(key, word = null) {
    if (word) {
      this.openModal(`<div class="gloss-card"><h2 id="modal-title">${escapeHtml(word)}</h2><p>${escapeHtml(GLOSSARY[word])}</p>
        <div class="detail-actions"><button class="btn btn-gold" data-action="close-modal">Compris</button></div></div>`);
      return;
    }
    const r = RESOURCES[key];
    const pic = r.shop ? `<img class="px" src="assets/ui/shop/${r.icon}.png" alt="">` : img(r.icon);
    const have = key === 'tickets' ? this.state?.wallet?.ticketLimited ?? 0 : key === 'gold' || key === 'gems' || key === 'keys' || key === 'fragments' ? this.state?.[key] ?? 0 : this.state?.materials?.[key] ?? 0;
    const open = this.tabVisible?.[r.tab] !== false;
    this.openModal(`<div class="gloss-card"><div class="gloss-head">${pic}<div><h2 id="modal-title">${escapeHtml(r.name)}</h2><span class="muted">Tu en as <b class="num">${formatNumber(have)}</b></span></div></div>
      <p><b>À quoi ça sert :</b> ${escapeHtml(r.use)}</p><p><b>Où en gagner :</b> ${escapeHtml(r.where)}</p>
      ${key === 'gold' || key === 'gems' ? '<p class="muted small">Les grands nombres sont abrégés : K = mille, M = million, B = milliard, T = mille milliards, puis Qa, Qi…</p>' : ''}
      <div class="detail-actions">${open ? `<button class="btn btn-gold" data-action="open-tab" data-value="${r.tab}"${r.view ? ` data-view="${escapeHtml(JSON.stringify(r.view))}"` : ''}>Y aller</button>` : ''}<button class="btn" data-action="close-modal">Fermer</button></div></div>`);
  }

  // v10.1 (P1 §2.2) : quand le Sceau ouvre un écran, le bouton à toucher est entouré d'un anneau lumineux, avec une
  // bulle d'une ligne ; l'anneau reste jusqu'à l'action ou la fermeture de l'écran.
  setRing(n) {
    const R = n.ring ?? RING_OF[n.id] ?? (n.id === 'quest' ? RING_TAB[n.tab] : null) ?? RING_TAB[n.tab]; // v10.3 (8) : n.ring = bouton précis d'une quête
    this.ring = R ? { tab: n.tab, sel: R[0], text: R[1], until: Date.now() + 15000 } : null; // v10.1 : 15 s au plus
    setTimeout(() => this.applyRing(), 50);
    clearTimeout(this.ringTimer); this.ringTimer = setTimeout(() => this.applyRing(), 15100); // l'anneau s'éteint seul
  }

  applyRing() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.ring-target').forEach((e) => e.classList.remove('ring-target'));
    let tip = document.getElementById('ring-tip');
    const r = this.ring;
    if (!r || this.tab !== r.tab || Date.now() > (r.until ?? Infinity)) { this.ring = null; tip?.remove(); return; }
    const el = [...this.root.querySelectorAll(r.sel)].find((e) => e.offsetParent !== null && !e.disabled);
    if (!el) { tip?.remove(); return; }
    el.classList.add('ring-target');
    if (!tip) {
      tip = document.createElement('div'); tip.id = 'ring-tip'; document.body.appendChild(tip);
    }
    tip.textContent = r.text;
    const b = el.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(innerWidth - 220, b.left + b.width / 2 - 100))}px`;
    tip.style.top = `${Math.max(8, b.top - 34)}px`;
    if (!el.dataset.ringBound) {
      el.dataset.ringBound = '1';
      el.addEventListener('click', () => { this.ring = null; setTimeout(() => this.applyRing(), 0); }, { once: true });
    }
  }

  runNextAction() {
    const n = this.sealAction ?? this.next;
    if (!n) return;
    this.sealClicked = true; // v9.10 (3)
    if (this.state?.ui) delete this.state.ui.sealMiniUntil;
    if (n.action === 'equip-unit') { // v10.13 (9) : Équipement, ce compagnon choisi ; v10.46 (audit v10.45, B-11) : un clic = l'action
      // Avant : la fiche de l'objet s'ouvrait et le Sceau proposait 14 fois la même pièce quand le bouton final n'était pas touché.
      this.userAt = performance.now();
      if (n.itemId && (this.state?.inventory ?? []).some((i) => i.id === n.itemId)) { this.actions.gearDo('equip', n.value, n.itemId); this.invalidate?.(); return; }
      this.openGearFor(n.value);
      Object.assign(this.view ?? {}, { selectedItemId: n.itemId, sheetOpen: 'item', itemPop: null, itemTab: 'equip' }); this.invalidate?.(); return;
    }
    if (n.action === 'equip-best') { // v10.9 (7 ter) : ouvre la fenêtre de l'objet, le joueur équipe
      this.userAt = performance.now();
      // v10.19 (6.1) : la fiche de cet objet est déjà ouverte : le Sceau touché une 2e fois équipe (plus de conseil qui revient 53 fois).
      const best = this.betterOne();
      // Sur téléphone, la fiche cache le Sceau : touché de nouveau (fiche refermée) pour le même objet déjà montré, il équipe aussi.
      if (best && ((this.tab === 'inventory' && this.view?.sheetOpen === 'item' && this.view.selectedItemId === best.item.id) || this.sealShownItem === best.item.id)) {
        this.sealShownItem = null;
        this.actions.equip(best.item.id); Object.assign(this.view, { itemPop: null, sheetOpen: null, selectedItemId: null }); this.invalidate?.(); return;
      }
      this.sealShownItem = best?.item.id ?? null;
      this.openBetterItem(); return;
    }
    if (n.id === 'quest' && n.action === 'cast-first') { this.userAt = performance.now(); (document.querySelector('#skill-bar .skill-btn:not(.cooling)') ?? document.querySelector('#skill-bar .skill-btn'))?.click(); return; } // v10.1
    if (n.id === 'quest') { if (n.tab) { this.openTab(n.tab, n.view ?? null); this.setRing(n); } return; } // v9.9 (K2) : ouvre le bon écran
    if (n.id === 'mentor') { this.followTip(n); return; }
    if (n.content) { const g = guideDay(this.state); if (!g.done.includes(n.id)) g.done.push(n.id); } // v9.6.2 : conseil suivi
    this.userAt = performance.now();
    if (n.action === 'claim-everything') {
      // v9.2.7 : les monnaies récupérées volent du bouton vers leurs compteurs.
      const before = uiFx.snap(this.state);
      this.actions.claimEverything();
      uiFx.claimFly(before.cur, uiFx.snap(this.state).cur, this.$('next-action'), true);
    }
    else if (n.action === 'bastion-open') openBastion(this, n.value); // v10.3 (10.6)
    else if (n.action === 'retry-boss') this.actions.retryBoss();
    else if (n.action === 'equip-tip') this.actions.equip(n.value); // v10.45 (P1 n° 5) : conseil du boss « équipe [objet] »
    else if (n.action === 'advance') this.actions.advance();
    // v9.3.5 : un clic fait l'action (équiper tout, placer, améliorer, monter, recycler).
    else if (n.action === 'lootbag') this.lootBag?.toggle(true); // v9.7.1
    else if (n.action === 'place-companion') this.actions.toggleCompanion(n.value);
    else if (n.action === 'buy') { this.actions.buy(n.value, n.amount ?? '1'); (this.sealAside ??= {}).upgrade = Date.now() + 45000; } // v10.2 (4.3) : tout l'or utile d'un coup ; v10.13 (9) : puis 45 s sans « Améliorer » (2 min 30 laissaient l'or dormir sans aucun conseil)
    else if (n.action === 'upgrade-companion') this.actions.upgradeCompanion(n.value);
    else if (n.action === 'apply-team') this.actions.applyTeam(); // v9.5.0 (3.6)
    else if (n.action === 'recycle-useless') this.actions.recycleUseless();
    else if (n.action === 'distribute-skills') this.actions.distributeSkills(); // v9.3.8
    else if (n.tab && n.tab !== this.tab) { this.openTab(n.tab, n.view ?? null); this.setRing(n); } // jamais ouvrir puis refermer
    delete this.lastHud.badgeTime; // conseil recalculé tout de suite
  }

  // Fiche d'une monnaie (v9.1.0) : à quoi elle sert, où en gagner, et un bouton vers l'écran où on la dépense
  // (seulement si cet écran est déjà ouvert pour le joueur).
  showCurrency(id) {
    if (RESOURCES[id]) { this.glossCard(id); return; } // v10.1 (P1 §2.3) : même carte de glossaire partout
    const c = CURRENCIES[id];
    if (!c || !this.state) return;
    const reachable = this.tabVisible[c.tab] !== false;
    this.openModal(`<h2 id="modal-title">${img(c.icon)} ${c.name} : ${formatNumber(currencyAmount(this.state, id))}</h2>
      <p><b>Sert à :</b> ${c.use}</p><p><b>S'obtient :</b> ${c.gain}</p>
      <div class="detail-actions"><button class="btn" data-action="close-modal">Fermer</button>
        ${reachable ? `<button class="btn btn-primary" data-action="currency-go" data-value="${id}">Aller à ${escapeHtml(navPath(c.tab))}</button>` : ''}</div>`);
  }

  // v9.6.2 (7.3) : écran de fin d'ascension — étage atteint, record, récompenses, ascensions restantes aujourd'hui.
  showTowerEnd(state) {
    const t = state.towerLast;
    if (!t || !this.$('modal').classList.contains('hidden')) return;
    const left = climbsLeft(state);
    this.openModal(`<div class="victory-screen"><h2 id="modal-title">Tour de l'Éternité</h2>
      <p class="victory-big">Étage <b class="gold-text">${t.floors}</b>${t.record ? ' · <span class="good">nouveau record !</span>' : ` · record ${state.towerBest ?? 0}`}</p>
      ${Object.keys(t.earned ?? {}).length ? `<div class="victory-rewards">${rewardIcons(t.earned, 'rw-big')}</div>` : '<p class="muted">Pas de nouvelle récompense : dépasse ton record pour en gagner.</p>'}
      <p>${left ? `Encore ${left} ascension${left > 1 ? 's' : ''} aujourd'hui.` : 'Plus d\'ascension aujourd\'hui : reviens demain.'}</p>
      ${t.record ? '' : this.mentorCardsHtml()}
      <div class="detail-actions"><button class="btn" data-action="close-modal">Fermer</button>${left ? '<button class="btn btn-gold" data-action="close-modal" data-open="tower">Retenter</button>' : ''}</div></div>`);
  }

  // v9.6.0 (6.3) : première rencontre d'un comportement — carte courte posée sur la scène (ne bloque rien, 7 s).
  showBehaviorCard(id, parried = false) {
    const b = BEHAVIORS[id];
    const host = this.$('stage-area');
    if (!b || !host) return;
    host.querySelector('.beh-card')?.remove();
    // v10.33 (B.1) : la carte d'un comportement attend que la rencontre de route (ou une autre carte) soit passée.
    // v10.33.1 (D.1) : PC, et pas pendant qu'un panneau (Invocation…) ou le coffre est ouvert : elle attend sa fermeture.
    if (otherCardOpen(document) || this.announcer?.current?.kind === 'moment' || (!this.root?.classList?.contains('m-phone') && (this.tab || this.lootBag?.open))) { clearTimeout(this.behWait); this.behWait = setTimeout(() => this.showBehaviorCard(id, parried), 2500); return; }
    const el = document.createElement('div');
    el.className = 'beh-card';
    el.style.setProperty('--bc', b.color);
    el.innerHTML = `${img(b.icon)}<div><b>Nouveau : ${escapeHtml(b.name)}</b><div>${escapeHtml(b.what)}</div>
      <div class="${parried ? 'good' : 'muted'}">${parried ? '✓ Ton équipe a la parade.' : `Parade : ${escapeHtml(b.counter)}.`}</div></div>`;
    el.addEventListener('click', () => el.remove());
    host.appendChild(el);
    setTimeout(() => el.remove(), 7000);
  }

  // v9.5.1 (4.4) : écran Préparation — à l'arrivée dans un monde et avant son boss de fin. Il ne bloque rien : le
  // combat continue derrière avec l'équipe en place. Élément du monde, mécanique du boss, équipe conseillée chiffrée.
  showPreparation({ zoneIndex, boss = null, advice = null, kind = 'world' }) {
    if (!this.$('modal').classList.contains('hidden')) return;
    const zone = ZONES[zoneIndex];
    const el = zoneElement(zoneIndex);
    const strong = strongAgainst(el);
    const bossDef = boss ? BOSSES[boss] : null;
    const trait = boss && BOSS_TRAITS[boss] ? TRAITS[BOSS_TRAITS[boss]] : null;
    const team = advice && !advice.same && advice.gain >= 0.03
      ? `<p><b>Équipe conseillée</b> : ${advice.team.map((id) => escapeHtml(companionById(id)?.name ?? id)).join(', ')} <span class="good">+${Math.round(advice.gain * 100)} % de dégâts</span></p>` : '<p class="muted">Ton équipe actuelle est la meilleure disponible ici.</p>';
    this.openModal(`<div class="prep-screen"><h2 id="modal-title">${kind === 'boss' ? 'Avant le boss' : 'Préparation'} : ${escapeHtml(zone?.name ?? '')}</h2>
      <p>Élément du monde : ${elementBadge(el)}. Tes alliés ${strong.map((x) => elementBadge(x)).join(' ')} y font <b class="good">+${Math.round((ADV - 1) * 100)} %</b> de dégâts.</p>
      ${elementWheel(el)}
      ${zoneBehaviors(zone).length ? `<p><b>Monstres du monde</b> :</p><ul class="prep-beh">${zoneBehaviors(zone).map((id) => `<li>${img(BEHAVIORS[id].icon)} <b>${escapeHtml(BEHAVIORS[id].name)}</b> — ${escapeHtml(BEHAVIORS[id].what)} <span class="muted">Parade : ${escapeHtml(BEHAVIORS[id].counter)}.</span></li>`).join('')}</ul>` : ''}
      ${bossDef ? `<p>Boss : <b>${escapeHtml(bossDef.name)}</b>${trait ? ` — ${escapeHtml(trait.name)} (${escapeHtml(trait.short)}). <span class="muted">Parade : ${escapeHtml(trait.counter)}.</span>` : ''}</p>` : ''}
      ${team}
      <div class="detail-actions"><button class="btn" data-action="close-modal">Continuer</button>
        ${advice && !advice.same && advice.gain >= 0.03 ? '<button class="btn btn-primary" data-action="prep-apply">Placer l\'équipe conseillée</button>' : ''}</div></div>`);
  }

  // v9.3.9 (2.6) : fiche d'une ressource de compétence — ce que c'est, combien on en a, à quoi elle sert, et où en
  // trouver (boutons vers les écrans déjà ouverts au joueur).
  showResource(key) {
    const r = SKILL_RESOURCES[key];
    if (!r || !this.state) return;
    const where = (RESOURCE_WHERE[key] ?? []).map((w) => {
      const open = this.tabVisible[w.tab] !== false;
      return `<li>${escapeHtml(w.text)} ${open ? `<button class="btn small btn-primary" data-action="res-go" data-value="${w.tab}">Y aller</button>` : `<small class="muted">(pas encore ouvert)</small>`}</li>`;
    }).join('');
    this.openModal(`<h2 id="modal-title">${img(r.icon, 'ico20')} ${escapeHtml(r.name)} : ${formatNumber(this.state.materials?.[key] ?? 0)}</h2>
      <p><b>Sert à :</b> ${escapeHtml(r.use)}</p><p><b>Où en trouver :</b></p><ul class="res-where">${where}</ul>
      <div class="detail-actions"><button class="btn" data-action="close-modal">Fermer</button></div>`);
  }

  // v9.3.5 : après une Renaissance — « Tu es plus fort : ×N pour toujours », puis le talent conseillé.
  showRebirthDone(ratio, gained, talent) {
    const mult = `×${formatMult(Math.max(1, ratio))}`;
    this.openModal(`<div class="victory-screen"><h2 id="modal-title">Tu es plus fort !</h2>
      <p class="victory-big"><b class="gold-text">${mult}</b> pour toujours</p>
      <p>+${formatNumber(gained)} fragments anciens.</p>
      ${talent ? `<p>Talent conseillé : <b>${escapeHtml(talent.talent.name ?? talent.talent.id)}</b> (${formatNumber(talent.cost)} fragments).</p>` : ''}
      <div class="detail-actions"><button class="btn" data-action="close-modal">Continuer</button>
        ${talent ? '<button class="btn btn-gold" data-action="rebirth-talent">Voir les talents</button>' : ''}</div></div>`);
  }

  // v9.3.9 : après « Tout récupérer », tout ce qui a été gagné, en icônes (fermé d'un toucher ou tout seul).
  showClaimRecap(total, { count = 0, items = 0, left = 0, modal = true } = {}) {
    const icons = rewardIcons(total, 'rw-big');
    if (!icons && !items) return;
    // v10.42 (B-7) : un toast d'angle qui s'empile ; la fenêtre seulement pour un nouveau héros ou compagnon, un objet Légendaire
    // ou mieux, un palier de piste (main.js : recapNeedsModal), ou quand rien ne bloque la vue.
    if (!modal || !this.$('modal').classList.contains('hidden')) { this.rewardToast({ total, count, items, left }); return; }
    this.openModal(`<div class="claim-recap"><h2 id="modal-title">${img('icon_chest', 'ico20')} ${count} récompense${count > 1 ? 's' : ''} récupérée${count > 1 ? 's' : ''}</h2>
      ${icons}${items ? `<p>+${items} objet${items > 1 ? 's' : ''} dans le sac</p>` : ''}
      ${left ? `<p class="bad">${left} en attente : sac et Réserve pleins</p>` : ''}
      <div class="detail-actions"><button class="btn btn-primary" data-action="close-modal">Super !</button></div></div>`);
  }

  // v10.42 (B-7) : pile de toasts de récompenses en coin d'écran (3 au plus, regroupés ; core/reward-toasts.js). Toujours au-dessus de
  // la barre du bas, jamais dessus. Ne bloque aucun clic (pointer-events: none).
  rewardToast(data) {
    this.rewardToasts = pushRewardToast(this.rewardToasts ?? [], { group: 'claim', ...data });
    this.renderRewardToasts();
    clearTimeout(this.rewardToastTimer);
    this.rewardToastTimer = setTimeout(() => this.renderRewardToasts(), TOAST_MS + 50);
  }

  renderRewardToasts() {
    const now = Date.now();
    this.rewardToasts = (this.rewardToasts ?? []).filter((t) => now - t.at < TOAST_MS);
    let box = document.getElementById('reward-toasts');
    if (!box) { box = document.createElement('div'); box.id = 'reward-toasts'; box.setAttribute('aria-live', 'polite'); (this.root ?? document.body).appendChild(box); }
    const area = document.getElementById('stage-area')?.getBoundingClientRect();
    box.style.top = `${Math.round(area && area.height > 100 ? area.top + area.height * 0.3 : 150)}px`; // dans le ciel de la scène : ne cache ni le bouton Avance auto, ni le coffre de butin, ni la barre de vague, ni la barre du bas
    box.innerHTML = this.rewardToasts.map((t) => `<div class="rw-toast"><span class="rw-toast-t">${img('icon_chest', 'ico20')} <span>${t.count} récompense${t.count > 1 ? 's' : ''}</span>${t.items ? ` <span>+${t.items} objet${t.items > 1 ? 's' : ''}</span>` : ''}</span>${rewardIcons(t.total)}${t.left ? `<small class="bad">${t.left} en attente : sac plein</small>` : ''}</div>`).join('');
  }

  // v10.9 (7 ter) : ouvre l'équipement sur le meilleur objet qui attend (fenêtre de l'objet avec son verdict et « Équiper »).
  // v10.19 (6.1) : l'objet que le Sceau propose d'équiper : le meilleur gain, sinon le premier « meilleur » du conseil (isUpgrade,
  // même règle que le texte « Équiper X ») ; avant, un tel objet sans gain de Puissance ouvrait le Sac sans fiche, sans fin.
  betterOne() {
    const st = this.state;
    if (!st) return null;
    const b = betterItems(st)[0];
    if (b) return b;
    const it = st.inventory?.find((i) => isUpgrade(st, i));
    return it ? { item: it, pct: 0 } : null;
  }

  openBetterItem() {
    const best = this.betterOne();
    this.closeModal?.();
    this.openTab('inventory');
    if (!best) return;
    const v = this.view ?? {};
    Object.assign(v, { eqTab: 'gear', selectedItemId: best.item.id, sheetOpen: 'item', eqSlot: null, eqChange: false, eqQuick: null, itemPop: best.item.id, itemTab: 'equip' }); // v10.19 (6.1) : la fiche s'ouvre sur « Équiper » (bouton doré)
    this.invalidate?.();
  }

  // v10.13 (§ 3) : ouvre Héros › Équipement sur un personnage choisi : 'hero' ou l'id d'un compagnon (lien « Objets portés › » de Compagnons).
  // C'est ici, et seulement ici, qu'on équipe les objets d'un compagnon.
  openGearFor(who = 'hero') {
    const st = this.state;
    const ok = who === 'hero' || (st?.companions?.equipped ?? []).includes(who);
    this.closeModal?.();
    this.openTab('inventory', { gearWho: ok ? who : 'hero', eqTab: 'gear', invTab: 'bag', selectedItemId: null, sheetOpen: null, eqSlot: null, eqChange: false, eqQuick: null, itemTab: null, itemMore: null, itemPop: null });
    this.invalidate?.();
  }

  // v10.13 (§ 2) : « Trouver mieux » sur la fiche d'un objet dépassé. Le sac s'ouvre filtré sur la place, trié par gain ;
  // s'il n'y a rien de mieux pour cette place, la Forge s'ouvre sur Fabriquer, cette place choisie.
  findBetter(slot) {
    const st = this.state;
    if (!st || !slot) return;
    const v = this.view;
    this.closeModal?.();
    if (betterForSlot(st, slot)) {
      st.ui.slotFilter = slot;
      st.ui.sortBy = 'gain';
      this.openTab('inventory');
      Object.assign(v, { eqTab: 'gear', invTab: 'bag', selectedItemId: null, sheetOpen: null, eqSlot: null, eqChange: false, eqQuick: null, itemPop: null, itemMore: null });
    } else {
      this.openTab('forge', { forgeSeg: 'craft', craftSlot: slot });
      v.sheetOpen = null;
    }
    this.invalidate?.();
    // Téléphone : le sac est sous les places, on y amène l'écran.
    if (typeof document.querySelector === 'function') setTimeout(() => document.querySelector('#app.m-phone .em-bag')?.scrollIntoView({ block: 'start' }), 60);
  }

  // Récapitulatif du Retour de session.
  showSessionReturn(r) {
    const ratio = r.before > 0 ? r.after / r.before : 1;
    const rows = [
      r.claimed ? `<li>${r.claimed} récompense${r.claimed > 1 ? 's' : ''} récupérée${r.claimed > 1 ? 's' : ''}</li>` : '',
      r.claimsLeft ? `<li class="bad">${r.claimsLeft} récompense${r.claimsLeft > 1 ? 's' : ''} avec un objet en attente (sac et Réserve pleins) : Objectifs › À récupérer.</li>` : '',
      r.equipped ? `<li>${r.equipped} objet${r.equipped > 1 ? 's' : ''} équipé${r.equipped > 1 ? 's' : ''}</li>` : '',
      r.waiting ? `<li><button class="link-btn good" data-action="open-better">▲ ${r.waiting} objet${r.waiting > 1 ? 's' : ''} meilleur${r.waiting > 1 ? 's' : ''} que les tiens t'attend${r.waiting > 1 ? 'ent' : ''} ›</button></li>` : '',
    ].join('') || '<li class="muted">Rien à récupérer ni à équiper.</li>';
    this.openModal(`<h2 id="modal-title">${img('icon_bolt', 'ico20')} Retour de session</h2><ul class="session-list">${rows}</ul>
      <p>Dégâts/s : <b>${formatNumber(r.before)}</b> → <b class="good">${formatNumber(r.after)}</b>${ratio > 1.0001 ? ` (×${ratio >= 100 ? formatNumber(Math.round(ratio)) : ratio.toFixed(2).replace('.', ',')})` : ''}</p>
      <p class="muted">Rien n'est acheté : ton or, tes gemmes et tes points de compétence restent à ton choix.</p>
      <div class="detail-actions"><button class="btn btn-primary" data-action="close-modal">Continuer</button></div>`);
  }

  // Explication du bonus du moment (vrais multiplicateurs, lus dans le calcul du jeu).
  showBoost(state) {
    const b = earlyBoost(state);
    const m = (x) => `×${formatMult(x)}`;
    const parts = [
      b.secondsLeft > 0 ? `<li>Démarrage rapide : il diminue avec le temps de jeu et s'arrête dans ${boostDuration(b.secondsLeft)}.</li>` : '',
      b.weekend ? `<li>Week-end : ×${BALANCE.weekendBoost.multiplier} en plus, encore ${boostDuration(b.weekendSecondsLeft)}.</li>` : '',
      b.cheat > 1 ? `<li>Code (version dev) : ${m(b.cheat)}.</li>` : '',
      b.rush > 1 ? `<li>Élan de Renaissance : or et expérience ${m(b.rush)} jusqu'à ton record (${stageLabel(state.records.bestStage)}).</li>` : '', // v10.48.4
    ].join('');
    this.openModal(`<h2 id="modal-title">${img('icon_bolt', 'ico20')} Bonus du moment</h2>
      <p>Or <b class="gold-text">${m(b.gold)}</b> · Expérience <b>${m(b.xp)}</b> · Événements <b>${m(b.events)}</b></p>
      <ul>${parts}</ul>
      <div class="detail-actions"><button class="btn btn-primary" data-action="close-modal">OK</button></div>`);
  }

  // Ouverture progressive (v9.1.0) : Héros et Aventure au début ; chaque onglet s'ouvre à son vrai seuil, d'après la
  // meilleure étape jamais atteinte (records.bestStage) : rien ne disparaît après une Renaissance. Un onglet qui
  // s'ouvre reçoit la marque « nouveau » et une ligne dans le fil (plus de bulle par-dessus le combat).
  updateTabs(state) {
    const best = Math.max(state.maxStage, state.records.bestStage ?? 1);
    const boss = (state.records.bossesDefeated ?? 0) > 0;
    if (!state.ui.goalsOpen && this.claims.length) state.ui.goalsOpen = true; // posé à la première récompense, jamais retiré
    const later = Math.max(state.maxStage ?? 1, state.records?.bestStage ?? 1) >= 40; // v9.3.4
    const q = (id) => isUnlocked(state, id); // v9.7.1 (lot 3) : mini-quêtes (ancienne partie : toujours vrai)
    const visible = {
      upgrades: q('upgrades'), skills: q('skills'),
      tree: q('talents') && best >= 10 || state.fragments > 0 || state.records.rebirths > 0 || (state.prestige?.count ?? 0) > 0 || (state.transcend?.count ?? 0) > 0,
      dungeons: q('dungeons') && best >= DUNGEONS[0].unlockStage || Object.keys(state.dungeonsCleared).length > 0 || Boolean(state.dungeon),
      // v9.1.3 : l'onglet Défis s'ouvre avec la Tour ou avec le Défi de la semaine (étape plus basse).
      tower: q('challenges') && best >= TOWER_UNLOCK || (state.towerBest ?? 0) > 0 || Boolean(state.tower) || challengeUnlocked(state) || Boolean(state.challenge), // v10.3 (audit 2.1) : l'Arène a son propre onglet, elle n'ouvre plus Défis
      boss: boss || Object.keys(state.powers).length > 0,
      companions: Object.keys(state.companions.owned).length > 0 || (q('summon') && boss),
      summon: q('summon') && (boss || Object.keys(state.companions.owned).length > 0) || (menusGated(state) && menuOpen(state, 'summon')), // v9.7.1 : aucun tirage avant la fin du monde 1 ; v10.19 (6.3) : partie neuve, à l'étape 7
      shop: boss || Object.keys(state.companions.owned).length > 0, // v9.2.8 : avec l'invocation
      event: best > 40, // v9.3.5 : après le monde 2
      expeditions: Object.keys(state.companions.owned).length >= 5 || state.expeditions.slots.some(Boolean) || state.expeditions.done > 0, // v9.3.5 : stable (5 compagnons)
      contracts: Boolean(state.ui.goalsOpen),
      daybook: Boolean(state.ui.goalsOpen) || best >= 10, // v9.8 (H1)
      encyclopedia: boss,
      arena: arenaUnlocked(state), // v9.3.2
      forge: forgeOpen(state, 'forge'), // v9.3.4
      // v9.3.4 : Statistiques, Classement et Guilde n'apparaissent qu'à l'étape 40 (rarement utiles au début).
      stats: Boolean(state.ui.goalsOpen) && later,
      ranking: Boolean(state.ui.goalsOpen) && later && Boolean(this.actions.loadRanking) && this.cloud?.enabled !== false,
      guild: Boolean(state.ui.goalsOpen) && later && Boolean(this.actions.loadGuild) && this.cloud?.enabled !== false, // v9.3.2
    };
    this.$('top-shop')?.classList.add('hidden'); // v9.9 (K6) : la Boutique est un des 5 onglets du bas
    this.$('top-profile')?.classList.add('hidden'); // v9.9 (K6) : Profil dans le tiroir ☰
    syncMenus(state); // v10.19 (6.3) : menus du bas ouverts un par un (partie neuve)
    const menusKey = MENUS.map((m) => (menuOpen(state, m.id) ? 1 : 0)).join('');
    const key = `${JSON.stringify(visible)}|${this.tab}|${[...this.newTabs].join()}|${menusKey}`;
    if (this.lastHud.tabs === key) return;
    const firstPass = this.lastHud.tabsInit === undefined;
    this.lastHud.tabsInit = true;
    this.lastHud.tabs = key;
    for (const [tab, show] of Object.entries(visible)) {
      if (show && this.tabVisible[tab] === false && !firstPass && this.tab !== tab) {
        this.newTabs.add(tab);
        const menuBtn = this.root.querySelector(`#tabs button[data-menu="${MENUS.find((m) => m.tabs.includes(tab))?.id}"]`);
        setTimeout(() => uiFx.unlockFx(menuBtn), 0); // v9.2.6 : après l'affichage du bouton
        this.news(`Nouvel onglet : ${navPath(tab)}`, '#7fe0a0', 1, tab);
        this.celebrate(`menu-${tab}`, 'Nouveau !', navPath(tab)); // v9.3.8
      }
      this.tabVisible[tab] = show;
    }
    this.newTabs.delete(this.tab);
    this.root.querySelectorAll('#tabs button').forEach((b) => {
      const menu = MENUS.find((m) => m.id === b.dataset.menu);
      if (!menu) return; // v9.3.5 : bouton Combat (toujours visible)
      b.classList.toggle('hidden', !menuOpen(state, menu.id)); // v10.19 (6.3) : pas encore ouvert (partie neuve) : caché
      b.classList.toggle('locked', !menu.tabs.some((t) => this.tabVisible[t] !== false)); // v9.9 (K6) : cadenas, plus de menu caché
      b.querySelector('.badge-new')?.classList.toggle('hidden', !menu.tabs.some((t) => this.newTabs.has(t)));
    });
    if (this.tab) this.renderSubtabs();
  }

  // Présentation courte en haut d'un onglet, à sa première ouverture (mémo « déjà vu » sauvegardé).
  introCard(tab, state) {
    const info = UNLOCK_INFO[tab];
    const seen = state.ui.seenTabs ?? [];
    if (!info || seen.includes(tab)) return '';
    // v9.8 (C) : montrée une seule fois — lue d'office après 10 s d'affichage (elle ne revient jamais).
    this.introAt ??= {};
    this.introAt[tab] ??= performance.now();
    if (performance.now() - this.introAt[tab] > 10000) { state.ui.seenTabs = [...seen, tab]; return ''; }
    return `<div class="card intro-card"><div class="row-between"><span><b>${escapeHtml(SUB_LABELS[tab])}</b> — ${info}</span>
      <button class="btn small" data-action="intro-seen" data-value="${tab}">Compris</button></div></div>`;
  }

  renderPanel(state) {
    const panel = PANELS[this.tab];
    const body = this.$('panel-body');
    this.lastRender = performance.now();
    const pageOn = syncPage(this); // v10.4 : en page, pas de bannière (la scène voilée fait le fond)
    // v10.44 : lu seulement s'il sert (même onglet redessiné). En changeant d'onglet, la position vient de pendingScroll : la
    // lire ici forçait un recalcul complet des styles de l'ANCIEN contenu, remplacé juste après (≈ 30–50 ms sur téléphone modeste).
    const scroll = this.pendingScroll != null ? 0 : (this.bodyScrollY ?? body.scrollTop); // (connue par l'événement scroll)
    // v10.35 : en changeant d'onglet, les zones défilantes internes repartent en haut. Avant, elles étaient retrouvées
    // par leur classe (.m-frame, la même pour tous les écrans) : après avoir descendu la Boutique, Objectifs s'ouvrait
    // tout en bas, ses onglets cachés sous le titre (Objectifs, Statistiques, Donjons, Collections…).
    const sameTab = this.morphTab === this.tab;
    const switched = this.modeSwitch && performance.now() - this.modeSwitch.at < 2000 ? this.modeSwitch : null;
    this.modeSwitch = null;
    // Les zones défilantes internes (liste d'inventaire, fiche…) gardent aussi leur position.
    const inner = !sameTab ? [] : [...body.querySelectorAll('[class]')].filter((el) => el.scrollTop > 0)
      .map((el) => [el.className, [...body.getElementsByClassName(el.classList[0])].indexOf(el), el.scrollTop]);
    // Navigation au clavier (v8.2) : l'élément sélectionné est retrouvé après le redessin.
    const focused = document.activeElement && body.contains(document.activeElement) ? document.activeElement : null;
    const focusSel = focused ? selectorFor(focused) : null;
    const focusIndex = focused ? focusables(this).indexOf(focused) : -1;
    const h = PANEL_HELP[this.tab];
    const device = h && (this.phone ? h.touch : h.mouse);
    // v9.8 (J1) : « ? » ouvre une page illustrée de 3 cases (ce que c'est, comment ça marche, ce que ça rapporte) ; le
    // texte complet reste derrière « En savoir plus ».
    const HELP_ART = { tower: 'tower', expeditions: 'expedition_map', summon: 'summon_circle', event: 'event_market', tree: 'talent_tree', guild: 'guild_hall', forge: 'forge_hall', dungeons: 'door_crypt', arena: 'arena', camp: 'tab_bastion' }; // v10.41 (1) : le Bastion a sa propre icône (plus la carte des Expéditions);
    const sentences = (h?.more ?? '').split(/(?<=[.!])\s+/).filter(Boolean);
    const step = (pic, title, text) => text ? `<div class="hp-step">${pic}<b>${title}</b><span>${text}</span></div>` : '';
    const help = this.view.helpOpen === this.tab && h
      ? `<div class="card panel-help-card"><div class="hp-steps">
          ${step(HELP_ART[this.tab] && !HELP_ART[this.tab].startsWith('tab_') ? `<img class="px" src="assets/ui/art98/${HELP_ART[this.tab]}.png" alt="">` : img(HELP_ART[this.tab] ?? SUB_ICONS[this.tab] ?? 'icon_star'), 'C\'est quoi ?', h.short)}
          ${step(img('icon_bolt'), 'Comment ?', device || sentences[0] || '')}
          ${step(img('icon_chest'), 'Ça rapporte', sentences[device ? 0 : 1] || '')}</div>
          ${this.tab === 'camp' ? `<div class="hp-trades"><b>Quel métier pour quel bâtiment (+20 %)</b>${tradeRows(state).map((r) => `<div><b>${escapeHtml(r.label)}</b> : ${escapeHtml(r.builds.map((b) => b.name).join(', '))}</div>`).join('')}</div>` : ''}
          ${h.more ? fold(this, `help-${this.tab}`, 'En savoir plus', `<div>${h.more}</div>${h.env ? `<div>${h.env}</div>` : ''}`) : ''}</div>` : ''; // v9.2.1 : env · v10.39 : métiers du Bastion
    // v9.3.9 (2.5) : même écran → mise à jour sur place (la fiche ouverte ne se referme plus, rien ne saute).
    // v9.8 (J3) : bannière illustrée en tête des écrans de lieu (chargée à la demande).
    const BANNER = { tower: 'tower', expeditions: 'expedition_map', summon: 'summon_circle', event: 'event_market', tree: 'talent_tree' };
    // v10.1 (P2 §2.1) : une bannière illustrée en tête de chaque onglet, avec la phrase « à quoi sert l'écran ».
    const BANNER101 = { upgrades: 'banner_upgrades', skills: 'banner_skills', companions: 'banner_companions', dungeons: 'banner_dungeons', contracts: 'banner_missions',
      daybook: 'banner_daybook', boss: 'banner_boss', ranking: 'banner_ranking', stats: 'banner_stats', shop: 'banner_shop', guild: 'banner_guild', looks: 'banner_looks', forge: 'banner_forge', encyclopedia: 'banner_collections', inventory: 'banner_forge' };
    const src = panel.banner?.(this, state) // v10.4 (partie 7) : un onglet peut changer son illustration de tête selon sa partie ouverte
      ?? (this.tab === 'arena' ? 'assets/ui/art98/arena.png'
        : BANNER[this.tab] ? `assets/ui/art98/${BANNER[this.tab]}.png` : BANNER101[this.tab] ? `assets/ui/art101/${BANNER101[this.tab]}.png` : null);
    const lead = TAB_LEAD[this.tab] ? `<p class="tab-lead">${escapeHtml(TAB_LEAD[this.tab])}</p>` : '';
    const banner = pageOn ? '' : src ? `<div class="art-banner-wrap"><img class="px art-banner" src="${src}" loading="lazy" alt="" aria-hidden="true">${lead}</div>` : lead;
    const html = dockGold(withPrimary(lexify(help + banner + this.introCard(this.tab, state) + panel.render(this, state)), { tab: this.tab, view: this.view, phone: Boolean(this.root?.classList.contains('m-phone')), dungeonsOpen: this.tabVisible.dungeons !== false, autoAdvance: state.autoAdvance !== false }), Boolean(this.root?.classList.contains('m-phone'))); // v9.7.1 (lot 5) : lexique ; v10.17.1 (6) : bouton doré en bas du cadre
    if (this.morphTab === this.tab && body.firstChild) morph(body, html);
    else body.innerHTML = html;
    this.morphTab = this.tab;
    try { explainDisabled(body); explainDisabled(this.$('panel')?.querySelector('.m-sheet')); } catch { /* jamais bloquant */ } // v10.16 (B5) : raison sous chaque bouton grisé
    this.syncSheets(); // v10.12 : fiches du kit mobile (déplacées dans #panel, ou retirées si le rendu n'en a plus)
    try { this.$('panel')?.querySelectorAll('.m-sheet').forEach((s) => explainDisabled(s)); } catch { /* fiches déplacées : idem */ }
    if (body.querySelector('canvas[data-vfx]') || this.$('panel')?.querySelector('.m-sheet canvas[data-vfx]')) startVignettes(); // v10.1 (P2) : vignettes animées (v10.12 : aussi dans une fiche déplacée)
    for (const [id, value] of Object.entries(this.typed)) {
      const field = body.querySelector(`#${CSS.escape(id)}`);
      if (field && field.value !== value) field.value = value;
    }
    if (this.root?.classList.contains('m-phone')) { try { footDock(this.$('panel'), body); } catch { /* jamais bloquant */ } } // v10.29 : téléphone, pied doré hors du défilement
    try { fillDock(body); } catch { /* jamais bloquant */ } // v10.17.1 (6) : le pied doré en bas de la fenêtre
    try { body.querySelectorAll('.gold-dock').forEach(dedupeWhy); } catch { /* jamais bloquant */ } // v10.41 (12) : une raison écrite une seule fois
    // v10.44 : écrite seulement si elle change (écrire scrollTop force la mise en page, même pour la même valeur).
    const wantY = this.pendingScroll ?? scroll;
    if (this.bodyScrollY === undefined || wantY !== this.bodyScrollY) { body.scrollTop = wantY; this.bodyScrollY = body.scrollTop; }
    this.pendingScroll = null;
    // v10.12 (lot Boutique) : une rangée .m-tabs qui défile garde l'onglet choisi visible (centré une fois par changement d'onglet).
    // v10.35 : toutes les rangées de pastilles (avant : par la règle CSS scroll-initial-target, qui faisait aussi défiler
    // l'écran entier vers le bas jusqu'à la pastille choisie : Objectifs s'ouvrait tout en bas, Statistiques sous son titre).
    (this.$('panel') ?? body).querySelectorAll(CHIP_ROWS).forEach((row) => {
      const cur = row.querySelector(':scope > :is(.active, .on, [aria-selected="true"], [aria-pressed="true"])');
      const key = cur?.dataset.m ?? cur?.dataset.value ?? cur?.textContent;
      if (!cur || this.tabsCentered?.get(row) === key || row.scrollWidth <= row.clientWidth) return; // v10.44 : la mémoire d'abord (pas de lecture de taille pour rien)
      (this.tabsCentered ??= new WeakMap()).set(row, key);
      row.scrollLeft = Math.max(0, cur.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft - (row.clientWidth - cur.offsetWidth) / 2);
    });
    if (focused) {
      const again = (focusSel && body.querySelector(focusSel)) || focusables(this)[focusIndex];
      again?.focus({ preventScroll: true });
    }
    for (const [cls, i, top] of inner) {
      const el = body.getElementsByClassName(cls.split(' ')[0])[i];
      if (el) el.scrollTop = top;
    }
    // v10.35 : après un changement de partie (Talents › Renaissance, Objectifs › Semaine…), la rangée d'onglets reste
    // visible : si elle est passée sous le titre collant, la zone remonte juste assez pour la montrer.
    if (switched) { try { keepTabsVisible(body); } catch { /* jamais bloquant */ } }
    panel.afterRender?.(this, body);
    // v10.1 (P5) : la fiche compagnon (et son voile) sort du panneau : le voile couvre toute la fenêtre, même en 1716 px.
    let showRoot = body;
    { const pop = body.querySelector('.unit-pop'); const back = body.querySelector('.unit-pop-backdrop');
      if (pop) { const html = (back?.outerHTML ?? '') + pop.outerHTML; back?.remove(); pop.remove(); this.layerHost('unit-host', html); showRoot = document.getElementById('unit-host'); } else this.layerHost('unit-host', ''); }
    // v10.12 : une fiche du kit mobile a été déplacée dans #panel : sa vitrine y est cherchée en priorité.
    { const sheet = this.$('panel')?.querySelector(':scope > .m-sheet .showcase-slot'); if (sheet && !body.querySelector('.showcase-slot')) showRoot = sheet.closest('.m-sheet'); }
    mountShowcase(showRoot, state); // v9.2.7 : une seule vitrine animée, accrochée à la fiche affichée
    this.applyRing(); // v10.1 : anneau sur le bouton à toucher
    if (this.vfxCascade) { this.vfxCascade = false; uiFx.cascadeFx(body); } // v9.2.6
    uiFx.decorate(body, this.tab); // v9.2.6 : auras, cadres et reflets des fiches, fond de la Tour
    this.phoneAction(body);
    if (this.itemDockPending) { this.itemDockPending = false; showItemDock(this.root); } // v10.36 : fiche d'objet téléphone, onglets en vue
    if (this.deskDetPending) { this.deskDetPending = false; showDeskDetails(this.root); } // v10.43 : PC < 1100 px, la fiche passe sous le Sac
    this.lastHud.extra = panel.extra ? panel.extra(this, state) : '';
    this.$('panel-extra').innerHTML = this.lastHud.extra;
    this.lastHud.live = this.liveKey(state);
    this.dirty = false;
  }

  // Téléphone (v9.1.0) : l'action principale de l'écran (première .primary-action) est reprise dans une barre collée
  // en bas du panneau, toujours à portée de pouce. Le bouton d'origine reste en place (même action, même état).
  phoneAction(body) {
    body.querySelector('.phone-action')?.remove();
    if (!this.phone) return;
    // v9.1.3 : seulement une action affichée (pas celle d'une fiche fermée, masquée sur téléphone).
    const main = [...body.querySelectorAll('.primary-action')].find((b) => b.offsetParent !== null);
    if (!main) return;
    const bar = document.createElement('div');
    bar.className = 'phone-action';
    const proxy = document.createElement('button');
    proxy.className = main.className.replace('primary-action', '').trim();
    proxy.innerHTML = main.innerHTML;
    proxy.disabled = main.disabled;
    proxy.addEventListener('click', () => main.click());
    bar.appendChild(proxy);
    body.appendChild(bar);
    this.phoneMain = [main, proxy];
    // Inutile quand le vrai bouton est déjà à l'écran : la barre n'apparaît que s'il est hors de vue.
    this.phoneObserver?.disconnect();
    this.phoneObserver = new IntersectionObserver(([entry]) => bar.classList.toggle('hidden', entry.isIntersecting), { root: body, threshold: 0.6 });
    this.phoneObserver.observe(main);
  }

  // Active ou désactive les boutons d'achat selon les monnaies, sans redessiner le panneau.
  refreshCosts(state) {
    const have = {
      gold: state.gold, gems: state.gems, fragments: state.fragments,
      shards: state.materials.shards, stars: state.transcend?.stars ?? 0,
    };
    this.$('panel-body').querySelectorAll('[data-cost]').forEach((btn) => {
      if (btn.dataset.locked) return;
      const chargesOk = btn.dataset.needsCharge === undefined || Number(btn.dataset.needsCharge) > 0;
      const currency = btn.dataset.currency ?? 'gold';
      const disabled = !chargesOk || have[currency] < Number(btn.dataset.cost);
      if (btn.disabled !== disabled) btn.disabled = disabled;
      const note = btn.nextElementSibling;
      if (note?.classList.contains('cost-missing')) {
        const text = chargesOk ? missingText(Number(btn.dataset.cost), have[currency], currency) : '';
        if (note.textContent !== text) note.textContent = text;
      }
    });
    if (this.phoneMain) {
      const [main, proxy] = this.phoneMain;
      if (main.isConnected && proxy.disabled !== main.disabled) proxy.disabled = main.disabled;
    }
    const extra = PANELS[this.tab].extra;
    if (extra) {
      const html = extra(this, state);
      if (html !== this.lastHud.extra) {
        this.lastHud.extra = html;
        this.$('panel-extra').innerHTML = html;
      }
    }
  }

  showTranscendConfirm(state) {
    const stars = transcendReward(state);
    if (!stars || rebirthBlocked(state)) return;
    this.openModal(`<h2>${glyph('icon_stars')} Transcendance</h2>
      <p>Vous gagneras <b class="gold-text">+${formatNumber(stars)} Étoiles</b> et dégâts, PV et or <b>×${TRANSCEND.powerPerTranscend}</b> pour toujours.</p>
      <p>Tout repart de l'étape 1 : Renaissances (${Math.round(keptRebirthShare(state) * 100)} % conservées), arbre de talents et fragments anciens
        sont remis à zéro. L'équipement, les compagnons, les gemmes et les bonus éternels sont conservés.</p>
      ${transcendKeepResetLists()}
      ${powerChoice(state)}
      <div class="detail-actions"><button class="btn" data-action="close-modal">Annuler</button>
        <button class="btn btn-gold" data-action="confirm-transcend">Transcender</button></div>`);
  }

  // v9.1.0 : « Tout apprendre » et l'achat par région disent d'abord combien de niveaux et de fragments.
  showBuyTalents(region) {
    const clone = structuredClone(this.state);
    const n = buyTalentsCheapest(clone, region);
    const spent = this.state.fragments - clone.fragments;
    const where = region ? `dans la région ${TALENT_BRANCHES.find((b) => b.id === region)?.label ?? ''}` : 'dans tout l\'arbre';
    if (!n) { this.toast('Pas assez de fragments pour le prochain talent.', '#ff8a8a'); return; }
    this.openModal(`<h2 id="modal-title">Apprendre des talents</h2>
      <p><b>${n}</b> niveau${n > 1 ? 'x' : ''} de talent ${where}, le moins cher d'abord, pour <b class="gold-text">${formatNumber(spent)} fragments</b>
        (il t'en restera ${formatNumber(clone.fragments)}).</p>
      <div class="detail-actions"><button class="btn" data-action="close-modal">Annuler</button>
        <button class="btn btn-gold" data-action="buy-talents-all" data-value="${region ?? ''}">Apprendre</button></div>`);
  }

  showRespecConfirm(state) {
    const cost = respecCost(state);
    this.openModal(`<h2>Réinitialiser l'arbre de talents</h2>
      <p>Tous les talents sont oubliés et les <b class="gold-text">${formatNumber(fragmentsSpent(state))} fragments</b> investis te sont rendus.</p>
      <p class="muted">${cost ? `Coût : ${formatNumber(cost)} gemmes.` : 'La première réinitialisation est gratuite (les suivantes coûtent des gemmes).'}</p>
      <div class="detail-actions"><button class="btn" data-action="close-modal">Annuler</button>
        <button class="btn btn-danger" data-action="confirm-respec">Réinitialiser</button></div>`);
  }

  showRebirthConfirm(state) {
    if (!canRebirth(state) || rebirthBlocked(state)) return;
    // v9.9 (K14) : confirmation en une carte — ce qu'on garde, ce qu'on perd, ce qu'on gagne (3 icônes).
    const gainPct = Math.round((PRESTIGE.rebirthMultiplier ** rebirthGain(state) - 1) * 100);
    this.openModal(`<h2>Renaissance</h2>
      <div class="rb-trio"><div class="rb-col keep">${img('icon_chest')}<b>Tu gardes</b><span>Équipement, compagnons, gemmes, talents</span></div>
        <div class="rb-col lose">${img('icon_skull')}<b>Tu perds</b><span>Étape, niveau, améliorations, pouvoirs (sauf un)</span></div>
        <div class="rb-col gain">${img('icon_star')}<b>Tu gagnes</b><span>+${gainPct} % de dégâts, PV et or pour toujours · +${rebirthReward(state)} fragments</span></div></div>
      <details class="rb-more"><summary>Détails</summary>${keepResetLists()}</details>
      ${powerChoice(state)}
      <p><b class="good">Après cette Renaissance : dégâts, PV et or ×${(PRESTIGE.rebirthMultiplier ** rebirthGain(state)).toFixed(2).replace('.', ',')} pour toujours</b> (cumulatif).</p>
      ${rebirthGain(state) < 1 ? `<p class="muted">Une Renaissance ne vaut pleinement ×${String(PRESTIGE.rebirthMultiplier).replace('.', ',')} qu'à partir de l'étape ${stageLabel(REBIRTH.fullPowerStage + 1)} ; plus tôt, au prorata de ton étape maximale.</p>` : ''}
      <p class="muted">Les boss ne se renforcent que de ${BALANCE.stages.rebirthBossPct} % par Renaissance, et leurs récompenses augmentent.</p>
      <div class="detail-actions">
        <button class="btn" data-action="close-modal">Annuler</button>
        <button class="btn btn-gold" data-action="confirm-rebirth">Confirmer la Renaissance</button>
      </div>`);
  }

  // Journal (v8.5) : session en cours (touche J, Paramètres) ou absence (retour après au moins 5 min).
  showJournal(summary, kind = 'session') {
    this.openModal(`<h2>📜 ${kind === 'away' ? 'Pendant ton absence' : 'Journal de la session'}</h2>
      <p class="muted">${kind === 'away' ? 'Fenêtre réduite pendant' : 'Jeu lancé depuis'} ${formatDuration(summary.seconds)}.</p>
      ${journalHtml(summary)}
      <div class="detail-actions"><button class="btn btn-primary" data-action="close-modal">Continuer</button></div>`);
  }

  // --- Retour hors ligne ---
  showOffline(summary, journal = null) {
    if (summary.clockSuspicious) {
      this.openModal(`<h2>Horloge incohérente</h2>
        <p>L'heure de l'ordinateur est antérieure à la dernière sauvegarde. Aucun gain hors ligne n'a été appliqué.</p>
        <div class="detail-actions"><button class="btn btn-primary" data-action="close-modal">Continuer</button></div>`);
      return;
    }
    // Rapport de retour : les objets Épiques et Légendaires sont mis en avant.
    const chest = summary.items.length > 0; // v10.39 (E) : le Coffre du Camp remplace la case « Objets rares »
    const rare = chest ? [] : summary.items.filter((i) => i.rarity === 'epic' || i.rarity === 'legendary');
    const items = summary.items.filter((i) => !rare.includes(i)).map((i) => itemFrame(i, { tag: 'div' })).join('');
    const rareItems = rare.map((i) => itemFrame(i, { tag: 'div' })).join('');
    const mats = summary.materials ?? {};
    const recycled = summary.excessDrops + summary.autoRecycledCount;
    const paused = { tower: 'la Tour de l\'Éternité', challenge: 'le défi de la semaine', dungeon: 'un donjon' }[summary.paused];
    // v9.1.3 (doc1 4a) : fenêtre réduite à l'essentiel — temps, or et XP, objets rares ; le reste dans « Détails ».
    const matIcons = rewardIcons({ shards: mats.shards, gems: summary.gems });
    // v9.8 (C1) : écran de récompense façon jeu mobile — bandeau illustré (le camp), durée en gros, 2 à 4 tuiles
    // (grosse icône, chiffre), UN seul gros bouton « Récupérer » (×2 à côté, plus petit). Objectifs de session : pastille
    // au bord de la scène ; détails et Retour de session derrière « i ».
    const st = this.state ?? this.bootState;
    const team = (st?.companions?.equipped ?? []).map(companionById).filter(Boolean).slice(0, 4);
    const tile = (ico, n, label) => `<div class="rw-tile">${ico}<b class="num">${n}</b><small>${label}</small></div>`;
    const tiles = [tile(coin(), `+${formatNumber(summary.totalGold)}`, 'Or'),
      tile(img('icon_star'), `+${formatNumber(summary.xp)}`, summary.levelsGained ? `XP · +${summary.levelsGained} niv.` : 'XP'),
      summary.gems ? tile(img('icon_gem'), `+${formatNumber(summary.gems)}`, 'Gemmes') : '',
      mats.shards ? tile(img('icon_shard'), `+${formatNumber(mats.shards)}`, 'Éclats') : '',
      rare.length ? `<div class="rw-tile rw-items">${rare.slice(0, 2).map((i) => itemFrame(i, { tag: 'div' })).join('')}<small>Objets rares</small></div>` : '',
      summary.baggedCount ? tile(img('icon_chest'), summary.baggedCount, 'À trier') : ''].filter(Boolean).slice(0, 4).join('');
    const free = st && (st.expeditions?.slots ?? []).filter(Boolean).length === 0 && Object.keys(st.companions?.owned ?? {}).length >= 5;
    this.openModal(`<div class="rw-banner"><div class="rw-camp">${team.map((c) => img(c.sprite)).join('')}<span class="camp-flame">🔥</span><span class="rw-zz">z z</span></div>
        <div class="rw-title"><small>${summary.hours ? 'Chasse rapide' : 'Récit du Camp'}</small><b>${summary.hours ? `${summary.hours} h` : formatDuration(summary.elapsedSeconds)}</b></div>
        ${summary.huntStage ? `<p class="rw-story rw-hunt">Chasse intelligente : butin mesuré à l'étape ${stageLabel(summary.huntStage)}.</p>` : ''}
        ${team[0] && !summary.hours ? `<p class="rw-story">${escapeHtml(team[0].name)} : « Pendant ton absence, on a tenu l'étape ${stageLabel(summary.stage)}. »</p>` : ''}
        <details class="rw-info"><summary aria-label="Détails">i</summary>
          <p>Ennemis vaincus : ~${formatNumber(summary.kills)} · Objets : ${summary.items.length - summary.autoRecycledCount}${recycled ? ` (+${recycled} convertis en or)` : ''}</p>
          ${items ? `<div class="loot-row">${items}</div>` : ''}
          ${summary.capped ? `<p class="muted">Gains limités à ${BALANCE.offline.capHours} h.</p>` : ''}
          ${journal ? `<div class="section-title">Avant de passer hors ligne</div>${journalHtml(journal)}` : ''}
          <p class="muted">Hors ligne : étape ${stageLabel(summary.stage)}, ${BALANCE.offline.farmMultiplier * 100} % du rythme, sans boss.</p>
          <button class="btn small" data-action="session-return">${img('icon_bolt', 'ico20')} Retour de session${this.phone ? '' : ' (S)'}</button>
        </details></div>
        <div class="rw-lines"><div><span>Étape</span><b>${stageLabel(summary.stage)}</b></div>
          <div><span>Or</span><b>+${formatNumber(summary.totalGold)}</b>${this.canDoubleOffline(summary) ? `<i>→</i><b class="good">+${formatNumber(summary.totalGold * 2)}</b>` : ''}</div></div>
        ${chest ? this.offlineChestHtml(summary) : ''}
        <div class="rw-tiles">${tiles}</div>
        ${paused ? `<p class="bad rw-note">${escapeHtml(paused)} reprend à ton retour.</p>` : ''}
        ${free ? '<button class="btn small rw-exp" data-action="open-tab" data-value="expeditions">⛺ Envoyer tes compagnons en expédition</button>' : ''}
        <div class="rw-actions"><button class="btn btn-gold rw-claim" data-action="offline-claim">Récupérer</button>
          ${this.canDoubleOffline(summary) ? `<button class="btn rw-x2" data-action="offline-double">×2 <small>gratuit 1×/jour</small></button>` : ''}</div>`);
    this.lastOffline = summary;
    if (chest) this.offlineChestWire(summary);
    uiFx.offlineFx(this.$('modal-card'), { gold: 0, gems: 0, shards: 0 }, { gold: summary.totalGold, gems: summary.gems ?? 0, shards: mats.shards ?? 0 }); // v9.2.7 : seulement les monnaies qui volent vers leurs compteurs
  }

  // v10.39 (E) : le Coffre du Camp. Un appui l'ouvre ; les objets en sortent un par un, du moins rare au plus rare
  // (≈ 0,3 s chacun, un appui passe tout) ; sur chacun, ▲ « +X % puissance » ou sa jauge de fusion ; en dessous, ce qui a
  // été fondu en or. « Réduire les animations » : tout est affiché d'un coup, sans ouverture animée.
  offlineChestOrder(summary) {
    const rank = (i) => RANK.indexOf(i.rarity);
    return summary.items.map((item, k) => ({ item, mark: summary.marks?.[k] ?? null, k })).sort((a, b) => (rank(a.item) - rank(b.item)) || (a.k - b.k));
  }
  offlineChestHtml(summary) {
    const calm = reduceMotion();
    const rows = this.offlineChestOrder(summary);
    const cards = rows.map(({ item, mark, k }, n) => {
      const up = Boolean(mark?.isUpgrade);
      const tag = markHtml(mark);
      const hot = RANK.indexOf(item.rarity) >= RANK.indexOf('legendary');
      return `<li class="rw-card r-${item.rarity}${up ? ' is-up' : ''}${hot ? ' hot' : ''}${summary.guaranteed === k ? ' guaranteed' : ''}${calm ? ' shown' : ''}" data-n="${n}" style="--glow:${GLOW[item.rarity] ?? GLOW.common}">
        ${itemFrame(item, { tag: 'div' })}<b class="rw-cname">${escapeHtml(item.name)}</b>${tag ? `<span class="rw-cmark">${tag}</span>` : ''}</li>`;
    }).join('');
    const melted = summary.melted > 0
      ? `<p class="rw-melted"><b>${formatNumber(summary.melted)}</b> ${summary.melted > 1 ? 'autres objets fondus' : 'autre objet fondu'} : <b class="good">+${formatNumber(summary.meltedGold)}</b> or</p>` : '';
    const open = calm ? ' open' : '';
    return `<section class="rw-chest${open}" aria-label="Coffre du Camp">
      <button type="button" class="rw-chest-btn" data-rwc="open" ${calm ? 'hidden' : ''} aria-label="Ouvrir le coffre du Camp"><img class="px rw-chest-img" src="${CHEST_SRC}" alt=""><span>Touche le coffre pour l'ouvrir</span></button>
      <div class="rw-reveal"${calm ? '' : ' hidden'}><ul class="rw-cards">${cards}</ul>${melted}
        ${rows.some((r) => r.mark?.isUpgrade) ? '<button type="button" class="btn btn-primary rw-equip" data-rwc="equip">Tout équiper</button>' : ''}</div></section>`;
  }
  offlineChestWire(summary) {
    const card = this.$('modal-card');
    const box = card?.querySelector('.rw-chest');
    if (!box) return;
    const lis = [...box.querySelectorAll('.rw-card')];
    const bell = (n) => { if (box.querySelectorAll('.rw-card.hot')[0] && lis[n]?.classList.contains('hot')) { this.sound?.play?.('chestBell', { rarity: lis[n].className.match(/r-(\w+)/)?.[1] }); } };
    let timer = 0;
    const showAll = () => { clearInterval(timer); lis.forEach((li) => li.classList.add('shown')); box.classList.add('done'); };
    const open = () => {
      if (box.classList.contains('open')) { if (!box.classList.contains('done')) showAll(); return; }
      box.classList.add('open');
      box.querySelector('.rw-chest-btn').hidden = true;
      box.querySelector('.rw-reveal').hidden = false;
      if (reduceMotion()) { showAll(); return; }
      let n = 0;
      timer = setInterval(() => {
        if (!box.isConnected) { clearInterval(timer); return; }
        const li = lis[n]; if (!li) { showAll(); return; }
        li.classList.add('shown'); bell(n); n += 1;
        if (n >= lis.length) { clearInterval(timer); box.classList.add('done'); }
      }, 300);
    };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rwc]');
      if (b?.dataset.rwc === 'equip') {
        // Les objets du retour attendent dans le sac de butin : les améliorations passent dans le sac d'Équipement, puis « Équipement rapide ».
        const st = this.state;
        const ids = new Set(summary.items.filter((_, k) => summary.marks?.[k]?.isUpgrade).map((i) => i.id));
        for (const it of [...(st?.lootBag ?? [])]) if (ids.has(it.id) && st.inventory.length < (BALANCE.loot?.inventorySize ?? 1e9)) { st.lootBag.splice(st.lootBag.indexOf(it), 1); st.inventory.push(it); }
        this.actions.quickEquip?.('hero');
        b.disabled = true; b.textContent = 'Équipé';
        return;
      }
      if (b?.dataset.rwc === 'open' || !box.classList.contains('open') || !box.classList.contains('done')) open();
    });
    if (box.classList.contains('open')) box.classList.add('done');
  }

  // v9.8 (J2) : bandeau de quête sur la scène — la mission du jour la plus avancée et sa récompense en grosse icône ;
  // un appui la récupère quand elle est finie (sinon il ouvre les Missions).
  updateQuestBanner(state) {
    const el = this.$('quest-banner');
    if (!el || !state.missions || this.tabVisible.contracts === false) return;
    { const c = this.calmStart(state); if (c.early || c.busy) { el.classList.add('hidden'); el.dataset.h = ''; return; } } // v10.1
    // v9.11 (7) : carte de quête illustrée sur la scène — Chroniques, missions du jour et Tâches du Héraut ; la prête
    // d'abord (elle s'anime, « Récupérer » d'un appui), sinon la plus avancée. Il reste toujours une tâche à suivre.
    const daily = MISSION_PERIODS.find((p) => p.id === 'daily');
    const cands = (daily ? openMissions(state, daily) : []).map((m) => ({ m, st: missionStatus(state, 'daily', m) })).filter((x) => !x.st.claimed)
      .map(({ m, st }) => ({ icon: QUEST_ICONS[m.type] ?? 'icon_star', label: m.label, p: st.progress, target: m.target, reward: m.reward, done: st.done, action: 'claim-mission', value: `daily|${m.id}`, rank: 1 }));
    for (const t0 of HERALD_TASKS) {
      const t = heraldTask(state, t0); const p = heraldState(state).progress[t.id] ?? 0;
      cands.push({ icon: t.icon, label: t.text, p, target: t.target, reward: t.reward, done: p >= t.target, action: 'herald-claim', value: t.id, rank: 0 });
    }
    const ch = chronicleNow(state);
    if (ch) cands.push({ icon: 'icon_scroll', label: `${ch.title} : ${ch.need}`, p: ch.ready ? 1 : 0, target: 1, reward: ch.reward, done: ch.ready, action: 'chronicle-claim', value: '', rank: ch.ready ? 3 : -1 });
    cands.sort((x, y) => (y.done - x.done) || (y.rank - x.rank) || (y.p / y.target - x.p / x.target));
    const top0 = cands[0];
    const top = top0 ? { m: { reward: top0.reward }, st: { done: top0.done } } : null;
    const h = top0 ? `<span class="qb-icon">${img(top0.icon)}</span><span class="qb-main"><span class="qb-text">${escapeHtml(top0.label)}</span>
      <span class="qb-bar"><i style="width:${Math.min(100, (top0.p / top0.target) * 100)}%"></i><b class="num">${formatNumber(Math.min(top0.p, top0.target))}/${formatNumber(top0.target)}</b></span></span>
      <span class="qb-reward">${rewardIcons(top0.reward)}</span>${top0.done ? '<span class="qb-claim">Récupérer</span>' : ''}` : '';
    // v10.0 (6) : la carte se replie en icône après 10 s ; elle se rouvre quand la quête est prête (ou au survol).
    const now = performance.now();
    if (el.dataset.h !== h && !(el.dataset.h && top0 && el.dataset.label === top0.label && !top0.done)) this.qbShownAt = now;
    el.dataset.label = top0?.label ?? '';
    el.classList.toggle('folded', Boolean(top0) && !top0.done && now - (this.qbShownAt ?? now) > 10000);
    if (el.dataset.h === h) return;
    el.dataset.h = h;
    el.innerHTML = h;
    el.classList.toggle('hidden', !h);
    // v9.8.1 (J2) : le bouton Quêtes montre la récompense la plus proche (icône + chiffre) et brille quand elle est prête.
    const qb = this.root.querySelector('#tabs button[data-menu="goals"]');
    if (qb) {
      let tag = qb.querySelector('.menu-reward');
      if (!tag) { tag = document.createElement('small'); tag.className = 'menu-reward'; qb.appendChild(tag); }
      tag.innerHTML = top ? rewardIcons({ gems: top.m.reward.gems ?? 0 }) || rewardIcons(top.m.reward) : '';
      qb.classList.toggle('menu-ready', Boolean(top?.st.done));
    }
    el.classList.toggle('ready', Boolean(top0?.done));
    el.dataset.action = top0?.done ? top0.action : 'open-tab';
    el.dataset.value = top0?.done ? top0.value : 'contracts';
  }

  // v9.8 (H4) : Roue du jour — 8 parts, un tour gratuit, la roue tourne puis s'arrête sur la part gagnée.
  // v9.11 (8) : Roue du jour dessinée — disque de pierre runique cerclé d'or (8 cases entre des rayons dorés, une
  // icône de récompense par case), flèche en lame dorée, lumières qui clignotent pendant le tour, « tic » à chaque
  // case, case gagnante illuminée, récompense qui jaillit en grand ; fond : l'autel du temple.
  showWheel() {
    const st = this.state;
    if (!st) return;
    const n = WHEEL_SLICES.length;
    const ICON = { gold: 'coin', gems: 'icon_gem', shards: 'icon_shard', keys: 'icon_key', grimoire: 'icon_grimoire', gold2: 'icon_bag', fragments: 'icon_fragment', jackpot: 'icon_chest' };
    // v10.0 (7) : la quantité sous chaque icône.
    const qty = (sl) => { const r = sl.reward(st); const v = Object.values(r)[0] ?? 0; return sl.jackpot ? 'Gros lot' : `×${formatNumber(v)}`; };
    const icons = WHEEL_SLICES.map((sl, i) => `<span class="wh-ico${sl.jackpot ? ' jackpot' : ''}" style="--a:${(i + 0.5) * (360 / n)}deg" title="${escapeHtml(sl.label)}">${img(ICON[sl.id] ?? 'icon_star')}<small class="wh-qty">${qty(sl)}</small></span>`).join('');
    const lights = Array.from({ length: 16 }, (_, i) => `<i class="wh-light" style="--a:${i * 22.5}deg;--d:${(i % 2) * 0.25}s"></i>`).join('');
    const ready = wheelReady(st);
    const next = new Date(); next.setHours(24, 0, 0, 0);
    const left = Math.max(0, next - Date.now());
    const wait = `${Math.floor(left / 3600000)} h ${Math.floor((left % 3600000) / 60000)} min`;
    this.openModal(`<div class="wheel-screen wh-art"><h2 id="modal-title">Roue du jour</h2>
      <div class="wh-wrap"><img class="px wh-pointer-img" src="assets/ui/wheel/wheel_pointer.png" alt="">${lights}
        <div class="wh-disc"><img class="px wh-disc-img" src="assets/ui/wheel/wheel_disc.png" alt=""><i class="wh-win"></i>${icons}</div></div>
      <p class="wh-result">${ready ? 'Un tour gratuit par jour. Toujours gagnant !' : `Déjà tournée aujourd'hui. Reviens demain (dans ${wait}).`}</p>
      <div class="detail-actions">${ready ? '<button class="btn btn-gold primary-action" data-action="wheel-spin">Tourner</button>' : ''}<button class="btn" data-action="close-modal">Fermer</button></div></div>`);
  }

  spinWheel() {
    const r = this.actions.spinWheel?.();
    const card = this.$('modal-card');
    const disc = card?.querySelector('.wh-disc');
    if (!r || !disc) return;
    card.querySelector('[data-action="wheel-spin"]')?.remove();
    card.querySelector('.wheel-screen')?.classList.add('wheel-spinning');
    const n = WHEEL_SLICES.length;
    const target = 360 * 5 + (360 - (r.index + 0.5) * (360 / n));
    const calm = this.calm;
    const dur = calm ? 0 : 3200;
    disc.style.transition = calm ? 'none' : `transform ${dur}ms cubic-bezier(.12,.7,.16,1)`;
    disc.style.transform = `rotate(${target}deg)`;
    // 10.9 : chaque icône (et son nombre) contre-tourne du même angle, même durée, même courbe : elle reste droite.
    for (const ico of disc.querySelectorAll('.wh-ico')) {
      ico.style.transition = disc.style.transition;
      ico.style.transform = `rotate(var(--a)) translateY(-86px) rotate(calc(-1 * var(--a) - ${target}deg))`;
    }
    // « Tic » à chaque case : on lit l'angle courant pendant la rotation.
    const ptr = card.querySelector('.wh-pointer-img');
    let lastSlice = -1;
    const tick = () => {
      if (!disc.isConnected || calm) return;
      const m = getComputedStyle(disc).transform;
      if (m && m !== 'none') {
        const [a, b] = m.slice(7, -1).split(',').map(Number);
        const ang = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
        const sl = Math.floor(ang / (360 / n));
        if (sl !== lastSlice) { lastSlice = sl; this.sound?.play?.('click'); ptr?.classList.remove('tic'); void ptr?.offsetWidth; ptr?.classList.add('tic'); }
      }
      if (card.querySelector('.wheel-spinning')) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    setTimeout(() => {
      card.querySelector('.wheel-spinning')?.classList.remove('wheel-spinning');
      const win = card.querySelector('.wh-win');
      if (win) { win.style.setProperty('--a', `${(r.index + 0.5) * (360 / n)}deg`); win.classList.add('on'); }
      card.querySelectorAll('.wh-ico')[r.index]?.classList.add('won');
      const out = card.querySelector('.wh-result');
      if (out) out.innerHTML = `<div class="wh-prize${r.slice.jackpot ? ' jackpot' : ''}"><b>${r.slice.jackpot ? 'GROS LOT !' : escapeHtml(r.slice.label)}</b>${rewardIcons(r.given, 'named')}</div>`;
      uiFx.claimFly?.(uiFx.snap(this.state).cur, uiFx.snap(this.state).cur, disc, true);
    }, calm ? 50 : dur + 100);
  }

  bestItemCard(item, unitId = null) {
    if (typeof document === 'undefined') return;
    const host = this.$('stage-area');
    if (!host) return;
    // v10.2 (4.2) : un seul message à lire à la fois — pendant une carte de déblocage, une bulle de ressource ou une
    // autre carte d'objet, celle-ci attend son tour (la plus récente remplace les plus anciennes en attente).
    // v10.33 (B.6, C) : aussi pendant une scène « Lien » (.cinematic), et sur PC pendant un panneau ou le coffre de butin.
    if (document.querySelector('.learn-card, .howto-card, .res-bubble, .best-cards .best-card, .cinematic') || (!this.root?.classList?.contains('m-phone') && (this.tab || this.lootBag?.open))) {
      this.bestQueue = [item, unitId];
      clearTimeout(this.bestQueueT);
      this.bestQueueT = setTimeout(() => { const q = this.bestQueue; this.bestQueue = null; if (q) this.bestItemCard(...q); }, 2500);
      return;
    }
    let box = host.querySelector('.best-cards');
    if (!box) { box = document.createElement('div'); box.className = 'best-cards'; host.appendChild(box); }
    const cards = [...box.children];
    if (cards.length >= 2) cards[0].remove(); // 2 cartes au plus sur la scène
    const unit = unitId ? companionById(unitId) : null;
    const el = document.createElement('div');
    // v9.10 (4) : tout premier objet → bulle « Nouvel objet ! » au-dessus du héros, gardée jusqu'à l'équipement.
    const first = !unit && (this.state?.records?.equips ?? 0) < 1;
    el.className = `best-card r-${item.rarity}${first ? ' first-item' : ''}`;
    el.innerHTML = `${itemFrame(item, { tag: 'span' })}<span class="bc-txt"><small>${first ? 'Nouvel objet !' : 'Meilleur objet'}</small><b class="r-${item.rarity} rarity-text">${escapeHtml(item.name)}</b></span>
      <button class="btn btn-gold small" data-action="${unit ? 'gear-equip' : 'equip'}" ${unit ? `data-value="${unit.id}|${item.id}"` : `data-id="${item.id}"`}>${unit ? `Équiper ${escapeHtml(unit.name)}` : 'Équiper'}</button>`;
    box.appendChild(el);
    el.querySelector('button').addEventListener('click', () => setTimeout(() => el.remove(), 0));
    if (!first) { setTimeout(() => el.remove(), 20000); return; }
    const watch = () => { if (!el.isConnected) return; if (!this.state?.inventory?.some((i) => i.id === item.id)) { el.remove(); return; } setTimeout(watch, 1500); };
    setTimeout(watch, 1500);
  }


  arenaRun(mode) {
    const a = this.actions;
    const team = this.view.arenaTeam ?? [];
    const r = a.arenaSurvival(team); // v10.3.1 : seule la Survie passe encore par ici (l'ancien mode Étages est retiré)
    if (!r) return;
    this.view.arenaEdit = false;
    // v10.2 (P6) : la Survie se joue aussi sur la carte (mêmes compagnons, mêmes effets).
    openArenaMap(this, survivalAsCards(r), { onRetry: () => { if (survivalTriesLeft(this.state) > 0) this.arenaRun(mode); } });
    this.invalidate();
  }

  // v9.9 (K10) : Faille du jour — grande carte : le Titan illustré, son élément, le sablier jusqu'au prochain, la
  // récompense en gros, un bouton. Elle s'ouvre seule une fois par jour (jamais par-dessus « Bon retour »).
  showRift(auto = false) {
    const st = this.state;
    if (!st || typeof document === 'undefined') return;
    if (auto) {
      const day = new Date().toDateString();
      if (st.ui.riftDay === day || this.tabVisible.event === false || titanTriesLeft(st) <= 0) return;
      if (!this.$('modal').classList.contains('hidden') || document.querySelector('.cinematic, #prologue, .wb-overlay')) { setTimeout(() => this.showRift(true), 4000); return; }
      st.ui.riftDay = day;
    }
    const t = titanToday();
    const el = ELEMENTS[t.element];
    const end = new Date(); end.setHours(24, 0, 0, 0);
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    const top = TITAN_TIERS[0].reward;
    this.openModal(`<div class="rift-card"><div class="rift-sky"><div class="rift-boss" style="background-image:url('assets/world-boss/colossus_idle.png');filter:${t.art.filter ?? 'none'}"></div></div>
      <h2 id="modal-title">Faille du jour</h2><b class="rift-name">${escapeHtml(t.name)}</b>
      <div class="rift-meta">${el ? `<span>${el.icon} ${escapeHtml(el.name)}</span>` : ''}<span>⏳ ${formatDuration(left)}</span><span>${titanTriesLeft(st)} essai${titanTriesLeft(st) > 1 ? 's' : ''}</span></div>
      <div class="rift-skills"><small>Ses attaques :</small> ${[...(t.fight.abilities ?? []), ...(t.fight.phases ?? [])].filter((x) => x.text).map((x) => `<span title="${escapeHtml(x.text)}"><b>${escapeHtml(x.name)}</b> <i>${escapeHtml(x.text)}</i></span>`).join('<br>')}</div><div class="rift-reward">${rewardIcons(top, 'named')}</div>${teamChips(st, { save: false })}
      <div class="detail-actions"><button class="btn" data-action="close-modal">Plus tard</button><button class="btn btn-gold primary-action" data-action="titan-start-modal">⚔ Combattre</button></div></div>`);
  }

  // v9.9 (K8) : bulle de rencontre au bord de la scène — 2 lignes, 2 boutons (gain et coût écrits dessus), 30 s.
  showEncounter(e) {
    if (!e || typeof document === 'undefined') return;
    const host = this.$('stage-area');
    if (!host || host.querySelector('.road-bubble')) return;
    // v10.33 (B.1) : une seule carte d'info sur la scène : la rencontre attend son tour (autre carte, bulle du tutoriel, fenêtre).
    // (main.js rappelle showEncounter à chaque image tant que la rencontre est ouverte : pas de minuteur ici.)
    if (otherCardOpen(document) || this.announcer?.current?.kind === 'moment') return; // et pas pendant un « Moment fort » (3 s)
    const el = document.createElement('div');
    el.className = 'road-bubble';
    el.innerHTML = `<div class="rb-head">${img(e.icon)}<div><b>${escapeHtml(e.title)}</b><span>${escapeHtml(e.text)}</span></div></div>
      <div class="rb-btns">${e.options.map((o, i) => `<button class="btn ${o.safe ? '' : 'btn-gold'}" data-action="road-choice" data-value="${i}"><b>${escapeHtml(o.label)}</b><small>${escapeHtml(o.gain)}${o.cost ? ` · ${escapeHtml(o.cost)}` : ''}</small></button>`).join('')}</div>
      <i class="rb-time" style="animation-duration:30s"></i>`;
    host.appendChild(el);
    clearTimeout(this.roadTimer);
    this.roadTimer = setTimeout(() => { if (el.isConnected) { el.remove(); this.actions.roadChoice(null); } }, 30000);
  }

  // v9.9 (K7) : « Choisis une bénédiction » — 3 cartes (rareté en bandeau, flèches ↑ pour l'ampleur), choix automatique
  // de la plus rare au bout de 20 s ; le combat continue. Le petit livre liste celles déjà prises.
  // v10.1 (P5) : calque générique au niveau de #app (fiche compagnon) ; garde le défilement entre deux rafraîchissements.
  layerHost(id, html) {
    if (typeof document === 'undefined') return;
    let h = document.getElementById(id);
    if (!html) { h?.remove(); if (this.layerHtml) this.layerHtml[id] = null; return; }
    if (!h) { h = document.createElement('div'); h.id = id; this.root.appendChild(h); }
    this.layerHtml ??= {};
    if (this.layerHtml[id] === html && h.isConnected) return;
    this.layerHtml[id] = html;
    const scrolls = [...h.querySelectorAll('*')].filter((e) => e.scrollTop).map((e) => [e.className, e.scrollTop]);
    h.innerHTML = html;
    for (const [cls, top] of scrolls) { const e = cls && h.getElementsByClassName(String(cls).split(' ')[0])[0]; if (e) e.scrollTop = top; }
  }

  // v10.1 (P3) : calque de la feuille de donjon (enfant de #app, au-dessus du HUD).
  dgSheet(html) {
    if (typeof document === 'undefined') return;
    let h = document.getElementById('dg-host');
    if (!html) { h?.remove(); return; }
    if (!h) { h = document.createElement('div'); h.id = 'dg-host'; this.root.appendChild(h); }
    const sc = h.querySelector('.dg-sheet')?.scrollTop ?? 0;
    if (h.innerHTML !== html) { h.innerHTML = html; const s = h.querySelector('.dg-sheet'); if (s) s.scrollTop = sc; }
  }

  // v10.2 (P6) : un étage d'Arène joué sur la carte du monde ; « Étage suivant » enchaîne.
  arenaFight(f) {
    const r = this.actions.cardFight(f);
    if (!r) return;
    openArenaMap(this, r, { onNext: () => this.arenaFight(f + 1), onRetry: () => this.arenaFight(f) });
  }

  // v10.1 (P3) : résumé d'un Balayer ×N.
  sweepSummary(r) {
    const best = [...r.items].sort((a, b) => (b.power ?? 0) - (a.power ?? 0)).slice(0, 6);
    this.openModal(`<div class="victory-screen"><h2 id="modal-title">${r.count} donjon${r.count > 1 ? 's' : ''} balayé${r.count > 1 ? 's' : ''} !</h2>
      <div class="victory-loot sweep-items">${best.map((it) => itemFrame(it, { tag: 'div' })).join('')}</div>
      <div class="victory-rewards">${rewardIcons(r.earned, 'rw-big')}</div>
      <div class="detail-actions"><button class="btn btn-gold" data-action="close-modal">Super</button></div></div>`);
  }

  // v10.1 (P3) : deux portes pour la salle suivante ; choix automatique au bout de 10 s.
  showDoors() {
    if (typeof document === 'undefined' || !this.state?.dungeon || !this.$('modal').classList.contains('hidden')) return false;
    const offer = this.actions.offerDoors?.();
    if (!offer?.length) return false;
    const card = (id) => `<button class="door-card" data-action="pick-door" data-value="${id}"><img class="px door-art" src="assets/ui/art102/door_${id}.png" alt=""><b>${DOORS[id].label}</b><span>${escapeHtml(DOORS[id].text)}</span></button>`;
    this.openModal(`<div class="door-screen"><h2 id="modal-title">Quelle porte ?</h2><div class="door-cards">${offer.map(card).join('')}</div><span class="muted door-timer">Choix automatique dans 10 s</span></div>`);
    clearInterval(this.doorTimer);
    let left = 10;
    this.doorTimer = setInterval(() => {
      left -= 1;
      const t = this.$('modal-card')?.querySelector('.door-timer');
      if (t) t.textContent = `Choix automatique dans ${left} s`;
      if (left <= 0 || !t) { clearInterval(this.doorTimer); if (t) { this.closeModal(); this.actions.chooseDoor(null); this.showBoons(); } }
    }, 1000);
    return true;
  }

  showBoons() {
    if (typeof document === 'undefined' || !this.state?.dungeon) return;
    if (!this.$('modal').classList.contains('hidden')) { this.boonLater = true; return; }
    const offer = this.actions.offerBoons?.();
    if (!offer?.length) return;
    const card = (o, i) => { const b = boonById(o.id); const r = rarityOf(o.rarity);
      return `<button class="boon-card r-${o.rarity}" data-action="pick-boon" data-value="${i}"><span class="boon-band">${r.label}</span><img class="px boon-art" src="assets/ui/art102/boon_${o.id}.png" alt="" data-fallback="remove"><b>${escapeHtml(b.name)}</b>
        <span>${escapeHtml(b.text)}</span><span class="boon-arrows">${'↑'.repeat(r.arrows)}</span></button>`; };
    const book = (this.state.dungeon.boons ?? []).map((x) => `<span title="${escapeHtml(boonById(x.id)?.name ?? '')}">${img(boonById(x.id)?.icon ?? 'icon_star')}</span>`).join('');
    this.openModal(`<div class="boon-screen"><h2 id="modal-title">Choisis une bénédiction</h2>
      <div class="boon-cards">${offer.map(card).join('')}</div>
      <div class="boon-foot"><span class="muted boon-timer">Choix automatique dans 20 s</span>${book ? `<span class="boon-book" title="Bénédictions prises">📖 ${book}</span>` : ''}</div></div>`);
    clearInterval(this.boonTimer);
    let left = 20;
    this.boonTimer = setInterval(() => {
      left -= 1;
      const t = this.$('modal-card')?.querySelector('.boon-timer');
      if (t) t.textContent = `Choix automatique dans ${left} s`;
      if (left <= 0 || !t) { clearInterval(this.boonTimer); if (t) { this.actions.pickBoon(null); this.closeModal(); } }
    }, 1000);
  }

  // v9.9 (K4) : Conseil du mentor — écran de défaite : meilleur résultat et 3 cartes pour devenir plus fort.
  mentorScreen(title, best, opts = {}) {
    const st = this.state;
    if (!st || typeof document === 'undefined') return;
    if (!this.$('modal').classList.contains('hidden') || document.querySelector('.wb-overlay')) return;
    const tips = mentorTips(st, opts);
    this.mentorTipsShown = tips;
    this.openModal(`<div class="mentor-screen"><h2 id="modal-title">${escapeHtml(title)}</h2>
      ${best ? `<p class="mentor-best">${escapeHtml(best)}</p>` : ''}
      <div class="mentor-head">${img('icon_hero')}<b>Conseil du mentor</b></div>
      <div class="mentor-cards">${tips.map((t, i) => `<button class="mentor-card" data-action="mentor-tip" data-value="${i}">${img(t.icon)}<b>${escapeHtml(t.title)}</b><span>${escapeHtml(t.text)}</span></button>`).join('')}</div>
      <div class="detail-actions"><button class="btn" data-action="close-modal">Continuer</button></div></div>`);
  }

  // Cartes du mentor seules (écrans de fin existants : Tour, Arène).
  mentorCardsHtml(opts = {}) {
    const tips = this.state ? mentorTips(this.state, opts) : [];
    this.mentorTipsShown = tips;
    return `<div class="mentor-head">${img('icon_hero')}<b>Conseil du mentor</b></div><div class="mentor-cards">${tips.map((t, i) => `<button class="mentor-card" data-action="mentor-tip" data-value="${i}">${img(t.icon)}<b>${escapeHtml(t.title)}</b><span>${escapeHtml(t.text)}</span></button>`).join('')}</div>`;
  }

  // Ouvre l'écran d'une carte et pointe la bonne ligne (doigt + halo) une fois le panneau dessiné.
  followTip(t) {
    if (!t) return;
    this.closeModal();
    if (t.tab) this.openTab(t.tab, t.view ?? null);
    if (t.point) this.pointAt(t.point);
  }
  pointAt(sel, tries = 0) {
    if (typeof document === 'undefined') return;
    const el = this.root.querySelector(sel);
    if (!el) { if (tries < 10) setTimeout(() => this.pointAt(sel, tries + 1), 250); return; }
    el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    el.classList.add('mentor-point');
    setTimeout(() => el.classList.remove('mentor-point'), 6000);
  }

  // v9.8 (H9) : mode veille — écran presque noir (économie de batterie sur téléphone), or et étape seulement ; le jeu
  // continue ; un appui n'importe où le quitte.
  // v9.9 (K12) : Veillée au Camp — écran très sombre, le héros endormi près du feu (braises animées à bas régime), le
  // nom de l'étape et l'or qui monte ; rendu du combat coupé ; un appui n'importe où réveille, avec un petit récap.
  sleepMode(on) {
    if (typeof document === 'undefined') return;
    document.getElementById('sleep-layer')?.remove();
    clearInterval(this.sleepTimer);
    const st = this.state;
    if (!on) {
      if (this.sleeping && st && this.vigilStart) {
        const g = st.gold - this.vigilStart.gold, n = Math.max(0, (st.maxStage ?? 1) - this.vigilStart.stage);
        if (g > 0 || n > 0) this.toast(`Pendant la veillée : +${formatNumber(Math.max(0, g))} or${n ? `, ${n} étape${n > 1 ? 's' : ''}` : ''}`, '#ffe27a');
      }
      this.sleeping = false;
      this.userAt = performance.now();
      return;
    }
    this.closeModal?.();
    this.sleeping = true;
    this.vigilStart = { gold: st?.gold ?? 0, stage: st?.maxStage ?? 1 };
    const el = document.createElement('div');
    el.id = 'sleep-layer';
    el.innerHTML = `<div class="vg-scene"><img class="px" src="assets/ui/art98/camp_night.png" alt=""><i class="vg-ember"></i><i class="vg-ember"></i><i class="vg-ember"></i></div>
      <div class="sl-box"><span class="sl-stage"></span><b class="sl-gold num"></b><small>Touche pour réveiller l'équipe</small></div>`;
    const wake = () => this.sleepMode(false);
    el.addEventListener('pointerdown', wake);
    el.addEventListener('click', wake);
    document.addEventListener('keydown', wake, { once: true });
    document.body.appendChild(el);
    this.updateVigil(true);
    this.sleepTimer = setInterval(() => this.updateVigil(true), 2000);
  }
  updateVigil(force = false) {
    if (!force || !this.sleeping) return;
    const st = this.state, el = document.getElementById('sleep-layer');
    if (!st || !el) return;
    el.querySelector('.sl-gold').textContent = `${formatNumber(st.gold)} or`;
    el.querySelector('.sl-stage').textContent = `${zoneForStage(st.stage).name} ${stageLabel(st.stage)}`;
  }


  // v9.8 (H6) : duel de rang — 30 s comptées en 3 s à l'écran : la barre du gardien descend, puis victoire ou défaite.
  rankDuel() {
    const st = this.state;
    const out = st && duelOutcome(st, computeHeroStats(st).dps);
    if (!out) return;
    const art = img(BOSSES[out.guardian.type]?.sprite ?? 'icon_boss', 'rank-foe');
    this.openModal(`<div class="victory-screen rank-duel"><h2 id="modal-title">Duel : ${escapeHtml(out.rank.name)}</h2>
      <div class="rd-field"><span class="rd-hero">${img('menu_hero')}</span><b>VS</b><span class="rd-foe">${art}</span></div>
      <div class="rd-bar"><i style="width:100%"></i></div><p class="rd-time num">30 s</p><div class="rd-out"></div></div>`);
    const card = this.$('modal-card');
    const bar = card.querySelector('.rd-bar i'), time = card.querySelector('.rd-time');
    const T = this.calm ? 1 : 3000, t0 = performance.now();
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / T);
      bar.style.width = `${Math.max(0, 100 - out.pct * 100 * Math.min(1, k / Math.max(out.pct, 0.001)))}%`;
      time.textContent = `${Math.ceil(30 * (1 - k))} s`;
      if (k < 1) { requestAnimationFrame(tick); return; }
      if (out.won) { const r = this.actions.winRank(); card.querySelector('.rd-out').innerHTML = `<b class="gold-text">Victoire ! Rang ${escapeHtml(r?.name ?? '')}</b><p>+3 % de dégâts pour toujours, nouveau titre.</p><button class="btn btn-gold" data-action="close-modal">Super !</button>`; }
      else card.querySelector('.rd-out').innerHTML = `<b class="bad">Gardien à ${Math.round((1 - out.pct) * 100)} %</b><p>Renforce-toi (équipement, améliorations), puis réessaie.</p><button class="btn" data-action="close-modal">Fermer</button>`;
    };
    requestAnimationFrame(tick);
  }

  // v9.8 (G6) : au déblocage, l'icône du système vole du parchemin jusqu'à son bouton de menu.
  unlockFly(questId) {
    if (typeof document === 'undefined' || this.calm) return;
    const tab = QUEST_SYS[questId];
    const from = this.$('next-unlock')?.getBoundingClientRect();
    const menu = MENUS.find((m) => m.tabs.includes(tab));
    const to = menu && this.root.querySelector(`#tabs button[data-menu="${menu.id}"]`)?.getBoundingClientRect();
    if (!from || !to || !tab) return;
    const el = document.createElement('img');
    el.className = 'px unlock-fly';
    el.src = icon(SUB_ICONS[tab] ?? 'icon_star');
    el.style.left = `${from.left + 8}px`; el.style.top = `${from.top - 10}px`;
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.style.transform = `translate(${to.left + to.width / 2 - from.left - 24}px, ${to.top + to.height / 2 - from.top - 6}px) scale(.6)`; el.style.opacity = '.2'; });
    setTimeout(() => el.remove(), 1100);
  }

  // v9.8 (I5/J1) : écran de résultat générique — titre, gains de bonus en grosses lignes, un gros bouton.
  bonusResult(title, before = {}, after = {}) {
    const LABEL = { damagePct: 'dégâts', damageMultPct: 'dégâts (×)', attackSpeedPct: 'vitesse', maxHpPct: 'PV', maxHpMultPct: 'PV (×)', goldPct: 'or', goldMultPct: 'or (×)',
      xpPct: 'XP', critChance: 'critique', damageVsBossPct: 'dégâts aux boss', damageVsNormalPct: 'dégâts aux monstres', regenPct: 'régénération', skillCooldownPct: 'recharge', dropChance: 'butin' };
    const rows = Object.keys(LABEL).map((k) => [k, (after[k] ?? 0) - (before[k] ?? 0)]).filter(([, d]) => Math.abs(d) >= 0.05)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 5)
      .map(([k, d]) => `<li><b class="good num">${d > 0 ? '+' : ''}${formatDecimal(d)} %</b> ${LABEL[k]}</li>`).join('');
    this.openModal(`<div class="victory-screen"><h2 id="modal-title">${escapeHtml(title)}</h2>
      ${rows ? `<ul class="result-list">${rows}</ul>` : ''}<div class="detail-actions"><button class="btn btn-gold" data-action="close-modal">Super !</button></div></div>`);
  }

  // v9.8 (G3) : coffre qui s'ouvre en gros plan, les récompenses en sortent.
  chestReveal(given, title = 'Journée accomplie !', prize = null) {
    // v9.11 (7) : écran de récompense (coffre qui s'ouvre) aussi pour les tâches et les Chroniques.
    this.openModal(`<div class="chest-reveal"><div class="cr-chest">${img('icon_chest')}</div><h2 id="modal-title">${escapeHtml(title)}</h2>
      <div class="cr-loot">${rewardIcons(given, 'named')}</div>${prize ? `<div class="cr-prize">🎁 ${escapeHtml(prize)}</div>` : ''}<div class="detail-actions"><button class="btn btn-gold" data-action="close-modal">Super !</button></div></div>`);
  }

  // v9.8 (C1) : après « Récupérer », une flèche dorée pointe le bouton utile (équipe conseillée, sinon Équipement).
  adviceArrow() {
    const st = this.state ?? this.bootState;
    if (!st || typeof document === 'undefined') return;
    const adv = teamAdviceV965(st);
    const menu = adv && !adv.same && adv.gain >= 0.03 ? 'team' : 'hero';
    const btn = this.root.querySelector(`#tabs button[data-menu="${menu}"]`);
    if (!btn) return;
    document.querySelector('.gold-arrow')?.remove();
    const r = btn.getBoundingClientRect();
    const arrow = document.createElement('div');
    arrow.className = 'gold-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    // v10.13.2 : menu en bas de l'écran (téléphone) : la flèche pointe vers le bas, au-dessus du bouton (avant : sur le bouton voisin).
    const below = r.top > window.innerHeight * 0.6;
    arrow.textContent = below ? '▼' : '◀';
    if (below) arrow.classList.add('down');
    // v10.34 : la flèche ne touche plus le bouton visé ni ses voisins (avant : collée sur « Équipe » et sur le cadre du
    // panneau au PC). Boîte fixe 18x16 (v1034-fleche.css), 5 px au-dessus du bouton ; coordonnées divisées par le zoom
    // CSS de la page (1920x1080 : zoom 125 %, la flèche partait sous l'écran).
    const z = parseFloat(document.documentElement.style.zoom) || 1;
    arrow.style.left = `${Math.round(below ? (r.left + r.width / 2) / z - 9 : r.right / z + 5)}px`;
    arrow.style.top = `${Math.round(below ? r.top / z - 5 - 16 : (r.top + r.height / 2) / z - 8)}px`;
    document.body.appendChild(arrow);
    const done = () => arrow.remove();
    btn.addEventListener('click', done, { once: true });
    setTimeout(done, 8000);
  }

  // v9.6.5 (9.6) : le retour propose un ajustement concret (équipe conseillée, sinon équipement).
  returnAdvice() {
    const st = this.state ?? this.bootState;
    if (!st) return '';
    const adv = teamAdviceV965(st);
    if (adv && !adv.same && adv.gain >= 0.03) {
      return `<p class="return-advice">Conseil : une autre équipe ferait <b class="good">+${Math.round(adv.gain * 100)} %</b> de dégâts. <button class="btn btn-primary small" data-action="apply-team">Placer cette équipe</button></p>`;
    }
    return `<p class="return-advice muted">Conseil : vérifie ton équipement (Sac › Équiper le meilleur) avant de repartir.</p>`;
  }

  // v9.3.8 (4) : série de connexion — fenêtre du jour à l'ouverture (calendrier de 7 jours, gros lot au jour 7).
  showLoginPopup(tries = 0) {
    // v9.8 (H4) : la Roue du jour remplace le calendrier à l'ouverture (la connexion se récupère avec « Tout récupérer »).
    if (!this.state || !wheelReady(this.state)) return;
    // v9.7.1 : fenêtres en file — attend la fin d'une autre fenêtre, d'une cinématique ou du tutoriel au lieu de s'empiler.
    if (!this.$('modal').classList.contains('hidden') || document.querySelector('.cinematic, .tour, #prologue, .summon-fx, .levelup, .level-up')) {
      if (tries < 60) setTimeout(() => this.showLoginPopup(tries + 1), 2000);
      return;
    }
    this.showWheel();
  }

  // v9.3.8 (4) : « Tout récupérer ×2 » au retour, une fois par jour (une raison de revenir).
  canDoubleOffline(summary) {
    const today = new Date().toDateString();
    return summary.totalGold > 0 && summary.elapsedSeconds >= 600 && this.state?.ui?.doubleDay !== today;
  }

  // v9.1.0 : une seule façon d'ouvrir une fenêtre — rôle dialog, focus sur le premier bouton, Tab qui boucle
  // dans la fenêtre (shortcuts.js), focus rendu à l'élément d'avant à la fermeture.
  // v9.11 (5) : schéma illustré des éléments (remplace la ligne « 🔥 › 🍃 › 💧 › 🔥 · ☀ ⇄ ☾ » de l'Équipement).
  elementsHelp() {
    const E = { red: ['🔥', 'Feu', '#ff5a3c'], green: ['🍃', 'Nature', '#4cd26a'], blue: ['💧', 'Eau', '#3ca8ff'], light: ['☀', 'Lumière', '#ffe27a'], dark: ['☾', 'Ténèbres', '#a46bff'] };
    const node = (k, x, y) => `<div class="el-node" style="left:${x}%;top:${y}%;--c:${E[k][2]}"><span>${E[k][0]}</span><b>${E[k][1]}</b></div>`;
    this.openModal(`<h2 id="modal-title">Les éléments</h2>
      <div class="el-diagram">${node('red', 50, 8)}${node('green', 86, 70)}${node('blue', 14, 70)}
        <svg viewBox="0 0 100 100" aria-hidden="true"><defs><marker id="elar" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#ffd36a"/></marker></defs>
          <path d="M58,24 L78,58" stroke="#ffd36a" stroke-width="2" marker-end="url(#elar)"/><path d="M74,74 L28,74" stroke="#ffd36a" stroke-width="2" marker-end="url(#elar)"/><path d="M22,58 L42,24" stroke="#ffd36a" stroke-width="2" marker-end="url(#elar)"/></svg></div>
      <p class="el-rule"><b class="good">+50 %</b> de dégâts contre l'élément que la flèche vise · <b class="bad">−30 %</b> dans l'autre sens.</p>
      <div class="el-pair">${node('light', 30, 50)}<span class="el-vs">⇄</span>${node('dark', 70, 50)}</div>
      <p class="el-rule">Lumière et Ténèbres se blessent l'une l'autre : <b class="good">+50 %</b> dans les deux sens.</p>
      <div class="modal-actions"><button class="btn btn-gold" data-action="close-modal">Compris</button></div>`);
  }

  openModal(html) {
    const modal = this.$('modal');
    if (modal.classList.contains('hidden')) this.modalReturn = document.activeElement;
    const card = this.$('modal-card');
    card.innerHTML = html;
    const title = card.querySelector('h2');
    if (title && !title.id) title.id = 'modal-title';
    // v10.14.2 (B10) : téléphone — une fenêtre qu'on peut fermer a son ✕ à droite, sur la même ligne que le titre centré (le Menu a déjà le sien).
    if (this.root.classList.contains('m-phone') && title?.parentElement === card && card.querySelector('[data-action="close-modal"]') && !card.querySelector('.drawer-close')) {
      title.insertAdjacentHTML('beforebegin', '<button type="button" class="btn small m-modal-x" data-action="close-modal" aria-label="Fermer">✕</button>');
    }
    modal.classList.remove('hidden');
    setTimeout(() => {
      if (modal.classList.contains('hidden') || card.contains(document.activeElement)) return;
      (card.querySelector('input:not([type=hidden]), .btn-primary, .btn-gold, button') ?? card).focus({ preventScroll: true });
    }, 20);
  }

  closeModal() {
    this.claimsOpen = false;
    this.$('modal').classList.add('hidden');
    const back = this.modalReturn;
    this.modalReturn = null;
    if (back?.isConnected && typeof back.focus === 'function') back.focus({ preventScroll: true });
  }
}

// v9.7.1 (lot 5) : lexique d'un appui — la première occurrence de chaque terme (texte hors balises et hors boutons) devient
// touchable ; un appui affiche sa phrase d'explication.
function lexify(html) {
  if (html.includes('m-frame m-hero')) return html; // v10.12 (hero) : pas de mots soulignés (cibles de 16 px) dans les écrans Héros du kit mobile
  const seen = new Set();
  let inButton = 0;
  return html.replace(/(<[^>]*>)|([^<]+)/g, (m, tag, text) => {
    if (tag) {
      if (/^<(button|select|option|textarea|label)\b/i.test(tag)) inButton += 1;
      else if (/^<\/(button|select|option|textarea|label)>/i.test(tag)) inButton = Math.max(0, inButton - 1);
      return tag;
    }
    if (inButton) return text;
    let out = text;
    for (const term of GLOSSARY_TERMS) {
      if (seen.has(term)) continue;
      const re = new RegExp(`(^|[^\\p{L}])(${term})(?![\\p{L}])`, 'u');
      if (re.test(out)) { seen.add(term); out = out.replace(re, `$1<span class="lex" role="button" tabindex="0" data-lex="${term}">$2</span>`); }
    }
    return out;
  });
}

// v10.35 : rangées de pastilles qui défilent sur le côté (même liste que v1034-chips.css) : la pastille choisie y est ramenée en vue.
const CHIP_ROWS = '.m-chips, .mp-chips, .m-tabs, .m-modes, .sc-chips, .eq-tabs, .em-bag-tabs, #panel-subtabs, .ct-floors, .fest-steps, .ev-rw-row';

// v10.35 : keepTabsVisible (la rangée d'onglets active reste visible) · v10.36 : déplacée dans keep-tabs.js (aussi utilisée par le Bastion et les Talents).

// v10.36 : téléphone, fiche « Détails de l'équipement » (toute la fiche défile) : après Améliorer / Reforger / Changer,
// la fiche remonte juste assez pour montrer les onglets et le haut du panneau (sinon le changement se faisait sous le bas de l'écran).
// v10.43 (A-2) : PC de moins de 1100 px de large, la fiche d'objet est SOUS le personnage et le Sac (v1043-cadrage.css, n° 7).
// Quand on touche un objet, le cadre défile jusqu'à elle si elle est hors de vue (une seule lecture de taille, après le rendu).
function showDeskDetails(root) {
  if (!root || root.classList?.contains('m-phone') || window.innerWidth >= 1100) return;
  const cols = root.querySelector('#panel .m-frame.de > .de-cols');
  const det = cols?.querySelector(':scope > .de-det');
  if (!det || cols.scrollHeight <= cols.clientHeight) return;
  const c = cols.getBoundingClientRect(), d = det.getBoundingClientRect();
  if (d.top > c.bottom - 120 || d.top < c.top || d.bottom > c.bottom + 1) cols.scrollTo({ top: cols.scrollTop + d.top - c.top - 6, behavior: 'smooth' });
}

function showItemDock(root) {
  if (!root?.classList?.contains('m-phone')) return;
  const body = root.querySelector('#eq-sheet > .m-sheet-body');
  const dock = body?.querySelector('.em-dock');
  if (!dock || body.scrollHeight <= body.clientHeight) return;
  const gap = dock.getBoundingClientRect().top - body.getBoundingClientRect().top;
  if (gap > body.clientHeight * 0.45) body.scrollTop += gap - 8;
}

// v10.37.1 : positions de défilement d'une fiche du kit mobile (elle-même et ses zones qui défilent), repérées par classe et rang.
function sheetScrolls(sheet) {
  const out = [];
  if (sheet.scrollTop) out.push(['', 0, sheet.scrollTop]);
  for (const el of sheet.querySelectorAll('[class]')) {
    if (!el.scrollTop) continue;
    const cls = el.classList[0];
    const end = el.scrollTop >= el.scrollHeight - el.clientHeight - 2; // tout en bas : on y reste même si la fiche s'allonge (ligne ajoutée après « Améliorer »)
    out.push([cls, [...sheet.getElementsByClassName(cls)].indexOf(el), end ? Infinity : el.scrollTop]);
  }
  return out;
}
function restoreSheetScrolls(sheet, list) {
  for (const [cls, i, top] of list ?? []) {
    const el = cls ? sheet.getElementsByClassName(cls)[i] : sheet;
    if (el) el.scrollTop = top === Infinity ? el.scrollHeight : top;
  }
}

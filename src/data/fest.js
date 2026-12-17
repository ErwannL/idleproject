// v10.14 : FÊTES DU MOIS — le système d'événements (docs/evenements-v1014.md).
// v10.23 (B) : SEUL moteur d'événements à partir de janvier 2027 (l'ancien calendrier 9.2.9 s'arrête le 27/12/2026 à minuit).
// Cycle du mois (image 08 du prompt 10.23) : jours 1 à 14 grand événement, 15 à 28 événement secondaire, 29 à la fin du mois
// échange (boutique seule, annonce du mois suivant ; pas d'échange en février de 28 jours). La grande fête n'a plus d'échange à
// elle : elle finit le 15 à 0 h (monnaie restante → éclats). Configuration d'un mois : data/seasons/AAAA-MM.js (festMonth).
// Chaque mois civil porte deux événements, suivis chacun de 2 jours d'échange (boutique seule) :
//   - la GRANDE FÊTE (jours 1 à 14) : le héros du mois à invoquer (bannière vedette), la Carte du héros (30 étapes),
//     le World Boss du thème, les jalons d'invocation, des missions du jour et de la fête, une boutique de fête ;
//   - la PETITE FÊTE (du 17 à l'avant-dernier jour − 2) : plus légère, un héros ET un familier gratuits à farmer sur
//     un sentier (monnaie gagnée en jouant), des missions et une boutique.
// Seule dépendance : data/grand-bosses.js (données pures, sans import) pour les géants v10.15.
// Fichier lu par le jeu (core/fest.js), par le serveur (server/live.mjs : calendrier programmé
// d'un coup) et par les tests. Les 6 premiers mois sont écrits à la main (FEST_MONTHS) ; au-delà, la rotation
// automatique (festMonth) prend le relais à partir des listes FEST_POOLS.

import { GIANTS, GIANT_ORDER, READY_GIANTS, eventBossAt, sanitizeBoss14 } from './grand-bosses.js'; // v10.15 : géants dans les rotations
import { AURORA_ID, AURORA_FEST, auroraOpen, auroraSheet, auroraStart } from './aurora-fest.js'; // v10.22 : Festival des Aurores (fête hors série)
import { SECONDARY_MODES, SECONDARY_ORDER, seasonIdReady, seasonOf } from './seasons/index.js'; // v10.23 (B) : configuration des mois
import { sanitizeSurvival } from './event-survival.js'; // v10.23 lot C-3

import { sanitizeExp } from './event-relics.js'; // v10.23 lot C-1 : rec.fest.exp
import { sanitizeEventHero } from './event-units.js'; // v10.23 lot C-4 : copies du héros gratuit (rec.fest.hero)
import { WEEK2_SHOP, sanitizeSecondary } from './event-tower.js'; // v10.23 lot D-1 : Tour des Épreuves, Semaine 2, boutique 2

const DAY = 86400000;

export const FEST_RULES = {
  firstMonth: '2027-01', // v10.23 : premier mois géré par les Fêtes (avant : le Festival des Aurores, puis l'échange du 28 au 31/12)
  rotationStart: '2027-02', // v10.23 : mois n° 0 des rotations (FEST_POOLS, festBoss) : février 2027 garde ses unités de la 10.14
  grandDays: 14, // jours de jeu de la grande fête (du 1er au 14)
  // v10.23 : jours du mois où finissent le grand événement et le secondaire (exclus) ; du 29 à la fin du mois : échange.
  cycle: { grandEnd: 15, secondaryEnd: 29 },
  pauseDays: 0, // v10.23 : plus d'échange après la grande fête (avant : 2) ; l'échange du mois est la fin du secondaire (feuille.pauseDays)
  monthsAhead: 24, // feuilles connues du catalogue live (2 ans) ; au-delà : nouvelle mise à jour
  // Carte du héros (grande fête) : 3 régions × 10 étapes, combat automatique résolu d'un coup (comme l'Expédition).
  map: {
    regions: 3, stagesPerRegion: 10, fightSeconds: 30,
    stageScale: { from: 0.55, per: 0.022 }, // étape n : record × (0,55 + 0,022 n) → de 0,57 à 1,21 × le record
    // v10.25 : PV du gardien = dégâts de l'équipe en 30 s au 1er combat de la fête × (0,4 + 0,05 n) : étape 1 à 45 %, étape 10 à 90 %,
    // étape 30 à 1,9 × la force de départ. Avant, le niveau suivait le record : l'étape 1 était souvent impossible.
    guardian: { from: 0.4, per: 0.05 },
    // Test du grand événement : la courbe ci-dessus ne servait JAMAIS pour un joueur à son record. Les PV du gardien étaient
    // min(PV du niveau « record × 0,57 à 1,21 », courbe) et le premier terme est des centaines de fois plus petit que 30 s de
    // dégâts d'un joueur à son record (compte de 7 jours : 1,2 M demandés pour 3,4 Md de force) : les 30 étapes tombaient en
    // 3 min 30, toutes à 3 étoiles, le premier jour. Maintenant le gardien suit seulement la courbe (force figée au 1er
    // combat), plus douce au début : étape 1 à 28 % (3 étoiles), étape 10 à 60 %, étape 21 à 98 %, étape 30 à 1,3 × la force
    // de départ (reliques « Dégâts dans l'Expédition » et progrès des 14 jours pour finir).
    // v10.39 (agent 7) : vérifiée sur 3 comptes simulés (tools/sim-compte.mjs, graines 1 à 3 ; force de l'équipe relevée chaque
    // soir) : avec la droite 0,25 + 0,035 n (étape 30 = 1,3 × la force de départ), les 30 étapes tombaient au jour 2 à 5 pour
    // TOUS les comptes (la force double en quelques jours, même après 30 jours de jeu). Une droite ne peut pas donner à la fois
    // ≈ 20 étapes le 1er jour et l'étape 30 vers les jours 8 à 10 : la courbe devient géométrique, la force demandée DOUBLE
    // toutes les 10 étapes : étape 1 à 0,27 (3 étoiles), étape 10 à 0,5, étape 20 à 1 (la force de départ), étape 30 à 2.
    // Résultats (relique +10 % dès l'étape 5) : 1er jour 21 à 23 étapes ; étape 30 au jour 5, 6 et 10 pour le compte de 30 jours
    // (Renaissance pendant l'événement), 2 à 4 pour le compte de 7 jours (il double sa force en 2 jours), 1 à 3 au jour 46 ;
    // étoiles à la fin : 90 pour les comptes de 7 et 46 jours, 78 à 86 pour celui de 30 jours (sa Renaissance coupe 1 à 2 jours).
    // part(n) = from × 2^(n / double) (sans `double` : l'ancienne droite from + per × n).
    guardianV2: { from: 0.25, double: 10 },
    stageCoins: 14, regionCoins: 60, fragmentStage: 30, bossUnlockStage: 10,
    featuredBonus: 0.25, // +25 % de monnaie aux étapes quand le héros du mois est dans l'équipe
  },
  boss: { attemptsPerDay: 3, coinsBase: 6, coinsPerTier: 3 }, // World Boss : 6 + 3 par palier atteint
  // Jalons d'invocation (grande fête) : invocations sur la bannière limitée pendant la fête.
  summonSteps: [
    { at: 10, give: { gems: 300 } },
    { at: 30, give: { ticketLimited: 3 } },
    { at: 50, give: { ssrFragment: 1 } },
    { at: 80, give: { ticketLimited: 5 } },
    { at: 120, give: { ssrFragment: 1, gems: 500 } },
  ],
  // Petite fête : un peu de monnaie en jouant (1 par 150 monstres, 1 par boss), 25 au plus par jour.
  trickle: { kills: 150, bosses: 1, dailyCap: 25 },
  // Mode de la grande fête : la BRÈCHE (10 paliers, une bénédiction à choisir entre deux paliers, 3 cœurs).
  // Entrées : 2 par jour, jusqu'à 6 en réserve. Combat résolu d'un coup (dégâts × durée contre les PV du gardien).
  rift: {
    floors: 10, perDay: 2, maxStock: 6, hearts: 3, fightSeconds: 30,
    scale: { from: 0.75, per: 0.07 }, // palier n : record × (0,75 + 0,07 n) → de 0,82 à 1,45 × le record
    coins: { base: 6, per: 2 }, // palier n gagné : 6 + 2 n (avant bénédictions)
    firstClear: { 5: { ticketLimited: 1 }, 10: { ticketLimited: 2, gems: 200 } }, // une fois par fête
  },
  // v10.39 : OR QUI SUIT LA PROGRESSION (core/fest.js festGoldFor). Un montant d'or fixe de l'événement (20 000, 50 000)
  // devient un plancher : le joueur reçoit au moins `minutesPer10k` minutes de son gain d'or actuel par tranche de 10 000
  // (20 000 → 30 min, 50 000 → 75 min). Une minute de chasse ≈ `killsPerMinute` ennemis de l'étape de la partie, avec les
  // bonus d'or du héros. Mesuré avec le vrai moteur (offline.js measureFarmRate) : comptes de 7 jours (graines 1 et 2), la
  // meilleure étape de chasse rapporte 3e5 à 5e5 or/min, l'estimation donne 2,2e5 et 5,4e5 ; compte de 30 jours 6,5e6 pour
  // 1,3e7 ; fin de jeu (tests/fixtures/endgame.json) 2,2e17 pour 7,7e16. Exemple : 20 000 → 6,7e6 au jour 7, 3,8e8 au
  // jour 30, 2,3e18 en fin de jeu (débutant : 20 000).
  gold: { killsPerMinute: 20, minutesPer10k: 15 },
  leftoverShards: 10, // monnaie restante à la fin de l'échange : convertie en éclats (10 par pièce), jamais perdue
  // Missions du jour : 3 tirées chaque jour dans la liste de la fête (même tirage pour tous les joueurs).
  dailyCount: 3,
};

// Missions possibles (types comptés par core/missions.js → trackMissions). `tab` : bouton « Y aller ».
export const FEST_MISSION_TYPES = {
  login: { label: 'Se connecter', tab: null },
  kills: { label: 'Vaincre {n} monstres', tab: null },
  bosses: { label: 'Vaincre {n} boss', tab: 'boss' },
  dungeons: { label: 'Terminer {n} donjons', tab: 'dungeons' },
  summons: { label: 'Faire {n} invocations', tab: 'summon' },
  upgrades: { label: 'Faire {n} améliorations', tab: 'forge' },
};
// Missions du jour : { type, n, coins }.
const DAILY_GRAND = [
  { type: 'login', n: 1, coins: 10 }, { type: 'kills', n: 600, coins: 15 }, { type: 'bosses', n: 5, coins: 15 },
  { type: 'dungeons', n: 2, coins: 15 }, { type: 'summons', n: 10, coins: 15 }, { type: 'upgrades', n: 5, coins: 10 },
];
const DAILY_LIGHT = [
  { type: 'login', n: 1, coins: 10 }, { type: 'kills', n: 500, coins: 15 }, { type: 'bosses', n: 4, coins: 15 },
  { type: 'dungeons', n: 2, coins: 15 }, { type: 'upgrades', n: 5, coins: 10 },
];
// Missions de la fête (toute sa durée) : { id, type, n, coins, give }.
const EVENT_GRAND = [
  { id: 'g_kills', type: 'kills', n: 6000, coins: 40, give: { ticketPermanent: 3 } },
  { id: 'g_bosses', type: 'bosses', n: 40, coins: 40, give: { ticketPet: 3 } },
  { id: 'g_dungeons', type: 'dungeons', n: 12, coins: 40, give: { keys: 3 } },
  { id: 'g_summons', type: 'summons', n: 40, coins: 40, give: { ticketLimited: 2 } },
  { id: 'g_upgrades', type: 'upgrades', n: 40, coins: 30, give: { shards: 400 } },
  { id: 'g_login', type: 'login', n: 10, coins: 50, give: { gems: 300 } },
];
const EVENT_LIGHT = [
  { id: 'l_kills', type: 'kills', n: 4000, coins: 25, give: { ticketPermanent: 2 } },
  { id: 'l_bosses', type: 'bosses', n: 25, coins: 25, give: { ticketPet: 2 } },
  { id: 'l_dungeons', type: 'dungeons', n: 8, coins: 25, give: { keys: 2 } },
  { id: 'l_upgrades', type: 'upgrades', n: 25, coins: 20, give: { shards: 300 } },
  { id: 'l_login', type: 'login', n: 7, coins: 30, give: { gems: 200 } },
];
export const FEST_MISSIONS = { grand: { daily: DAILY_GRAND, event: EVENT_GRAND }, light: { daily: DAILY_LIGHT, event: EVENT_LIGHT } };
// v10.23 lot C-5 : missions en 5 onglets (Jour, Événement, Boss, Défis, Semaine 2) et nouveaux types (C7).
// Les compteurs sont envoyés une seule fois par les lots C-1 à C-3 (trackMissions) : ici, seulement des listes.
// `pct` (boss_damage) : objectif = part des PV du World Boss du mois (son échelle dépend du joueur, core/event-boss.js).
// `ssrFragment` : fragment Légendaire universel, 1 par mois au plus (drapeau rec.fragment du grand événement, partagé avec la
// Carte) ; déjà pris ce mois-ci → FEST_FRAGMENT_SUBSTITUTE à la place. Pas de nouvelle monnaie (v10.28.0 C : essences ajoutées pour monter le héros gratuit au max).
Object.assign(FEST_MISSION_TYPES, {
  expedition_stages: { label: 'Franchir {n} étapes de l\'Expédition', tab: 'hub:adventure' },
  expedition_stars: { label: 'Gagner {n} étoiles d\'Expédition', tab: 'hub:adventure' },
  boss_damage: { label: 'Infliger {n} dégâts au World Boss', tab: 'hub:boss' },
  survival_wave: { label: 'Atteindre la vague {n} en Survie', tab: 'hub:survival' },
  challenge_clears: { label: 'Réussir {n} défis', tab: 'hub:adventure' },
  relics_found: { label: 'Trouver {n} reliques', tab: 'hub:adventure' },
});
FEST_MISSIONS.aurora = { daily: DAILY_GRAND, event: [...EVENT_GRAND] }; // le Festival des Aurores garde ses listes de la 10.22
EVENT_GRAND.push(
  { id: 'g_exp_stages', type: 'expedition_stages', n: 30, coins: 50, give: { gems: 300 } },
  { id: 'g_exp_stars', type: 'expedition_stars', n: 60, coins: 50, give: { grimoire: 20 } },
  { id: 'g_exp_stars90', type: 'expedition_stars', n: 90, coins: 60, give: { ascension: 10 }, copy: 'freeHero' }, // v10.28.0 C : + 1 exemplaire du héros gratuit (clé 'stars90')
  { id: 'g_relics', type: 'relics_found', n: 6, coins: 40, give: { shards: 500 } },
);
FEST_MISSIONS.grand.boss = [
  { id: 'b_10', type: 'boss_damage', pct: 0.1, coins: 30, give: { gold: 20000 } },
  { id: 'b_25', type: 'boss_damage', pct: 0.25, coins: 40, give: { ticketLimited: 1 } },
  { id: 'b_50', type: 'boss_damage', pct: 0.5, coins: 50, give: { gems: 200 } },
  { id: 'b_100', type: 'boss_damage', pct: 1, coins: 60, give: { ssrFragment: 1 } },
];
FEST_MISSIONS.grand.challenges = [
  { id: 'c_1', type: 'challenge_clears', n: 1, coins: 20, give: { gems: 100 } },
  { id: 'c_3', type: 'challenge_clears', n: 3, coins: 30, give: { grimoire: 15 } },
  { id: 'c_5', type: 'challenge_clears', n: 5, coins: 40, give: { ticketLimited: 2 } },
  { id: 'v_10', type: 'survival_wave', n: 10, coins: 20, give: { ascension: 5 } },
  { id: 'v_25', type: 'survival_wave', n: 25, coins: 30, give: { mastery: 6 } }, // v10.28.0 C : 600 éclats → 6 essences
  { id: 'v_40', type: 'survival_wave', n: 40, coins: 40, give: { gems: 250 } },
];
FEST_MISSIONS.light.week2 = EVENT_LIGHT; // Semaine 2 : les missions du secondaire (jours 15 à 28)
export const FEST_MISSION_TABS = ['daily', 'event', 'boss', 'challenges', 'week2'];
export const FEST_FRAGMENT_SUBSTITUTE = { gems: 300 };
// fin v10.23 lot C-5

// Sentier de la petite fête : on avance au total de monnaie GAGNÉE (dépenser ne fait pas reculer).
// `hero` / `pet` : un exemplaire du héros / familier gratuit de la fête (déjà au maximum : sa conversion habituelle).
export const LIGHT_PATH = [
  { at: 20, give: { gems: 100 } },
  { at: 45, give: { shards: 300 } },
  { at: 75, hero: true },
  { at: 110, give: { ticketPermanent: 2 } },
  { at: 150, pet: true },
  { at: 195, give: { keys: 3 } },
  { at: 245, give: { ticketPet: 3 } },
  { at: 300, hero: true },
  { at: 360, give: { gems: 300 } },
  { at: 425, pet: true },
  { at: 495, give: { ticketLimited: 3 } },
  { at: 570, hero: true, pet: true },
];

// Boutiques. `copy: 'hero' | 'pet' | 'featured'` : un exemplaire de l'unité de la fête. Prix en monnaie de la fête.
export const FEST_SHOPS = {
  grand: [
    { id: 'lim', give: { ticketLimited: 1 }, price: 40, stock: 15 },
    { id: 'frag', give: { ssrFragment: 1 }, price: 180, stock: 1 },
    { id: 'perm', give: { ticketPermanent: 1 }, price: 30, stock: 10 },
    { id: 'pet', give: { ticketPet: 1 }, price: 25, stock: 8 },
    { id: 'grimoire', give: { grimoire: 10 }, price: 15, stock: 8 }, // v10.28.0 C : stock 6 → 8
    { id: 'ascension', give: { ascension: 5 }, price: 20, stock: 10 }, // v10.28.0 C : stock 4 → 10
    { id: 'mastery', give: { mastery: 3 }, price: 25, stock: 8 }, // v10.28.0 C : essences de maîtrise (héros gratuit au max)
    { id: 'keys', give: { keys: 2 }, price: 15, stock: 5 },
    { id: 'shards', give: { shards: 300 }, price: 10, stock: 10 },
    { id: 'freehero', copy: 'freeHero', price: 150, stock: 1 }, // v10.23 lot C-5 : copie du héros gratuit (grantFreeHeroCopy 'shop')
  ],
  light: [
    { id: 'hero', copy: 'hero', price: 120, stock: 2 },
    { id: 'pet', copy: 'pet', price: 100, stock: 2 },
    { id: 'lim', give: { ticketLimited: 1 }, price: 40, stock: 5 },
    { id: 'perm', give: { ticketPermanent: 1 }, price: 30, stock: 5 },
    { id: 'pett', give: { ticketPet: 1 }, price: 25, stock: 5 },
    { id: 'keys', give: { keys: 2 }, price: 15, stock: 4 },
    { id: 'shards', give: { shards: 300 }, price: 10, stock: 8 },
    ...WEEK2_SHOP, // v10.23 lot D-1 : boutique de la 2e partie du mois (grimoires, pierres d'ascension)
  ],
};

// ROTATIONS. Chaque liste tourne d'un cran par mois ; sa longueur fixe le délai minimal avant un retour
// (5 héros vedettes → pas de retour avant 5 mois). Ajouter une unité dessinée = l'ajouter à sa liste.
export const FEST_POOLS = {
  featured: ['demon_queen', 'sylvan_guardian', 'archangel', 'shadow_lord', 'ice_empress'], // SSR (bannière limitée)
  boss: ['titan_ember', 'titan_thorn', 'titan_sun', 'titan_void', 'titan_tide', 'colossus', 'titan_storm', 'titan_moon'], // data/grand-bosses.js
  freeHero: ['rose_blade', 'elf_archer', 'high_priest', 'ninja', 'witch', 'barbarian'], // SR alliés
  freePet: ['crystal_hedgehog', 'fairy', 'golem', 'owl'], // familiers rares et épiques
  zone: [5, 0, 7, 9, 4, 8, 2, 1], // décor de la Carte du héros (index de data/zones.js), aligné sur le boss
};

// Les 6 premiers mois, écrits à la main (thèmes, noms, monnaies). Les unités suivent la rotation ci-dessus.
export const FEST_MONTHS = [
  {
    month: '2027-02',
    grand: { art: { key: 'assets/ui/art1014/fest_2027-02-g_key.png', regions: ['assets/ui/art1014/fest_2027-02-g_r1.png', 'assets/ui/art1014/fest_2027-02-g_r2.png', 'assets/ui/art1014/fest_2027-02-g_r3.png'], arena: 'assets/ui/art1014/fest_2027-02-g_arena.png', currency: 'assets/ui/art1014/fest_2027-02-g_coin.png' }, title: 'Fête des Cœurs ardents', tagline: 'La Reine démone ouvre son bal de braises.', currency: 'Cœurs de braise', regions: ['Jardins rougeoyants', 'Salle du bal', 'Trône des braises'] },
    light: { art: { key: 'assets/ui/art1014/fest_2027-02-l_key.png', path: 'assets/ui/art1014/fest_2027-02-l_path.png', node: 'assets/ui/art1014/fest_2027-02-l_node.png', nodeDone: 'assets/ui/art1014/fest_2027-02-l_node_done.png', currency: 'assets/ui/art1014/fest_2027-02-l_coin.png' }, title: 'Bal des Lames roses', tagline: 'Danse avec la Lame rose, adopte un Hérisson de cristal.', currency: 'Pétales' },
  },
  {
    month: '2027-03',
    grand: { art: { key: 'assets/ui/art1014/fest_2027-03-g_key.png', regions: ['assets/ui/art1014/fest_2027-03-g_r1.png', 'assets/ui/art1014/fest_2027-03-g_r2.png', 'assets/ui/art1014/fest_2027-03-g_r3.png'], arena: 'assets/ui/art1014/fest_2027-03-g_arena.png', currency: 'assets/ui/art1014/fest_2027-03-g_coin.png' }, title: 'Éveil du Printemps', tagline: 'La Gardienne sylvestre réveille la forêt.', currency: 'Bourgeons', regions: ['Clairière', 'Bois ancien', 'Cœur de la forêt'] },
    light: { art: { key: 'assets/ui/art1014/fest_2027-03-l_key.png', path: 'assets/ui/art1014/fest_2027-03-l_path.png', node: 'assets/ui/art1014/fest_2027-03-l_node.png', nodeDone: 'assets/ui/art1014/fest_2027-03-l_node_done.png', currency: 'assets/ui/art1014/fest_2027-03-l_coin.png' }, title: 'Concours des Archers', tagline: 'L\'Archère elfe et la Fée des bois t\'attendent.', currency: 'Flèches d\'or' },
  },
  {
    month: '2027-04',
    grand: { art: { key: 'assets/ui/art1014/fest_2027-04-g_key.png', regions: ['assets/ui/art1014/fest_2027-04-g_r1.png', 'assets/ui/art1014/fest_2027-04-g_r2.png', 'assets/ui/art1014/fest_2027-04-g_r3.png'], arena: 'assets/ui/art1014/fest_2027-04-g_arena.png', currency: 'assets/ui/art1014/fest_2027-04-g_coin.png' }, title: 'Aube dorée', tagline: 'L\'Archange descend des Îles célestes.', currency: 'Plumes d\'aube', regions: ['Escalier des nuages', 'Temple du ciel', 'Porte du soleil'] },
    light: { art: { key: 'assets/ui/art1014/fest_2027-04-l_key.png', path: 'assets/ui/art1014/fest_2027-04-l_path.png', node: 'assets/ui/art1014/fest_2027-04-l_node.png', nodeDone: 'assets/ui/art1014/fest_2027-04-l_node_done.png', currency: 'assets/ui/art1014/fest_2027-04-l_coin.png' }, title: 'Pèlerinage de Lumière', tagline: 'Le Grand prêtre et le Mini-golem font route avec toi.', currency: 'Cierges' },
  },
  {
    month: '2027-05',
    grand: { art: { key: 'assets/ui/art1014/fest_2027-05-g_key.png', regions: ['assets/ui/art1014/fest_2027-05-g_r1.png', 'assets/ui/art1014/fest_2027-05-g_r2.png', 'assets/ui/art1014/fest_2027-05-g_r3.png'], arena: 'assets/ui/art1014/fest_2027-05-g_arena.png', currency: 'assets/ui/art1014/fest_2027-05-g_coin.png' }, title: 'Nuit des Éclipses', tagline: 'Le Seigneur de l\'ombre déchire le ciel.', currency: 'Éclats d\'éclipse', regions: ['Faille', 'Citadelle d\'ombre', 'Trône du Néant'] },
    light: { art: { key: 'assets/ui/art1014/fest_2027-05-l_key.png', path: 'assets/ui/art1014/fest_2027-05-l_path.png', node: 'assets/ui/art1014/fest_2027-05-l_node.png', nodeDone: 'assets/ui/art1014/fest_2027-05-l_node_done.png', currency: 'assets/ui/art1014/fest_2027-05-l_coin.png' }, title: 'Nuit des Shinobis', tagline: 'Le Ninja et le Hibou érudit veillent dans l\'ombre.', currency: 'Shuriken' },
  },
  {
    month: '2027-06',
    grand: { art: { key: 'assets/ui/art1014/fest_2027-06-g_key.png', regions: ['assets/ui/art1014/fest_2027-06-g_r1.png', 'assets/ui/art1014/fest_2027-06-g_r2.png', 'assets/ui/art1014/fest_2027-06-g_r3.png'], arena: 'assets/ui/art1014/fest_2027-06-g_arena.png', currency: 'assets/ui/art1014/fest_2027-06-g_coin.png' }, title: 'Solstice de Givre', tagline: 'L\'Impératrice des glaces fige les marées.', currency: 'Flocons', regions: ['Côte gelée', 'Palais de glace', 'Trône de givre'] },
    light: { art: { key: 'assets/ui/art1014/fest_2027-06-l_key.png', path: 'assets/ui/art1014/fest_2027-06-l_path.png', node: 'assets/ui/art1014/fest_2027-06-l_node.png', nodeDone: 'assets/ui/art1014/fest_2027-06-l_node_done.png', currency: 'assets/ui/art1014/fest_2027-06-l_coin.png' }, title: 'Sabbat de la Saint-Jean', tagline: 'La Sorcière allume les feux, le Hérisson de cristal revient.', currency: 'Braises de lune' },
  },
  {
    month: '2027-07',
    grand: { art: { key: 'assets/ui/art1014/fest_2027-07-g_key.png', regions: ['assets/ui/art1014/fest_2027-07-g_r1.png', 'assets/ui/art1014/fest_2027-07-g_r2.png', 'assets/ui/art1014/fest_2027-07-g_r3.png'], arena: 'assets/ui/art1014/fest_2027-07-g_arena.png', currency: 'assets/ui/art1014/fest_2027-07-g_coin.png' }, title: 'Festival des Titans', tagline: 'La Reine démone revient affronter le Colosse.', currency: 'Médailles', regions: ['Arène d\'été', 'Volcan', 'Sommet des Titans'] },
    light: { art: { key: 'assets/ui/art1014/fest_2027-07-l_key.png', path: 'assets/ui/art1014/fest_2027-07-l_path.png', node: 'assets/ui/art1014/fest_2027-07-l_node.png', nodeDone: 'assets/ui/art1014/fest_2027-07-l_node_done.png', currency: 'assets/ui/art1014/fest_2027-07-l_coin.png' }, title: 'Jeux des Champions', tagline: 'Le Barbare et la Fée des bois relèvent le défi.', currency: 'Lauriers' },
  },
];

// v10.14.1 : une couleur d'accent par fête (bordure de l'onglet actif, étape suivante, liseré de l'en-tête, halo du grand
// prix). L'or du kit reste réservé aux boutons dorés. Mois de la rotation automatique : couleur de l'élément du boss.
const FEST_ACCENTS = {
  '2027-02': { grand: '#ff5a4a', light: '#ff7ab8' },
  '2027-03': { grand: '#63d98a', light: '#9be36d' },
  '2027-04': { grand: '#ffd23f', light: '#fff1a0' },
  '2027-05': { grand: '#b04dff', light: '#6a8cff' },
  '2027-06': { grand: '#7fd4ff', light: '#ffb04a' },
  '2027-07': { grand: '#ff8a3d', light: '#f3d27a' },
};
for (const m of FEST_MONTHS) { m.grand.accent = FEST_ACCENTS[m.month].grand; m.light.accent = FEST_ACCENTS[m.month].light; }
const BOSS_ACCENT = { titan_ember: '#ff5a4a', titan_thorn: '#63d98a', titan_sun: '#ffd23f', titan_void: '#b04dff', titan_tide: '#7fd4ff', colossus: '#ff8a3d', titan_storm: '#8fb4ff', titan_moon: '#c9d4ff' };

// Bénédictions de la Brèche (3 proposées après chaque palier gagné, gardées jusqu'à la fin de la course).
export const RIFT_BLESSINGS = {
  force: { name: 'Lame bénie', text: '+20 % de dégâts', icon: 'icon_damage', dmg: 0.2 },
  fury: { name: 'Fureur', text: '+35 % de dégâts, −5 s de combat', icon: 'icon_crit', dmg: 0.35, secs: -5 },
  time: { name: 'Sablier', text: '+6 s de combat', icon: 'icon_timer', secs: 6 },
  loot: { name: 'Bourse pleine', text: '+30 % de monnaie', icon: 'icon_chest', coins: 0.3 },
  heart: { name: 'Second souffle', text: '+1 cœur', icon: 'icon_heart', hearts: 1 },
  focus: { name: 'Concentration', text: '+10 % de dégâts, +3 s', icon: 'icon_bolt', dmg: 0.1, secs: 3 },
};

// Noms des unités (affichage, admin) : vérifiés contre data/companions.js et data/grand-bosses.js par les tests.
export const FEST_NAMES = {
  demon_queen: 'Reine démone', sylvan_guardian: 'Gardienne sylvestre', archangel: 'Archange', shadow_lord: 'Seigneur de l\'ombre', ice_empress: 'Impératrice des glaces',
  rose_blade: 'Lame rose', elf_archer: 'Archère elfe', high_priest: 'Grand prêtre', ninja: 'Ninja', witch: 'Sorcière', barbarian: 'Barbare',
  crystal_hedgehog: 'Hérisson de cristal', fairy: 'Fée des bois', golem: 'Mini-golem', owl: 'Hibou érudit',
  bram: 'Bram', hivria: 'Hivria', kael: 'Kael', seraphine: 'Séraphine', moussette: 'Moussette', lysandre: 'Lysandre', orin: 'Orin', nyx: 'Nyx', // v10.23 lot C-4
};

// ---- Calendrier ----------------------------------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const monthKey = (y, m) => `${y}-${pad(m)}`; // m : 1..12
function monthIndexOf(key) {
  const [y, m] = key.split('-').map(Number);
  const [y0, m0] = FEST_RULES.firstMonth.split('-').map(Number);
  return (y - y0) * 12 + (m - m0);
}
function monthAt(index) {
  const [y0, m0] = FEST_RULES.firstMonth.split('-').map(Number);
  const t = m0 - 1 + index;
  const y = y0 + Math.floor(t / 12);
  const m = (((t % 12) + 12) % 12) + 1;
  return { y, m, key: monthKey(y, m) };
}
const localMs = (y, m, d) => new Date(y, m - 1, d).getTime(); // minuit, heure locale (comme EVENTS.anchor)
const pick = (list, i) => list[((i % list.length) + list.length) % list.length];

// v10.15 : boss de la grande fête du mois n. Les 6 mois écrits à la main gardent leur Titan. Ensuite, un mois sur deux
// accueille un GÉANT (data/grand-bosses.js, GIANTS) dans l'ordre de GIANT_ORDER ; tant que ses planches ne sont pas
// prêtes (`ready: false`), ce mois garde le boss de la rotation d'avant (rien ne bouge pour les joueurs).
export function festBoss(index, ready = READY_GIANTS) {
  const k = index - FEST_MONTHS.length;
  if (k >= 0 && k % 2 === 0 && GIANT_ORDER.length) {
    const g = GIANT_ORDER[(k / 2) % GIANT_ORDER.length];
    if (ready.includes(g)) return g;
  }
  return pick(FEST_POOLS.boss, index);
}
const GIANT_BY_ID = Object.fromEntries(GIANTS.map((g) => [g.id, g]));

// v10.23 : écart entre le mois n° 0 des Fêtes (janvier 2027) et le mois n° 0 des rotations (février 2027).
const ROT_SHIFT = (() => { const [a, b] = FEST_RULES.rotationStart.split('-').map(Number); const [c, d] = FEST_RULES.firstMonth.split('-').map(Number); return (a - c) * 12 + (b - d); })();
const ok = (id) => (seasonIdReady(id) ? id : null); // id d'un fichier de saison, s'il existe déjà dans le jeu

// Mois n (0 = premier mois des Fêtes) : ses deux fêtes, dates comprises.
// v10.23 : la configuration du mois (data/seasons/AAAA-MM.js) passe avant la rotation automatique pour boss, vedette, héros
// gratuit, mode secondaire, titres, monnaie, dessins, missions, boutique et dates ; un id encore « à créer » est ignoré.
export function festMonth(index) {
  const { y, m, key } = monthAt(index);
  const hand = FEST_MONTHS.find((x) => x.month === key);
  const season = seasonOf(key);
  const r = index - ROT_SHIFT; // rang dans les rotations
  const days = new Date(y, m, 0).getDate();
  // v10.23 lot C-2 : à partir de mai 2027, les World Boss du mois tournent (version +1) sauf les mois d'un géant.
  const boss = ok(season?.boss) ?? ((b) => (index >= 4 && !GIANT_BY_ID[b] ? eventBossAt(index).id : b))(festBoss(r));
  const giant = GIANT_BY_ID[boss];
  const featured = ok(season?.featured) ?? pick(FEST_POOLS.featured, r);
  const freeHero = ok(season?.freeHero);
  const hero = pick(FEST_POOLS.freeHero, r);
  const pet = pick(FEST_POOLS.freePet, r);
  const secondaryMode = season?.secondaryMode ?? pick(SECONDARY_ORDER, index);
  const ge = season?.dates?.grandEnd ?? FEST_RULES.cycle.grandEnd;
  const se = Math.min(days + 1, season?.dates?.secondaryEnd ?? FEST_RULES.cycle.secondaryEnd);
  const gStart = localMs(y, m, 1);
  const lStart = localMs(y, m, ge);
  const lPlay = localMs(y, m, se);
  const next = localMs(y, m + 1, 1);
  const auto = { grand: { title: `Fête du héros : ${FEST_NAMES[featured] ?? featured}`, tagline: 'Le héros du mois t\'attend.', currency: 'Insignes', regions: ['Avant-poste', 'Terres du héros', 'Sanctuaire'] },
    light: { title: `Foire : ${FEST_NAMES[hero] ?? hero}`, tagline: 'Un héros et un familier gratuits à gagner.', currency: 'Jetons' } };
  const accent = BOSS_ACCENT[boss] ?? giant?.accent ?? '#c9a14a';
  const t = season?.titles ?? {};
  const modeReady = Boolean(SECONDARY_MODES[secondaryMode]?.ready);
  const sg = { ...(t.grand ? { title: t.grand } : {}), ...(t.grandTagline ? { tagline: t.grandTagline } : {}), ...(season?.currency?.name ? { currency: season.currency.name } : {}) };
  // Titre du secondaire : seulement quand son mode est jouable (sinon la petite fête de la 10.14 tourne, sous son nom).
  const sl = { ...(modeReady && t.secondary ? { title: t.secondary } : {}), ...(modeReady && t.secondaryTagline ? { tagline: t.secondaryTagline } : {}),
    ...(season?.currency?.name ? { currency: season.currency.name } : {}) }; // une seule monnaie pour le mois (core/fest.js : report le 15)
  // v10.24 lot 4 : titre de la Carte (sinon « Carte de <vedette> ») ; lot 6 : à défaut, le titre de l'événement du mois.
  const mapTitle = season?.mapTitle ?? (season ? t.grand : null);
  if (mapTitle) sg.mapTitle = mapTitle;
  if (season?.regions) sg.regions = season.regions;
  const g = { accent, ...auto.grand, ...(hand?.grand ?? {}), ...sg };
  const l = { accent, ...auto.light, ...(hand?.light ?? {}), ...sl };
  if (season?.art) { // dessins du mois : seulement ceux qui existent (null = « Dessin à faire », l'interface garde la silhouette)
    const a = Object.fromEntries(Object.entries(season.art).filter(([, v]) => v));
    if (Object.keys(a).length) g.art = { ...(g.art ?? {}), ...a };
    if (season.currency?.name && l.art) l.art = { ...l.art, currency: a.currency ?? null }; // icône de la monnaie du mois (ou à faire)
  }
  return {
    index, month: key, handWritten: Boolean(hand), season: season ? key : null,
    grand: { id: `fest-${key}-g`, sheet: `${key}-g`, kind: 'grand', index, ...g, featured, freeHero, boss, zone: giant?.mapZone ?? pick(FEST_POOLS.zone, r),
      ...(season?.missions ? { missions: season.missions } : {}), ...(season?.shop ? { shop: season.shop } : {}),
      start: gStart, playEnd: lStart, end: lStart, pauseDays: 0 },
    light: { id: `fest-${key}-l`, sheet: `${key}-l`, kind: 'light', index, ...l, hero, pet, secondaryMode, secondaryReady: modeReady,
      start: lStart, playEnd: lPlay, end: next, pauseDays: Math.max(0, Math.round((next - lPlay) / DAY)) },
  };
}

// v10.24.3 : AVANT-PREMIÈRE de décembre 2026. Du 30/11 au début du Festival des Aurores (14/12), le grand événement de
// janvier (même page, mêmes modes : Expédition, World Boss, Survie, Défis, Missions, Boutique, Bram gratuit, Hivria en vedette)
// remplace l'ancienne Expédition des Anciens. Feuille à part (« 2026-12-p ») : sa progression et sa monnaie sont les siennes
// (soldées en éclats à la fin), et janvier repart de zéro à ses propres dates.
export const PREVIEW_ID = '2026-12-p';
export const PREVIEW = { from: '2026-11-30' };
export const previewStart = () => { const [y, m, d] = PREVIEW.from.split('-').map(Number); return localMs(y, m, d); };
export const previewOpen = (t) => previewStart() <= t && t < auroraStart();
export function previewSheet() {
  const g = festMonth(0).grand;
  const start = previewStart();
  const end = auroraStart();
  return { ...g, id: `fest-${PREVIEW_ID}`, sheet: PREVIEW_ID, preview: true, start, playEnd: end, end, pauseDays: 0 };
}

// v10.23 : où en est le cycle à l'instant t (sans serveur). { phase, month, day, sheet, next } ou null avant le Festival.
//   phase : 'aurora' (Festival des Aurores, 14 → 27/12/2026), 'grand' (jours 1 à 14), 'secondary' (15 à 28), 'exchange'
//   (29 à la fin du mois, et du 28 au 31/12/2026 après le Festival) ; `next` : le mois suivant à annoncer.
export function festCycleAt(t) {
  const d = new Date(t);
  const key = monthKey(d.getFullYear(), d.getMonth() + 1);
  const i = monthIndexOf(key);
  const nextOf = (k) => { const mo = festMonth(k); return { month: mo.month, start: mo.grand.start, title: mo.grand.title, boss: mo.grand.boss, featured: mo.grand.featured, freeHero: mo.grand.freeHero, banner: mo.grand.art?.banner ?? null }; };
  if (auroraOpen(t)) return { phase: 'aurora', month: key, day: d.getDate(), sheet: auroraSheet(), next: nextOf(0) };
  if (previewOpen(t)) return { phase: 'grand', month: key, day: d.getDate(), sheet: previewSheet(), next: null, preview: true }; // v10.24.3
  if (i === -1 && t >= auroraSheet().end) return { phase: 'exchange', month: key, day: d.getDate(), sheet: null, next: nextOf(0) };
  if (i < 0 || i >= FEST_RULES.monthsAhead) return null;
  const mo = festMonth(i);
  const next = i + 1 < FEST_RULES.monthsAhead ? nextOf(i + 1) : null;
  if (t < mo.grand.end) return { phase: 'grand', month: key, day: d.getDate(), sheet: mo.grand, next };
  if (t < mo.light.playEnd) return { phase: 'secondary', month: key, day: d.getDate(), sheet: mo.light, next };
  return { phase: 'exchange', month: key, day: d.getDate(), sheet: mo.light, next };
}

// Feuille par identifiant (« 2027-02-g », « 2027-02-l ») ou null.
export function festSheet(sheet) {
  if (sheet === AURORA_ID) return auroraSheet(); // v10.22
  if (sheet === PREVIEW_ID) return previewSheet(); // v10.24.3 : avant-première de décembre
  const m = /^(\d{4}-\d{2})-([gl])$/.exec(String(sheet ?? ''));
  if (!m) return null;
  const i = monthIndexOf(m[1]);
  if (i < 0 || i >= FEST_RULES.monthsAhead) return null;
  const mo = festMonth(i);
  return m[2] === 'g' ? mo.grand : mo.light;
}

// Identifiants connus (paramètre `sheet` du type live « fest »).
// v10.22 : plus le Festival des Aurores (décembre 2026), avant la rotation.
export const FEST_SHEET_IDS = [AURORA_ID, PREVIEW_ID, ...Array.from({ length: FEST_RULES.monthsAhead }, (_, i) => [festMonth(i).grand.sheet, festMonth(i).light.sheet]).flat()];

// Fête du calendrier à l'instant t (sans serveur), ou null.
export function festAt(t) {
  if (auroraOpen(t)) return auroraSheet(); // v10.22 : Festival des Aurores (14 → 27/12/2026)
  if (previewOpen(t)) return previewSheet(); // v10.24.3 : avant-première (30/11 → 13/12/2026)
  const d = new Date(t);
  const i = monthIndexOf(monthKey(d.getFullYear(), d.getMonth() + 1));
  if (i < 0 || i >= FEST_RULES.monthsAhead) return null;
  const mo = festMonth(i);
  for (const f of [mo.grand, mo.light]) if (f.start <= t && t < f.end) return f;
  return null;
}
export const festStartMs = () => festMonth(0).grand.start;

// Éléments à programmer côté serveur pour `months` mois à partir de l'instant t : une fête par élément (échange
// compris dans ses dates) et une vedette par mois (héros du mois, du 1er au dernier jour).
export function festLiveItems(t, months = 6) {
  const first = Math.max(0, monthIndexOf(`${new Date(t).getFullYear()}-${pad(new Date(t).getMonth() + 1)}`));
  const events = [];
  const banners = [];
  // v10.22 : le Festival des Aurores et sa bannière (Ysolde) tant qu'ils ne sont pas finis.
  const pv = previewSheet(); // v10.24.3 : avant-première de décembre et sa vedette (Hivria)
  if (pv.end > t && first === 0) {
    events.push({ ref: 'fest', sheet: pv.sheet, title: pv.title, start: Math.max(pv.start, t), end: pv.end });
    banners.push({ ref: pv.featured, start: Math.max(pv.start, t), end: pv.end });
  }
  const au = auroraSheet();
  if (au.end > t && first === 0) {
    events.push({ ref: 'fest', sheet: au.sheet, title: au.title, start: au.start, end: au.end });
    banners.push({ ref: AURORA_FEST.featured, start: au.start, end: au.end });
  }
  for (let i = first; i < Math.min(first + months, FEST_RULES.monthsAhead); i += 1) {
    const mo = festMonth(i);
    for (const f of [mo.grand, mo.light]) if (f.end > t) events.push({ ref: 'fest', sheet: f.sheet, title: f.title, start: f.start, end: f.end });
    if (mo.light.end > t) banners.push({ ref: mo.grand.featured, start: mo.grand.start, end: mo.light.end });
  }
  return { events, banners };
}
export { DAY as FEST_DAY };

function sanitizeRift(r, int, strs) {
  const run = r.run && typeof r.run === 'object' ? r.run : null;
  const ok = (a) => strs(a, 12).filter((b) => RIFT_BLESSINGS[b]);
  return {
    stock: int(r.stock, FEST_RULES.rift.maxStock), refill: typeof r.refill === 'string' ? r.refill.slice(0, 10) : '', best: int(r.best, FEST_RULES.rift.floors),
    firsts: Array.isArray(r.firsts) ? r.firsts.filter((x) => Number.isInteger(x) && x > 0 && x <= FEST_RULES.rift.floors).slice(0, 10) : [],
    run: run ? { floor: Math.max(1, int(run.floor, FEST_RULES.rift.floors + 1)), hearts: int(run.hearts, 20), blessings: ok(run.blessings),
      offer: Array.isArray(run.offer) ? ok(run.offer).slice(0, 3) : null, coins: int(run.coins), seed: int(run.seed, 2 ** 32) } : null,
  };
}
// v10.22 : Festival des Aurores — passe (paliers récupérés), premium, cadeaux du calendrier, cosmétiques, coffres ouverts,
// or de conversion. Champ absent (sauvegarde d'avant la 10.22) : valeurs de départ (core/aurora-fest.js auroraRec).
function sanitizeAurora(a, int, strs) {
  const tiers = (x) => (Array.isArray(x) ? [...new Set(x.filter((n) => Number.isInteger(n) && n >= 1 && n <= AURORA_FEST.pass.tiers))] : []);
  return { free: tiers(a.free), prem: tiers(a.prem), premium: a.premium === true, gifts: strs(a.gifts, 3).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)),
    looks: strs(a.looks, 4).filter((k) => /^[a-z_]{1,16}$/.test(k)), gold: int(a.gold, 1e300), converted: int(a.converted) };
}
// Nettoyage d'une sauvegarde (core/wallet.js sanitizeEconomy) : champ `fest` d'un enregistrement d'événement.
export function sanitizeFestRecord(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const int = (v, max = 1e9) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
  const map = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 12).filter(([k]) => /^[a-z]{1,12}$/.test(k)).map(([k, v]) => [k, int(v)]));
  const strs = (a, n) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.length <= 16).slice(0, n) : []);
  const d = raw.daily ?? {};
  const t = raw.trickle ?? {};
  return {
    earned: int(raw.earned), steps: strs(raw.steps, 40), summons: int(raw.summons, 1e6),
    daily: { day: typeof d.day === 'string' ? d.day.slice(0, 10) : '', p: map(d.p), done: strs(d.done, 12) },
    trickle: { day: typeof t.day === 'string' ? t.day.slice(0, 10) : '', got: int(t.got, 1000), kills: int(t.kills, 1e6) },
    until: int(raw.until, 1e15), settled: raw.settled === true,
    ...(raw.rift && typeof raw.rift === 'object' ? { rift: sanitizeRift(raw.rift, int, strs) } : {}),
    ...(raw.aurora && typeof raw.aurora === 'object' ? { aurora: sanitizeAurora(raw.aurora, int, strs) } : {}),
    // v10.23 lot C-3 : Survie des Compagnons (data/event-survival.js)
    ...(raw.survival && typeof raw.survival === 'object' ? { survival: sanitizeSurvival(raw.survival) } : {}),
    // fin v10.23 lot C-3
    ...(raw.boss14 && typeof raw.boss14 === 'object' ? { boss14: sanitizeBoss14(raw.boss14) } : {}), // v10.23 lot C-2
    ...(raw.exp && typeof raw.exp === 'object' ? { exp: sanitizeExp(raw.exp) } : {}), // v10.23 lot C-1
    ...(raw.hero && typeof raw.hero === 'object' ? { hero: sanitizeEventHero(raw.hero) } : {}), // v10.23 lot C-4 : copies du héros gratuit
    // v10.24 lot 4bis : quêtes d'histoire (rec.fest.story = { claimed: ['q1'…], p: { boss } })
    ...(raw.story && typeof raw.story === 'object' ? { story: { claimed: strs(raw.story.claimed, 7).filter((k) => /^q[1-7]$/.test(k)), p: map(raw.story.p) } } : {}),
    ...sanitizeSecondary(raw), // v10.23 lot D-1 : rec.fest.tower, rec.fest.week2
  };
}


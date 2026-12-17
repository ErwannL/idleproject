// v9.3.0 : catalogue LIVE-OPS — ce que le code du jeu sait afficher, livré à l'avance par les mises à jour.
// Le serveur (server/live.mjs) n'accepte dans sa configuration que des éléments de ce catalogue, et seulement avec une
// « version minimale du client » au moins égale à la version qui les a livrés (`since`). Le jeu (core/live.js)
// n'affiche un élément que si la config live l'active ET si sa propre version est au moins la version minimale.
// Fichier lu tel quel par le serveur et par le jeu (dépendances : data/fest.js et data/grand-bosses.js, données pures).
import { FEST_SHEET_IDS, festSheet } from './fest.js';
import { GRAND_BOSSES, GRAND_BOSS_IDS } from './grand-bosses.js'; // v10.15 : Titans du jour et géants prêts programmables
// Ajouter un événement : 1) coder son contenu et ses assets, 2) l'ajouter ici avec `since` = version qui le livre,
// 3) publier la mise à jour, 4) le programmer puis l'activer depuis l'admin (docs/live-ops.md).

// Première version du jeu qui lit /api/live (les versions antérieures gardent leur calendrier codé en dur).
export const LIVE_MIN_CLIENT = '9.3.0';

// Paramètres : { type: 'number' | 'int' | 'bool' | 'enum', min, max, values, def, label }.
export const LIVE_EVENT_TYPES = {
  ancients: {
    since: '9.2.8', kind: 'grand', days: 14, label: 'Expédition des Anciens',
    detail: 'Carte de 50 étapes, World Boss dès l\'étape 20, écus et boutique d\'événement, fragment SSR à l\'étape 30.',
    params: {
      coinMult: { type: 'number', min: 0.5, max: 5, def: 1, label: 'Multiplicateur des écus' },
      worldBoss: { type: 'bool', def: true, label: 'World Boss ouvert' },
      boss: { type: 'enum', values: GRAND_BOSS_IDS, def: 'colossus', label: 'World Boss choisi' }, // v9.7.1 : fiches data/grand-bosses.js
      bossHpMult: { type: 'number', min: 0.1, max: 10, def: 1, label: 'PV du World Boss (×)' },
      attemptsPerDay: { type: 'int', min: 1, max: 10, def: 3, label: 'Tentatives du World Boss par jour' },
      shopStockMult: { type: 'number', min: 0, max: 5, def: 1, label: 'Stocks de la boutique d\'événement (×)' },
    },
  },
  lights: {
    since: '9.2.8', kind: 'small', days: 14, label: 'Marché des lueurs',
    detail: 'Objectifs (monstres, boss, donjons, invocations) et tickets en récompense.',
    params: {
      goalMult: { type: 'number', min: 0.1, max: 5, def: 1, label: 'Cibles des objectifs (×)' },
    },
  },
  // v9.7.1 (lot 7) : 4 gabarits réutilisables (un événement toutes les deux semaines, activé à distance sans nouvelle
  // version : dates, thème, boss ou règle vedette, boutique, récompenses dans la config live). Ils réutilisent les
  // mécaniques livrées : grand événement (carte, écus, boutique, grand boss) ou petit (objectifs, tickets).
  expedition: {
    since: '9.7.1', kind: 'grand', days: 14, label: 'Expédition à étapes',
    detail: 'Carte d\'étapes à thème, écus et boutique d\'événement, grand boss en fin de parcours.',
    params: {
      theme: { type: 'enum', values: ['ruins', 'ocean', 'volcano', 'sky'], def: 'ruins', label: 'Thème' },
      coinMult: { type: 'number', min: 0.5, max: 5, def: 1, label: 'Multiplicateur des écus' },
      worldBoss: { type: 'bool', def: true, label: 'Grand boss ouvert' },
      boss: { type: 'enum', values: GRAND_BOSS_IDS, def: 'colossus', label: 'Grand boss' },
      bossHpMult: { type: 'number', min: 0.1, max: 10, def: 1, label: 'PV du grand boss (×)' },
      attemptsPerDay: { type: 'int', min: 1, max: 10, def: 3, label: 'Tentatives par jour' },
      shopStockMult: { type: 'number', min: 0, max: 5, def: 1, label: 'Stocks de la boutique (×)' },
    },
  },
  grandBoss: {
    since: '9.7.1', kind: 'grand', days: 14, label: 'Grand boss commun',
    detail: 'Tous les joueurs frappent le même grand boss (fiche data/grand-bosses.js), classement de guilde.',
    params: {
      boss: { type: 'enum', values: GRAND_BOSS_IDS, def: 'colossus', label: 'Grand boss' },
      worldBoss: { type: 'bool', def: true, label: 'Ouvert' },
      bossHpMult: { type: 'number', min: 0.1, max: 10, def: 1, label: 'PV (×)' },
      attemptsPerDay: { type: 'int', min: 1, max: 10, def: 3, label: 'Tentatives par jour' },
      coinMult: { type: 'number', min: 0.5, max: 5, def: 1, label: 'Écus (×)' },
      shopStockMult: { type: 'number', min: 0, max: 5, def: 1, label: 'Stocks de la boutique (×)' },
    },
  },
  ruleChallenge: {
    since: '9.7.1', kind: 'small', days: 14, label: 'Défi à règles',
    detail: 'Objectifs à remplir sous une règle vedette (affichée), tickets en récompense.',
    params: {
      rule: { type: 'enum', values: ['noHeal', 'bossRush', 'elements', 'speed'], def: 'bossRush', label: 'Règle vedette' },
      goalMult: { type: 'number', min: 0.1, max: 5, def: 1, label: 'Cibles des objectifs (×)' },
    },
  },
  // v10.14 : FÊTES DU MOIS (data/fest.js) — une grande fête (jours 1 à 14 : héros du mois, Carte du héros, World Boss,
  // jalons d'invocation) puis une petite fête (héros et familier gratuits à farmer), chacune suivie de 2 jours
  // d'échange. La feuille (`sheet`) donne tout le contenu ; les dates de l'élément incluent l'échange.
  fest: {
    since: '10.14.0', kind: 'fest', days: 16, label: 'Fête du mois',
    detail: 'Feuille « AAAA-MM-g » (grande fête) ou « AAAA-MM-l » (petite fête) de data/fest.js ; les 2 derniers jours sont l\'échange (boutique seule).',
    params: {
      sheet: { type: 'enum', values: FEST_SHEET_IDS, def: FEST_SHEET_IDS[0], label: 'Feuille de la fête',
        labels: Object.fromEntries(FEST_SHEET_IDS.map((id) => [id, `${id} · ${festSheet(id)?.title ?? id}`])) }, // v10.14.1 : « 2027-02-g · Fête des Cœurs ardents »
      coinMult: { type: 'number', min: 0.5, max: 5, def: 1, label: 'Monnaie de fête (×)' },
      worldBoss: { type: 'bool', def: true, label: 'World Boss ouvert (grande fête)' },
      bossHpMult: { type: 'number', min: 0.1, max: 10, def: 1, label: 'PV du World Boss (×)' },
      attemptsPerDay: { type: 'int', min: 1, max: 10, def: 3, label: 'Tentatives du World Boss par jour' },
      shopStockMult: { type: 'number', min: 0, max: 5, def: 1, label: 'Stocks de la boutique (×)' },
    },
  },
  collect: {
    since: '9.7.1', kind: 'small', days: 14, label: 'Collecte',
    detail: 'Objectifs de collecte (monstres, boss, objets) et tickets en récompense.',
    params: {
      goalMult: { type: 'number', min: 0.1, max: 5, def: 1, label: 'Cibles des objectifs (×)' },
    },
  },
};

// Noms des World Boss connus du code (paramètre `boss`). v9.7.1 : fiches des grands boss.
export const LIVE_BOSSES = Object.fromEntries(GRAND_BOSS_IDS.map((id) => [id, GRAND_BOSSES[id].name])); // v10.15 : toutes les fiches jouables

// Vedettes possibles de la bannière limitée : SSR (héros alliés légendaires) présents dans le code.
// Vérifié contre data/companions.js par tests/v930-live.test.js.
export const LIVE_FEATURED_UNITS = {
  archangel: { since: '9.2.8', label: 'Archange' },
  demon_queen: { since: '9.2.8', label: 'Reine démone' },
  ice_empress: { since: '9.2.8', label: 'Impératrice des glaces' },
  shadow_lord: { since: '9.2.8', label: 'Seigneur de l\'ombre' },
  sylvan_guardian: { since: '9.2.8', label: 'Gardienne sylvestre' },
  aurora_blade: { since: '10.22.0', label: 'Ysolde, Lame des Aurores', limited: true }, // v10.22 : SSR limitée du Festival (data/festival-units.js)
  // v10.23 lot C-4 : vedettes des bannières du mois (data/event-units.js)
  hivria: { since: '10.23.0', label: 'Hivria, Sorcière du Blizzard', limited: true },
  seraphine: { since: '10.23.0', label: 'Séraphine, Flamme écarlate', limited: true },
  lysandre: { since: '10.23.0', label: 'Lysandre, Archère des Ronces', limited: true },
  nyx: { since: '10.23.0', label: 'Nyx, Faucheuse du Néant', limited: true },
};

// Offres de boutique activables (data/economy.js LIVE_OFFERS) : invisibles tant que la config ne les active pas.
export const LIVE_OFFER_IDS = {
  offer_launch: { since: '9.3.0', label: 'Offre de lancement' },
  offer_half_anniversary: { since: '9.3.0', label: 'Offre des 6 mois' },
  offer_anniversary: { since: '9.3.0', label: 'Offre d\'anniversaire' },
};

// Interrupteurs de fonctionnalités : valeur si la config ne dit rien.
export const LIVE_FLAGS = {
  events: { def: true, label: 'Événements (onglet Événement)' },
  worldBoss: { def: true, label: 'World Boss' },
  featuredBanner: { def: true, label: 'Vedette de la bannière limitée' },
  liveOffers: { def: true, label: 'Offres activables de la boutique' },
  announcements: { def: true, label: 'Annonces dans le jeu' },
};

// Compare deux versions « a.b.c » : < 0, 0 ou > 0. Une version illisible vaut 0.0.0.
export function compareVersions(a, b) {
  const parse = (v) => (/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(String(v)) ? String(v).split('.').map(Number) : [0, 0, 0]);
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}
export const isVersion = (v) => /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(String(v));

// Valeurs des paramètres d'un type : défauts complétés, valeurs hors catalogue ignorées.
export function eventParams(type, params = {}) {
  const def = LIVE_EVENT_TYPES[type]?.params ?? {};
  const out = {};
  for (const [k, p] of Object.entries(def)) out[k] = params?.[k] !== undefined ? params[k] : p.def;
  return out;
}

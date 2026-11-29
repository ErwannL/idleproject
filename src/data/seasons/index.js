// v10.23 (B) : configurations des mois (`src/data/seasons/AAAA-MM.js`), lues par festMonth() (data/fest.js).
// Données pures, sans import du jeu (le serveur et les tests lisent aussi ce fichier).
//
// Schéma d'un mois (tout est facultatif sauf `month`) ; ce qui manque vient de la rotation automatique :
//   month          'AAAA-MM'
//   boss           id d'un World Boss (data/grand-bosses.js : GRAND_BOSSES, GIANTS ou EVENT_BOSSES)
//   featured       id d'une unité Légendaire de la bannière limitée (data/banners.js : UNITS)
//   freeHero       id d'une unité Épique gagnée gratuitement (data/banners.js : UNITS)
//   secondaryMode  mode des jours 15 à 28 : une clé de SECONDARY_MODES
//   titles         { grand, grandTagline, secondary, secondaryTagline } (textes)
//   currency       { name } : nom de la monnaie du mois
//   art            { key, banner, currency, regions: [3], tiles: { adventure, boss, survival, challenges, missions, shop },
//                  relics: { id: chemin } } : chemins de dessins EXISTANTS, ou null (« Dessin à faire »)
//   mapTitle       titre de la Carte (« Les terres du Grand Gel ») ; regions : noms des 3 régions de la Carte
//   todo           liste des dessins à faire (texte libre, repris dans docs/plan-v1023.md)
//   missions       null ou { daily: [{ type, n, coins }], event: [{ id, type, n, coins, give }] } (types : MISSION_TYPES_OK)
//   shop           null ou [{ id, give | copy, price, stock }]
//   quests         v10.24 : 7 quêtes d'histoire (data/event-quests.js) ; absent = jeu générique de repli
//   dates          null ou { grandEnd, secondaryEnd } : jours du mois où finissent le grand événement et le secondaire
//                  (exclus ; par défaut 15 et 29 : 1-14 grand, 15-28 secondaire, 29-fin échange)
//
// Ids « à créer » : tant qu'un id est dans SEASON_PENDING_IDS, le jeu l'ignore (repli sur la rotation automatique) et le test
// (tests/v1023-seasons.test.js) vérifie qu'il n'existe PAS encore. Le lot qui le crée (docs/plan-v1023.md) le retire de la liste :
// le test vérifie alors qu'il existe vraiment.
import { questProblems } from '../event-quests.js'; // v10.24 lot 4bis : quêtes d'histoire
import m202701 from './2027-01.js';
import m202702 from './2027-02.js';
import m202703 from './2027-03.js';
import m202704 from './2027-04.js';

export const SEASONS = Object.fromEntries([m202701, m202702, m202703, m202704].map((s) => [s.month, s]));

// Modes de l'événement secondaire (jours 15 à 28). `ready` : jouable dans cette version (lot D le passe à true).
export const SECONDARY_MODES = {
  rift: { name: 'Faille dimensionnelle', ready: true }, // v10.23 lot D-1 : la Brèche (core/fest.js) ouverte au secondaire
  tower: { name: 'Tour des Épreuves', ready: true }, // v10.23 lot D-1 : core/event-tower.js (enregistrement à part)
  squad: { name: 'Escouade des Compagnons', ready: false }, // reporté en 10.24 (lot D-2)
  relic_hunt: { name: 'Chasse aux reliques', ready: false }, // reporté en 10.24 (lot D-2)
};
// Rotation automatique du mode secondaire (image 08 : janvier Faille, février Tour, mars Escouade, avril Chasse, puis on recommence).
export const SECONDARY_ORDER = ['rift', 'tower', 'squad', 'relic_hunt'];

// Ids prévus par le prompt 10.23 et pas encore créés. Chaque lot retire les siens en les créant (docs/plan-v1023.md).
export const SEASON_PENDING_IDS = {
  boss: [], // v10.23 lot C-2 : créés (data/grand-bosses.js, EVENT_BOSSES)
  unit: [], // v10.23 lot C-4 : créés (data/event-units.js)
};
const PENDING = new Set([...SEASON_PENDING_IDS.boss, ...SEASON_PENDING_IDS.unit]);
export const seasonIdReady = (id) => typeof id === 'string' && id !== '' && !PENDING.has(id);

// Types de missions acceptés dans `missions` (ceux de data/fest.js FEST_MISSION_TYPES et ceux du lot C7).
export const MISSION_TYPES_OK = ['login', 'kills', 'bosses', 'dungeons', 'summons', 'upgrades',
  'expedition_stages', 'expedition_stars', 'boss_damage', 'survival_wave', 'challenge_clears', 'relics_found'];

// v10.24 : tous les chemins de dessins d'un mois (pour le test « aucun fichier manquant »).
export const SEASON_ART_KEYS = ['key', 'banner', 'currency', 'regions', 'tiles', 'relics'];
export function seasonArtPaths(s) {
  const a = s?.art ?? {};
  return [a.key, a.banner, a.currency, ...(a.regions ?? []), ...Object.values(a.tiles ?? {}), ...Object.values(a.relics ?? {})].filter(Boolean);
}

// Configuration du mois 'AAAA-MM', ou null.
export const seasonOf = (month) => SEASONS[month] ?? null;

// Contrôle du schéma (sans les ids, vérifiés par le test contre les données du jeu). Renvoie la liste des problèmes.
const KEYS = ['month', 'boss', 'featured', 'freeHero', 'secondaryMode', 'titles', 'currency', 'mapTitle', 'regions', 'art', 'todo', 'missions', 'shop', 'dates', 'quests'];
export function seasonProblems(s) {
  const out = [];
  const str = (v) => typeof v === 'string' && v.trim() !== '';
  if (!s || typeof s !== 'object') return ['pas un objet'];
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(s.month ?? '')) out.push('month : AAAA-MM attendu');
  for (const k of Object.keys(s)) if (!KEYS.includes(k)) out.push(`champ inconnu : ${k}`);
  for (const k of ['boss', 'featured', 'freeHero']) if (s[k] != null && !str(s[k])) out.push(`${k} : id attendu`);
  if (s.secondaryMode != null && !SECONDARY_MODES[s.secondaryMode]) out.push(`secondaryMode inconnu : ${s.secondaryMode}`);
  if (s.titles != null) for (const [k, v] of Object.entries(s.titles)) if (!['grand', 'grandTagline', 'secondary', 'secondaryTagline'].includes(k) || !str(v)) out.push(`titles.${k}`);
  if (s.currency != null && !str(s.currency.name)) out.push('currency.name');
  if (s.art != null) {
    for (const [k, v] of Object.entries(s.art)) {
      if (!SEASON_ART_KEYS.includes(k)) { out.push(`art.${k}`); continue; }
      const list = v === null ? [] : k === 'regions' ? v : k === 'tiles' || k === 'relics' ? Object.values(v ?? {}) : [v];
      if (!Array.isArray(list) || !list.every(str)) out.push(`art.${k}`);
    }
  }
  if (s.mapTitle != null && !str(s.mapTitle)) out.push('mapTitle');
  if (s.regions != null && !(Array.isArray(s.regions) && s.regions.length === 3 && s.regions.every(str))) out.push('regions');
  if (s.todo != null && !(Array.isArray(s.todo) && s.todo.every(str))) out.push('todo');
  if (s.missions != null) {
    const { daily = [], event = [] } = s.missions;
    for (const m of daily) if (!MISSION_TYPES_OK.includes(m.type) || !(m.n > 0) || !(m.coins >= 0)) out.push(`missions.daily ${m.type}`);
    for (const m of event) if (!str(m.id) || !MISSION_TYPES_OK.includes(m.type) || !(m.n > 0) || !(m.coins >= 0)) out.push(`missions.event ${m.id}`);
  }
  if (s.quests != null) out.push(...questProblems(s.quests)); // v10.24 lot 4bis
  if (s.shop != null) for (const i of s.shop) if (!str(i.id) || !(i.price > 0) || !(i.stock > 0) || (!i.give && !i.copy)) out.push(`shop ${i.id}`);
  if (s.dates != null) {
    const { grandEnd = 15, secondaryEnd = 29 } = s.dates;
    if (!(Number.isInteger(grandEnd) && Number.isInteger(secondaryEnd) && grandEnd >= 2 && grandEnd < secondaryEnd && secondaryEnd <= 29)) out.push('dates');
  }
  return out;
}

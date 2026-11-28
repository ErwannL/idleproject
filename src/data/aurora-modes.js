// v10.22 (3.5) : données des MODES du Festival des Aurores (`aurora_fest`, 14 → 27/12/2026, monnaie `aurora`).
// Moteur : core/aurora-modes.js ; écrans : ui/panels/aurora-modes.js. Les montants suivent la Brèche et les missions
// des Fêtes du mois (data/fest.js) pour ne pas créer d'inflation.

export const AURORA_FEST = {
  id: 'aurora_fest',
  currency: 'aurora',
  start: [2026, 12, 14], // minuit local (comme les Fêtes du mois)
  end: [2026, 12, 28], // exclu : dernier jour de jeu le 27/12
  days: 14,
  fishingFrom: 8, // jour 8 = 21/12
};

// Brèche des Aurores : même règle que la Brèche des Fêtes (FEST_RULES.rift).
export const AURORA_RIFT = {
  floors: 10, perDay: 2, maxStock: 6, hearts: 3, fightSeconds: 30,
  scale: { from: 0.75, per: 0.07 },
  coins: { base: 6, per: 2 },
  firstClear: { 5: { ticketLimited: 1 }, 10: { ticketLimited: 2, gems: 200 } }, // une fois par événement
  bossFloor: 10, // vague 10 : un mini Aurorax
};
export const AURORA_BLESSINGS = {
  boreal_blade: { name: 'Lame boréale', text: '+25 % de dégâts', icon: 'icon_damage', dmg: 0.25 },
  crystal: { name: 'Cristal', text: '+1 cœur', icon: 'icon_heart', hearts: 1 },
  frost: { name: 'Givre', text: '+5 s de combat', icon: 'icon_timer', secs: 5 },
  lantern: { name: 'Lanterne', text: '+30 % d\'Aurores', icon: 'icon_chest', coins: 0.3 },
  star: { name: 'Étoile', text: '+12 % de dégâts, +3 s', icon: 'icon_bolt', dmg: 0.12, secs: 3 },
  aurora: { name: 'Aurore', text: '+40 % de dégâts, −4 s de combat', icon: 'icon_crit', dmg: 0.4, secs: -4 },
};

// Pêche sur glace (à partir du 21/12) : 5 lignes par jour, jauge de timing (0..1, zone parfaite au centre).
export const AURORA_FISHING = {
  linesPerDay: 5,
  perfect: 0.07, good: 0.2, // écart au centre de la jauge
  catches: {
    perfect: { name: 'Saumon d\'aurore', coins: 12, weight: [3.5, 6] },
    good: { name: 'Truite de glace', coins: 7, weight: [1.5, 3.5] },
    miss: { name: 'Petit gardon', coins: 2, weight: [0.2, 1] },
  },
  autoRate: 0.5, // « Pêche auto » : prise « bonne » à 50 % des gains
  biteChance: 0.1, // Glacéris mord : mini-combat
  boss: 'glaceris', // world boss créé à part ; à défaut, combat court classique
  bossSeconds: 20,
  bossScale: 1.1,
  bossCoins: 15,
  gaugeMs: 1400, // aller simple du curseur (affichage)
};

// Histoire : 14 épisodes, 1 par jour, rattrapables. Chaque épisode : une scène + un combat court.
const S = (who, text) => ({ who, text });
export const AURORA_STORY = [
  { title: 'La première lueur', foe: 'Loup de givre', scene: [S('Nouki', 'Pompon ? Pompon ! Il était là il y a une minute…'), S('Héros', 'Des traces de renard, vers la forêt. Je viens avec toi.')] },
  { title: 'La forêt qui chante', foe: 'Esprit des sapins', scene: [S('Nouki', 'Les arbres sifflent quand l\'aurore passe.'), S('Héros', 'Et quelque chose bouge entre eux. Reste derrière moi.')] },
  { title: 'Le pont gelé', foe: 'Troll du pont', scene: [S('Troll', 'Personne ne passe sans payer !'), S('Nouki', 'On n\'a que des biscuits…')] },
  { title: 'La cabane du trappeur', foe: 'Ours polaire', scene: [S('Nouki', 'Une plume rousse sur la porte. Pompon est passé ici.'), S('Héros', 'L\'ours n\'a pas l\'air d\'accord pour qu\'on entre.')] },
  { title: 'Le lac de miroir', foe: 'Reflet glacé', scene: [S('Nouki', 'Mon reflet… il ne bouge pas comme moi !'), S('Héros', 'Ce n\'est pas ton reflet.')] },
  { title: 'Les lanternes perdues', foe: 'Feu follet', scene: [S('Nouki', 'Elles flottent toutes vers le nord.'), S('Héros', 'Suivons-les. Gare à celle qui mord.')] },
  { title: 'Le terrier de Pompon', foe: 'Gardien de neige', scene: [S('Nouki', 'Pompon ! Tu étais là depuis le début !'), S('Héros', 'Il gardait quelque chose… un éclat d\'aurore.')] },
  { title: 'La Citadelle au loin', foe: 'Sentinelle boréale', scene: [S('Ysolde', 'Qui ose porter un éclat d\'aurore jusqu\'à ma Citadelle ?'), S('Héros', 'On voulait juste le rendre.')] },
  { title: 'Les remparts de verre', foe: 'Golem de cristal', scene: [S('Ysolde', 'Prouvez votre valeur sur mes remparts.'), S('Nouki', 'Pompon, cache-toi dans mon écharpe.')] },
  { title: 'La salle des vents', foe: 'Harpie du blizzard', scene: [S('Héros', 'Le vent hurle des noms.'), S('Ysolde', 'Ceux des gardiens tombés. Ne l\'écoutez pas.')] },
  { title: 'Le cœur gelé', foe: 'Élémentaire de glace', scene: [S('Ysolde', 'La Citadelle meurt de froid depuis cent hivers.'), S('Héros', 'L\'éclat peut la réchauffer ?')] },
  { title: 'La trahison du givre', foe: 'Chevalier de givre', scene: [S('Chevalier', 'L\'hiver doit durer pour toujours !'), S('Ysolde', 'Tu étais mon second… recule.')] },
  { title: 'Le sommet de l\'aurore', foe: 'Spectre polaire', scene: [S('Nouki', 'On voit toute la vallée d\'ici !'), S('Ysolde', 'Et l\'aurore qui attend son éclat.')] },
  { title: 'Le Festival', foe: 'Ombre d\'Aurorax', scene: [S('Ysolde', 'Rendons sa lumière au ciel, ensemble.'), S('Nouki', 'Et après, on fait la fête !')] },
];
export const AURORA_STORY_RULES = {
  fightSeconds: 30,
  scale: { from: 0.7, per: 0.04 }, // épisode n : record × (0,7 + 0,04 n)
  coins: 15,
  give: { 7: { ticketLimited: 1 }, 14: { ticketLimited: 1, gems: 150 } },
  // Essais de personnages (créés à part) : débloqués avec l'épisode du 20/12 (7) et celui du 27/12 (14).
  trials: { 7: { hero: 'snow_hunter', name: 'Nouki' }, 14: { hero: 'aurora_blade', name: 'Ysolde' } },
  trialCoins: 10,
};

// Missions : 5 par jour (toujours les mêmes) + 10 sur tout l'événement.
export const AURORA_MISSION_TYPES = {
  login: 'Se connecter',
  kills: 'Vaincre {n} monstres',
  bosses: 'Vaincre {n} boss',
  rift: 'Franchir {n} vagues de Brèche',
  fish: 'Lancer {n} lignes de pêche',
  story: 'Terminer {n} épisodes',
};
export const AURORA_DAILY = [
  { id: 'd_login', type: 'login', n: 1, coins: 8 },
  { id: 'd_kills', type: 'kills', n: 500, coins: 10 },
  { id: 'd_bosses', type: 'bosses', n: 4, coins: 10 },
  { id: 'd_rift', type: 'rift', n: 3, coins: 10 },
  { id: 'd_story', type: 'story', n: 1, coins: 10 },
];
export const AURORA_EVENT = [
  { id: 'e_login', type: 'login', n: 7, coins: 30, give: { gems: 200 } },
  { id: 'e_login14', type: 'login', n: 14, coins: 40, give: { ticketLimited: 1 } },
  { id: 'e_kills', type: 'kills', n: 5000, coins: 30, give: { ticketPermanent: 2 } },
  { id: 'e_bosses', type: 'bosses', n: 30, coins: 30, give: { ticketPet: 2 } },
  { id: 'e_rift', type: 'rift', n: 20, coins: 30, give: { keys: 2 } },
  { id: 'e_rift50', type: 'rift', n: 50, coins: 40, give: { shards: 300 } },
  { id: 'e_fish', type: 'fish', n: 15, coins: 25, give: { gems: 100 } },
  { id: 'e_fish30', type: 'fish', n: 30, coins: 30, give: { ticketPet: 1 } },
  { id: 'e_story', type: 'story', n: 7, coins: 30, give: { keys: 2 } },
  { id: 'e_story14', type: 'story', n: 14, coins: 40, give: { ticketLimited: 1 } },
];

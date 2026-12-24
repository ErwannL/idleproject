// Missions journalières, piste du mois + calendrier de connexion.
// v9.1.3 (doc1 lot F) : hebdomadaires et mensuelles sont fondues dans une seule piste (MISSION_TRACK).
// Les journalières se réinitialisent à minuit (heure locale), la piste le 1er du mois ; elles rapportent
// surtout des gemmes (cristaux) : de bonnes raisons de revenir chaque jour.

// v10.48 (lot 4 B, audit v10.47 n° 1) : toutes les gemmes de ce fichier (missions, bonus, piste du mois, calendrier de connexion)
// ÷ 4, arrondies (avant : 20 à 1 550). Simulation : docs/mesures/v10.48/comparaison.md.
export const MISSION_PERIODS = [
  {
    id: 'daily',
    label: 'Journalières',
    reset: 'Réinitialisation à minuit',
    missions: [
      { id: 'login', type: 'login', target: 1, label: 'Se connecter', reward: { gems: 5 } },
      { id: 'kills', type: 'kills', target: 300, label: 'Vaincre 300 monstres', reward: { gems: 8, shards: 15 } },
      { id: 'bosses', type: 'bosses', target: 3, label: 'Vaincre 3 boss', reward: { gems: 8, keys: 1 } },
      { id: 'recycle', type: 'recycle', target: 8, label: 'Recycler 8 objets', reward: { gems: 5, shards: 20 } }, // v10.37 : 15 → 8 (au mur, 0 à 5 objets par jour)
      { id: 'summons', type: 'summons', target: 3, label: 'Faire 3 invocations', reward: { gems: 10 } },
    ],
    bonus: { gems: 40 },
  },
  // v9.3.8 (2.6) : la Semaine revient — un objectif de moyen terme entre le jour et le mois. Ses gemmes (600 par
  // semaine, ≈ 2 600 par mois) sont retirées de la Piste du mois (×0,74) : l'économie totale ne change pas.
  {
    id: 'weekly',
    label: 'Semaine',
    reset: 'Réinitialisation le lundi',
    missions: [
      { id: 'logins', type: 'login', target: 5, label: 'Se connecter 5 jours', reward: { gems: 13 } },
      { id: 'kills', type: 'kills', target: 2000, label: 'Vaincre 2 000 monstres', reward: { gems: 13, shards: 30 } },
      { id: 'bosses', type: 'bosses', target: 20, label: 'Vaincre 20 boss', reward: { gems: 13, keys: 1 } },
      { id: 'upgrades', type: 'upgrades', target: 10, label: 'Améliorer ou fusionner 10 fois', reward: { gems: 13 } },
      { id: 'rareLoot', type: 'rareLoot', target: 30, label: 'Trouver 30 objets Rares', reward: { gems: 13, shards: 30 } },
      { id: 'summons', type: 'summons', target: 10, label: 'Faire 10 invocations', reward: { gems: 13 } },
      { id: 'dungeons', type: 'dungeons', target: 4, label: 'Terminer 4 donjons', reward: { gems: 13, keys: 1 } },
    ],
    bonus: { gems: 63, keys: 2 },
  },
];

// v9.1.3 : piste du mois. Chaque objectif reprend le plus exigeant des anciens objectifs du mois (mensuel, ou
// 4,33 × hebdomadaire, 52 semaines / 12 mois : une même victoire comptait pour les deux) ; la piste avance de la moyenne des objectifs (chacun plafonné à 100 %), et chaque dixième
// donne un palier. Récompenses totales = anciennes hebdomadaires × 4,33 + mensuelles, tickets comptés à 100 gemmes :
// 1 270 × 4,33 + 4 500 ≈ 10 000 gemmes, 3 × 4,33 + 5 ≈ 18 clés, 110 × 4,33 ≈ 480 éclats (500 ici).
// Paliers croissants (300 → 2 100 gemmes) : la fin de piste vaut le rends-vous complet ; un joueur qui ne vient que
// quelques jours n'y gagne pas autant qu'un joueur quotidien. Simulation par profil : tools/sim-missions-v913.mjs ; critère d'abandon : docs/refontes-v913.md.
export const MISSION_TRACK = {
  id: 'track',
  label: 'Piste du mois',
  reset: 'Réinitialisation le 1er du mois',
  goals: [
    { id: 'logins', type: 'login', target: 15, label: 'Jours de connexion' },
    { id: 'kills', type: 'kills', target: 15000, label: 'Monstres vaincus' },
    { id: 'bosses', type: 'bosses', target: 87, label: 'Boss vaincus' },
    { id: 'dungeons', type: 'dungeons', target: 17, label: 'Donjons terminés' },
    { id: 'summons', type: 'summons', target: 50, label: 'Invocations' },
    { id: 'rareLoot', type: 'rareLoot', target: 130, label: 'Objets Rares ou mieux' },
    { id: 'upgrades', type: 'upgrades', target: 43, label: 'Améliorations ou fusions' },
  ],
  tiers: [
    { pct: 10, reward: { gems: 55, shards: 50 } },
    { pct: 20, reward: { gems: 75, shards: 50, keys: 3 } },
    { pct: 30, reward: { gems: 93, shards: 50 } },
    { pct: 40, reward: { gems: 110, shards: 50, keys: 3 } },
    { pct: 50, reward: { gems: 148, shards: 50 } },
    { pct: 60, reward: { gems: 185, shards: 50, keys: 4 } },
    { pct: 70, reward: { gems: 223, shards: 50 } },
    { pct: 80, reward: { gems: 260, shards: 50, keys: 4 } },
    { pct: 90, reward: { gems: 315, shards: 50 } },
    { pct: 100, reward: { gems: 388, shards: 50, keys: 4 } },
  ],
};

// Calendrier de connexion : une récompense par jour de connexion, puis le cycle recommence.
// v9.1.3 : un jour manqué ne remet plus le calendrier à zéro (les jours comptent, pas la série).
export const LOGIN_CALENDAR = [
  { gems: 8 },
  { gems: 25 },
  { gems: 13 },
  { keys: 1, shards: 30 },
  { gems: 20 },
  { gems: 50 },
  { gems: 113 },
];

// v10.23 lot C-5 : anglais des missions en 5 onglets (ui/fest-tabs.js) et des nouveaux types (data/fest.js).
// Branché à la fin de ./en.js, sans écraser l'existant.
export const EXACT_1023_MISSIONS = {
  'Jour': 'Daily', 'Événement': 'Event', 'Boss': 'Boss', 'Défis': 'Challenges', 'Semaine 2': 'Week 2',
  'Onglets des missions': 'Mission tabs',
  'Dégâts cumulés au World Boss du mois.': 'Total damage dealt to this month\'s World Boss.',
  'Défis de l\'Expédition et record de Survie.': 'Expedition challenges and Survival record.',
  'Missions de l\'événement secondaire (jours 15 à 28).': 'Secondary event missions (days 15 to 28).',
  'Missions du grand événement (jours 1 à 14).': 'Main event missions (days 1 to 14).',
  'Héros gratuit du mois · copie de la boutique': 'Free hero of the month · shop copy',
  'Missions de l\'événement': 'Event missions',
};
const n = (s) => s.replace(/[\s  ]/g, ',');
export const patterns1023Missions = () => [
  [/^Franchir ([\d\s  ]+) étapes de l'Expédition$/, (m) => `Clear ${n(m[1])} Expedition stages`],
  [/^Gagner ([\d\s  ]+) étoiles d'Expédition$/, (m) => `Earn ${n(m[1])} Expedition stars`],
  [/^Infliger ([\d\s  ]+) dégâts au World Boss$/, (m) => `Deal ${n(m[1])} damage to the World Boss`],
  [/^Atteindre la vague ([\d\s  ]+) en Survie$/, (m) => `Reach wave ${n(m[1])} in Survival`],
  [/^Réussir ([\d\s  ]+) défis?$/, (m) => `Clear ${n(m[1])} challenges`],
  [/^Trouver ([\d\s  ]+) reliques?$/, (m) => `Find ${n(m[1])} relics`],
  [/^S'ouvre le (\d+) (.+)\.$/, (m) => `Opens on ${m[2]} ${m[1]}.`],
];

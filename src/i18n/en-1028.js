// v10.28.0 : anglais des textes ajoutés ou renommés (Tour, carte « héros gratuit au max », Expédition continue).
// Branché à la fin de ./en.js, sans écraser l'existant.
export const EXACT_1028 = {
  'Ton premier objet : équipe-le !': 'Your first item: equip it!', // v10.29.0
  'étapes': 'stages',
  'ennemis': 'enemies',
  'parades': 'parries',
  'sorts': 'spells',
  'recyclés': 'recycled',
  'objets': 'items',
  'invoc.': 'summons',
  'donjons': 'dungeons',
  'La Tour de l\'Éternité et le Défi de la semaine : des combats à règles spéciales.': 'The Tower of Eternity and the Weekly Challenge: fights with special rules.',
  'La Tour de l\'Éternité et le Défi de la semaine.': 'The Tower of Eternity and the Weekly Challenge.',
  'Possédé / restant pour ses 3 compétences au niveau 10. L\'événement donne tout.': 'Owned / left for all 3 skills at level 10. The event gives it all.',
  'Ses 3 compétences sont au niveau 10.': 'All 3 skills are at level 10.',
  'Grimoires': 'Grimoires', 'Pierres': 'Stones', 'Essences': 'Essences', 'Exemplaires': 'Copies',
  'Partir en expédition': 'Set out on the expedition', 'Arrêter': 'Stop', 'Marche rapide': 'Fast march',
  'Défaite : renforce l\'équipe': 'Defeat: strengthen your team', 'Récapitulatif': 'Summary', 'Étapes gagnées': 'Stages won',
  'Étoiles': 'Stars', 'Objets': 'Items',
};
export const patterns1028 = () => [
  [/^(.+) au max$/, (m) => `${m[1]} maxed out`],
  [/^Améliorer (.+) ›$/, (m) => `Upgrade ${m[1]} ›`],
  [/^Partir en expédition › Étape (\d+)$/, (m) => `Set out › Stage ${m[1]}`],
  [/^Monde (\d) · (.+)$/, (m) => `World ${m[1]} · ${m[2]}`],
];

// v10.47 (refonte de l'écran de combat) : anglais des emplacements libres de la barre de sorts.
// Branché à la fin de ./en.js, sans écraser l'existant.
export const EXACT_1047 = {
  'Emplacement libre : choisir un sort': 'Free slot: choose a skill',
  'Emplacement libre, choisir un sort': 'Free slot, choose a skill',
};
export const patterns1047 = () => [
  [/^Emplacement libre : prochain sort au niveau (\d+)$/, (m) => `Free slot: next skill at level ${m[1]}`],
  [/^Emplacement libre, prochain sort au niveau (\d+)$/, (m) => `Free slot, next skill at level ${m[1]}`],
];

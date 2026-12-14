// v10.47 (refonte de l'écran de combat) : coréen des emplacements libres de la barre de sorts.
// Branché à la fin de ./ko.js, sans écraser l'existant.
export const EXACT_1047 = {
  'Emplacement libre : choisir un sort': '빈 칸: 스킬 선택',
  'Emplacement libre, choisir un sort': '빈 칸, 스킬 선택',
};
export const patterns1047 = () => [
  [/^Emplacement libre : prochain sort au niveau (\d+)$/, (m) => `빈 칸: 레벨 ${m[1]}에 다음 스킬`],
  [/^Emplacement libre, prochain sort au niveau (\d+)$/, (m) => `빈 칸, 레벨 ${m[1]}에 다음 스킬`],
];

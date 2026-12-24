// v10.42 (lisibilité) : coréen des textes ajoutés ou changés (toasts de récompenses, conseil de boss après 2 défaites).
// Branché à la fin de ./ko.js, sans écraser l'existant.
export const EXACT_1042 = {
  'Conseil :': '팁:',
};
export const patterns1042 = () => [
  [/^(\d+) récompenses?$/, (m) => `보상 ${m[1]}개`],
  [/^\+(\d+) objets?$/, (m) => `아이템 +${m[1]}`],
  [/^(\d+) en attente : sac plein$/, (m) => `${m[1]}개 대기 중: 가방이 가득 참`],
  [/^Monte Dégâts de (\d+) niveaux? : \+(\d+) %$/, (m) => `공격력을 ${m[1]}레벨 올리세요: +${m[2]}%`],
  [/^Farme l'étape (.+) pendant (\d+) min$/, (m) => `${m[1]} 단계를 ${m[2]}분 동안 파밍하세요`],
];

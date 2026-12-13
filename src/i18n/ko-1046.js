// v10.46 (audit v10.45) : coréen des textes ajoutés ou changés (souffle avant le boss, conseil du boss, …).
// Branché à la fin de ./ko.js, sans écraser l'existant.
export const EXACT_1046 = {
  'Souffle repris !': '숨 고르기 완료!',
  'Contre ce boss': '이 보스 공략',
};
export const patterns1046 = () => [
  [/^[Ll]es améliorations n'y suffisent plus, passe par la Renaissance, la Forge ou tes compagnons$/, () => '강화만으로는 부족해요. 환생, 대장간, 동료로 강해지세요'],
  [/^(\d+) déjà faites?$/, (m) => `${m[1]}회 완료`], // Renaissance (PC et téléphone)
  [/^Retenter dans (\d+):(\d\d)$/, (m) => `${m[1]}:${m[2]} 후 재도전`],
];

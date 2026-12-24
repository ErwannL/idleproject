// v10.46 (audit v10.45) : anglais des textes ajoutés ou changés (souffle avant le boss, conseil du boss, …).
// Branché à la fin de ./en.js, sans écraser l'existant.
export const EXACT_1046 = {
  'Souffle repris !': 'Second breath!',
  'Contre ce boss': 'Against this boss',
};
export const patterns1046 = () => [
  [/^[Ll]es améliorations n'y suffisent plus, passe par la Renaissance, la Forge ou tes compagnons$/, () => 'Upgrades are no longer enough, go through Rebirth, the Forge or your companions'],
  [/^(\d+) déjà faites?$/, (m) => `${m[1]} done`], // Renaissance (PC et téléphone)
  [/^Retenter dans (\d+):(\d\d)$/, (m) => `Retry in ${m[1]}:${m[2]}`],
];

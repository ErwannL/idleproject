// v10.48 (audit v10.47, lot 1) : coréen des phrases ajoutées ou restées en français.
// Branché à la fin de ./ko.js, sans écraser l'existant.
export const EXACT_1048 = {
  // n° 12 : affiche du Festival des Aurores
  'Ysolde danse sous les aurores ; Nouki t\'attend dans la forêt de givre.': '이솔드가 오로라 아래에서 춤추고, 누키가 서리 숲에서 너를 기다려.',
  'Vedette · Ysolde · héros gratuit : Nouki': '픽업 · 이솔드 · 무료 영웅: 누키',
  // n° 15 : sauvegarde illisible
  'Sauvegarde illisible': '세이브를 읽을 수 없음',
  'Ta sauvegarde n\'a pas pu être lue. Une copie est gardée.': '세이브를 읽을 수 없었어요. 사본은 따로 보관했어요.',
  'Une nouvelle partie commence en attendant. Si tu as exporté ta partie (fichier ou code), importe-la ici.': '그동안 새 게임이 시작돼요. 게임을 내보낸 적이 있다면(파일 또는 코드) 여기서 가져와요.',
  'Importer une sauvegarde': '세이브 가져오기',
  'Continuer': '계속',
  // n° 4 : téléphone couché (navigateur)
  'Tourne ton téléphone': '휴대폰을 세로로 돌려 줘',
  'Ascendrya se joue en vertical, d\'une main.': '아센드리아는 세로 화면에서 한 손으로 즐겨요.',
};
// v10.48 (lot 3, n° 8) : paliers des Améliorations en gain et en niveaux restants.
export const patterns1048 = () => [
  [/^✦ Bonus de début : \+(\d+) gemmes par minute de combat \(encore (\d+) j\)$/, (m) => `✦ 시작 보너스: 전투 1분마다 보석 +${m[1]} (${m[2]}일 남음)`],
  [/^\+([\d\s ,.]+?) % \(palier\)$/, (m) => `+${m[1]}% (단계)`],
  [/^\+([\d\s ,.]+?) % dans (\d+) niv\.$/, (m) => `${m[2]}레벨 후 +${m[1]}%`],
  [/^Palier atteint : \+([\d\s ,.]+?) %$/, (m) => `단계 달성: +${m[1]}%`],
  [/^Prochain palier dans (\d+) niveaux : \+([\d\s ,.]+?) %$/, (m) => `다음 단계까지 ${m[1]}레벨: +${m[2]}%`],
];

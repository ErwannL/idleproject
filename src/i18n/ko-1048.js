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
  // lot 5 : économie serveur, achats
  'Connexion nécessaire pour invoquer (compte en ligne)': '소환하려면 연결이 필요해요 (온라인 계정)',
  'Pas assez de gemmes ou de tickets': '보석이나 티켓이 부족해요',
  'Paiement ouvert dans ton navigateur : l\'achat arrive dès qu\'il est confirmé': '브라우저에서 결제가 열렸어요: 확인되는 즉시 구매품이 도착해요',
  'Invocation en ligne réservée aux comptes': '온라인 소환은 계정 전용이에요',
  'Monnaie refusée pour cette bannière': '이 배너에서는 쓸 수 없는 재화예요',
  'Bannière vide': '빈 배너',
  'Économie serveur désactivée': '서버 경제가 꺼져 있어요',
  'Achat réservé aux comptes': '구매는 계정 전용이에요',
  'Produit inconnu': '알 수 없는 상품',
};
// v10.48 (lot 3, n° 8) : paliers des Améliorations en gain et en niveaux restants.
export const patterns1048 = () => [
  // v10.48.4 (n° 6) : élan de Renaissance (bonus du moment)
  [/^((?:Or et XP|Or) )?×([^ ]+) · Élan$/, (m) => `${m[1] ? (m[1].startsWith('Or et') ? '골드와 XP ' : '골드 ') : ''}×${m[2]} · 환생 가속`],
  [/^(Or et XP|Or) ×(.+)$/, (m) => `${m[1] === 'Or' ? '골드' : '골드와 XP'} ×${m[2]}`],
  [/^Élan de Renaissance : or et expérience ×([^ ]+) jusqu'à ton record \((.+)\)\.$/, (m) => `환생 가속: 기록(${m[2]})에 다시 도달할 때까지 골드와 경험치 ×${m[1]}.`],
  [/^Achat livré : (.+)$/, (m) => `구매품 도착: ${m[1]}`],
  [/^✦ Bonus de début : \+(\d+) gemmes par minute de combat \(encore (\d+) j\)$/, (m) => `✦ 시작 보너스: 전투 1분마다 보석 +${m[1]} (${m[2]}일 남음)`],
  [/^\+([\d\s ,.]+?) % \(palier\)$/, (m) => `+${m[1]}% (단계)`],
  [/^\+([\d\s ,.]+?) % dans (\d+) niv\.$/, (m) => `${m[2]}레벨 후 +${m[1]}%`],
  [/^Palier atteint : \+([\d\s ,.]+?) %$/, (m) => `단계 달성: +${m[1]}%`],
  [/^Prochain palier dans (\d+) niveaux : \+([\d\s ,.]+?) %$/, (m) => `다음 단계까지 ${m[1]}레벨: +${m[2]}%`],
];

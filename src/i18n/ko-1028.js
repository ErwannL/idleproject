// v10.28.0 : coréen des textes ajoutés ou renommés (Tour, carte « héros gratuit au max », Expédition continue).
// Branché à la fin de ./ko.js, sans écraser l'existant.
export const EXACT_1028 = {
  'Ton premier objet : équipe-le !': '첫 아이템이에요: 장착하세요!', // v10.29.0
  'étapes': '단계',
  'ennemis': '적',
  'parades': '막기',
  'sorts': '주문',
  'recyclés': '재활용',
  'objets': '아이템',
  'invoc.': '소환',
  'donjons': '던전',
  'La Tour de l\'Éternité et le Défi de la semaine : des combats à règles spéciales.': '영원의 탑과 주간 도전: 특별한 규칙의 전투예요.',
  'La Tour de l\'Éternité et le Défi de la semaine.': '영원의 탑과 주간 도전.',
  'Possédé / restant pour ses 3 compétences au niveau 10. L\'événement donne tout.': '보유 / 스킬 3개를 10레벨까지 남은 양. 이벤트에서 모두 얻을 수 있어요.',
  'Ses 3 compétences sont au niveau 10.': '스킬 3개가 모두 10레벨이에요.',
  'Grimoires': '마도서', 'Pierres': '승급석', 'Essences': '정수', 'Exemplaires': '사본',
  'Partir en expédition': '원정 출발', 'Arrêter': '멈추기', 'Marche rapide': '빠른 행군',
  'Défaite : renforce l\'équipe': '패배: 팀을 강화하세요', 'Récapitulatif': '요약', 'Étapes gagnées': '이긴 단계',
  'Étoiles': '별', 'Objets': '아이템',
};
export const patterns1028 = () => [
  [/^(.+) au max$/, (m) => `${m[1]} 최대 강화`],
  [/^Améliorer (.+) ›$/, (m) => `${m[1]} 강화 ›`],
  [/^Partir en expédition › Étape (\d+)$/, (m) => `원정 출발 › ${m[1]}단계`],
  [/^Monde (\d) · (.+)$/, (m) => `월드 ${m[1]} · ${m[2]}`],
];

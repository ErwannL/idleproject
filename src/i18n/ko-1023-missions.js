// v10.23 lot C-5 : coréen des missions en 5 onglets (ui/fest-tabs.js) et des nouveaux types (data/fest.js).
// Branché à la fin de ./ko.js, sans écraser l'existant.
export const EXACT_1023_MISSIONS = {
  'Jour': '일일', 'Événement': '이벤트', 'Boss': '보스', 'Défis': '도전', 'Semaine 2': '2주차',
  'Onglets des missions': '미션 탭',
  'Dégâts cumulés au World Boss du mois.': '이달의 월드 보스에게 준 누적 피해.',
  'Défis de l\'Expédition et record de Survie.': '원정 도전과 생존 기록.',
  'Missions de l\'événement secondaire (jours 15 à 28).': '보조 이벤트 미션 (15~28일).',
  'Missions du grand événement (jours 1 à 14).': '메인 이벤트 미션 (1~14일).',
  'Héros gratuit du mois · copie de la boutique': '이달의 무료 영웅 · 상점 사본',
  'Missions de l\'événement': '이벤트 미션',
};
const n = (s) => s.replace(/[\s  ]/g, ',');
export const patterns1023Missions = () => [
  [/^Franchir ([\d\s  ]+) étapes de l'Expédition$/, (m) => `원정 ${n(m[1])}단계 돌파`],
  [/^Gagner ([\d\s  ]+) étoiles d'Expédition$/, (m) => `원정 별 ${n(m[1])}개 획득`],
  [/^Infliger ([\d\s  ]+) dégâts au World Boss$/, (m) => `월드 보스에게 피해 ${n(m[1])}`],
  [/^Atteindre la vague ([\d\s  ]+) en Survie$/, (m) => `생존 ${n(m[1])}웨이브 도달`],
  [/^Réussir ([\d\s  ]+) défis?$/, (m) => `도전 ${n(m[1])}회 성공`],
  [/^Trouver ([\d\s  ]+) reliques?$/, (m) => `유물 ${n(m[1])}개 발견`],
  [/^S'ouvre le (\d+) (.+)\.$/, (m) => `${m[1]}일 개방.`],
];

// v10.34.0 : 한국어 — 진짜 생존 모드 (체력 바, 끝없는 웨이브).
export const EXACT_1034 = {
  'Détail': '자세히', // v10.35
  'Voir le détail de ce qui est à récupérer': '받을 수 있는 항목 자세히 보기',
  'Sac vide : aller combattre': '가방이 비었어요: 전투하러 가기',
  'Sac vide : va combattre pour trouver des objets': '가방이 비었어요: 전투해서 아이템을 찾으세요',
  'sans fin': '무한',
  "Jusqu'à la chute": '쓰러질 때까지',
  'Choisis une amélioration': '강화를 고르세요',
  'Abandonner': '포기',
  'Reprendre le combat': '전투 재개',
  'Peau de givre': '서리 피부',
  'Dégâts reçus −15 %': '받는 피해 −15%',
  'Rend 50 % des PV': '체력 50% 회복',
  'Soins +6 % par vague': '웨이브마다 회복 +6%',
  'Dégâts +12 %, soins +3 % par vague': '피해 +12%, 웨이브마다 회복 +3%',
  'Dégâts +35 %, dégâts reçus +10 %': '피해 +35%, 받는 피해 +10%',
  "Ton compagnon affronte seul des vagues sans fin, jusqu'à sa chute. Il perd des PV pendant chaque vague et n'en récupère qu'un peu entre deux. Toutes les 3 vagues : 1 amélioration au choix sur 3.":
    '동료가 쓰러질 때까지 홀로 끝없는 웨이브에 맞섭니다. 웨이브마다 체력이 줄고, 웨이브 사이에는 조금만 회복합니다. 3웨이브마다 강화 3개 중 1개를 고릅니다.',
};
export function patterns1034() {
  return [
    [/^PV (\d+) %$/, (m) => `체력 ${m[1]}%`],
    [/^Vague (\d+) tenue !$/, (m) => `웨이브 ${m[1]} 버팀!`],
    [/^Vague (\d+) tenue : choisis une amélioration, le combat reprend aussitôt$/, (m) => `웨이브 ${m[1]} 버팀: 강화를 고르면 바로 전투가 이어집니다`],
    [/^Vague (\d+) tenue( · nouveau record)?$/, (m) => `웨이브 ${m[1]} 버팀${m[2] ? ' · 새 기록' : ''}`],
    [/^Prochaine vague : (\d+)$/, (m) => `다음 웨이브: ${m[1]}`],
    [/^(\d+) vagues? tenues?$/, (m) => `${m[1]}웨이브 버팀`],
    [/^Survie terminée : (\d+) vagues? tenues?( · nouveau record)?$/, (m) => `생존 종료: ${m[1]}웨이브 버팀${m[2] ? ' · 새 기록' : ''}`],
    [/^(.+) est tombé$/, (m) => `${m[1]} 쓰러짐`],
    [/^(.+) est tombé après$/, (m) => `${m[1]} 쓰러짐:`],
    [/^(.+) a abandonné après$/, (m) => `${m[1]} 포기:`],
    [/^soin (\d+) % par vague$/, (m) => `웨이브마다 회복 ${m[1]}%`],
    [/^dégâts reçus ([−+])(\d+) %$/, (m) => `받는 피해 ${m[1]}${m[2]}%`],
  ];
}

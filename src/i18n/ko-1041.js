// v10.41 (test d'un débutant) : coréen des textes ajoutés ou changés (Talents : le Cœur d'abord, Abonnements, Familiers,
// Collections, Expéditions). Branché à la fin de ./ko.js, sans écraser l'existant.
let LK = () => null;
const t = (s) => LK(s) ?? s;
export const EXACT_1041 = {
  "D'abord : Cœur du chevalier (commun aux 3 branches)": '먼저: 기사의 심장 (3개 가지 공통)',
  "D'abord le Cœur du chevalier": '먼저 기사의 심장',
  'Premier talent': '첫 특성',
  'tickets de bannière limitée': '한정 배너 티켓',
  'tickets permanents': '상시 티켓',
  'Collections complétées': '컬렉션 완성',
  'Aucun compagnon libre à envoyer': '보낼 수 있는 동료가 없어요',
  'Toutes les places sont en route': '모든 자리가 이미 출발했어요',
  'Deux systèmes : les Collections (pourcentage global et paliers de chaque section) et le Musée (un objet ancestral par vitrine, bonus permanent, sans effet sur le pourcentage).':
    '두 가지 시스템: 컬렉션 (전체 퍼센트와 구역별 단계)과 박물관 (진열장마다 고대 아이템 하나, 영구 보너스, 퍼센트에는 영향 없음).',
};
export const patterns1041 = (lookup = () => null) => { LK = lookup; return [
  [/^Niv\. des familiers (\d+)\/(\d+)$/, (m) => `펫 레벨 ${m[1]}/${m[2]}`],
  [/^Collections complétées à ([\d,]+) %$/, (m) => `컬렉션 완성도 ${m[1]}%`],
  [/^Collections : (.+)$/, (m) => `컬렉션: ${t(m[1])}`],
]; };

// v10.45 (audit v10.43, plaisir de jeu) : coréen des textes ajoutés ou changés (conseil chiffré du boss, …).
// Branché à la fin de ./ko.js, sans écraser l'existant.
export const EXACT_1045 = {
  'Voir la Renaissance': '환생 보기',
  'Dégâts': '공격력',
  'Points de vie': '체력',
};
const UP = { 'Dégâts': '공격력', 'Points de vie': '체력', 'Régénération': '재생' }; // v10.46 : Régénération
export const patterns1045 = (tr) => [
  [/^Ouvre le monde (\d+)$/, (m) => `${m[1]}번째 세계가 열려요`],
  [/^Le monde (\d+) demande une Renaissance \(ou Bastion niveau (\d+)\)$/, (m) => `${m[1]}번째 세계는 환생이 필요해요 (또는 요새 레벨 ${m[2]})`],
  [/^Le monde (\d+) demande (\d+) Renaissances \(ou Bastion niveau (\d+)\)$/, (m) => `${m[1]}번째 세계는 환생 ${m[2]}번이 필요해요 (또는 요새 레벨 ${m[3]})`],
  [/^· dans (\d+) étapes?$/, (m) => `· ${m[1]}단계 남음`],
  [/^Renaître ouvre le monde (\d+) : \+(\d+) % de dégâts, PV et or pour toujours$/, (m) => `환생하면 ${m[1]}번째 세계가 열려요: 공격력, 체력, 골드 영구 +${m[2]}%`],
  [/^Il te manque environ (.+?) de (puissance|dégâts) : (.+)$/, (m) => `${m[2] === 'dégâts' ? '공격력' : '전투력'}이 약 ${m[1]} 부족해요: ${tr(m[3][0].toUpperCase() + m[3].slice(1))}`],
  [/^[Mm]onte (Dégâts|Points de vie|Régénération) de (\d+) niveaux? \(\+(\d+) %(?:, (.+?) or)?\)(?:, puis farme l'étape (.+))?$/, (m) => `${UP[m[1]]}을 ${m[2]}레벨 올리세요 (+${m[3]}%${m[4] ? `, 골드 ${m[4]}` : ''})${m[5] ? `, 그다음 ${m[5]} 단계를 파밍하세요` : ''}`],
  [/^[ÉéE]quipe (.+) \(\+(\d+) %\)(?:, puis farme l'étape (.+))?$/, (m) => `${tr(m[1])} 장착하기 (+${m[2]}%)${m[3] ? `, 그다음 ${m[3]} 단계를 파밍하세요` : ''}`],
  [/^[Ff]arme l'étape (.+) pendant (\d+) min pour l'or$/, (m) => `골드를 위해 ${m[1]} 단계를 ${m[2]}분 동안 파밍하세요`],
  [/^([+−][\d,.\s\u202f]+?\s?%) (dégâts|PV)$/, (m) => `${m[1]} ${m[2] === 'PV' ? '체력' : '공격력'}`],
  [/^Puissance ([+−][\d,.\s\u202f]+?\s?%)$/, (m) => `전투력 ${m[1]}`],
  [/^(\d+) % de ton record$/, (m) => `내 기록의 ${m[1]}%`],
  [/^\+(\d+) (Dégâts|Points de vie|Régénération)$/, (m) => `${UP[m[2]]} +${m[1]}`],
];

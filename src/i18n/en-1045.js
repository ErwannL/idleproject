// v10.45 (audit v10.43, plaisir de jeu) : anglais des textes ajoutés ou changés (conseil chiffré du boss, …).
// Branché à la fin de ./en.js, sans écraser l'existant.
export const EXACT_1045 = {
  'Dégâts': 'Damage',
  'Points de vie': 'Health',
};
const UP = { 'Dégâts': 'Damage', 'Points de vie': 'Health' };
export const patterns1045 = (tr) => [
  [/^Il te manque environ (.+?) de (puissance|dégâts) : (.+)$/, (m) => `You need about ${m[1].replace(",", ".")} more ${m[2] === 'dégâts' ? 'damage' : 'power'}: ${tr(m[3][0].toUpperCase() + m[3].slice(1))}`],
  [/^[Mm]onte (Dégâts|Points de vie) de (\d+) niveaux? \(\+(\d+) %(?:, (.+) or)?\)$/, (m) => `Raise ${UP[m[1]]} by ${m[2]} level${m[2] === '1' ? '' : 's'} (+${m[3]} %${m[4] ? `, ${m[4]} gold` : ''})`],
  [/^[ÉéE]quipe (.+) \(\+(\d+) %\)$/, (m) => `Equip ${tr(m[1])} (+${m[2]} %)`],
  [/^[Ff]arme l'étape (.+) pendant (\d+) min pour l'or$/, (m) => `Farm stage ${m[1]} for ${m[2]} min for gold`],
  [/^([+−][\d,.\s\u202f]+?\s?%) (dégâts|PV)$/, (m) => `${m[1].replace(",", ".")} ${m[2] === "PV" ? "HP" : "damage"}`],
  [/^Puissance ([+−][\d,.\s\u202f]+?\s?%)$/, (m) => `Power ${m[1].replace(",", ".")}`],
  [/^(\d+) % de ton record$/, (m) => `${m[1]} % of your record`],
  [/^\+(\d+) (Dégâts|Points de vie)$/, (m) => `+${m[1]} ${UP[m[2]]}`],
];

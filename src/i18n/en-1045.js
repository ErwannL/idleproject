// v10.45 (audit v10.43, plaisir de jeu) : anglais des textes ajoutés ou changés (conseil chiffré du boss, …).
// Branché à la fin de ./en.js, sans écraser l'existant.
export const EXACT_1045 = {
  'Voir la Renaissance': 'See Rebirth',
  'Dégâts': 'Damage',
  'Points de vie': 'Health',
};
const UP = { 'Dégâts': 'Damage', 'Points de vie': 'Health', 'Régénération': 'Regeneration' }; // v10.46 : Régénération
export const patterns1045 = (tr) => [
  [/^Ouvre le monde (\d+)$/, (m) => `Opens world ${m[1]}`],
  [/^Le monde (\d+) demande une Renaissance \(ou Bastion niveau (\d+)\)$/, (m) => `World ${m[1]} needs a Rebirth (or Bastion level ${m[2]})`],
  [/^Le monde (\d+) demande (\d+) Renaissances \(ou Bastion niveau (\d+)\)$/, (m) => `World ${m[1]} needs ${m[2]} Rebirths (or Bastion level ${m[3]})`],
  [/^· dans (\d+) étapes?$/, (m) => `· in ${m[1]} stage${m[1] === '1' ? '' : 's'}`],
  [/^Renaître ouvre le monde (\d+) : \+(\d+) % de dégâts, PV et or pour toujours$/, (m) => `Rebirth opens world ${m[1]}: +${m[2]} % damage, HP and gold forever`],
  [/^Il te manque environ (.+?) de (puissance|dégâts) : (.+)$/, (m) => `You need about ${m[1].replace(",", ".")} more ${m[2] === 'dégâts' ? 'damage' : 'power'}: ${tr(m[3][0].toUpperCase() + m[3].slice(1))}`],
  [/^[Mm]onte (Dégâts|Points de vie|Régénération) de (\d+) niveaux? \(\+(\d+) %(?:, (.+?) or)?\)(?:, puis farme l'étape (.+))?$/, (m) => `Raise ${UP[m[1]]} by ${m[2]} level${m[2] === '1' ? '' : 's'} (+${m[3]} %${m[4] ? `, ${m[4]} gold` : ''})${m[5] ? `, then farm stage ${m[5]}` : ''}`],
  [/^[ÉéE]quipe (.+) \(\+(\d+) %\)(?:, puis farme l'étape (.+))?$/, (m) => `Equip ${tr(m[1])} (+${m[2]} %)${m[3] ? `, then farm stage ${m[3]}` : ''}`],
  [/^[Ff]arme l'étape (.+) pendant (\d+) min pour l'or$/, (m) => `Farm stage ${m[1]} for ${m[2]} min for gold`],
  [/^([+−][\d,.\s\u202f]+?\s?%) (dégâts|PV)$/, (m) => `${m[1].replace(",", ".")} ${m[2] === "PV" ? "HP" : "damage"}`],
  [/^Puissance ([+−][\d,.\s\u202f]+?\s?%)$/, (m) => `Power ${m[1].replace(",", ".")}`],
  [/^(\d+) % de ton record$/, (m) => `${m[1]} % of your record`],
  [/^\+(\d+) (Dégâts|Points de vie|Régénération)$/, (m) => `+${m[1]} ${UP[m[2]]}`],
];

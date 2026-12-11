// v10.33 (A.3, A.4) : anglais du badge « Or ×1,1 · 1 h 59 », de la ligne rouge « Critique 4 % → 0 % » et des deux boutons de la partie neuve.
export const EXACT_1033A34 = {
  'Voir le meilleur objet': 'See the best item',
  'Aller combattre ›': 'Go fight ›',
  'Aucun autre objet pour cette place dans ton sac.': 'No other item for this slot in your bag.',
};
const STAT = { 'Dégâts/s': 'Damage/s', 'Vie': 'Life', 'Vitesse': 'Speed', 'Armure': 'Armor', 'Critique': 'Critical', 'Or': 'Gold' };
export function patterns1033A34() {
  return [
    [/^(Or et XP|Or) ×(.+)$/, (m) => `${m[1] === 'Or' ? 'Gold' : 'Gold and XP'} ×${m[2]}`],
    [/^(Dégâts\/s|Vie|Vitesse|Armure|Critique|Or) (.+) → (.+)$/, (m) => `${STAT[m[1]]} ${m[2]} → ${m[3]}`],
  ];
}

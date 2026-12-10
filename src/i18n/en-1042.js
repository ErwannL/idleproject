// v10.42 (lisibilité) : anglais des textes ajoutés ou changés (toasts de récompenses, conseil de boss après 2 défaites).
// Branché à la fin de ./en.js, sans écraser l'existant.
export const EXACT_1042 = {
  'Conseil :': 'Tip:',
};
export const patterns1042 = () => [
  [/^(\d+) récompenses?$/, (m) => `${m[1]} reward${m[1] === '1' ? '' : 's'}`],
  [/^\+(\d+) objets?$/, (m) => `+${m[1]} item${m[1] === '1' ? '' : 's'}`],
  [/^(\d+) en attente : sac plein$/, (m) => `${m[1]} waiting: bag full`],
  [/^Monte Dégâts de (\d+) niveaux? : \+(\d+) %$/, (m) => `Raise Damage by ${m[1]} level${m[1] === '1' ? '' : 's'}: +${m[2]} %`],
  [/^Farme l'étape (.+) pendant (\d+) min$/, (m) => `Farm stage ${m[1]} for ${m[2]} min`],
];

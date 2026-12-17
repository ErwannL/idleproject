// v10.48 (audit v10.47, lot 1) : anglais des phrases ajoutées ou restées en français.
// Branché à la fin de ./en.js, sans écraser l'existant.
export const EXACT_1048 = {
  // n° 12 : affiche du Festival des Aurores
  'Ysolde danse sous les aurores ; Nouki t\'attend dans la forêt de givre.': 'Ysolde dances beneath the auroras; Nouki awaits you in the Frost Forest.',
  'Vedette · Ysolde · héros gratuit : Nouki': 'Featured · Ysolde · free hero: Nouki',
  // n° 15 : sauvegarde illisible
  'Sauvegarde illisible': 'Unreadable save',
  'Ta sauvegarde n\'a pas pu être lue. Une copie est gardée.': 'Your save could not be read. A copy has been kept.',
  'Une nouvelle partie commence en attendant. Si tu as exporté ta partie (fichier ou code), importe-la ici.': 'A new game starts in the meantime. If you exported your game (file or code), import it here.',
  'Importer une sauvegarde': 'Import a save',
  'Continuer': 'Continue',
  // n° 4 : téléphone couché (navigateur)
  'Tourne ton téléphone': 'Turn your phone',
  'Ascendrya se joue en vertical, d\'une main.': 'Ascendrya is played upright, with one hand.',
};
// v10.48 (lot 3, n° 8) : paliers des Améliorations en gain et en niveaux restants.
export const patterns1048 = () => [
  [/^✦ Bonus de début : \+(\d+) gemmes par minute de combat \(encore (\d+) j\)$/, (m) => `✦ Starter bonus: +${m[1]} gems per minute of combat (${m[2]} d left)`],
  [/^\+([\d\s ,.]+?) % \(palier\)$/, (m) => `+${m[1]}% (milestone)`],
  [/^\+([\d\s ,.]+?) % dans (\d+) niv\.$/, (m) => `+${m[1]}% in ${m[2]} lv.`],
  [/^Palier atteint : \+([\d\s ,.]+?) %$/, (m) => `Milestone reached: +${m[1]}%`],
  [/^Prochain palier dans (\d+) niveaux : \+([\d\s ,.]+?) %$/, (m) => `Next milestone in ${m[1]} levels: +${m[2]}%`],
];

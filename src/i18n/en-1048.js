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
  // lot 5 : économie serveur, achats
  'Connexion nécessaire pour invoquer (compte en ligne)': 'Connection needed to summon (online account)',
  'Pas assez de gemmes ou de tickets': 'Not enough gems or tickets',
  'Paiement ouvert dans ton navigateur : l\'achat arrive dès qu\'il est confirmé': 'Payment opened in your browser: the purchase arrives as soon as it is confirmed',
  'Invocation en ligne réservée aux comptes': 'Online summoning is for accounts only',
  'Monnaie refusée pour cette bannière': 'This currency can\'t be used on this banner',
  'Bannière vide': 'Empty banner',
  'Économie serveur désactivée': 'Server economy disabled',
  'Achat réservé aux comptes': 'Purchases are for accounts only',
  'Produit inconnu': 'Unknown product',
};
// v10.48 (lot 3, n° 8) : paliers des Améliorations en gain et en niveaux restants.
export const patterns1048 = () => [
  // v10.48.4 (n° 6) : élan de Renaissance (bonus du moment)
  [/^((?:Or et XP|Or) )?×([^ ]+) · Élan$/, (m) => `${m[1] ? (m[1].startsWith('Or et') ? 'Gold and XP ' : 'Gold ') : ''}×${m[2]} · Momentum`],
  [/^Élan de Renaissance : or et expérience ×([^ ]+) jusqu'à ton record \((.+)\)\.$/, (m) => `Rebirth momentum: gold and experience ×${m[1]} until you reach your record (${m[2]}).`],
  [/^Achat livré : (.+)$/, (m) => `Purchase delivered: ${m[1]}`],
  [/^✦ Bonus de début : \+(\d+) gemmes par minute de combat \(encore (\d+) j\)$/, (m) => `✦ Starter bonus: +${m[1]} gems per minute of combat (${m[2]} d left)`],
  [/^\+([\d\s ,.]+?) % \(palier\)$/, (m) => `+${m[1]}% (milestone)`],
  [/^\+([\d\s ,.]+?) % dans (\d+) niv\.$/, (m) => `+${m[1]}% in ${m[2]} lv.`],
  [/^Palier atteint : \+([\d\s ,.]+?) %$/, (m) => `Milestone reached: +${m[1]}%`],
  [/^Prochain palier dans (\d+) niveaux : \+([\d\s ,.]+?) %$/, (m) => `Next milestone in ${m[1]} levels: +${m[2]}%`],
];

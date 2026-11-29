// v10.23 (B) : configuration du mois d'avril 2027 (voir 2027-01.js pour le schéma).
// Titres et monnaie : propositions à valider (la monnaie d'avril 2027 écrite en 10.14, « Plumes d'aube », suivait l'Archange).
export default {
  month: '2027-04',
  boss: 'void_archon', // Archonte du Néant (Ombre, ×2,0, colosse ; lot C2)
  featured: 'nyx', // Nyx, Faucheuse du Néant (Légendaire, Ombre, Assassin ; lot C6)
  freeHero: 'orin', // Orin, Moine des étoiles (Épique, Lumière, Soutien ; lot C6)
  secondaryMode: 'relic_hunt', // Chasse aux reliques (lot D, peut attendre la version suivante)
  titles: {
    grand: 'L\'Éclipse du Néant',
    grandTagline: 'Le ciel s\'assombrit, le Néant s\'ouvre.',
    secondary: 'Chasse aux reliques',
    secondaryTagline: 'Une grille de 5×5 cases, 5 pioches par jour.',
  },
  currency: { name: 'Étoiles noires' },
  art: { key: 'assets/ui/art1024/2027-04/key.png', banner: 'assets/ui/art1024/2027-04/banner.png', currency: 'assets/ui/art1024/2027-04/currency.png' }, // v10.24 lot 5 (PixelLab)
  todo: [
    'Icône de monnaie : Étoile noire',
    'World Boss : assets/world-boss/void_archon/ (idle, attack, death, transform)',
    'Portraits et sprites : Orin, Nyx',
  ],
  missions: null,
  shop: null,
  dates: null,
};

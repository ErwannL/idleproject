// v10.23 (B) : configuration du mois de janvier 2027 (docs/plan-v1023.md, images 05 à 08 du prompt 10.23).
// Lu par festMonth() (data/fest.js) au travers de data/seasons/index.js. Tout champ absent vient de la rotation automatique.
// Un id encore listé dans SEASON_PENDING_IDS (index.js) est ignoré par le jeu tant que le lot qui le crée ne l'a pas retiré.
export default {
  month: '2027-01',
  boss: 'frost_colossus', // World Boss du mois : Narvalorn, la Baleine-Banquise (EVENT_BOSSES ; v10.24)
  featured: 'hivria', // bannière limitée : Hivria, Sorcière du Blizzard (Légendaire, Eau, Mage ; lot C6)
  freeHero: 'bram', // héros gratuit : Bram, Brise-Glace (Épique, Eau, Gardien ; lot C6)
  secondaryMode: 'rift', // jours 15 à 28 : Faille dimensionnelle (la Brèche ; lot D)
  titles: {
    grand: 'La Nuit du Grand Gel',
    grandTagline: 'Le grand froid s\'abat sur le royaume.',
    secondary: 'Faille dimensionnelle',
    secondaryTagline: 'La Brèche s\'ouvre pour la quinzaine.',
  },
  currency: { name: 'Flocons' }, // une seule monnaie d'événement (image 05) ; icône : dessin à faire
  // Dessins : null = « Dessin à faire » (silhouette ou case vide à l'écran, jamais un faux dessin).
  art: { key: null, banner: null, currency: null },
  todo: [
    'Bannière du grand événement : Narvalorn, la Baleine-Banquise, qui jaillit de la banquise',
    'Icône de monnaie : Flocon',
    'World Boss : assets/world-boss/frost_colossus/ (idle, attack, death, transform)',
    'Portraits et sprites : Bram, Hivria',
  ],
  // Missions et boutique : rien de propre à janvier pour l'instant (FEST_MISSIONS et FEST_SHOPS par défaut ; lot C7).
  missions: null,
  shop: null,
  // Dates : le cycle standard (1-14 grand, 15-28 secondaire, 29-fin échange). Renseigner seulement pour s'en écarter.
  dates: null,
};

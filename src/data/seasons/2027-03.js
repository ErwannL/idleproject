// v10.23 (B) : configuration du mois de mars 2027 (voir 2027-01.js pour le schéma).
// Titres : propositions à valider. Monnaie : celle de mars 2027 déjà écrite en 10.14 (Bourgeons).
export default {
  month: '2027-03',
  boss: 'sylvan_abomination', // Sylvamante, la Mante Reine des Ronces (Plante, ×2,4, colossale ; v10.24)
  featured: 'lysandre', // Lysandre, Archère des Ronces (Légendaire, Plante, Archer ; lot C6)
  freeHero: 'moussette', // Moussette, druidesse (Épique, Plante, Soigneuse ; lot C6)
  secondaryMode: 'squad', // Escouade des Compagnons (lot D, peut attendre la version suivante)
  titles: {
    grand: 'La Forêt corrompue',
    grandTagline: 'Des racines pourries envahissent les bois.',
    secondary: 'Escouade des Compagnons',
    secondaryTagline: '3 compagnons contre 5 boss enchaînés.',
  },
  currency: { name: 'Bourgeons' },
  art: { key: null, banner: null, currency: 'assets/ui/art1014/fest_2027-03-g_coin.png' },
  todo: [
    'Bannière du grand événement : Sylvamante, la Mante Reine des Ronces',
    'World Boss : assets/world-boss/sylvan_abomination/ (idle, attack, death, transform)',
    'Portraits et sprites : Moussette, Lysandre',
  ],
  missions: null,
  shop: null,
  dates: null,
};

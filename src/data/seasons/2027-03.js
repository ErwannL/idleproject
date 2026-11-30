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
  // v10.24.1 : titre de la Carte, noms des 3 régions (décors aussi en fond du World Boss) et dessins PixelLab (tools/art/pl1024_menus.py).
  mapTitle: 'Les bois des Ronces',
  regions: ['Lisière des ronces', 'Bois des cocons', 'Trône de ronces'],
  art: {
    key: 'assets/ui/art1024/2027-03/key.png', banner: 'assets/ui/art1024/2027-03/banner.png', currency: 'assets/ui/art1024/2027-03/currency.png',
    regions: ['assets/ui/art1024/2027-03/region1.png', 'assets/ui/art1024/2027-03/region2.png', 'assets/ui/art1024/2027-03/region3.png'],
    tiles: Object.fromEntries(['adventure', 'boss', 'survival', 'challenges', 'missions', 'shop'].map((n) => [n, `assets/ui/art1024/2027-03/tile_${n}.png`])),
    relics: Object.fromEntries(['frost_shard', 'ember_charm', 'trail_compass', 'spare_heart', 'trial_seal', 'sand_glass'].map((id) => [id, `assets/ui/art1024/2027-03/relic_${id}.png`])),
  },
  todo: [
    'Portraits et sprites : Moussette, Lysandre',
  ],
  missions: null,
  shop: null,
  dates: null,
};

// v10.23 (B) : configuration du mois d'avril 2027 (voir 2027-01.js pour le schéma).
// Titres et monnaie : propositions à valider (la monnaie d'avril 2027 écrite en 10.14, « Plumes d'aube », suivait l'Archange).
export default {
  month: '2027-04',
  boss: 'void_archon', // Nyxapode, le Mille-Pattes du Néant (Ombre, ×2,6, colossal ; v10.24)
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
  // v10.24.1 : titre de la Carte, noms des 3 régions (décors aussi en fond du World Boss) et dessins PixelLab (tools/art/pl1024_menus.py).
  mapTitle: 'Les confins du Néant',
  regions: ['Rivage du vide', 'Champ d\'astéroïdes', 'Nid du Mille-Pattes'],
  art: {
    key: 'assets/ui/art1024/2027-04/key.png', banner: 'assets/ui/art1024/2027-04/banner.png', currency: 'assets/ui/art1024/2027-04/currency.png',
    regions: ['assets/ui/art1024/2027-04/region1.png', 'assets/ui/art1024/2027-04/region2.png', 'assets/ui/art1024/2027-04/region3.png'],
    tiles: Object.fromEntries(['adventure', 'boss', 'survival', 'challenges', 'missions', 'shop'].map((n) => [n, `assets/ui/art1024/2027-04/tile_${n}.png`])),
    relics: Object.fromEntries(['storm_horn', 'gilded_purse', 'scout_boots', 'twin_lantern', 'duel_banner', 'still_moon'].map((id) => [id, `assets/ui/art1024/2027-04/relic_${id}.png`])),
  },
  todo: [
    'Portraits et sprites : Orin, Nyx',
  ],
  missions: null,
  shop: null,
  dates: null,
};

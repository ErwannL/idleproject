// v10.23 (B) : configuration du mois de février 2027 (voir 2027-01.js pour le schéma).
// Titres et monnaie : propositions à valider (le prompt 10.23 ne les donne pas) ; la monnaie reprend celle de février 2027
// déjà écrite en 10.14 (Cœurs de braise), qui colle au thème du feu.
export default {
  month: '2027-02',
  boss: 'ash_king', // Ignarok, la Manticore des Cendres (Feu, ×2,3, colossal ; v10.24)
  featured: 'seraphine', // Séraphine, Flamme écarlate (Légendaire, Feu, Berserker ; lot C6)
  freeHero: 'kael', // Kael, Chevalier des Braises (Épique, Feu, Guerrier ; lot C6)
  secondaryMode: 'tower', // Tour des Épreuves (lot D)
  titles: {
    grand: 'Le Règne des Cendres',
    grandTagline: 'Les cendres retombent sur le royaume.',
    secondary: 'Tour des Épreuves',
    secondaryTagline: '20 étages, une règle par étage.',
  },
  currency: { name: 'Cœurs de braise' },
  // v10.24.1 : titre de la Carte, noms des 3 régions (décors aussi en fond du World Boss) et dessins PixelLab (tools/art/pl1024_menus.py).
  mapTitle: 'Les plaines des Cendres',
  regions: ['Plaine de cendres', 'Gorges de lave', 'Antre de la Manticore'],
  art: {
    key: 'assets/ui/art1024/2027-02/key.png', banner: 'assets/ui/art1024/2027-02/banner.png', currency: 'assets/ui/art1024/2027-02/currency.png',
    regions: ['assets/ui/art1024/2027-02/region1.png', 'assets/ui/art1024/2027-02/region2.png', 'assets/ui/art1024/2027-02/region3.png'],
    tiles: Object.fromEntries(['adventure', 'boss', 'survival', 'challenges', 'missions', 'shop'].map((n) => [n, `assets/ui/art1024/2027-02/tile_${n}.png`])),
    relics: Object.fromEntries(['storm_horn', 'gilded_purse', 'scout_boots', 'twin_lantern', 'duel_banner', 'still_moon'].map((id) => [id, `assets/ui/art1024/2027-02/relic_${id}.png`])),
  },
  todo: [
    'Portraits et sprites : Kael, Séraphine',
  ],
  missions: null,
  shop: null,
  dates: null, // février 2027 a 28 jours : pas de jours d'échange (le secondaire va jusqu'au 28 inclus)
};

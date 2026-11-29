// v10.23 (B) : configuration du mois de janvier 2027 (docs/plan-v1023.md, images 05 à 08 du prompt 10.23).
// Lu par festMonth() (data/fest.js) au travers de data/seasons/index.js. Tout champ absent vient de la rotation automatique.
// Un id encore listé dans SEASON_PENDING_IDS (index.js) est ignoré par le jeu tant que le lot qui le crée ne l'a pas retiré.
export default {
  month: '2027-01',
  boss: 'frost_colossus', // World Boss du mois : Colosse de Givre (EVENT_BOSSES, lot C2)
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
  // v10.24 lot 4 : titre de la Carte et noms de ses 3 régions ; dessins PixelLab (tools/art/pl1024_menus.py).
  mapTitle: 'Les terres du Grand Gel',
  regions: ['Avant-poste gelé', 'Forêt de sapins', 'Sanctuaire de glace'],
  // Dessins : null = « Dessin à faire » (silhouette ou case vide à l'écran, jamais un faux dessin).
  art: {
    key: 'assets/ui/art1024/2027-01/key.png', // Narvalorn jaillit de la banquise, Bram à gauche, Hivria à droite (1100×300)
    banner: 'assets/ui/art1024/2027-01/banner.png', // même scène recadrée (960×240)
    currency: 'assets/ui/art1024/2027-01/currency.png', // Flocon (64×64)
    regions: ['assets/ui/art1024/2027-01/region1.png', 'assets/ui/art1024/2027-01/region2.png', 'assets/ui/art1024/2027-01/region3.png'],
    tiles: {
      adventure: 'assets/ui/art1024/2027-01/tile_adventure.png', boss: 'assets/ui/art1024/2027-01/tile_boss.png', survival: 'assets/ui/art1024/2027-01/tile_survival.png',
      challenges: 'assets/ui/art1024/2027-01/tile_challenges.png', missions: 'assets/ui/art1024/2027-01/tile_missions.png', shop: 'assets/ui/art1024/2027-01/tile_shop.png',
    },
    relics: Object.fromEntries(['frost_shard', 'ember_charm', 'trail_compass', 'spare_heart', 'trial_seal', 'sand_glass']
      .map((id) => [id, `assets/ui/art1024/2027-01/relic_${id}.png`])),
  },
  todo: [
    'World Boss : assets/world-boss/frost_colossus/ (idle, attack, death, transform)',
    'Portraits et sprites : Bram, Hivria',
  ],
  // Missions et boutique : rien de propre à janvier pour l'instant (FEST_MISSIONS et FEST_SHOPS par défaut ; lot C7).
  missions: null,
  shop: null,
  // Dates : le cycle standard (1-14 grand, 15-28 secondaire, 29-fin échange). Renseigner seulement pour s'en écarter.
  dates: null,
};

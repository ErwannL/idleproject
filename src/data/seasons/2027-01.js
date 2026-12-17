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
  // v10.24 lot 4 : titre de la Carte et noms de ses 3 régions ; dessins PixelLab (tools/art/pl1024_menus.py).
  mapTitle: 'Les terres du Grand Gel',
  regions: ['Avant-poste gelé', 'Forêt de sapins', 'Sanctuaire de glace'],
  // Dessins : null = « Dessin à faire » (silhouette ou case vide à l'écran, jamais un faux dessin).
  art: {
    key: 'assets/ui/art1024/2027-01/key.png', // Narvalorn jaillit de la banquise (1100×300) ; v10.26.0 : sans héros dessinés, le jeu pose les portraits HD par-dessus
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
    'Portraits et sprites : Bram, Hivria',
  ],
  // Missions et boutique : rien de propre à janvier pour l'instant (FEST_MISSIONS et FEST_SHOPS par défaut ; lot C7).
  missions: null,
  shop: null,
  // v10.24 lot 4bis : histoire du mois en 7 quêtes (data/event-quests.js ; une par jour, rattrapables jusqu'au jour 14).
  // `who` : 'bram' ou 'hivria' (portrait de leur fiche, repli sur le sprite).
  quests: [
    { id: 'q1', day: 1, title: 'Le village disparu', goal: { type: 'expedition_stage', n: 3 }, coins: 20, give: { ticketPermanent: 1, ascension: 5, mastery: 2 },
      talk: [{ who: 'bram', text: 'Mon village… Il était là, au bord de la banquise. Il n\'en reste qu\'un trou dans la glace.' },
        { who: 'hivria', text: 'Pas un trou : une empreinte. Quelque chose de très grand est passé par ici.' }] },
    { id: 'q2', day: 2, title: 'Le chant sous la glace', goal: { type: 'expedition_stage', n: 8 }, coins: 25, give: { grimoire: 10, ascension: 5, mastery: 2 },
      talk: [{ who: 'hivria', text: 'Tu entends ce chant sous la glace ? C\'est Narvalorn, la Baleine-Banquise.' },
        { who: 'bram', text: 'Une baleine ? Elle aurait emporté mon village sur son dos ?' },
        { who: 'hivria', text: 'Avec ses maisons et ses lanternes. Elle nage sous la banquise depuis des siècles.' }] },
    { id: 'q3', day: 3, title: 'L\'épreuve du givre', goal: { type: 'challenge', n: 1 }, coins: 30, give: { ticketLimited: 1, ascension: 5, mastery: 2 },
      talk: [{ who: 'hivria', text: 'Avant de t\'aider, je veux voir si tu tiens le froid. Réussis une épreuve.' },
        { who: 'bram', text: 'Le froid ? J\'ai grandi dedans. Regarde bien.' }] },
    { id: 'q4', day: 4, title: 'Les loups de glace', goal: { type: 'survival_wave', n: 10 }, coins: 30, give: { grimoire: 15, ascension: 5, mastery: 2 },
      talk: [{ who: 'bram', text: 'Des loups de glace ! Ils gardent le chemin de la baleine.' },
        { who: 'hivria', text: 'Tiens dix vagues. Je prépare un sort pendant ce temps.' }] },
    { id: 'q5', day: 5, title: 'La corne de cristal', goal: { type: 'expedition_stage', n: 15 }, coins: 35, give: { ticketPermanent: 2, ascension: 5, mastery: 2 },
      talk: [{ who: 'hivria', text: 'Ce que je veux, moi, c\'est sa corne de cristal. Elle garde le blizzard prisonnier.' },
        { who: 'bram', text: 'Prends la corne si tu veux. Moi, je veux mon village.' },
        { who: 'hivria', text: 'Marché conclu, Brise-Glace.' }] },
    { id: 'q6', day: 6, title: 'Le souffle de l\'évent', goal: { type: 'boss_try', n: 1 }, coins: 40, give: { ticketLimited: 1, ascension: 5, mastery: 2 },
      talk: [{ who: 'bram', text: 'La banquise tremble… Elle remonte !' },
        { who: 'hivria', text: 'Un premier essai, pas plus. Observe sa queue et son évent gelé.' }] },
    { id: 'q7', day: 7, title: 'Le premier vrai combat', goal: { type: 'boss_try', n: 3 }, coins: 60, give: { grimoire: 20, ascension: 5, mastery: 2 }, copy: true,
      talk: [{ who: 'bram', text: 'Je vois les toits de mon village sur son dos. Cette fois, on se bat pour de vrai.' },
        { who: 'hivria', text: 'Vise la corne quand elle brille. Je gèle le reste.' },
        { who: 'bram', text: 'Je reste avec toi jusqu\'au bout de l\'hiver.' }] },
  ],
  // Dates : le cycle standard (1-14 grand, 15-28 secondaire, 29-fin échange). Renseigner seulement pour s'en écarter.
  dates: null,
};

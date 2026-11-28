// v10.22 (3.3, 3.4) : anglais des 4 world boss du Festival des Aurores (data/grand-bosses.js, AURORA_BOSSES) et des 2
// personnages du festival (data/festival-units.js, data/bonds.js). Branché à la fin de ./en.js, sans écraser l'existant.
export const EXACT_1022_BOSS = {
  // Grimgel
  'Grimgel': 'Grimgel', 'Mammouth-Forteresse': 'Fortress Mammoth',
  'Un mammouth de glace haut comme une tour, une forteresse en ruine sur le dos, des archers gobelins aux créneaux.': 'An ice mammoth as tall as a tower, a ruined fortress on its back, goblin archers on the battlements.',
  'Charge du troupeau': 'Herd Charge', 'Grimgel baisse la tête et charge : le sol tremble jusqu\'à l\'équipe.': 'Grimgel lowers his head and charges: the ground shakes all the way to the team.',
  'Pluie de flèches': 'Arrow Rain', 'Les archers gobelins tirent depuis les créneaux de la forteresse.': 'The goblin archers shoot from the fortress battlements.',
  'Coup de défenses': 'Tusk Sweep', 'Ses défenses balaient le héros de bas en haut.': 'His tusks sweep the hero from below.',
  'La forteresse s\'effondre': 'The Fortress Collapses', 'Les murs du dos tombent en pluie de pierres sur la scène.': 'The walls on his back crash down as a rain of stones.',
  'Avalanche': 'Avalanche', 'Un mur de neige dévale la pente et recouvre l\'équipe.': 'A wall of snow rushes down the slope and buries the team.',
  // Brasko
  'Brasko': 'Brasko', 'Ogre aux lanternes': 'Lantern Ogre',
  'Un ogre énorme couvert de guirlandes de lanternes, une hotte de cadeaux piégés sur le dos.': 'A huge ogre wrapped in lantern garlands, a basket of trapped presents on his back.',
  'Cadeau piégé': 'Trapped Present', 'Un paquet enrubanné roule jusqu\'au héros et explose en confettis de feu.': 'A ribboned parcel rolls up to the hero and bursts into fiery confetti.',
  'Lancer de lanterne': 'Lantern Toss', 'Il lance une lanterne qui éclate en flammes au sol.': 'He throws a lantern that bursts into flames on the ground.',
  'Rugissement': 'Roar', 'Un rugissement fait vibrer l\'air et souffle les flocons.': 'A roar makes the air tremble and blows the snowflakes away.',
  'Les lanternes s\'allument': 'The Lanterns Light Up', 'Toutes ses guirlandes flambent : la scène rougeoie.': 'All his garlands blaze: the scene glows red.',
  'Hotte explosive': 'Exploding Basket', 'Il vide sa hotte : une pluie de cadeaux explose sur toute l\'équipe.': 'He empties his basket: a rain of presents explodes over the whole team.',
  // Glacéris
  'Glacéris': 'Glaceris', 'Kraken des glaces': 'Ice Kraken',
  'Le lac gelé se fissure : six tentacules géants et un œil immense sortent de la glace.': 'The frozen lake cracks: six giant tentacles and a huge eye rise from the ice.',
  'Tentacule fouet': 'Tentacle Whip', 'Un tentacule s\'abat sur le héros comme un fouet.': 'A tentacle lashes down on the hero like a whip.',
  'Jet d\'encre gelée': 'Frozen Ink Jet', 'Un jet d\'encre noire gèle en cristaux sur l\'équipe.': 'A jet of black ink freezes into crystals on the team.',
  'Brise-glace': 'Icebreaker', 'Deux tentacules percent la glace sous les pieds de l\'équipe.': 'Two tentacles burst through the ice under the team\'s feet.',
  'L\'œil s\'ouvre': 'The Eye Opens', 'Son œil immense s\'ouvre : point faible, dégâts ×2 pendant 3 s.': 'Its huge eye opens: weak point, ×2 damage for 3 s.',
  'Tourbillon': 'Whirlpool', 'L\'eau sous la glace tourne en tourbillon et aspire l\'équipe.': 'The water under the ice spins into a whirlpool and pulls the team in.',
  // Aurorax
  'Aurorax': 'Aurorax', 'Dragon des Aurores': 'Aurora Dragon',
  'Un dragon de cristal dont les ailes sont des aurores boréales. Il ne tient pas dans l\'écran : on voit sa tête et une aile.': 'A crystal dragon whose wings are northern lights. He does not fit on the screen: you see his head and one wing.',
  'Souffle boréal': 'Boreal Breath', 'Un souffle de lumière verte et violette balaie l\'équipe.': 'A breath of green and violet light sweeps the team.',
  'Pluie d\'étoiles': 'Star Rain', 'Des étoiles de cristal tombent du ciel une à une.': 'Crystal stars fall from the sky one by one.',
  'Griffe de cristal': 'Crystal Claw', 'Une griffe de cristal géante fend le sol devant le héros.': 'A giant crystal claw splits the ground in front of the hero.',
  'Le ciel change de couleur': 'The Sky Changes Color', 'Les aurores envahissent le ciel, du vert au violet.': 'Auroras flood the sky, from green to violet.',
  'Aurore totale': 'Total Aurora', 'Le ciel entier s\'embrase d\'aurores qui s\'abattent sur l\'équipe.': 'The whole sky blazes with auroras that crash down on the team.',
  // Classement d'Aurorax
  'Top 1 %': 'Top 1%', 'Top 10 %': 'Top 10%', 'Top 50 %': 'Top 50%', 'Participant': 'Participant',
  'Ligue de guilde': 'Guild league', 'Meilleur score gardé': 'Best score kept', '3 essais par jour': '3 tries per day',
  // Ysolde
  'Ysolde': 'Ysolde', 'Lame des Aurores': 'Aurora Blade',
  'Danse boréale': 'Boreal Dance', 'Frappe 3 fois à 140 % des dégâts du héros': 'Strikes 3 times for 140% of the hero\'s damage',
  'Aurore tranchante': 'Cutting Aurora',
  // Nouki
  'Nouki': 'Nouki', 'Chasseuse des neiges': 'Snow Huntress',
  'Renard des neiges': 'Snow Fox', 'Bond neigeux': 'Snow Pounce',
  'Flèche de givre': 'Frost Arrow', 'Tire à 100 % des dégâts du héros et ralentit la cible de 15 % pendant 4 s': 'Shoots for 100% of the hero\'s damage and slows the target by 15% for 4 s',
  'Pompon': 'Pompon', 'Renard des neiges : +5 % de butin': 'Snow fox: +5% loot',
  // Liens
  'Lames de givre': 'Frost Blades', 'Ysolde : « Votre glace, ma lumière. »': 'Ysolde: "Your ice, my light."', 'Impératrice des glaces : « Rien ne nous échappera. »': 'Ice Empress: "Nothing will escape us."',
  'Chasse boréale': 'Boreal Hunt', 'Nouki : « Pompon a senti la piste ! »': 'Nouki: "Pompon has found the trail!"', 'Ysolde : « Alors suivons-la, vite. »': 'Ysolde: "Then let\'s follow it, quickly."',
};

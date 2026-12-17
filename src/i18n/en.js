// Traduction anglaise de l'interface (couche i18n, voir ./i18n.js).
// Les gabarits restent en français : le DOM est traduit à la volée, nœud texte par nœud texte.
// - EXACT : texte français exact (espaces normalisés, sans espaces autour) → anglais ;
// - PATTERNS : [RegExp, remplacement] pour les textes construits avec des valeurs (nombres, noms) ;
//   un remplacement chaîne voit ses captures numériques converties (« 1,5 » → « 1.5 ») ; une fonction
//   reçoit le résultat de `match` et peut renvoyer null pour laisser la main au motif suivant.
// - translate() ajoute des règles génériques : listes « a · b », « libellé : valeur », parenthèses,
//   symboles en tête ou en fin (✦, ▶, !, ✓…) et nombres seuls.

import { EXACT_910, PATTERNS_910, setTranslator } from './en-910.js';
import { createTranslator, num } from './engine.js';
import { EXACT_920_OCEAN } from './en-920-ocean.js'; // v9.2.0 (monde marin)
import { EXACT_919, PATTERNS_919, setEnLookup } from './en-919.js';
import { EXACT_920_UPG, patterns920Upg } from './en-920-upg.js'; // v9.2.0
import { EXACT_921, patterns921 } from './en-921.js'; // v9.2.1
import { EXACT_922, patterns922 } from './en-922.js'; // v9.2.2
import { EXACT_923, patterns923 } from './en-923.js'; // v9.2.3
import { EXACT_925, patterns925 } from './en-925.js'; // v9.2.5
import { EXACT_926, patterns926 } from './en-926.js'; // v9.2.6
import { EXACT_927_SHOWCASE } from './en-927-vitrine.js'; // v9.2.7 : vitrine animée
import { EXACT_927, patterns927 } from './en-927.js'; // v9.2.7
import { EXACT_928, patterns928 } from './en-928.js'; // v9.2.8
import { EXACT_928_ECO, patterns928Eco } from './en-928-eco.js'; // v9.2.8 : économie
import { EXACT_929, patterns929 } from './en-929.js'; // v9.2.9

// --- Dictionnaire exact ---------------------------------------------------------------------------

export const EXACT = {
  // Étape 6 : textes de la 9.0.6 et des étapes 1 à 5 (visite guidée, cartes « Nouveau », invocation de héros…).
  "Apparences du héros R, SR et SSR : chacune change son allure et apporte un bonus (Personnage → Héros → Apparence). Gemmes et tickets se gagnent en jouant. Aucun achat réel.": "R, SR and SSR hero looks: each changes how your hero looks and grants a bonus (Character → Hero → Looks). Gems and tickets are earned by playing. No real-money purchases.",
  "Classe du héros": "Hero class",
  "Changement gratuit et instantané": "Free, instant switch",
  "Chaque classe a ses armes (les autres ne s'équipent pas), sa portée, sa façon de frapper et ses animations. En changeant de classe, l'arme portée est remplacée par la meilleure arme de la classe dans le sac, ou reforgée sans perte de puissance.": "Each class has its own weapons (others can't be equipped), range, way of striking and animations. When you switch class, the equipped weapon is replaced by the class's best weapon in your bag, or reforged with no loss of power.",
  "Corps à corps": "Melee",
  "Allonge": "Reach",
  "Distance": "Ranged",
  "Magie": "Magic",
  "Équilibré et solide : fonce au contact, coups d'épée en arc.": "Balanced and sturdy: charges in, sweeping sword slashes.",
  "Tire de loin avant que l'ennemi n'arrive ; toutes les 4 flèches, une pluie de flèches.": "Shoots from afar before the enemy arrives; every 4 arrows, a rain of arrows.",
  "Boules de feu qui explosent sur les ennemis proches ; toutes les 6 attaques, un météore.": "Fireballs that explode on nearby enemies; every 6 attacks, a meteor.",
  "Frappe brutale qui fend aussi les ennemis derrière la cible.": "Brutal blows that also cleave the enemies behind the target.",
  "Grande allonge : l'estoc transperce la cible et l'ennemi suivant.": "Long reach: the thrust pierces the target and the next enemy.",
  "Très résistant ; chaque coup fait tomber un rai de lumière sacrée.": "Very tough; every blow calls down a ray of holy light.",
  "Coups très rapides et critiques, surgit dans l'ombre de sa cible.": "Very fast, critical strikes; appears from its target's shadow.",
  "Carreaux lourds qui transpercent toute la file d'ennemis.": "Heavy bolts that pierce the whole line of enemies.",
  "Éclairs qui rebondissent sur 3 autres ennemis.": "Lightning that bounces to 3 more enemies.",
  "Âmes errantes qui drainent la vie ; la faux moissonne les ennemis proches.": "Wandering souls that drain life; the scythe reaps nearby enemies.",
  "Aventure": "Adventure",
  "Personnage": "Character",
  "Événements": "Events",
  "Progression": "Progress",
  "Apparence": "Looks",
  "Sorts": "Spells",
  "Musée ancestral": "Ancestral museum",
  "Héros vedettes": "Featured heroes",
  "Boss ancestraux": "Ancestral bosses",
  "Autres collections :": "Other collections:",
  "⬆ Équiper le meilleur": "⬆ Equip best",
  "Équiper le meilleur": "Equip best",
  "Équipe les objets du sac meilleurs que ceux portés": "Equips the bag items that beat what you wear",
  "Une amélioration est achetable": "An upgrade is affordable",
  "Or — améliorations": "Gold — upgrades",
  "(mise à jour…)": "(updating…)",
  "Retenter le boss ⚔ (vous êtes prêt)": "Retry the boss ⚔ (you are ready)",
  "1 point par niveau du héros · lancés automatiquement": "1 point per hero level · cast automatically",
  "un clic (ou Q W E R T) · améliorés avec l'or": "one click (or Q W E R T) · upgraded with gold",
  "✦ Héros en vedette ✦": "✦ Featured hero ✦",
  "Invocation de héros": "Hero summon",
  "Probabilités — héros": "Odds — heroes",
  "Apparences du héros R, SR et SSR : chacune change son allure et apporte un bonus (Personnage → Héros → Apparence).": "R, SR and SSR hero looks: each changes how your hero looks and grants a bonus (Character → Hero → Looks).",
  "Gardienne des clairières": "Keeper of the Glades",
  "Chaque fleur garde un secret.": "Every flower keeps a secret.",
  "Lame des cieux": "Blade of the Skies",
  "Je ne recule devant aucun orage.": "I back down from no storm.",
  "Sorcière de la lune pâle": "Witch of the Pale Moon",
  "Un chaudron, trois étoiles et beaucoup d'audace.": "One cauldron, three stars and a lot of nerve.",
  "Comte des nuits rouges": "Count of the Red Nights",
  "Votre force sera la mienne.": "Your strength will be mine.",
  "Lame de l'ombre": "Shadow Blade",
  "On ne m'entend qu'après.": "You only hear me afterwards.",
  "Reine des braises": "Queen of Embers",
  "Brûle, et souviens-toi de mon nom.": "Burn, and remember my name.",
  "Héraut de l'aube": "Herald of Dawn",
  "La lumière ne faiblit jamais.": "The light never fades.",
  "Maître de la Forge Éternelle": "Master of the Eternal Forge",
  "La montagne ne tombe jamais.": "The mountain never falls.",
  "Découverte guidée": "Guided tour",
  "Revoir le tutoriel": "Replay the tutorial",
  "Revoir le tour de l'interface : catégories, classes, compétences, invocation.": "Replay the interface tour: categories, classes, skills, summon.",
  "Ton héros combat tout seul": "Your hero fights on their own",
  "Le combat est automatique, même fenêtre réduite : laissez tourner le jeu pendant que vous travaillez. Au retour, un résumé de ce que vous avez gagné vous attend.": "Combat is automatic, even when the window is minimised: let the game run while you work. When you come back, a summary of what you earned is waiting.",
  "L'essentiel en haut": "The essentials at the top",
  "Niveau, étape, or, gemmes et tickets. À droite : missions, récompenses reçues et paramètres.": "Level, stage, gold, gems and tickets. On the right: missions, received rewards and settings.",
  "5 catégories, c'est tout": "5 categories, that's all",
  "Aventure, Personnage, Invocation, Événements, Progression. Chaque catégorie a ses sous-onglets en haut du panneau. Une pastille rouge = une récompense à récupérer.": "Adventure, Character, Summon, Events, Progress. Each category has its sub-tabs at the top of the panel. A red dot = a reward to collect.",
  "Aventure : où j'en suis": "Adventure: where am I",
  "Votre monde, le prochain boss, la prévision du combat et les conseils du moment — un clic sur un conseil ouvre le bon écran.": "Your world, the next boss, the fight forecast and current tips — clicking a tip opens the right screen.",
  "Personnage : devenir plus fort": "Character: getting stronger",
  "Dépensez l'or en améliorations (le coût et le gain sont écrits sur le bouton). Équipement, compétences et compagnons sont dans les onglets voisins.": "Spend gold on upgrades (cost and gain are written on the button). Gear, skills and companions are in the neighbouring tabs.",
  "Choisis votre classe": "Choose your class",
  "Chevalier, Archer, Mage de feu… et 7 autres à débloquer. Chacune a ses armes, sa portée et sa façon de combattre. Changement gratuit, à tout moment.": "Knight, Archer, Fire mage… and 7 more to unlock. Each has its own weapons, range and fighting style. Switching is free, at any time.",
  "Compétences et boosts": "Skills and boosts",
  "À gauche, vos compétences se lancent toutes seules. À droite, les boosts se déclenchent d'un clic (ou Q W E R T) quand ils brillent.": "On the left, your skills cast on their own. On the right, boosts fire with a click (or Q W E R T) when they glow.",
  "Gemmes et tickets se gagnent en jouant. Probabilités et garanties sont toujours affichées ; le héros en vedette change chaque lundi.": "Gems and tickets are earned by playing. Odds and guarantees are always shown; the featured hero changes every Monday.",
  "Événements et Progression": "Events and Progress",
  "Donjons, Tour et missions s'ouvrent avec la progression. La Renaissance, les passifs des boss et les collections vous donnent de nouveaux objectifs. Bonne aventure !": "Dungeons, Tower and missions open up as you progress. Rebirth, boss passives and collections give you new goals. Enjoy the adventure!",
  "Passer": "Skip",
  "Suivant ▶": "Next ▶",
  "Terminer": "Finish",
  "Nouvelle interface": "New interface",
  "Non merci": "No thanks",
  "Visiter": "Take the tour",
  "Nouveau": "New",
  "Voir": "View",
  "Vos compagnons combattent à vos côtés. Équipez-en un et envoyez les autres en expédition.": "Your companions fight beside you. Equip one and send the others on expeditions.",
  "La Renaissance : recommence plus fort. Plus vous allez loin avant de renaître, plus le bonus est grand.": "Rebirth: start over stronger. The further you go before being reborn, the bigger the bonus.",
  "Des donjons à clés : de vrais combats de boss qui donnent fragments et équipement.": "Key dungeons: real boss fights that give fragments and gear.",
  "Chaque boss vaincu laisse un pouvoir ancestral. Rejouez-les pour leur butin et leur maîtrise.": "Every defeated boss leaves an ancestral power. Replay them for their loot and mastery.",
  "Une ascension par semaine : chaque nouvel étage record rapporte gemmes, fragments et tickets.": "One climb per week: every new record floor gives gems, fragments and tickets.",
  "Tout ce que vous découvrez est répertorié ; chaque palier de collection donne une récompense.": "Everything you discover is catalogued; each collection milestone gives a reward.",
  // v9.0.6 : skins de héros
  "Fée Lumibelle": "Lumibelle the Fairy",
  "Ses ailes répandent une poussière qui soigne.": "Her wings scatter a healing dust.",
  "Valkyrie Sigrún": "Sigrún the Valkyrie",
  "Une armure céleste qui encaisse les coups des boss.": "Celestial armor that shrugs off boss blows.",
  "Sorcière Morgaline": "Morgaline the Witch",
  "Apprend plus vite et frappe plus fort.": "Learns faster and hits harder.",
  "Comte Vladimir": "Count Vladimir",
  "Chaque coup lui rend de la vie.": "Every hit restores his life.",
  "Kage le Ninja": "Kage the Ninja",
  "Frappe vite et touche les points faibles.": "Strikes fast and finds weak spots.",
  "Lilith la Diablesse": "Lilith the Demoness",
  "Une puissance de feu dévastatrice.": "Devastating firepower.",
  "Séraphin Auriel": "Auriel the Seraph",
  "Lumière": "Light",
  "Lumière qui protège et brûle les boss.": "Light that shields and burns bosses.",
  "Roi Grombar": "King Grombar",
  "Le roi nain : une forteresse vivante qui brise les boss.": "The dwarf king: a living fortress that breaks bosses.",
  // v9.0.6 : classes et armes
  "Arc court": "Short bow",
  "Arc long elfique": "Elven longbow",
  "Arbalète": "Crossbow",
  "Arbalète lourde": "Heavy crossbow",
  "Bâton des flammes": "Staff of flames",
  "Baguette de foudre": "Lightning wand",
  "Sceptre des tempêtes": "Storm scepter",
  "Faucheuse d'âmes": "Soul reaper",
  "Arbalétrier": "Crossbowman",
  "Mage de foudre": "Storm mage",
  "Hallebarde": "Halberd",
  "Katar": "Katar",
  "Faux": "Scythe",
  "Mage de feu": "Fire mage",
  "Classe": "Class",
  // v9.0.5 : Encyclopédie
  "Encyclopédie": "Encyclopedia",
  "Mutations": "Mutations",
  "Variantes": "Variants",
  "Raretés": "Rarities",
  "Élite": "Elite",
  "Muté": "Mutated",
  "Méga boss": "Mega bosses",
  "Boss redoutables": "Fearsome bosses",
  "Boss de donjon": "Dungeon boss",
  "Vaincus": "Defeated",
  "Élites vaincues": "Elites defeated",
  "PV de base": "Base HP",
  "Dégâts de base": "Base damage",
  "Vitesse": "Speed",
  "Volant": "Flying",
  "Effet principal": "Main effect",
  "Objet ancestral": "Ancestral item",
  "Tous les paliers récupérés ✔": "All milestones claimed ✔",
  "✔ découvert": "✔ discovered",
  // v8.4 (2)
  "Acheter des améliorations (« Max »)": "Buy upgrades (“Max”)",
  "Objet meilleur dans l'inventaire": "Better item in the inventory",
  "Points de compétence à dépenser": "Skill points to spend",
  "Récompenses prêtes (touche G)": "Rewards ready (G key)",
  "Talent achetable dans l'arbre": "Talent available in the tree",
  "Ascension de la Tour disponible": "Tower climb available",
  "Bloqué ? Renaissance = dégâts et or ×1,5": "Stuck? Rebirth = damage and gold ×1.5",
  "Que faire ?": "What to do?",
  "Comment ça marche ?": "How does it work?",
  "Retenter le boss": "Retry the boss",
  "⚠ Vitesse ×100": "⚠ Speed ×100",
  "Activer ×100": "Enable ×100",
  "C'est parti !": "Let's go!",
  "⚖ Nouvel équilibrage (v8.4)": "⚖ New balance (v8.4)",
  "Record : récompense déjà récupérée": "Record: reward already claimed",
  "✔ Semaine : récupérée": "✔ Week: claimed",
  "Ascension de la semaine déjà faite (remise à zéro le lundi).": "This week's climb is done (resets on Monday).",
  "Vous étiez dans la Tour de l'Éternité : elle ne progresse pas hors ligne (l'ascension reprend à votre retour).": "You were in the Tower of Eternity: it does not progress offline (the climb resumes when you return).",
  "Vous étiez dans un donjon : il ne progresse pas hors ligne (l'expédition reprend à votre retour).": "You were in a dungeon: it does not progress offline (the expedition resumes when you return).",
  "Le chevalier retente le boss !": "The knight retries the boss!",
  "Le chevalier refarme l'étape précédente et retentera le boss quand il sera 15 % plus fort (ou « Retenter le boss »).": "The knight farms the previous stage and will retry the boss once 15 % stronger (or “Retry the boss”).",
  "Chance de butin": "Loot chance",
  "Dégâts contre les boss": "Damage vs bosses",
  "Dégâts contre les ennemis": "Damage vs enemies",
  "Vol de vie": "Lifesteal",
  "Épines": "Thorns",
  "Recharge des compétences": "Skill cooldown",
  "Armure sous 30 % PV": "Armor under 30 % HP",
  // v8.4
  "+3 dégâts par niveau, ×1,35 tous les 10 niveaux, ×1,75 tous les 25 niveaux": "+3 damage per level, ×1.35 every 10 levels, ×1.75 every 25 levels",
  "+20 PV max par niveau, ×1,4 tous les 10 niveaux, ×1,75 tous les 25 niveaux": "+20 max HP per level, ×1.4 every 10 levels, ×1.75 every 25 levels",
  "+5 % d'or gagné, ×1,5 tous les 25 niveaux": "+5 % gold earned, ×1.5 every 25 levels",
  "+5 % d'or gagné, ×1,5 tous les 25 niveaux (100 niveaux au plus)": "+5 % gold earned, ×1.5 every 25 levels (100 levels max)",
  // v8.3
  "Hauts faits": "Achievements",
  "Obtenu": "Earned",
  "Premier sang": "First Blood",
  "Faucheur": "Reaper",
  "Fléau des monstres": "Monster Bane",
  "Apocalypse": "Apocalypse",
  "Chasseur de légendes": "Legend Hunter",
  "Terreur des trônes": "Terror of Thrones",
  "Hors des plaines": "Beyond the Plains",
  "Au cœur des ténèbres": "Heart of Darkness",
  "Les mondes célestes": "Celestial Worlds",
  "Maître de l'Abysse": "Master of the Abyss",
  "Au-delà de tout": "Beyond Everything",
  "Aguerri": "Seasoned",
  "Vétéran": "Veteran",
  "Légende vivante": "Living Legend",
  "Ramasseur": "Scavenger",
  "Dragon du trésor": "Treasure Dragon",
  "Premier appel": "First Call",
  "Invocateur": "Summoner",
  "Maître des portails": "Portal Master",
  "Phénix": "Phoenix",
  "Éternel retour": "Eternal Return",
  "Grimpeur": "Climber",
  "Cime des nuages": "Above the Clouds",
  "Gardien de l'Éternité": "Keeper of Eternity",
  "Compagnie": "Company",
  "Légion": "Legion",
  "Ménagerie complète": "Full Menagerie",
  "Explorateur": "Explorer",
  "Pilleur de cryptes": "Crypt Raider",
  "Seigneur des profondeurs": "Lord of the Depths",
  "Homme de parole": "Man of His Word",
  "Bourse pleine": "Full Purse",
  "Trésorier": "Treasurer",
  "Roi Midas": "King Midas",
  // v8.2
  "Tour de l'Éternité": "Tower of Eternity",
  "Tour": "Tower",
  "Quitter la tour": "Leave the tower",
  "Entrer dans la tour — gratuit": "Enter the tower — free",
  "Étages": "Floors",
  "✔ record battu": "✔ record beaten",
  "Ascension terminée": "Climb over",
  "Un boss par étage, toujours plus fort (+3 niveaux par étage, un méga boss tous les 10). Pas de clé : montez aussi haut que possible. Les récompenses tombent à chaque": "One boss per floor, ever stronger (+3 levels per floor, a mega boss every 10). No key needed: climb as high as you can. Rewards drop at each",
  "nouveau record": "new record",
  "; une défaite termine l'ascension.": "; a defeat ends the climb.",
  "Dépôt privé : comment activer les mises à jour": "Private repository: how to enable updates",
  "Remplacer": "Replace",
  "Jeton GitHub enregistré sur ce PC.": "GitHub token saved on this PC.",
  "Jeton GitHub supprimé.": "GitHub token removed.",
  "Amélioration impossible (or ou éclats insuffisants, ou maximum atteint).": "Cannot upgrade (not enough gold or shards, or maximum reached).",
  "Se déplacer entre les boutons (la sélection est encadrée en or)": "Move between buttons (the selection is outlined in gold)",
  "Activer le bouton sélectionné": "Activate the selected button",
  "Entrée maintenue": "Hold Enter",
  "Comme le clic maintenu : achète / améliore en continu": "Like a held click: buys / upgrades continuously",
  "[ ] ou Page préc. / suiv.": "[ ] or Page Up / Down",
  "Élément suivant (Maj + Tab : précédent)": "Next element (Shift + Tab: previous)",
  "A (ou Espace sans sélection)": "A (or Space with nothing selected)",
  "M · N · P": "M · N · P",
  "Missions · Récompenses · Paramètres": "Missions · Rewards · Settings",
  "Entrée ou Espace": "Enter or Space",
  "Quitte d'abord la Tour de l'Éternité.": "Leave the Tower of Eternity first.",
  "Termine d'abord le donjon ou la tour.": "Finish the dungeon or the tower first.",
  "Ascension de la Tour de l'Éternité : étage 1 !": "Climbing the Tower of Eternity: floor 1!",
  "effet spécial": "special effect",
  "Raccourcis clavier": "Keyboard shortcuts",
  "Tout voir (K)": "See all (K)",
  "1…0 onglets · Espace avance auto · V vitesse · Q W E R T boosts · G tout récupérer…": "1…0 tabs · Space auto-advance · V speed · Q W E R T boosts · G claim all…",
  "Ouvrir / fermer les onglets (dans l'ordre de la barre)": "Open / close tabs (in bar order)",
  "Fermer le panneau ou la fenêtre": "Close the panel or window",
  "Avance automatique / mode farm": "Auto-advance / farm mode",
  "Lancer les boosts (Rage, Frénésie, Midas, Œil, Lame)": "Trigger boosts (Rage, Frenzy, Midas, Eye, Blade)",
  "Tout récupérer (missions et récompenses)": "Claim all (missions and rewards)",
  "Missions et contrats": "Missions and contracts",
  "Boîte de récompenses": "Rewards inbox",
  "Onglet précédent / suivant": "Previous / next tab",
  "Afficher cette aide": "Show this help",
  "Échap": "Esc",
  "Espace ou A": "Space or A",
  "K ou ?": "K or ?",
  "Astuce : maintiens le clic sur un bouton (acheter, améliorer…) — quand l'anneau est plein, il est cliqué en continu jusqu'à ce que vous bouges la souris.": "Tip: hold the mouse button on a button (buy, upgrade…) — once the ring is full, it is clicked repeatedly until you move the mouse.",
  "OK": "OK",
  "Dernière tentative": "Last attempt",
  "Meilleure tentative": "Best attempt",
  "Dernière et meilleure tentative": "Last and best attempt",
  "Donjon terminé ✔": "Dungeon cleared ✔",
  "Fusion auto :": "Auto-fuse:",
  "Activée": "On",
  "Désactivée": "Off",
  "Cinématiques (lancement du jeu, nouveau monde)": "Cinematics (game launch, new world)",
  "Une nouvelle légende": "A new legend",
  "Bon retour, chevalier": "Welcome back, knight",
  "Un chevalier, une épée, et onze mondes à libérer.": "One knight, one sword, and eleven worlds to free.",
  "Nouveau monde": "New world",
  "Clique pour tout révéler": "Click to reveal all",
  "Clique pour fermer": "Click to close",
  "Touche pour fermer": "Tap to close",
  "Le chevalier refait l'étape précédente puis retente automatiquement.": "The knight replays the previous stage, then retries automatically.",
  "Là où tout commence : des plaines paisibles… que les gobelins ont envahies.": "Where it all begins: peaceful plains… overrun by goblins.",
  "Sous les arbres noirs, des yeux brillent. La meute t'a déjà senti.": "Under the black trees, eyes glow. The pack has already caught your scent.",
  "Le cristal chante dans l’obscurité. Les morts, eux, ne dorment pas.": "Crystal sings in the dark. The dead do not sleep.",
  "Le sable brûle et cache des tombeaux. Quelque chose d’immense y respire.": "The sand burns and hides tombs. Something huge breathes beneath.",
  "Le vent glacé hurle un nom : celui d’un chevalier qui a trahi son serment.": "The icy wind howls a name: a knight who broke his oath.",
  "La terre elle-même saigne. Le roi démoniaque t'attend sur son trône.": "The land itself bleeds. The demon king awaits on his throne.",
  "L’eau croupie bouillonne. Au fond du marais, un colosse se réveille.": "The stagnant water bubbles. Deep in the swamp, a colossus awakens.",
  "Au-dessus des nuages, des îles flottent sous la foudre d’un titan de marbre.": "Above the clouds, islands float under a marble titan's lightning.",
  "La roche fond, le ciel rougit : le phénix renaît encore et encore.": "Rock melts, the sky turns red: the phoenix is reborn again and again.",
  "Plus de sol, plus d’étoiles. Seul l’empereur du néant règne ici.": "No ground, no stars. Only the void emperor reigns here.",
  "Le trône de l’Abysse. Tous les maîtres des mondes reviennent, déchaînés.": "The Abyss throne. Every world's master returns, unleashed.",
  "Tous les codes actifs sont annulés.": "All active codes cancelled.",
  // v8.1
  "Salve": "Volley",
  "Deux archers : une pluie de flèches continue": "Two archers: a constant rain of arrows",
  "Cercle arcanique": "Arcane Circle",
  "Deux mages tracent un cercle de puissance": "Two mages draw a circle of power",
  "Pacte des ombres": "Shadow Pact",
  "Deux lames dans l’ombre, aucune cible n’échappe": "Two blades in the dark, no target escapes",
  "Chœur sacré": "Holy Choir",
  "Deux soutiens chantent : la lumière soigne sans cesse": "Two supports sing: the light heals endlessly",
  "Horde": "Warband",
  "Deux berserkers déchaînés": "Two unleashed berserkers",
  "Mur de boucliers": "Shield Wall",
  "Deux gardiens côte à côte : rien ne passe": "Two guardians side by side: nothing gets through",
  'Marque du chasseur': "Hunter's Mark",
  "L’archer marque la proie, le berserker la déchire": "The archer marks the prey, the berserker tears it apart",
  "Lame-sort": "Spellblade",
  "Lames enchantées et sorts rapides": "Enchanted blades and quick spells",
  "Chasse sacrée": "Sacred Hunt",
  "Des flèches bénies qui soignent en frappant": "Blessed arrows that heal as they strike",
  "Rempart ardent": "Bulwark of Fire",
  "Deux gardiens tiennent la ligne pendant que le mage embrase tout": "Two guardians hold the line while the mage sets everything ablaze",
  // v7.8
  "Vitesse des combats (×1, ×2, ×5, ×10)": "Combat speed (×1, ×2, ×5, ×10)",
  "+ Épiques": "+ Epics",
  "+ Légendaires": "+ Legendaries",
  "Dézoomer": "Zoom out",
  "Zoomer": "Zoom in",
  "Taille normale": "Normal size",
  "Ctrl + molette pour zoomer, glisser pour déplacer": "Ctrl + wheel to zoom, drag to pan",
  "Version et mises à jour": "Version & updates",
  "Pas encore vérifié.": "Not checked yet.",
  "Vérification…": "Checking…",
  "À jour": "Up to date",
  "Hors ligne": "Offline",
  "GitHub injoignable.": "GitHub unreachable.",
  "Vérifier": "Check",
  "Téléchargement…": "Downloading…",
  "Nouveautés": "What’s new",
  "Voir les versions sur GitHub": "See releases on GitHub",
  "(bureau)": "(desktop)",
  "(navigateur)": "(browser)",
  "Position et taille mémorisées.": "Position and size remembered.",
  "Le jeu est à jour.": "The game is up to date.",
  "Impossible de joindre GitHub.": "Could not reach GitHub.",
  "Déjà réussi": "Already cleared",
  "Chaque donjon se débloque séparément.": "Each dungeon unlocks separately.",
  "ce donjon": "this dungeon",
  // index.html : barre du haut, scène, onglets
  "Niveau du chevalier": "Knight level",
  "Carte du monde": "World map",
  "Or": "Gold",
  "Gemmes — invocation": "Gems — summon",
  "Tickets d'invocation": "Summon tickets",
  "Fragments anciens (Renaissance)": "Ancient fragments (Rebirth)",
  "Démarrage rapide : or, XP, butin et événements boostés pendant les premières heures de jeu": "Quick start: gold, XP, loot and events boosted during your first hours of play",
  "Missions & contrats": "Missions & contracts",
  "Récompenses": "Rewards",
  "Paramètres": "Settings",
  "Combat": "Combat",
  "Ouvrir l'inventaire": "Open inventory",
  "Avancer automatiquement après chaque étape": "Advance automatically after each stage",
  "Agrandir la fenêtre": "Enlarge window",
  "Dernier événement": "Latest event",
  "Reprendre la progression": "Resume progression",
  "Avancer ▶": "Advance ▶",
  "Avancer": "Advance",
  "Améliorer": "Upgrade",
  "Inventaire": "Inventory",
  "Héros": "Hero",
  "Invocation": "Summon",
  "Équipe": "Team",
  "Compétences": "Skills",
  "Arbre": "Tree",
  "Carte": "Map",
  "Donjons": "Dungeons",
  "Donjon": "Dungeon",
  "Boss": "Boss",
  "Fermer (Échap)": "Close (Esc)",
  "⏵ Avance auto": "⏵ Auto advance",
  "⏸ Farm": "⏸ Farm",
  "Week-end": "Weekend",
  "Le boss arrive…": "The boss is coming…",

  // ui.js : bandeaux, fil d'actualité, fenêtres
  "Pouvoir ancestral conservé (un seul)": "Ancestral power kept (only one)",
  "Mini-boss": "Mini-boss",
  "Boss redoutable": "Fearsome boss",
  "MÉGA BOSS": "MEGA BOSS",
  "Une élite errante approche !": "A wandering elite approaches!",
  "Boss vaincu !": "Boss defeated!",
  "+1 point de compétence": "+1 skill point",
  "Coffre découvert : il t'attend dans les récompenses": "Chest found: it's waiting for you in Rewards",
  "Un marchand ambulant propose un objet (récompenses)": "A traveling merchant offers an item (Rewards)",
  "Gemmes trouvées (récompenses)": "Gems found (Rewards)",
  "Un portail vers une salle au trésor ! (récompenses)": "A portal to a treasure room! (Rewards)",
  "Un boss errant a été vaincu ! (récompenses)": "A wandering boss was defeated! (Rewards)",
  "Vague spéciale : or ×2 pendant 15 ennemis": "Special wave: gold ×2 for 15 enemies",
  "Salle terminée": "Room cleared",
  "Donjon terminé !": "Dungeon cleared!",
  "Donjon terminé": "Dungeon cleared",
  "Expédition échouée": "Expedition failed",
  "rien": "nothing",
  "Mode farm : améliore le chevalier puis appuie sur « Avancer ».": "Farm mode: upgrade the knight, then press “Advance”.",
  "nouvels objets dans l'inventaire": "new items in your inventory",
  "nouvel objet dans l'inventaire": "new item in your inventory",
  "Renaissance": "Rebirth",
  "Renaissance !": "Rebirth!",
  "Vous gagneras": "You will gain",
  "à investir dans l'arbre de talents.": "to spend in the talent tree.",
  "Les boss s'adapteront : plus durs, mais leurs récompenses augmentent à chaque Renaissance.": "Bosses will adapt: tougher, but their rewards grow with each Rebirth.",
  "Annuler": "Cancel",
  "Confirmer la Renaissance": "Confirm Rebirth",
  "Horloge incohérente": "Clock mismatch",
  "L'heure de l'ordinateur est antérieure à la dernière sauvegarde. Aucun gain hors ligne n'a été appliqué.": "The computer's clock is earlier than the last save. No offline gains were applied.",
  "Continuer": "Continue",
  "Bon retour, chevalier !": "Welcome back, knight!",
  "Absence": "Away",
  "Or gagné": "Gold earned",
  "Expérience": "Experience",
  "Ennemis vaincus": "Enemies defeated",
  "Objets": "Items",
  "★ Objets rares obtenus": "★ Rare items obtained",
  "Matériaux": "Materials",
  "Contrats et missions": "Contracts and missions",
  "monstres comptés.": "monsters counted.",

  // Améliorations
  "Améliorations": "Upgrades",
  "dégâts": "damage",
  "att./s": "att./s",
  "critique": "crit",
  "PV": "HP",
  "armure": "armor",
  "PV/s": "HP/s",
  "or": "gold",
  "Comment activer un boost ?": "How do I activate a boost?",
  "Clique sur son icône en bas à droite de la scène (elle brille quand le boost est prêt). Il dure quelques dizaines de secondes, puis se recharge (cadran sombre). Cochez « Auto » pour qu'ils se lancent tout seuls.": "Click its icon at the bottom right of the scene (it glows when the boost is ready). It lasts a few dozen seconds, then recharges (dark dial). Tick “Auto” to have them fire on their own.",
  "Déclenchement automatique dès qu'un boost est prêt": "Fire automatically as soon as a boost is ready",
  "Auto": "Auto",
  "Max": "Max",
  "Survie": "Survival",
  "Ressources": "Resources",
  "Boosts": "Boosts",
  "Dégâts": "Damage",
  "+3 dégâts par niveau, ×1,35 tous les 10 niveaux": "+3 damage per level, ×1.35 every 10 levels",
  "Vitesse d'attaque": "Attack speed",
  "-3 % d'intervalle entre deux attaques (rendements décroissants au-delà de 3 att./s)": "-3% interval between attacks (diminishing returns above 3 att./s)",
  "Points de vie": "Hit points",
  "+20 PV max par niveau, ×1,4 tous les 10 niveaux": "+20 max HP per level, ×1.4 every 10 levels",
  "Coup critique": "Critical hit",
  "+1 % de chance de coup critique (dégâts ×2)": "+1% critical hit chance (damage ×2)",
  "Armure": "Armor",
  "+1 % de réduction des dégâts subis": "+1% damage taken reduction",
  "Régénération PV": "HP regeneration",
  "+0,2 % des PV max régénérés par seconde": "+0.2% of max HP regenerated per second",
  "Butin d'or": "Gold find",
  "+5 % d'or gagné": "+5% gold earned",

  // Boosts (rushes)
  "Rage du berserker": "Berserker's Rage",
  "Dégâts augmentés": "Increased damage",
  "Frénésie": "Frenzy",
  "Vitesse d'attaque augmentée": "Increased attack speed",
  "Main de Midas": "Midas Touch",
  "Or gagné augmenté": "Increased gold earned",
  "Œil du chasseur": "Hunter's Eye",
  "Chance de coup critique augmentée": "Increased critical hit chance",
  "Lame fantôme": "Phantom Blade",
  "Un double spectral frappe 4 fois par seconde": "A spectral double strikes 4 times per second",

  // Inventaire et forge
  "Rareté": "Rarity",
  "Niveau": "Level",
  "Puissance": "Power",
  "Récent": "Recent",
  "Tri": "Sort",
  "PV max": "Max HP",
  "Si tu l'équipes (emplacement vide)": "If you equip it (empty slot)",
  "Vos statistiques actuelles → avec cet objet, et le gain ou la perte.": "Your current stats → with this item, and the gain or loss.",
  "DPS": "DPS",
  "Attaques / s": "Attacks / s",
  "Déverrouiller": "Unlock",
  "Verrouiller : protège du recyclage": "Lock: protects from recycling",
  "Verrouillé": "Locked",
  "Verrouiller": "Lock",
  "Déjà au niveau de votre étape max": "Already at your max stage level",
  "Relancer les effets spéciaux": "Reroll special effects",
  "Cet objet n'a pas d'effets à relancer": "This item has no effects to reroll",
  "Relancer effets": "Reroll effects",
  "aucun": "none",
  "Équipé": "Equipped",
  "É": "E",
  "Équiper": "Equip",
  "Un objet équipé ne peut pas être recyclé": "An equipped item cannot be recycled",
  "Objet verrouillé": "Locked item",
  "Recycler : or et matériaux": "Recycle: gold and materials",
  "Objet ancestral": "Ancestral item",
  "objet ancestral": "ancestral item",
  "Statistiques de l'objet": "Item stats",
  "Tous": "All",
  "Armes": "Weapons",
  "Casques": "Helmets",
  "Armures": "Armors",
  "Accessoires": "Accessories",
  "Équipement": "Equipment",
  "Aperçu avec l'objet sélectionné": "Preview with the selected item",
  "Aucun objet.": "No items.",
  "Aucun objet ici. Les ennemis laissent parfois tomber de l'équipement.": "No items here. Enemies sometimes drop equipment.",
  "Trier": "Sort",
  "Ne recycle jamais un objet verrouillé, meilleur que l'équipement porté, Épique ou Légendaire.": "Never recycles a locked item, one better than your equipped gear, or an Epic or Legendary item.",
  "Rareté maximale à recycler": "Highest rarity to recycle",
  "Communs": "Commons",
  "+ Rares": "+ Rares",
  "Épique ou mieux": "Epic or better",
  "Rare ou mieux": "Rare or better",
  "Rare+": "Rare+",
  "Épique+": "Epic+",
  "Fusionner": "Fuse",
  "Fusion": "Fusion",
  "Fabrication ciblée": "Targeted crafting",
  "Coût": "Cost",
  "sac plein": "bag full",
  "éclats": "shards",
  "essences": "essences",
  "Le recyclage rend des éclats (toutes raretés) et des essences (Épique et Légendaire). Dans la fiche d'un objet :": "Recycling gives shards (all rarities) and essences (Epic and Legendary). On an item's sheet:",
  "(le remonter au niveau de votre étape max) et": "(raise it to your max stage level) and",
  "Jamais recyclé : objet équipé, verrouillé, ancestral, ou meilleur que l'objet porté.": "Never recycled: equipped, locked or ancestral items, or items better than what you wear.",
  "Recyclage auto": "Auto recycle",
  "Recyclage automatique": "Automatic recycling",
  "Désactivé": "Off",
  "Au ramassage": "On pickup",
  "Quand le sac est plein": "When the bag is full",
  "Tout garder": "Keep everything",
  "Recycler les Communs": "Recycle Commons",
  "Recycler Communs et Rares": "Recycle Commons and Rares",
  "Sac": "Bag",
  "Forge": "Forge",
  "Meilleur que l'équipement porté": "Better than your equipped gear",

  // Emplacements, raretés, statistiques
  "Arme": "Weapon",
  "Casque": "Helmet",
  "Collier": "Necklace",
  "Boucles d'oreilles": "Earrings",
  "Anneau": "Ring",
  "Bracelet": "Bracelet",
  "Commun": "Common",
  "Rare": "Rare",
  "Épique": "Epic",
  "Légendaire": "Legendary",

  // Héros
  "Pouvoirs de boss": "Boss powers",
  "Talents": "Talents",
  "Effets d’équipement": "Gear effects",
  "Prestige": "Prestige",
  "Boosts actifs": "Active boosts",
  "Niv.": "Lv.",
  "le héros de l'aventure": "the hero of the adventure",
  "Statistiques": "Stats",
  "Régénération": "Regeneration",
  "Or bonus": "Bonus gold",
  "Bonus permanents": "Permanent bonuses",
  "Exploits": "Achievements",
  "Boss vaincus": "Bosses defeated",
  "Objets trouvés": "Items found",
  "Contrats remplis": "Contracts completed",
  "Or gagné au total": "Total gold earned",
  "Renaissances": "Rebirths",
  "Chevalier": "Knight",
  "Polyvalent": "Versatile",
  "Équilibré entre attaque et défense.": "Balanced between attack and defense.",
  "Paladin": "Paladin",
  "Soutien": "Support",
  "Se soigne en continu et tient longtemps.": "Heals continuously and lasts a long time.",
  "Gardien": "Guardian",
  "Défense": "Defense",
  "Bouclier massif : encaisse les coups des boss.": "Massive shield: takes the bosses' blows.",
  "Chevalier de fortune": "Fortune Knight",
  "Économie": "Economy",
  "Ramène plus d'or et de butin de chaque combat.": "Brings back more gold and loot from every fight.",
  "Berserker": "Berserker",
  "Frappe fort et vite, au prix de sa santé.": "Hits hard and fast, at the cost of his health.",
  "Chevalier dragon": "Dragon Knight",
  "Tueur de boss": "Boss Slayer",
  "Spécialiste des combats contre les boss.": "Specialist in boss fights.",

  // Invocation
  "Compagnons": "Companions",
  "Familiers": "Pets",
  "compagnons": "companions",
  "familiers": "pets",
  "Nouveau !": "New!",
  "Appel des compagnons": "Companion summon",
  "Appel des familiers": "Pet summon",
  "Compagnons humains R, SR et SSR : ils combattent aux côtés du chevalier (2 places dans l'équipe). Gemmes et tickets se gagnent en jouant. Aucun achat réel.": "Human companions R, SR and SSR: they fight alongside the knight (2 team slots). Gems and tickets are earned by playing. No real purchases.",
  "Familiers (animaux) : petits alliés aux bonus passifs (1 place dans l'équipe). Gemmes et tickets se gagnent en jouant. Aucun achat réel.": "Pets (animals): small allies with passive bonuses (1 team slot). Gems and tickets are earned by playing. No real purchases.",
  "Garanties : Épique ou mieux au plus tard dans": "Guarantees: Epic or better within",
  "invocation(s), Légendaire dans": "summon(s), Legendary within",
  "Dernière invocation": "Last summon",
  "Probabilités": "Odds",

  // Équipe (compagnons)
  "Place de compagnon": "Companion slot",
  "Place de familier": "Pet slot",
  "Compagnon": "Companion",
  "Familier": "Pet",
  "Le chevalier (toujours présent)": "The knight (always present)",
  "Invoquer…": "Summon…",
  "Équiper…": "Equip…",
  "Retirer": "Remove",
  "Remplacer le familier": "Replace pet",
  "Qui remplacer ?": "Replace whom?",
  "équipe vide": "empty team",
  "vide": "empty",
  "Enregistrer": "Save",
  "Synergies d'équipe": "Team synergies",
  "(le chevalier compte comme Gardien)": "(the knight counts as a Guardian)",
  "Configurations": "Loadouts",
  "(équipe + équipement porté)": "(team + equipped gear)",
  "(humains R · SR · SSR — 2 places)": "(humans R · SR · SSR — 2 slots)",
  "(animaux — 1 place)": "(animals — 1 slot)",
  "non obtenu": "not owned",
  "Rôle": "Role",
  "Bonus passif": "Passive bonus",
  "Compétence": "Skill",
  "Archer": "Archer",
  "SSR": "SSR",
  "SR": "SR",
  "Mage": "Mage",
  "Assassin": "Assassin",
  "Chasse aux monstres": "Monster hunt",
  "Farm économique": "Gold farm",
  "Chasse aux boss": "Boss hunt",

  // Synergies
  "Mage protégé": "Protected Mage",
  "Le chevalier protège le mage fragile": "The knight protects the fragile mage",
  "Forteresse": "Fortress",
  "Deux gardiens et un soutien : une équipe imprenable": "Two guardians and a support: an impregnable team",
  "Bénédiction": "Blessing",
  "Un soutien améliore la survie de toute l’équipe": "A support improves the whole team's survival",
  "Embuscade": "Ambush",
  "L’archer affaiblit, l’assassin achève": "The archer weakens, the assassin finishes",
  "Pluie de feu": "Rain of Fire",
  "Flèches et sorts nettoient les groupes": "Arrows and spells clear groups",
  "Exécuteur": "Executioner",
  "L’assassin frappe fort les cibles isolées": "The assassin hits isolated targets hard",
  "Carnage": "Carnage",
  "Une tornade de lames": "A tornado of blades",
  "Rage contenue": "Contained Rage",
  "Le soutien maintient le berserker en vie": "The support keeps the berserker alive",
  "Avant-garde": "Vanguard",
  "Le gardien encaisse, le berserker frappe": "The guardian tanks, the berserker strikes",
  "Lien arcanique": "Arcane Link",
  "Magie et soins se répondent": "Magic and healing echo each other",

  // Compagnons et familiers
  "Slime doré": "Golden Slime",
  "Pluie d'or": "Gold Rain",
  "Fait tomber l'or de 5 ennemis": "Drops the gold of 5 enemies",
  "Chat du château": "Castle Cat",
  "Griffure": "Scratch",
  "Hibou érudit": "Scholarly Owl",
  "Fée des bois": "Wood Fairy",
  "Soin": "Heal",
  "Mini-golem": "Mini Golem",
  "Rempart": "Bulwark",
  "Feu follet": "Will-o'-Wisp",
  "Flamme": "Flame",
  "Écuyer": "Squire",
  "Taille vaillante": "Valiant Slash",
  "Mercenaire": "Mercenary",
  "Coup de taille": "Cleave",
  "Rôdeur": "Ranger",
  "Flèche perçante": "Piercing Arrow",
  "Pyromancienne": "Pyromancer",
  "Boule de feu": "Fireball",
  "Prêtresse": "Priestess",
  "Prière": "Prayer",
  "Lancier": "Lancer",
  "Percée": "Breakthrough",
  "Ombre": "Shadow",
  "Lames jumelles": "Twin Blades",
  "Nain guerrier": "Dwarf Warrior",
  "Hache tournoyante": "Spinning Axe",
  "Paladin d'azur": "Azure Paladin",
  "Bouclier sacré": "Sacred Shield",
  "Lame rose": "Rose Blade",
  "Danse des lames": "Blade Dance",
  "Sorcière": "Witch",
  "Orbe du néant": "Void Orb",
  "Archère elfe": "Elf Archer",
  "Volée de flèches": "Arrow Volley",
  "Grand prêtre": "High Priest",
  "Lumière divine": "Divine Light",
  "Ninja": "Ninja",
  "Frappe éclair": "Lightning Strike",
  "Barbare": "Barbarian",
  "Fureur": "Fury",
  "Archange": "Archangel",
  "Jugement céleste": "Celestial Judgment",
  "Reine démone": "Demon Queen",
  "Brasier infernal": "Infernal Blaze",
  "Impératrice des glaces": "Ice Empress",
  "Tempête de givre": "Frost Storm",
  "Seigneur de l'ombre": "Shadow Lord",
  "Lame du néant": "Void Blade",
  "Gardienne sylvestre": "Sylvan Guardian",
  "Sève de vie": "Lifesap",

  // Compétences du héros
  "Compétences du héros": "Hero skills",
  "Points": "Points",
  "Frappe rapide": "Quick Strike",
  "Tourbillon": "Whirlwind",
  "Cri de guerre": "War Cry",
  "Frappe sacrée": "Holy Strike",
  "Recharge": "Cooldown",
  "Verrouillée": "Locked",
  "Niveau maximal": "Max level",
  "· 1 point de compétence par niveau (les paliers 11-20, 21-30… coûtent 2, 3… points)": "· 1 skill point per level (tiers 11-20, 21-30… cost 2, 3… points)",
  "1 point de compétence par niveau (les paliers 11-20, 21-30… coûtent 2, 3… points)": "1 skill point per level (tiers 11-20, 21-30… cost 2, 3… points)",
  "Lancement auto": "Auto cast",

  // Arbre de talents, Renaissance, bonus éternels
  // v9.0.4
  "Dryade pourrissante": "Rotting Dryad",
  "Colosse de magma": "Magma Colossus",
  "Wyrm de givre": "Frost Wyrm",
  "Tyran d'obsidienne": "Obsidian Tyrant",
  "Archiliche": "Archlich",
  "Une forêt corrompue où règne la Dryade pourrissante.": "A corrupted forest ruled by the Rotting Dryad.",
  "Des catacombes brûlantes où gronde le Colosse de magma.": "Burning catacombs where the Magma Colossus rumbles.",
  "Un dédale gelé où s'enroule le Wyrm de givre.": "A frozen maze where the Frost Wyrm lies coiled.",
  "La forteresse du Tyran d'obsidienne, au cœur des terres maudites.": "The Obsidian Tyrant's fortress, in the heart of the cursed lands.",
  "Gardienne du sanctuaire, rongée par une moisissure ancienne : chaque racine du sanctuaire lui obéit.": "Guardian of the sanctuary, eaten away by an ancient rot: every root of the sanctuary obeys her.",
  "Né du cœur de la fournaise, il fond la pierre à chaque pas et frappe comme une coulée de lave.": "Born from the heart of the furnace, he melts stone with every step and strikes like a lava flow.",
  "Serpent de glace endormi sous le glacier depuis mille hivers ; son souffle fige le sang.": "An ice serpent asleep under the glacier for a thousand winters; its breath freezes the blood.",
  "Seigneur de la citadelle, vêtu d'obsidienne et de runes de sang ; son épée fend les ombres.": "Lord of the citadel, clad in obsidian and blood runes; his sword cleaves the shadows.",
  "Maître des morts qui hante la Tour de l'Éternité, une phylactère flottant à ses côtés.": "Master of the dead haunting the Tower of Eternity, a phylactery floating by his side.",
  "Le mutant se dédouble !": "The mutant splits in two!",
  "Effets animés": "Animated effects",
  "Progression reprise": "Progress resumed",
  "Recycler les doublons": "Recycle duplicates",
  "Doublon du Musée": "Museum duplicate",
  "Le Musée expose déjà un exemplaire au moins aussi bon": "The Museum already displays a copy at least as good",
  "Objets ancestraux du sac moins bons que l'exemplaire exposé (les verrouillés sont gardés)": "Ancestral items in the bag worse than the displayed copy (locked ones are kept)",
  "Style des menus (les couleurs des raretés ne changent pas). Chevalier est le style sobre : les ornements et effets animés (particules, lueurs) viennent avec les autres thèmes.": "Menu style (rarity colours never change). Knight is the plain style: ornaments and animated effects (particles, glows) come with the other themes.",
  "Scissipare": "Splitter", "se dédouble en mourant": "splits in two when it dies",
  "Régénérant": "Regenerating", "régénère 4 % de ses PV par seconde": "regenerates 4% of its HP per second",
  "Cuirassé": "Armoured", "dégâts subis −50 % tant qu'il a plus de la moitié de ses PV": "takes 50% less damage while above half HP",
  "Frénétique": "Frenzied", "attaque deux fois plus vite": "attacks twice as fast",
  "Vampirique": "Vampiric", "se soigne de trois fois les dégâts qu'il inflige": "heals three times the damage it deals",
  "Géant": "Giant", "PV ×3, mais plus lent": "HP ×3, but slower",
  // v9.0
  "Exposer tout (sac + coffre)": "Display all (bag + chest)",
  "Expose les objets ancestraux du sac et du coffre (pas ceux que porte le héros)": "Displays the ancestral items from the bag and chest (not those the hero wears)",
  "Rien de mieux à exposer (les objets portés restent sur le héros).": "Nothing better to display (worn items stay on the hero).",
  "⚠ La mise à jour n'a pas pu s'installer": "⚠ The update could not be installed",
  "Causes possibles : place disque insuffisante, antivirus qui bloque l'installateur, ou fermeture de l'installateur. Relance-le : cette fois sa fenêtre s'affiche et indique le problème éventuel. Votre partie est conservée.": "Possible causes: not enough disk space, an antivirus blocking the installer, or the installer was closed. Run it again: this time its window shows any problem. Your save is kept.",
  "Relancer l'installateur": "Run the installer again",
  "Plus tard": "Later",
  "Installateur introuvable : téléchargez-le à nouveau.": "Installer not found: download it again.",
  "Installateur introuvable.": "Installer not found.",
  "Vaincre au moins une fois chaque sorte de monstre, dans tous les mondes.": "Defeat every kind of monster at least once, in every world.",
  "Vaincre au moins une fois chaque boss : mini-boss, boss et méga boss des 11 mondes.": "Defeat every boss at least once: mini-bosses, bosses and mega bosses of the 11 worlds.",
  "Ramasser au moins une fois chaque modèle d'équipement : armes, casques, armures, chaque accessoire dans chaque pierre, et les objets ancestraux des boss. La rareté ne compte pas.": "Pick up every equipment model at least once: weapons, helmets, armours, each accessory in each gem, and the bosses' ancestral items. Rarity doesn't matter.",
  "Obtenir chaque compagnon et chaque familier (onglet Invocation).": "Get every companion and every pet (Summon tab).",
  "Ce qu'il reste à découvrir": "What is left to discover",
  "Rien à découvrir.": "Nothing left to discover.",
  "Musée": "Museum",
  "Exposer au Musée": "Display in the Museum",
  "Exposer dans sa vitrine du Musée (bonus permanent)": "Display in its Museum case (permanent bonus)",
  "Exposé au Musée": "Displayed in the Museum",
  "Impossible : pas un objet ancestral, ou sac et coffre pleins.": "Impossible: not an ancestral item, or bag and chest full.",
  "Exposition auto : activée": "Auto display: on",
  "Exposition auto : désactivée": "Auto display: off",
  "Les objets ancestraux ramassés vont dans leur vitrine si elle est vide ou s'ils sont meilleurs (l'ancien retourne au sac)": "Ancestral items you pick up go to their case if it is empty or if they are better (the old one returns to the bag)",
  "pièces exposées": "pieces displayed",
  "bonus ×2": "bonus ×2",
  "Interface": "Interface",
  "Style des menus (les couleurs des raretés ne changent pas).": "Menu style (rarity colours never change).",
  "Royal": "Royal",
  "Sylvestre": "Sylvan",
  "Forge naine": "Dwarven Forge",
  "Nécropole": "Necropolis",
  "Sables": "Sands",
  "Givre": "Frost",
  "Sakura": "Sakura",
  "Bleu nuit et acier, dorures discrètes (style d'origine).": "Midnight blue and steel, subtle gilding (original style).",
  "Bleu roi profond, cadres et filets d'or.": "Deep royal blue, gold frames and trims.",
  "Sous-bois émeraude, bois sculpté et feuilles d'or vert.": "Emerald undergrowth, carved wood and green-gold leaves.",
  "Charbon, fer martelé et cuivre incandescent.": "Charcoal, hammered iron and glowing copper.",
  "Violet mystique, argent et runes cyan.": "Mystic purple, silver and cyan runes.",
  "Ténèbres, os blanchis et lueurs vertes.": "Darkness, bleached bone and green glows.",
  "Terre cuite, grès chaud et turquoise.": "Terracotta, warm sandstone and turquoise.",
  "Glace pâle, ardoise et reflets polaires.": "Pale ice, slate and polar gleams.",
  "Laque noire, prune et fleurs de cerisier.": "Black lacquer, plum and cherry blossoms.",
  "Obsidienne, fumée violette et éclats cramoisis.": "Obsidian, violet smoke and crimson shards.",
  // v8.9
  "Massue": "Mace",
  "Marteau de guerre": "War Hammer",
  "Lance": "Spear",
  "Bâton de mage": "Mage Staff",
  "Fouet": "Whip",
  "Espadon": "Greatsword",
  "Casque à cornes": "Horned Helm",
  "Diadème": "Circlet",
  "Cuirasse de plates": "Plate Cuirass",
  "Robe de mage": "Mage Robe",
  "Défi de la semaine": "Weekly challenge",
  "Donjons terminés": "Dungeons cleared",
  "Une pièce d'ensemble est gardée dès que tu en as 2 emplacements différents (la meilleure par emplacement).": "A set piece is kept once you have 2 different slots of it (the best per slot).",
  "Jamais fusionné : objet verrouillé, ancestral, ou meilleur que l'objet porté.": "Never fused: locked, ancestral, or better than the worn item.",
  "Ne recycle jamais un objet verrouillé, ancestral ou meilleur que l'équipement porté. Une confirmation est demandée.": "Never recycles a locked, ancestral item or one better than your gear. Asks for confirmation.",
  "Apprend en boucle le talent disponible le moins cher, partout dans l'arbre, tant que les fragments suffisent": "Keeps learning the cheapest available talent, anywhere in the tree, while fragments last",
  "Taille normale, centrée sur le talent choisi": "Normal size, centred on the selected talent",
  "Améliore Dégâts / PV, l'équipement ou l'équipe.": "Upgrade Damage / HP, gear or the team.",
  "dégâts, PV et or par 1,5 pour toujours (cumulatif : ×1,5 · ×2,25 · ×3,4…), et les boss ne se renforcent que de 5 % par Renaissance. Les bonus éternels s'achètent avec les fragments anciens.": "damage, HP and gold by 1.5 forever (cumulative: ×1.5 · ×2.25 · ×3.4…), and bosses only grow 5% stronger per Rebirth. Eternal bonuses are bought with ancient fragments.",
  "Coup de bouclier": "Shield Bash",
  "Provocation": "Taunt",
  "Rempart absolu": "Absolute Bulwark",
  "Pluie de flèches": "Arrow Rain",
  "Tir du faucon": "Falcon Shot",
  "Nova de givre": "Frost Nova",
  "Météore": "Meteor",
  "Coup bas": "Low Blow",
  "Exécution": "Execution",
  "Bénédiction guerrière": "War Blessing",
  "Hurlement": "Howl",
  "Tourbillon sanglant": "Bloody Whirl",
  "Morsure": "Bite",
  "Frénésie sauvage": "Wild Frenzy",
  "Ultime": "Ultimate",
  "Attaque": "Attack",
  "✦ Étoiles au maximum : ce compagnon brille d'une aura sur la scène.": "✦ Max stars: this companion glows with an aura on the scene.",
  "Place libre — aucun compagnon disponible (ceux de l'équipe ne partent pas).": "Free slot — no companion available (team members don't go).",
  "Compagnon à envoyer": "Companion to send",
  "Rangé au coffre": "Stored in the chest",
  "Repris dans le sac": "Moved back to the bag",
  "Sac plein.": "Bag full.",
  "Sac et coffre pleins.": "Bag and chest full.",
  "Impossible : pas une pièce d'ensemble, ou sac et coffre pleins.": "Impossible: not a set piece, or bag and chest full.",
  "Posé sur le mannequin": "Placed on the mannequin",
  "Coffre": "Chest",
  "Mannequins": "Mannequins",
  "Le coffre n'est jamais recyclé ni fusionné": "The chest is never recycled or fused",
  "Poser sur le mannequin de son ensemble": "Place on its set's mannequin",
  "Mettre sur le mannequin": "Put on mannequin",
  "Reprendre dans le sac": "Take back to the bag",
  "Le coffre est vide.": "The chest is empty.",
  "jamais recyclé ni fusionné": "never recycled or fused",
  ". Range-y un objet depuis sa fiche dans le Sac (« Ranger au coffre »).": ". Store an item from its card in the Bag (“Store in chest”).",
  "Un mannequin par ensemble : il garde la meilleure pièce de chaque emplacement. « Porter » échange tout l'ensemble avec votre équipement.": "One mannequin per set: it keeps the best piece for each slot. “Wear” swaps the whole set with your gear.",
  "Rangement auto : activé": "Auto store: on",
  "Rangement auto : désactivé": "Auto store: off",
  "Les pièces d'ensemble ramassées vont sur leur mannequin si elles sont meilleures (l'ancienne est recyclée)": "Set pieces you pick up go onto their mannequin if they are better (the old one is recycled)",
  "Porter cet ensemble": "Wear this set",
  "Ascension de la semaine": "Weekly climb",
  "Un boss par étage. La tour s'effondre au bout de 10 h de combat.": "One boss per floor. The tower collapses after 10 h of fighting.",
  "Des vagues toujours plus fortes : tenez le plus longtemps possible.": "Ever stronger waves: hold out as long as you can.",
  "Records": "Records",
  "Étape max": "Max stage",
  "Tour de l'Éternité — dernières ascensions": "Tower of Eternity — latest climbs",
  "Défi de la semaine — semaines passées": "Weekly challenge — past weeks",
  "Donjons — meilleure tentative": "Dungeons — best attempt",
  "effondrée": "collapsed",
  "quittée": "left",
  "Aucune ascension terminée pour l'instant.": "No finished climb yet.",
  "Pas encore d'historique (il se remplit chaque lundi).": "No history yet (it fills every Monday).",
  "Récupérée ✔": "Claimed ✔",
  "Récompense : une pièce Épique ou mieux de l'ensemble": "Reward: an Epic or better piece of the set",
  "Les objets Rares et mieux appartiennent parfois à l'ensemble de leur monde (icône en bas à gauche). Porte 2, 4 puis 6 pièces d'un même ensemble pour ses bonus.": "Rare and better items sometimes belong to their world's set (icon at the bottom left). Wear 2, 4 then 6 pieces of the same set for its bonuses.",
  "L'arbre se dévoile au fur et à mesure : un talent apparaît (et s'apprend) dès qu'un talent voisin est appris. Petits nœuds : 3 niveaux · ◆ notables · ⬢ clés de voûte (effets puissants, parfois avec un prix). Glisse ou utilise la molette pour te déplacer, Ctrl + molette pour zoomer.": "The tree reveals itself as you go: a talent appears (and can be learned) once a neighbouring talent is learned. Small nodes: 3 levels · ◆ notables · ⬢ keystones (powerful effects, sometimes at a price). Drag or use the wheel to move, Ctrl + wheel to zoom.",
  // v8.8
  "Puissance stellaire": "Stellar Power",
  "Entropie": "Entropy",
  "Renaissance sublimée": "Sublime Rebirth",
  "Mémoire du guerrier": "Warrior's Memory",
  "Moisson ancienne": "Ancient Harvest",
  "Héritage stellaire": "Stellar Heritage",
  "Tout ce que réinitialise la Renaissance (étapes, or, améliorations, niveaux…)": "Everything a Rebirth resets (stages, gold, upgrades, levels…)",
  "Renaissances (une partie est conservée)": "Rebirths (part of them is kept)",
  "Équipement, sac, matériaux et ensembles": "Gear, bag, materials and sets",
  "Compagnons, familiers et expéditions": "Companions, pets and expeditions",
  "Bonus éternels, hauts faits, records": "Eternal bonuses, achievements, records",
  "Étoiles et bonus stellaires": "Stars and stellar bonuses",
  "✧ Transcendance": "✧ Transcendence",
  "Transcendance": "Transcendence",
  "Transcender": "Transcend",
  "Bonus stellaires": "Stellar bonuses",
  "Tout apprendre (max)": "Learn everything (max)",
  "La tour s'effondre !": "The tower collapses!",
  "Un nouveau cycle": "A new cycle",
  "Bonus stellaire amélioré": "Stellar bonus upgraded",
  "Pas assez de fragments pour le prochain talent.": "Not enough fragments for the next talent.",
  "(effondrée)": "(collapsed)",
  // v8.7
  "⟲ Quitter la Tour": "⟲ Leave the Tower",
  "⟲ Abandonner le défi": "⟲ Give up the challenge",
  "⟲ Abandonner le donjon": "⟲ Abandon the dungeon",
  "Vous êtes dans la Tour de l'Éternité : quitte-la d'abord (onglet Tour ou bouton « Quitter » sur la scène).": "You are in the Tower of Eternity: leave it first (Tower tab or the “Leave” button on the scene).",
  "Défi de la semaine en cours : termine-le ou abandonne-le d'abord (en haut de cet onglet).": "Weekly challenge in progress: finish or give it up first (top of this tab).",
  "Codes actifs (sans limite de durée)": "Active codes (no time limit)",
  "Tout ce code": "This whole code",
  "Tout annuler": "Cancel all",
  "Bonus ×10 (or, XP, événements)": "Bonus ×10 (gold, XP, events)",
  "Bonus ×100 (or, XP, événements)": "Bonus ×100 (gold, XP, events)",
  "Bonus ×1000 (or, XP, événements)": "Bonus ×1000 (gold, XP, events)",
  "Mode dieu : dégâts et PV ×100": "God mode: damage and HP ×100",
  "Chaque ennemi laisse un objet": "Every enemy drops an item",
  "Butin Épique ou mieux": "Epic loot or better",
  "Butin Légendaire uniquement": "Legendary loot only",
  "Combats passés (retaper le code pour arrêter)": "Battles skipped (enter the code again to stop)",
  "Les murs de la tour changent : un nouveau monde s'élève.": "The tower walls shift: a new world rises.",
  "Nombre de fois": "Number of times",
  // v8.6
  "Compétences (pause)": "Skills (paused)",
  "Combats passés : chaque combat est simulé instantanément (code à nouveau ou bouton ⏭ pour arrêter).": "Battles skipped: every fight is simulated instantly (enter the code again or press ⏭ to stop).",
  "Combats passés désactivés.": "Battle skipping turned off.",
  "SKIPBATTLE (combats passés)": "SKIPBATTLE (battles skipped)",
  "Comment lancer une compétence ?": "How do I cast a skill?",
  // v8.5 : ensembles, défi de la semaine, expéditions, journal, anti-gel
  "Panoplie du Pré": "Meadow Panoply",
  "Parure du Chasseur": "Hunter's Attire",
  "Armure de cristal": "Crystal Armor",
  "Atours du désert": "Desert Finery",
  "Harnois du givre": "Frost Harness",
  "Linceul maudit": "Cursed Shroud",
  "Cuir des marais": "Swamp Leather",
  "Plumage céleste": "Celestial Plumage",
  "Forge du volcan": "Volcano Forge",
  "Éclat du Néant": "Void Shard",
  "Peau de pierre": "Stone Skin",
  "PV des ennemis ×2": "Enemy HP ×2",
  "Férocité": "Ferocity",
  "Dégâts des ennemis ×1,6": "Enemy damage ×1.6",
  "Les ennemis attaquent 30 % plus vite": "Enemies attack 30% faster",
  "Nuée": "Swarm",
  "Des ennemis deux fois plus nombreux": "Twice as many enemies",
  "Sans soin": "No Healing",
  "Ni régénération ni vol de vie": "No regeneration, no lifesteal",
  "Canon de verre": "Glass Cannon",
  "PV du héros ×0,5, dégâts du héros ×1,5": "Hero HP ×0.5, hero damage ×1.5",
  "Géants": "Giants",
  "Un boss toutes les 3 vagues": "A boss every 3 waves",
  "Rage": "Rage",
  "Les boss enragent tout de suite": "Bosses enrage immediately",
  "Or ×3": "Gold ×3",
  "Dégâts et PV du héros ×1,3": "Hero damage and HP ×1.3",
  "Patrouille": "Patrol",
  "Or et éclats": "Gold and shards",
  "Exploration": "Exploration",
  "Or, matériaux, gemmes, parfois une clé": "Gold, materials, gems, sometimes a key",
  "Grande expédition": "Grand Expedition",
  "Tout, dont des clés et des fragments anciens": "Everything, including keys and ancient fragments",
  "Journal de la session": "Session log",
  "Pendant ton absence": "While you were away",
  "Étapes conquises": "Stages conquered",
  "Niveaux du héros": "Hero levels",
  "Objets ramassés": "Items picked up",
  "Recyclés automatiquement": "Auto-recycled",
  "Fusions automatiques": "Auto-fusions",
  "Rien de notable pour l'instant.": "Nothing notable yet.",
  "Avant de passer hors ligne": "Before going offline",
  "Étapes, boss, or, objets ramassés, recyclés et fusionnés depuis le lancement du jeu.": "Stages, bosses, gold, items picked up, recycled and fused since the game started.",
  "📜 Ouvrir (J)": "📜 Open (J)",
  "Talent": "Talent",
  "Notable": "Notable",
  "Clé de voûte": "Keystone",
  "Cœur": "Heart",
  "Pas encore relié : apprends d'abord un talent voisin.": "Not connected yet: learn a neighboring talent first.",
  "Apprendre": "Learn",
  "Réinitialiser l'arbre": "Reset the tree",
  "Réinitialiser": "Reset",
  "Gratuit (1re fois)": "Free (1st time)",
  "Voir l'arbre": "See the tree",
  "Un arbre mastodonte (v8.5)": "A colossal tree (v8.5)",
  "Expéditions": "Expeditions",
  "Rappeler": "Recall",
  "Envoyer en expédition": "Send on an expedition",
  "En expédition": "On an expedition",
  "Terminée !": "Done!",
  "⚔ Défi de la semaine": "⚔ Weekly challenge",
  "Abandonner": "Give up",
  "Défi terminé": "Challenge over",
  "Ensembles :": "Sets:",
  "Garder les pièces utiles": "Keep useful pieces",
  "Recycler comme le reste": "Recycle like the rest",
  "Ensembles d'équipement": "Equipment sets",
  "aucun bonus": "no bonus",
  "Ensembles": "Sets",
  "Prévision du prochain boss : calcul en cours…": "Next boss forecast: computing…",
  "⚔ Prévision du prochain boss : calcul en cours…": "⚔ Next boss forecast: computing…",
  "⚔ Prévision du prochain boss en pause à grande vitesse (×10 et plus).": "⚔ Next boss forecast paused at high speed (×10 and above).",
  "Chercher (or, critique, PV…)": "Search (gold, critical, HP…)",
  "Au niveau 1": "At level 1",
  "Journal de la session (ce qui s'est passé depuis le lancement)": "Session log (what happened since launch)",
  "Ce compagnon est en expédition.": "This companion is on an expedition.",
  "Temps écoulé !": "Time's up!",
  "Pièces d'ensemble utiles gardées": "Useful set pieces kept",
  "Pièces d'ensemble recyclées comme les autres objets": "Set pieces recycled like other items",
  "Compagnon rappelé (expédition abandonnée)": "Companion recalled (expedition abandoned)",
  "Pas assez de fragments pour le premier talent du chemin.": "Not enough fragments for the first talent on the path.",
  "Plus de tentative cette semaine (remise à zéro le lundi).": "No attempts left this week (resets on Monday).",
  "Vous étiez dans le défi de la semaine : il ne progresse pas hors ligne (la tentative reprend à votre retour).": "You were in the weekly challenge: it does not progress offline (the attempt resumes when you return).",
  "Témoin de performances": "Performance monitor",
  // v8.5 : arbre mastodonte (régions, notables, clés de voûte, ponts)
  "Force": "Strength",
  "Lame affûtée": "Honed Blade",
  "Fureur guerrière": "Warrior's Fury",
  "Précision": "Precision",
  "Coup précis": "Precise Strike",
  "Bras de fer": "Iron Arm",
  "Rage du duel": "Duel Rage",
  "Lame de l'aube": "Dawn Blade",
  "Berserker": "Berserker",
  "Marteau des rois": "Hammer of Kings",
  "Danse des épées": "Sword Dance",
  "Frappe du titan": "Titan Strike",
  "Colère sacrée": "Holy Wrath",
  "Lame éternelle": "Eternal Blade",
  "Fléau des boss": "Bossbane",
  "Avatar de la guerre": "Avatar of War",
  "Pisteur": "Tracker",
  "Œil du faucon": "Hawk Eye",
  "Curée": "Quarry",
  "Flair": "Keen Nose",
  "Traque": "Pursuit",
  "Meute affamée": "Hungry Pack",
  "Instinct sauvage": "Wild Instinct",
  "Grand veneur": "Master of the Hunt",
  "Massacre": "Slaughter",
  "Sang chaud": "Hot Blood",
  "Proie facile": "Easy Prey",
  "Chasse royale": "Royal Hunt",
  "Prédateur": "Predator",
  "Traqueur d'ombres": "Shadow Stalker",
  "Roi des chasseurs": "King of Hunters",
  "Seigneur de la traque": "Lord of the Hunt",
  "Fortune": "Fortune",
  "Coffre secret": "Secret Chest",
  "Main heureuse": "Lucky Hand",
  "Marchand avisé": "Shrewd Merchant",
  "Filon d'or": "Gold Vein",
  "Trésor caché": "Hidden Treasure",
  "Midas": "Midas",
  "Banquier": "Banker",
  "Pluie de pièces": "Coin Rain",
  "Usurier": "Moneylender",
  "Mine d'or": "Gold Mine",
  "Dragon d'or": "Golden Dragon",
  "Fortune royale": "Royal Fortune",
  "Roi des trésors": "Treasure King",
  "Technique": "Technique",
  "Héritage I": "Legacy I",
  "Lignée": "Bloodline",
  "Mémoire ancestrale": "Ancestral Memory",
  "Vigueur": "Vigor",
  "Héritage II": "Legacy II",
  "Serment": "Oath",
  "Esprit de corps": "Esprit de Corps",
  "Âme de la meute": "Soul of the Pack",
  "Ancêtres": "Ancestors",
  "Héritage III": "Legacy III",
  "Âme liée": "Bound Soul",
  "Grande famille": "Great Family",
  "Dynastie": "Dynasty",
  "Héritier des anciens": "Heir of the Ancients",
  "Runes": "Runes",
  "Focalisation": "Focus",
  "Sceau mystique": "Mystic Seal",
  "Miroir": "Mirror",
  "Glyphe ardent": "Burning Glyph",
  "Savoir interdit": "Forbidden Lore",
  "Maître des runes": "Rune Master",
  "Bouclier runique": "Rune Shield",
  "Arcane majeur": "Major Arcana",
  "Œil du mage": "Mage's Eye",
  "Tempête de runes": "Rune Storm",
  "Grimoire": "Grimoire",
  "Archimage": "Archmage",
  "Épines du néant": "Void Thorns",
  "Cuirasse": "Cuirass",
  "Peau dure": "Thick Skin",
  "Cœur vaillant": "Valiant Heart",
  "Endurance": "Endurance",
  "Colosse": "Colossus",
  "Sang de fer": "Iron Blood",
  "Bastion": "Bastion",
  "Inébranlable": "Unshakeable",
  "Colosse de pierre": "Stone Colossus",
  "Immortel": "Immortal",
  "Gardien éternel": "Eternal Guardian",
  "Immortalité": "Immortality",
  "Carrefour": "Crossroads",
  "Croisée des chemins": "Parting of Ways",
  "Gué des anciens": "Elders' Ford",
  "Cœur du titan": "Titan's Heart",
  "Pont de lumière": "Bridge of Light",
  "Passage secret": "Secret Passage",
  "Arche": "Arch",
  "Tempête d'acier": "Steel Storm",
  "Col": "Pass",
  "Défilé": "Gorge",
  "Porte du nord": "North Gate",
  "Pacte doré": "Golden Pact",
  "Porte du sud": "South Gate",
  "Seuil": "Threshold",
  "Traverse": "Crossing",
  "Éveil": "Awakening",
  "Passerelle": "Footbridge",
  "Lisière": "Edge",
  "Frontière": "Frontier",
  "Bastion runique": "Rune Bastion",
  "Confluent": "Confluence",
  "Jonction": "Junction",
  "Embranchement": "Fork",
  "Lame vivante": "Living Blade",
  "Arcanes": "Arcana",
  "Ponts": "Bridges",
  "Arbre de talents": "Talent tree",
  "(au niveau 1)": "(at level 1)",
  "au niveau 1": "at level 1",
  "✦ Bonus éternels": "✦ Eternal bonuses",
  "Bonus éternels": "Eternal bonuses",
  "Réinitialisé": "Reset",
  "Conservé": "Kept",
  "Étapes et progression de campagne": "Stages and campaign progress",
  "Or courant": "Current gold",
  "Améliorations (Dégâts, Vitesse, Vitalité)": "Upgrades (Damage, Speed, Vitality)",
  "Niveau du héros et compétences": "Hero level and skills",
  "Niveau des compagnons et familiers (retour au niveau 1)": "Companion and pet levels (back to level 1)",
  "Pouvoirs : un seul est conservé": "Powers: only one is kept",
  "Équipement porté, sac et matériaux": "Equipped gear, bag and materials",
  "Compagnons et familiers (étoiles conservées), gemmes et tickets": "Companions and pets (stars kept), gems and tickets",
  "Le pouvoir choisi, Codex": "The chosen power, Codex",
  "Talents et fragments anciens": "Talents and ancient fragments",
  "Statistiques et exploits": "Stats and achievements",
  "Tout ce que réinitialise la Renaissance (niveaux, pouvoirs sauf un…)": "Everything Rebirth resets (levels, powers except one…)",
  "Fragments anciens": "Ancient fragments",
  "Équipement, sac et matériaux": "Gear, bag and materials",
  "Compagnons et familiers (étoiles)": "Companions and pets (stars)",
  "Un pouvoir ancestral au choix": "One ancestral power of your choice",
  "Gemmes, tickets et clés": "Gems, tickets and keys",
  "Dézoomer": "Zoom out",
  "Zoomer": "Zoom in",
  "Taille normale": "Normal size",
  "Pas encore appris": "Not learned yet",
  "Prochain niveau": "Next level",
  "Renaître": "Rebirth",
  "Cœur du chevalier": "Knight's Heart",
  "Maître d'armes": "Weapon Master",
  "Tueur de géants": "Giant Slayer",
  "Technique": "Technique",
  "Célérité": "Swiftness",
  "Endurance": "Endurance",
  "Second souffle": "Second Wind",
  "Hérisson": "Hedgehog",
  "Soif de vie": "Thirst for Life",
  "Fortune": "Fortune",
  "Chasse": "Hunt",
  "Érudition": "Scholarship",
  "Flair du trésor": "Treasure Sense",
  "Sagesse": "Wisdom",
  "Héritage": "Legacy",
  "Lien animal": "Animal Bond",
  "Écho ancestral": "Ancestral Echo",
  "Chef de meute": "Pack Leader",
  "Fortune et chasse": "Fortune & hunt",
  "Puissance éternelle": "Eternal Power",
  "Fortune éternelle": "Eternal Fortune",
  "Vitalité éternelle": "Eternal Vitality",
  "Sagesse éternelle": "Eternal Wisdom",
  "Chance éternelle": "Eternal Luck",
  "Célérité éternelle": "Eternal Swiftness",

  // Carte du monde
  "Bloqué": "Locked",
  "Terminé": "Cleared",
  "Étape": "Stage",
  "Avancer automatiquement": "Advance automatically",
  "Mode farm : le chevalier reste sur l'étape actuelle.": "Farm mode: the knight stays on the current stage.",
  "Plaines verdoyantes": "Green Plains",
  "Forêt sombre": "Dark Forest",
  "Grottes de cristal": "Crystal Caves",
  "Désert brûlant": "Scorching Desert",
  "Montagnes gelées": "Frozen Mountains",
  "Terres maudites": "Cursed Lands",
  "Marais putride": "Putrid Swamp",
  "Îles célestes": "Sky Islands",
  "Cœur du volcan": "Volcano's Heart",
  "Royaume du Néant": "Void Realm",
  "Trône de l'Abysse": "Throne of the Abyss",

  // Donjons
  "Disponibles": "Available",
  "Terminés": "Completed",
  "Verrouillés": "Locked",
  "Un compagnon SSR est adapté à ce donjon…": "An SSR companion is suited to this dungeon…",
  "Avec lui dans l'équipe, il écrase tout ici. À toi de découvrir lequel !": "With them in your team, they crush everything here. Find out which one!",
  "Compagnon adapté": "Suited companion",
  "dans l'équipe ✔": "in the team ✔",
  "dans l'équipe": "in the team",
  "absent": "absent",
  "Boss final": "Final boss",
  "Salle du boss": "Boss room",
  "Chemin (modifiable à tout moment)": "Path (can be changed at any time)",
  "Butin final": "Final loot",
  "objet Épique ou mieux": "Epic or better item",
  "tout emplacement": "any slot",
  "Gagné": "Earned",
  "Abandonner (retour à la campagne)": "Abandon (back to the campaign)",
  "clé": "key",
  "clés": "keys",
  "Disponible": "Available",
  "Jamais terminé": "Never cleared",
  "Aucun donjon dans cette catégorie.": "No dungeons in this category.",
  "Réussissez la difficulté précédente": "Beat the previous difficulty first",
  "Équipement Épique ou mieux": "Epic or better gear",
  "Difficulté": "Difficulty",
  "Compagnons conseillés": "Recommended companions",
  "Récompenses possibles": "Possible rewards",
  "Butin ciblé": "Targeted loot",
  "(emplacement de l'objet final)": "(slot of the final item)",
  "Entrer dans le donjon": "Enter the dungeon",
  "Clés : contrats « Vaincre des boss », missions et événements.": "Keys: “Defeat bosses” contracts, missions and events.",
  "Facile": "Easy",
  "Normal": "Normal",
  "Difficile": "Hard",
  "Chemin de l'or": "Path of gold",
  "Chaque salle rapporte un coffre d’or": "Each room yields a chest of gold",
  "Chemin des reliques": "Path of relics",
  "Chaque salle rapporte des éclats": "Each room yields shards",
  "Crypte spectrale": "Spectral Crypt",
  "Quatre salles hantées, puis la Reine spectrale.": "Four haunted rooms, then the Spectral Queen.",
  "Sanctuaire sylvestre": "Sylvan Sanctuary",
  "Une forêt corrompue, gardée par le Loup Alpha.": "A corrupted forest, guarded by the Alpha Wolf.",
  "Fournaise des sables": "Sand Furnace",
  "Des catacombes brûlantes où sommeille le Dragon des cendres.": "Scorching catacombs where the Ash Dragon slumbers.",
  "Glacier éternel": "Eternal Glacier",
  "Un dédale gelé que le Chevalier déchu ne quitte jamais.": "A frozen maze the Fallen Knight never leaves.",
  "Citadelle des ombres": "Shadow Citadel",
  "Le trône du Roi démoniaque, au cœur des terres maudites.": "The Demon King's throne, in the heart of the cursed lands.",

  // Codex des boss
  "Pouvoir ancestral actuel": "Current ancestral power",
  "Nouveau pouvoir proposé": "New power offered",
  "Récupérer": "Claim",
  "Objet Rare ou mieux garanti": "Rare or better item guaranteed",
  "Essences": "Essences",
  "Gemmes": "Gems",
  "Boss ancestral": "Ancestral boss",
  "Vaincs ce boss pour découvrir son histoire et son pouvoir ancestral.": "Defeat this boss to discover its story and its ancestral power.",
  "Pouvoir ancestral": "Ancestral power",
  "À découvrir": "To be discovered",
  "Vaincs ce boss pour obtenir un pouvoir ancestral unique.": "Defeat this boss to obtain a unique ancestral power.",
  "Combattre ce boss": "Fight this boss",
  "Prendre le nouveau": "Take the new one",
  "Conserver le pouvoir actuel": "Keep the current power",
  "Réaffronte ce boss pour gagner une charge de relance": "Fight this boss again to earn a reroll charge",
  "Propose un autre pouvoir ; vous choisirez ensuite": "Offers another power; you choose afterwards",
  "Relancer": "Reroll",
  "Réaffronter": "Rechallenge",
  "Actif": "Active",
  "Activer": "Activate",
  "Charges de relance": "Reroll charges",
  "1 par nouvelle victoire": "1 per new victory",
  "prochaine relance Épique+ garantie": "next reroll is Epic+ guaranteed",
  "Maîtrise du boss": "Boss mastery",
  "Codex des boss": "Boss codex",
  "Collections": "Collections",
  "Boss découverts": "Bosses discovered",
  "Synergie active": "Active synergy",
  "victoire": "victory",
  "victoires": "victories",
  "Monstres": "Monsters",
  "Équipements": "Gear",
  "Compagnons et familiers": "Companions and pets",

  // Familles de pouvoirs + pouvoirs ancestraux
  "Cœur gélatineux": "Gelatinous Heart",
  "Suintement régénérant": "Regenerating Ooze",
  "Membrane élastique": "Elastic Membrane",
  "Gelée royale": "Royal Jelly",
  "Trésor du Roi": "King's Hoard",
  "Instinct du prédateur": "Predator's Instinct",
  "Furie de la meute": "Pack Fury",
  "Soif de sang": "Bloodlust",
  "Croc de l'Alpha": "Alpha's Fang",
  "Chasseur lunaire": "Moon Hunter",
  "Murmure des tombes": "Whisper of the Graves",
  "Briseur d'os": "Bone Crusher",
  "Dernier rempart": "Last Bastion",
  "Moisson d'âmes": "Soul Harvest",
  "Couronne de la liche": "Lich Crown",
  "Toucher de l'au-delà": "Touch of the Beyond",
  "Lamentation": "Wailing",
  "Forme éthérée": "Ethereal Form",
  "Dîme fantôme": "Phantom Tithe",
  "Grâce de la Reine": "Queen's Grace",
  "Sang de braise": "Ember Blood",
  "Sang draconique": "Dragon Blood",
  "Peau d'écailles": "Scale Skin",
  "Chaleur du trésor": "Hoard Heat",
  "Ailes de cendre": "Ash Wings",
  "Ultime résistance": "Last Stand",
  "Serment brisé": "Broken Oath",
  "Plates sombres": "Dark Plates",
  "Vœu noir": "Black Vow",
  "Gloire déchue": "Fallen Glory",
  "Pièce infernale": "Infernal Coin",
  "Feu infernal": "Hellfire",
  "Peau démoniaque": "Demon Hide",
  "Pacte": "Pact",
  "Domination": "Domination",
  "Peau de vase": "Mud Hide",
  "Spores toxiques": "Toxic Spores",
  "Régénération des marais": "Mire Regeneration",
  "Dîme putride": "Rotten Tithe",
  "Volonté du Béhémoth": "Behemoth's Will",
  "Vent arrière": "Tailwind",
  "Appel du tonnerre": "Thunder Call",
  "Marbre doré": "Gilded Marble",
  "Tribut céleste": "Sky Tribute",
  "Colère du Titan": "Titan's Wrath",
  "Cendres vives": "Live Cinders",
  "Flamme de renaissance": "Rebirth Flame",
  "Ailes ardentes": "Blazing Wings",
  "Plume solaire": "Sun Feather",
  "Flamme éternelle": "Eternal Flame",
  "Lueur stellaire": "Starlight",
  "Tranchant du néant": "Void Edge",
  "Horizon des événements": "Event Horizon",
  "Trésor cosmique": "Cosmic Hoard",
  "Décret de l'Empereur": "Emperor's Decree",

  // Histoire des boss (Codex)
  "Un roi gluant plus résistant qu'il n'y paraît, qui règne sur les plaines depuis des siècles.": "A slimy king tougher than he looks, who has ruled the plains for centuries.",
  "Chef de meute aux cicatrices innombrables ; la forêt sombre tremble à son hurlement.": "A pack leader with countless scars; the dark forest trembles at his howl.",
  "Seigneur squelette couronné, gardien des grottes de cristal et de leurs secrets enfouis.": "A crowned skeleton lord, guardian of the crystal caves and their buried secrets.",
  "Autrefois une reine aimée, elle hante désormais les cryptes, refusant la fin de son royaume.": "Once a beloved queen, she now haunts the crypts, refusing the end of her kingdom.",
  "Une créature légendaire aux écailles de cendre, endormie sous les sables brûlants.": "A legendary ash-scaled creature, asleep beneath the scorching sands.",
  "Un chevalier qui a renié son serment ; son armure givrée ne connaît plus la chaleur.": "A knight who broke his oath; his frosted armor no longer knows warmth.",
  "Maître des terres maudites, il se nourrit de la peur des aventuriers.": "Master of the cursed lands, he feeds on the fear of adventurers.",
  "Colosse de boue et de racines, né de siècles de pourriture au fond du marais.": "A colossus of mud and roots, born of centuries of rot at the bottom of the swamp.",
  "Gardien des îles célestes, sculpté dans le marbre et animé par la foudre.": "Guardian of the sky islands, carved from marble and animated by lightning.",
  "Oiseau de feu éternel qui renaît de ses cendres au cœur du volcan.": "An eternal firebird reborn from its ashes in the heart of the volcano.",
  "Souverain du néant, il porte une couronne d’étoiles mortes.": "Sovereign of the void, he wears a crown of dead stars.",

  // Ennemis
  "Gluant": "Slime",
  "Gobelin": "Goblin",
  "Sanglier": "Boar",
  "Mandragore": "Mandrake",
  "Loup": "Wolf",
  "Champignon": "Mushroom",
  "Champignon des marais": "Swamp Mushroom",
  "Chaman gobelin": "Goblin Shaman",
  "Gluant bleu": "Blue Slime",
  "Œil volant": "Flying Eye",
  "Squelette": "Skeleton",
  "Squelette au bouclier": "Shield Skeleton",
  "Golem de pierre": "Stone Golem",
  "Scorpion": "Scorpion",
  "Momie": "Mummy",
  "Squelette archer": "Skeleton Archer",
  "Gobelin cuirassé": "Armored Goblin",
  "Yéti": "Yeti",
  "Loup des glaces": "Ice Wolf",
  "Gluant de glace": "Ice Slime",
  "Ogre": "Ogre",
  "Diablotin": "Imp",
  "Spectre": "Wraith",
  "Liche": "Lich",
  "Gluant de feu": "Fire Slime",
  "Crapaud venimeux": "Venomous Toad",
  "Zombie des marais": "Bog Zombie",
  "Moustique géant": "Giant Mosquito",
  "Homme-lézard": "Lizardman",
  "Harpie": "Harpy",
  "Esprit des nuées": "Cloud Spirit",
  "Jeune griffon": "Griffin Cub",
  "Automate céleste": "Sky Automaton",
  "Gluant de magma": "Magma Slime",
  "Salamandre": "Salamander",
  "Spectre de cendre": "Ash Wraith",
  "Scarabée d'obsidienne": "Obsidian Beetle",
  "Œil du néant": "Void Eye",
  "Rôdeur stellaire": "Star Stalker",
  "Chevalier d'ombre": "Shadow Knight",
  "Rejeton du néant": "Voidling",

  // Boss
  "Roi Gluant": "Slime King",
  "Loup Alpha": "Alpha Wolf",
  "Seigneur des Os": "Bone Lord",
  "Reine spectrale": "Spectral Queen",
  "Dragon des cendres": "Ash Dragon",
  "Chevalier déchu": "Fallen Knight",
  "Roi démoniaque": "Demon King",
  "Chef de guerre gobelin": "Goblin Warlord",
  "Tréant corrompu": "Corrupted Treant",
  "Golem de cristal": "Crystal Golem",
  "Pharaon maudit": "Cursed Pharaoh",
  "Sorcière des glaces": "Frost Witch",
  "Faucheuse": "Reaper",
  "Sanglier titan": "Titan Boar",
  "Araignée géante": "Giant Spider",
  "Chauve-souris de cristal": "Crystal Bat",
  "Ver des sables": "Sandworm",
  "Mammouth de givre": "Frost Mammoth",
  "Chien de l'enfer": "Hellhound",
  "Épouvantail maudit": "Cursed Scarecrow",
  "Loup-garou": "Werewolf",
  "Nécromancien": "Necromancer",
  "Gardien chacal": "Jackal Guardian",
  "Géant du givre": "Frost Giant",
  "Général démon": "Demon General",
  "Roi crapaud": "Toad King",
  "Hydre des marais": "Swamp Hydra",
  "Médecin de la peste": "Plague Doctor",
  "Béhémoth des marais": "Swamp Behemoth",
  "Reine harpie": "Harpy Queen",
  "Griffon du tonnerre": "Thunder Griffin",
  "Valkyrie de la tempête": "Storm Valkyrie",
  "Titan céleste": "Sky Titan",
  "Chef salamandre": "Salamander Chief",
  "Golem de lave": "Lava Golem",
  "Djinn des flammes": "Flame Djinn",
  "Phénix ancestral": "Ancestral Phoenix",
  "Guetteur du néant": "Void Watcher",
  "Dévoreur d'étoiles": "Star Devourer",
  "Chevalier du néant": "Void Knight",
  "Empereur du Néant": "Void Emperor",

  // Objets
  "Épée courte": "Short Sword",
  "Hache de guerre": "Battle Axe",
  "Dague": "Dagger",
  "Bassinet": "Bascinet",
  "Heaume de chevalier": "Knight's Helm",
  "Tabard de croisé": "Crusader's Tabard",
  "Harnois": "Plate Armor",
  "Couronne gélatineuse": "Gelatinous Crown",
  "Lame de la liche": "Lich Blade",
  "Voile de la Reine": "Queen's Veil",
  "Écailles de dragon": "Dragon Scales",
  "Lame du déchu": "Blade of the Fallen",
  "Hache démoniaque": "Demonic Axe",
  "Cœur du Béhémoth": "Behemoth's Heart",
  "Auréole du Titan": "Titan's Halo",
  "Lame du Phénix": "Phoenix Blade",
  "Sceau du Néant": "Void Signet",
  "Arc de l'Épouvantail": "Scarecrow's Bow",
  "Bâton du Tréant": "Treant Staff",
  "Lance du Loup-garou": "Werewolf Spear",
  "Masse solaire du Pharaon": "Pharaoh's Sun Mace",
  "Arbalète du Chacal": "Jackal Crossbow",
  "Baguette de la Sorcière des glaces": "Frost Witch Wand",
  "Faux de la Faucheuse": "Reaper's Scythe",
  "effet principal": "main effect",

  // Missions et contrats
  "En cours": "In progress",
  "Reviens demain": "Come back tomorrow",
  "Ouvrir": "Open",
  "Les contrats progressent tout seuls pendant le farm, même hors ligne. Un nouveau contrat remplace chaque contrat rempli ; parfois un": "Contracts progress on their own while farming, even offline. Each completed contract is replaced by a new one; sometimes a",
  "contrat rare": "rare contract",
  "apparaît (objectif doublé, récompenses triplées).": "appears (doubled goal, tripled rewards).",
  "Journalières": "Daily",
  "Hebdomadaires": "Weekly",
  "Mensuelles": "Monthly",
  "Connexion": "Login",
  "Contrats": "Contracts",
  "Tout récupérer": "Claim all",
  "Réinitialisation à minuit": "Resets at midnight",
  "Réinitialisation le lundi": "Resets on Monday",
  "Réinitialisation le 1er du mois": "Resets on the 1st of the month",
  "Se connecter": "Log in",
  "Vaincre 3 000 monstres": "Defeat 3,000 monsters",
  "Vaincre 15 000 monstres": "Defeat 15,000 monsters",
  "Améliorer ou fusionner 10 fois": "Upgrade or fuse 10 times",
  "Se connecter 15 jours": "Log in on 15 days",
  "Contrat rare": "Rare contract",
  "Chasseur de monstres": "Monster Hunter",
  "Prospecteur": "Prospector",
  "Collectionneur": "Collector",
  "Recycleur": "Recycler",
  "Aventurier": "Adventurer",
  "Pilleur": "Looter",

  // Boîte de récompenses et événements
  "Rien pour l'instant. Pendant le farm, le chevalier trouve parfois un coffre, croise un marchand ou ramasse des gemmes : tout arrive ici et attend votre retour.": "Nothing yet. While farming, the knight sometimes finds a chest, meets a merchant or picks up gems: everything lands here and waits for you.",
  "Acheter": "Buy",
  "Ignorer": "Dismiss",
  "Sac plein": "Bag full",
  "Sac plein : recycle des objets pour récupérer les coffres qui contiennent un objet.": "Bag full: recycle some items to claim chests that contain an item.",
  "Coffre découvert": "Chest found",
  "Marchand ambulant": "Traveling merchant",
  "Élite errante": "Wandering elite",
  "Vague spéciale": "Special wave",
  "Gemmes trouvées": "Gems found",
  "Portail vers une salle au trésor": "Portal to a treasure room",
  "Boss errant vaincu": "Wandering boss defeated",

  // Paramètres
  "Son": "Sound",
  "Couper le son": "Mute",
  "Général": "Master",
  "Musique": "Music",
  "Effets": "Effects",
  "Fenêtre": "Window",
  "« Toujours au premier plan » est disponible dans la version bureau (Ascendrya).": "“Always on top” is available in the desktop version (Ascendrya).",
  "Garder la fenêtre au premier plan": "Keep the window on top",
  "Une simple barre, comme dans la barre des tâches": "A simple bar, like in the taskbar",
  "Barre": "Bar",
  "Mini": "Mini",
  "Standard": "Standard",
  "Large": "Wide",
  "position et taille mémorisées.": "position and size remembered.",
  "Sauvegarde": "Save",
  "Sauvegarder": "Save now",
  "Notifications et confort": "Notifications & comfort",
  "Pop-up « nouveaux objets dans l'inventaire »": "“New items in your inventory” pop-up",
  "Bannières d'arrivée des boss": "Boss arrival banners",
  "Messages des événements (coffres, marchands…)": "Event messages (chests, merchants…)",
  "Mode concentration": "Focus mode",
  "moins d'effets visuels et de messages (le jeu continue normalement)": "fewer visual effects and messages (the game keeps running normally)",
  "Code secret": "Secret code",
  "Entrer un code…": "Enter a code…",
  "Valider": "Submit",
  "Test des gains hors ligne": "Offline gains test",
  "Applique le vrai calcul hors ligne comme si le jeu avait été fermé.": "Applies the real offline calculation as if the game had been closed.",
  "Partie": "Game",
  "Réinitialiser la partie": "Reset game",

  // Messages (main.js) et codes
  "Nouveau héros actif": "New active hero",
  "Deux compagnons au maximum : retire-en un d'abord.": "Two companions at most: remove one first.",
  "Collection": "Collection",
  "Équipe modifiée": "Team changed",
  "Forgé": "Forged",
  "Effets spéciaux relancés": "Special effects rerolled",
  "Amélioration": "Upgrade",
  "Maîtrise": "Mastery",
  "Termine ou abandonne d'abord le donjon.": "Finish or abandon the dungeon first.",
  "le chevalier l'affronte en boucle (mode farm)": "the knight fights it on repeat (farm mode)",
  "Expédition lancée": "Expedition started",
  "Retour à la campagne": "Back to the campaign",
  "Mission accomplie": "Mission complete",
  "Coffre de missions": "Mission chest",
  "Rien à récupérer pour le moment.": "Nothing to claim right now.",
  "Tout récupéré": "Everything claimed",
  "Contrat rempli": "Contract completed",
  "Récupéré": "Claimed",
  "Objet acheté": "Item bought",
  "Recyclé": "Recycled",
  "Nouveau pouvoir": "New power",
  "Pouvoir actuel conservé": "Current power kept",
  "Bonus éternel amélioré": "Eternal bonus upgraded",
  "Partie sauvegardée": "Game saved",
  "Effacer définitivement la progression ?": "Permanently erase your progress?",
  "Bonus ×100 activé pendant 1 h !": "×100 bonus active for 1 h!",
  "Les compagnons adaptés aux donjons sont révélés.": "The companions suited to each dungeon are revealed.",
};

// Accessoires : « Collier de rubis » → « Ruby Necklace » (modèles × pierres, comme src/data/items.js).
const ACCESSORY_DESIGNS = [
  ["Collier", "Necklace"], ["Pendentif", "Pendant"], ["Pendants", "Drop Earrings"], ["Créoles", "Hoop Earrings"],
  ["Anneau", "Ring"], ["Chevalière", "Signet Ring"], ["Bracelet épineux", "Thorn Bracelet"], ["Bracelet du chasseur", "Hunter's Bracelet"],
];
const ACCESSORY_GEMS = [["de rubis", "Ruby"], ["de saphir", "Sapphire"], ["d'émeraude", "Emerald"], ["d'améthyste", "Amethyst"]];
for (const [fr, en] of ACCESSORY_DESIGNS) {
  EXACT[fr] ??= en;
  for (const [gfr, gen] of ACCESSORY_GEMS) EXACT[`${fr} ${gfr}`] = `${gen} ${en}`;
}

// --- Outils pour les motifs ---------------------------------------------------------------------

// Nombre affiché par le jeu : « 12 », « 1,5 », « 3,4 K », « -5 », « ~120 ».
const NUM = '([+\\-−~]?\\d+(?:[,.]\\d+)?(?: (?:K|M|B|T|Qa|Qi))?)';
const rx = (src) => new RegExp(src.replaceAll('#', NUM));
// Virgule décimale française → point anglais.
export { num };
// Durées : « 4 h 05 min » → « 4h 05m », « 5 min 03 s » → « 5m 03s », « 3 j » → « 3d ».
export function dur(s) {
  return String(s)
    .replace(/(\d+) h (\d+) min\b/g, '$1h $2m')
    .replace(/(\d+) min (\d+) s\b/g, '$1m $2s')
    .replace(/(\d+) h (\d\d)\b/g, '$1h $2m')
    .replace(/(\d+) j\b/g, '$1d')
    .replace(/(\d+) h\b/g, '$1h')
    .replace(/(\d+) s\b/g, '$1s');
}
const pl = (n, one, many) => (Number(String(n).replace(/[^\d.-]/g, '')) === 1 ? one : many);
// Traduit une capture (nom propre, libellé…) ; renvoie l'original si inconnu.
const tr = (s) => translate(s);

// --- Motifs (textes construits par les gabarits) --------------------------------------------------

export const PATTERNS = [
  [/^Retenter le boss ⚔ \((\d+) % de la puissance visée\)$/, 'Retry the boss ⚔ ($1 % of target power)'],
  [/^Cette semaine :$/, 'This week:'],
  [/^Semaine : (.+)$/, 'Week: $1'],
  [/^Record : (.+)$/, 'Record: $1'],
  [/^Commencer l'ascension de la semaine \((\d+) restantes?\)$/, 'Start this week\'s climb ($1 left)'],
  [/^Ascension de la semaine terminée — prochaine le (.+)$/, 'This week\'s climb is done — next on $1'],
  [/^(Nouveau record|Meilleur étage de la semaine) dans la tour : étage (\d+) · (.+)$/, (m) => `${m[1] === 'Nouveau record' ? 'New record' : 'Best floor this week'} in the tower: floor ${m[2]} · ${m[3]}`],
  [/^★ Mis en avant cette semaine : (.+)$/, '★ Featured this week: $1'],
  [/^Historique \((\d+) dernières\) · (\d+) Légendaires?$/, 'History (last $1) · $2 Legendary'],
  [/^Épique garanti dans$/, 'Epic guaranteed in'],
  [/^Légendaire garanti dans$/, 'Legendary guaranteed in'],
  [/^⚔ Prochain boss \(étape ([\d-]+(?: ×\d+)?)\) :$/, '⚔ Next boss (stage $1):'],
  [/^battable$/, 'beatable'],
  [/^en ~(\d+) s\.$/, 'in ~$1 s.'],
  [/^Renaissances : dégâts, PV et or ×(.+)$/, 'Rebirths: damage, HP and gold ×$1'],
  [/^(\d+) \/ (\d+) hauts faits$/, '$1 / $2 achievements'],
  [/^Bonus permanent : \+(\d+) % dégâts · \+(\d+) % or \(\+1 % chacun par haut fait\)$/, 'Permanent bonus: +$1 % damage · +$2 % gold (+1 % each per achievement)'],
  [/^Haut fait « (.+) » : \+(\d+) gemmes, \+1 % dégâts et or pour toujours$/, 'Achievement “$1”: +$2 gems, +1 % damage and gold forever'],
  [/^(Ennemis vaincus|Boss vaincus|Étape maximale|Niveau du héros|Objets trouvés|Invocations|Renaissances|Record de la Tour|Compagnons et familiers obtenus|Donjons terminés|Contrats remplis|Or gagné au total) : (.+)$/, (m) => `${({ 'Ennemis vaincus': 'Enemies defeated', 'Boss vaincus': 'Bosses defeated', 'Étape maximale': 'Max stage', 'Niveau du héros': 'Hero level', 'Objets trouvés': 'Items found', Invocations: 'Summons', Renaissances: 'Rebirths', 'Record de la Tour': 'Tower record', 'Compagnons et familiers obtenus': 'Companions and pets owned', 'Donjons terminés': 'Dungeons cleared', 'Contrats remplis': 'Contracts done', 'Or gagné au total': 'Total gold earned' })[m[1]]}: ${m[2]}`],
  [/^Tour de l'Éternité · étage (\d+)$/, 'Tower of Eternity · floor $1'],
  [/^Étage (\d+) : (.+)$/, 'Floor $1: $2'],
  [/^Étage (\d+) franchi !$/, 'Floor $1 cleared!'],
  [/^Record : (\d+)$/, 'Record: $1'],
  [/^Record :$/, 'Record:'],
  [/^Nouveau record dans la tour : étage (\d+) · (.+)$/, 'New tower record: floor $1 · $2'],
  [/^Tour : étage (\d+) franchi\.$/, 'Tower: floor $1 cleared.'],
  [/^Tour de l'Éternité : vaincu à l'étage (\d+)(.*)\. Record : (\d+)\.$/, 'Tower of Eternity: defeated on floor $1$2. Record: $3.'],
  [/^Ascension terminée à l'étage (\d+)\.$/, 'Climb ended on floor $1.'],
  [/^Dernière ascension : (\d+) étages? en (.+)$/, 'Last climb: $1 floor(s) in $2'],
  [/^La Tour de l'Éternité s'ouvre à l'étape (.+)\.$/, 'The Tower of Eternity opens at stage $1.'],
  [/^Vos expéditions · (.+)$/, 'Your expeditions · $1'],
  [/^\((\d+) essais?\)$/, '($1 attempt(s))'],
  [/^Boss final :$/, 'Final boss:'],
  [/^de PV restants$/, 'HP left'],
  [/^(.+) · héros niv\. (\d+)$/, '$1 · hero lv. $2'],
  [/^Actifs : (.+)$/, 'Active: $1'],
  [/^Fusion auto : (\d+) objets? créés? \((.+)\)$/, 'Auto-fuse: $1 item(s) created ($2)'],
  [/^Synergie : (.+) !$/, 'Synergy: $1!'],
  [/^Nouveau monde · difficulté ×(\d+)$/, 'New world · difficulty ×$1'],
  [/^Étape (.+) — la bataille continue\.$/, 'Stage $1 — the battle goes on.'],
  [/^GitHub injoignable \((.+)\)\.$/, 'GitHub unreachable ($1).'],
  [/^Défaite face au boss final \(encore (.+) % de PV\)\. Conservé : (.+) — détails dans l'onglet Donjons\.$/, 'Defeated by the final boss ($1 % HP left). Kept: $2 — details in the Dungeons tab.'],
  [/^Défaite en salle (\d+)\. Conservé : (.+) — détails dans l'onglet Donjons\.$/, 'Defeated in room $1. Kept: $2 — details in the Dungeons tab.'],
  [/^(.+) ! \(cumulé : ×(.+)\)$/, '$1! (stacked: ×$2)'],
  [/^\+(\d+) gemmes$/, '+$1 gems'],
  [/^(\d+) objets? recyclés? \(\+(.+) or\)$/, '$1 item(s) recycled (+$2 gold)'],
  // v7.8
  [/^Vitesse des combats ×(\d+)$/, 'Combat speed ×$1'],
  [/^Version lancée :$/, 'Running version:'],
  [/^dernière version : (.+)$/, 'latest version: $1'],
  [/^Nouvelle version (.+)$/, 'New version $1'],
  [/^Mettre à jour vers (.+)$/, 'Update to $1'],
  [/^Télécharger la (.+)$/, 'Download $1'],
  [/^Mise à jour (.+) disponible \(Paramètres\)$/, 'Update $1 available (Settings)'],
  [/^Installation de la (.+)… le jeu va redémarrer\.$/, 'Installing $1… the game will restart.'],
  [/^Mise à jour impossible : (.+)$/, 'Update failed: $1'],
  [/^Termine ce donjon en (.+) pour débloquer$/, 'Clear this dungeon on $1 to unlock'],
  [/^🔒 (.+) : termine ce donjon \(boss final vaincu\) en (.+)\. Chaque donjon se débloque séparément\.$/, '🔒 $1: clear this dungeon (final boss defeated) on $2. Each dungeon unlocks separately.'],
  // Niveaux, étapes, mondes
  [/^Niv\. (\d+)$/, 'Lv. $1'],
  [/^Niv\. (\d+)\/(\d+)$/, 'Lv. $1/$2'],
  [/^niv\. (\d+)$/, 'lv. $1'],
  [/^niv\. (\d+)\/(\d+)$/, 'lv. $1/$2'],
  [/^Niveau (\d+)$/, 'Level $1'],
  [/^Niveau (\d+) !$/, 'Level $1!'],
  [/^Débloquée? au niv\. (\d+)$/, 'Unlocked at lv. $1'],
  [/^Étape (\d+-\d+(?: ×\d+)?)$/, 'Stage $1'],
  [/^étape (\d+-\d+(?: ×\d+)?)$/, 'stage $1'],
  [/^Étape max (\d+-\d+(?: ×\d+)?)$/, 'Max stage $1'],
  [/^Étape (\d+-\d+(?: ×\d+)?) requise$/, 'Stage $1 required'],
  [/^Monde (\d+)$/, 'World $1'],
  [/^Difficulté ×(\d+)$/, 'Difficulty ×$1'],
  [/^difficulté ×(\d+)$/, 'difficulty ×$1'],
  [/^Débloqué à l'étape (.+)\.$/, 'Unlocked at stage $1.'],
  [/^Vaincu… retour à l'étape (.+)$/, 'Defeated… back to stage $1'],
  [/^(\d+)\. (.+)$/, (m) => { const t = lookup(m[2]); return t === null ? null : `${m[1]}. ${t}`; }],
  // Nom de zone + étape (« Plaines verdoyantes 1-3 »)
  [/^(.+) (\d+-\d+(?: ×\d+)?)$/, (m) => { const t = lookup(m[1]); return t === null ? null : `${t} ${m[2]}`; }],
  [/^1–(\d+)$/, '1–$1'],

  // Ressources et récompenses (rewardText)
  [rx('^\\+# or$'), '+$1 gold'],
  [rx('^\\+# gemmes$'), '+$1 gems'],
  [rx('^\\+# ticket\\(s\\)$'), (m) => `+${num(m[1])} ${pl(m[1], 'ticket', 'tickets')}`],
  [rx('^\\+# clé\\(s\\)$'), (m) => `+${num(m[1])} ${pl(m[1], 'key', 'keys')}`],
  [rx('^\\+# fragments$'), '+$1 fragments'],
  [rx('^\\+# fragments anciens$'), '+$1 ancient fragments'],
  [rx('^\\+# éclats$'), '+$1 shards'],
  [rx('^\\+# essence\\(s\\)$'), (m) => `+${num(m[1])} ${pl(m[1], 'essence', 'essences')}`],
  [rx('^\\+# essences$'), '+$1 essences'],
  [rx('^# fragments anciens$'), '$1 ancient fragments'],
  [rx('^# gemmes$'), '$1 gems'],
  [rx('^# essences$'), '$1 essences'],
  [rx('^# éclats$'), '$1 shards'],
  [rx('^# objet\\(s\\)$'), (m) => `${num(m[1])} ${pl(m[1], 'item', 'items')}`],
  [/^(\d+) objets recyclés$/, '$1 items recycled'],
  [/^(\d+) contrats remplis$/, '$1 contracts completed'],

  // v8.5 : textes construits (pop-up du butin, défi, expéditions, arbre)
  [/^\+(\d+) nouvel(?:s objets| objet) dans le sac$/, (m) => `+${m[1]} new ${pl(m[1], 'item', 'items')} in the bag`],
  [rx('^· # recyclés?(?: · (\\d+) fusions?)?$'), (m) => `· ${num(m[1])} recycled${m[2] ? ` · ${m[2]} ${pl(m[2], 'fusion', 'fusions')}` : ''}`],
  [rx('^# recyclés?$'), '$1 recycled'],
  [/^(\d+) fusions?$/, (m) => `${m[1]} ${pl(m[1], 'fusion', 'fusions')}`],
  [/^Vague (\d+) franchie !$/, 'Wave $1 cleared!'],
  [/^Dégâts, PV et or ×(.+)$/, (m) => `Damage, HP and gold ×${num(m[1])}`],
  [/^Les ennemis grandissent (\d+) % moins vite par étape$/, 'Enemies grow $1% slower per stage'],
  [/^Chaque Renaissance multiplie par (.+) au lieu de 1,5$/, (m) => `Each Rebirth multiplies by ${num(m[1])} instead of 1.5`],
  [/^Après une Renaissance, (\d+) % des niveaux d'amélioration sont conservés$/, 'After a Rebirth, $1% of upgrade levels are kept'],
  [/^\+(\d+) % de fragments anciens$/, '+$1% ancient fragments'],
  [/^(\d+) % des Renaissances conservées à la Transcendance$/, '$1% of Rebirths kept on Transcendence'],
  [/^Transcendance ! \+(.+) Étoiles$/, (m) => `Transcendence! +${num(m[1])} Stars`],
  [/^Transcendance (\d+)$/, 'Transcendence $1'],
  [/^Transcender \(\+(.+) ✧\)$/, (m) => `Transcend (+${num(m[1])} ✧)`],
  [/^(\d+) niveaux? de talent appris$/, (m) => `${m[1]} talent ${pl(m[1], 'level', 'levels')} learned`],
  [/^Tour de l'Éternité · étage (\d+) · ⌛ (.+)$/, (m) => `Tower of Eternity · floor ${m[1]} · ⌛ ${dur(m[2])}`],
  [/^· puissance ×(.+) \(rareté\)$/, (m) => `· power ×${num(m[1])} (rarity)`],
  [/^· ×(.+) saisies?$/, (m) => `· ×${num(m[1])} ${pl(m[1], 'entry', 'entries')}`],
  [/^Code (\w+) retiré(?: \(×(.+)\))?\.$/, (m) => `Code ${m[1]} removed${m[2] ? ` (×${num(m[2])})` : ''}.`],
  [/^(.+) ×(.+) fois ! \(cumulé : ×(.+?)(, maximum)?\)$/, (m) => `${tr(m[1])} ×${num(m[2])} times! (total: ×${num(m[3])}${m[4] ? ', maximum' : ''})`],
  [/^(.+) ! \(cumulé : ×(.+?)(, maximum)?\)$/, (m) => `${tr(m[1])}! (total: ×${num(m[2])}${m[3] ? ', maximum' : ''})`],
  [/^\+(.+) gemmes !$/, (m) => `+${num(m[1])} gems!`],
  [/^⏭ Combats passés \(×(.+)\)$/, (m) => `⏭ Battles skipped (×${num(m[1])})`],
  [/^(.+) : débloqué au niveau (\d+) du héros\.$/, (m) => `${tr(m[1])}: unlocks at hero level ${m[2]}.`],
  [/^Jeu lancé depuis (.+)\.$/, (m) => `Game running for ${dur(m[1])}.`],
  [/^Fenêtre réduite pendant (.+)\.$/, (m) => `Window minimized for ${dur(m[1])}.`],
  [/^Défi de la semaine : vague (\d+) !$/, 'Weekly challenge: wave $1!'],
  [/^Défi de la semaine · vague (\d+)$/, 'Weekly challenge · wave $1'],
  [/^Vague (\d+) · (\d+)\/(\d+) · (\d+) s$/, 'Wave $1 · $2/$3 · $4 s'],
  [/^Vague (\d+) en cours$/, 'Wave $1 in progress'],
  [/^Défi · (.+) · vague (\d+)$/, (m) => `Challenge · ${tr(m[1])} · wave ${m[2]}`],
  [/^Lancer le défi \((\d+) tentatives? cette semaine\)$/, (m) => `Start the challenge (${m[1]} ${pl(m[1], 'attempt', 'attempts')} left this week)`],
  [/^(\d+) talents? appris le long du chemin$/, (m) => `${m[1]} ${pl(m[1], 'talent', 'talents')} learned along the path`],
  [/^Chemin : (\d+) talents? · (.+)$/, (m) => `Path: ${m[1]} ${pl(m[1], 'talent', 'talents')} · ${num(m[2])}`],
  [rx('^Arbre réinitialisé : \\+# fragments rendus$'), (m) => `Tree reset: +${num(m[1])} fragments returned`],
  [/^(.+) part en expédition \((.+)\)$/, (m) => `${tr(m[1])} leaves on an expedition (${tr(m[2])})`],
  [/^Expédition terminée : (.+)$/, (m) => `Expedition complete: ${tr(m[1])}`],
  [/^encore (.+)$/, (m) => `${dur(m[1])} left`],
  [/^(Patrouille|Exploration|Grande expédition) · (\d+) h$/, (m) => `${tr(m[1])} · ${m[2]}h`],
  [/^(\d+) résultats?$/, (m) => `${m[1]} ${pl(m[1], 'result', 'results')}`],
  [/^Dépensez (\d+) points dans la région (.+) \(actuellement (\d+)\)\.$/, (m) => `Spend ${m[1]} points in the ${tr(m[2])} region (currently ${m[3]}).`],
  [rx('^(\\d+) pièces : (.+)$'), (m) => `${m[1]} pieces: ${tr(m[2])}`],
  // Effets (EFFECT_LABELS, AFFIXES)
  [rx('^# % dégâts$'), '$1% damage'],
  [rx("^# % vitesse d'attaque$"), '$1% attack speed'],
  [rx('^# % PV max$'), '$1% max HP'],
  [rx('^# % PV/s$'), '$1% HP/s'],
  [rx('^# % armure$'), '$1% armor'],
  [rx('^# % or$'), '$1% gold'],
  [rx('^# pts de chance de butin$'), '$1 pts loot chance'],
  [rx('^# % dégâts contre les ennemis ordinaires$'), '$1% damage vs regular enemies'],
  [rx('^# % dégâts contre les boss$'), '$1% damage vs bosses'],
  [rx('^# % armure sous 30 % de PV$'), '$1% armor below 30% HP'],
  [rx('^# % de coup critique$'), '$1% critical hit chance'],
  [rx('^vol de vie # %$'), 'lifesteal $1%'],
  [rx('^épines # %$'), 'thorns $1%'],
  [rx('^# % XP$'), '$1% XP'],
  [rx('^# % effets des compagnons$'), '$1% companion effects'],
  [rx('^-# % recharge des compétences$'), '-$1% skill cooldown'],
  [rx('^\\+# emplacements? de pouvoir$'), (m) => `+${num(m[1])} power ${pl(m[1], 'slot', 'slots')}`],
  [rx('^-# % coût de relance$'), '-$1% reroll cost'],
  [rx('^dégâts ×#$'), 'damage ×$1'],
  [rx('^PV max ×#$'), 'max HP ×$1'],
  [rx('^or ×#$'), 'gold ×$1'],
  [rx('^Vol de vie : # % des dégâts$'), 'Lifesteal: $1% of damage'],
  [rx('^Épines : renvoie # % des dégâts subis$'), 'Thorns: reflects $1% of damage taken'],

  // Compétences (héros et compagnons)
  [rx('^Dégâts ×#$'), 'Damage ×$1'],
  [rx('^Dégâts ×# à tous les ennemis$'), 'Damage ×$1 to all enemies'],
  [rx('^\\+# % dégâts pendant (\\d+) s$'), '+$1% damage for $2 s'],
  [rx('^Dégâts ×# et soigne (\\d+) % des PV$'), 'Damage ×$1 and heals $2% of HP'],
  [rx('^Frappe à # % des dégâts du héros$'), "Strikes for $1% of the hero's damage"],
  [rx('^Tire à # % des dégâts du héros$'), "Shoots for $1% of the hero's damage"],
  [rx('^Soigne # % des PV$'), 'Heals $1% of HP'],
  [rx('^Réduit les dégâts de # % pendant (\\d+) s$'), 'Reduces damage by $1% for $2 s'],
  [rx('^Brûle tous les ennemis \\(# % des dégâts\\)$'), 'Burns all enemies ($1% of damage)'],
  [rx('^Frappe tous les ennemis \\(# % des dégâts\\)$'), 'Strikes all enemies ($1% of damage)'],
  [rx('^Tire sur tous les ennemis \\(# % des dégâts\\)$'), 'Shoots all enemies ($1% of damage)'],
  [rx('^Embrase tous les ennemis \\(# % des dégâts\\)$'), 'Sets all enemies ablaze ($1% of damage)'],
  [rx('^Gèle tous les ennemis \\(# % des dégâts\\)$'), 'Freezes all enemies ($1% of damage)'],
  [/^toutes les (\d+) s$/, 'every $1 s'],
  [/^Dépenser (\d+) points?$/, (m) => `Spend ${m[1]} ${pl(m[1], 'point', 'points')}`],
  [rx('^# % des dégâts × (\\d+)/s$'), '$1% of damage × $2/s'],
  [/^recharge (\d+) min$/, 'cooldown $1 min'],

  // Inventaire et forge
  [/^Si tu l'équipes \(à la place de (.+)\)$/, (m) => `If you equip it (replacing ${tr(m[1])})`],
  [/^Amélioration maximale \(\+(\d+)\)$/, 'Max upgrade (+$1)'],
  [/^Augmente une statistique de l'objet au hasard de (\d+) %$/, "Raises a random stat of the item by $1%"],
  [/^Améliorer \+(\d+)$/, 'Upgrade +$1'],
  [rx('^Recycler \\+#$'), 'Recycle +$1'],
  [rx('^Recycler \\((\\d+)\\) \\+#$'), 'Recycle ($1) +$2'],
  [rx('^Confirmer : (\\d+) objets? \\(\\+# or\\)$'), (m) => `Confirm: ${m[1]} ${pl(m[1], 'item', 'items')} (+${num(m[2])} gold)`],
  [/^(\d+) × (.+)$/, (m) => { const t = lookup(m[2]); return t === null ? null : `${m[1]} × ${t}`; }],
  [/^\((\d+) dans le sac\)$/, '($1 in the bag)'],
  [/^Aucune fusion possible : il faut (\d+) objets du même emplacement et de la même rareté \(non verrouillés, hors objets signature\)\.$/, 'No fusion possible: you need $1 unlocked, non-signature items of the same slot and rarity.'],
  [/^(\d+) objets de même emplacement et de même rareté → 1 objet de la rareté suivante, au niveau du meilleur\. Les plus faibles sont utilisés en premier\.$/, '$1 items of the same slot and rarity → 1 item of the next rarity, at the level of the best one. The weakest are used first.'],
  [/^Choisis l'emplacement : l'objet est garanti (Épique|Rare) ou mieux, au niveau de votre étape max, avec ses effets spéciaux\. La version Épique demande des essences, butin des boss\.$/, (m) => `Choose the slot: the item is guaranteed ${m[1] === 'Épique' ? 'Epic' : 'Rare'} or better, at your max stage level, with its special effects. The Epic version requires essences, dropped by bosses.`],
  [/^butin de (.+)$/, (m) => `loot from ${tr(m[1])}`],
  [rx('^(.+) \\+# %$'), (m) => { const t = lookup(m[1]); return t === null ? null : `${t} +${num(m[2])}%`; }],
  // Nom d'objet amélioré (« Épée courte +3 »)
  [/^(.+) \+(\d+)$/, (m) => { const t = lookup(m[1]); return t === null ? null : `${t} +${m[2]}`; }],

  // Butin, combat, fil d'actualité
  [rx('^Recyclé au ramassage : (.+) \\(\\+# or\\)$'), (m) => `Recycled on pickup: ${tr(m[1])} (+${num(m[2])} gold)`],
  [rx('^Sac plein : (.+) recyclé \\(\\+# or\\)$'), (m) => `Bag full: ${tr(m[1])} recycled (+${num(m[2])} gold)`],
  [/^Butin : (.+)$/, (m) => `Loot: ${tr(m[1])}`],
  [/^(.+) invoque (.+) !$/, (m) => `${tr(m[1])} summons ${tr(m[2])}!`],
  [/^(.+) enrage !$/, (m) => `${tr(m[1])} is enraged!`],
  [rx('^Butin du boss : \\+# essences$'), 'Boss loot: +$1 essences'],
  [rx('^Élite vaincue : \\+# gemmes$'), 'Elite defeated: +$1 gems'],
  [/^(.+) réaffronté : charge de relance (\d+)\/(\d+)$/, (m) => `${tr(m[1])} rechallenged: reroll charge ${m[2]}/${m[3]}`],
  [/^Défaite dans le donjon\. Conservé : (.+)$/, (m) => `Defeated in the dungeon. Kept: ${tr(m[1])}`],
  [rx('^Renaissance ! \\+# fragments anciens$'), 'Rebirth! +$1 ancient fragments'],
  [rx('^# / # PV$'), '$1 / $2 HP'],
  [rx('^# / # XP$'), '$1 / $2 XP'],
  [rx('^# PV/s$'), '$1 HP/s'],
  [/^Salle (\d+)\/(\d+)$/, 'Room $1/$2'],
  [/^Salle (\d+)$/, 'Room $1'],
  [/^Ennemis vaincus (\d+)\/(\d+)$/, 'Enemies defeated $1/$2'],
  [/^(.+) — (.+)\. Cliquer pour activer\.$/, (m) => `${tr(m[1])} — ${tr(m[2])}. Click to activate.`],
  [/^Code (.+)$/, (m) => `Code ${dur(m[1])}`],
  [/^Bonus total ×(\S+) sur l'or et l'XP =(.*)$/s, (m) => `Total bonus ×${num(m[1])} on gold and XP =${dur(m[2])
    .replace(/démarrage rapide ×(\S+) \(×3 au début, diminue jusqu'à ×1 au bout de 5 ?h de jeu ; encore (.+?)\)/, (_, x, d) => `quick start ×${num(x)} (×3 at first, decreasing to ×1 after 5h of play; ${d} left)`)
    .replace(/week-end ×2 \(samedi et dimanche ; encore (.+?)\)/, 'weekend ×2 (Saturday and Sunday; $1 left)')
    .replace(/code ×(\d+) \(encore (.+?)\)/, 'code ×$1 ($2 left)')}`],

  // Fenêtre de retour hors ligne
  [/^\(gains limités à (\d+) h\)$/, '(gains capped at $1h)'],
  [/^\+(\d+) niveaux?$/, (m) => `+${m[1]} ${pl(m[1], 'level', 'levels')}`],
  [/^\(\+(\d+) convertis en or\)$/, '(+$1 converted to gold)'],
  [/^Hors ligne, le chevalier farme l'étape (.+) à (\d+) % de son rythme actif, sans avancer et sans affronter de boss \(ils se battent en jeu\)\.$/, "Offline, the knight farms stage $1 at $2% of his active pace, without advancing or fighting bosses (they're fought in game)."],

  // Héros, équipe, invocation
  [/^Équipe (\d+)\/(\d+)$/, 'Team $1/$2'],
  [/^Adapté au donjon « (.+) »$/, (m) => `Suited to the “${tr(m[1])}” dungeon`],
  [/^(Dans ce donjon|Ici) : compétence ×(\S+), passif ×(\S+), dégâts de l'équipe \+(\S+) %, dégâts subis −(\S+) %\.$/, (m) => `${m[1] === 'Ici' ? 'Here' : 'In this dungeon'}: skill ×${num(m[2])}, passive ×${num(m[3])}, team damage +${num(m[4])}%, damage taken −${num(m[5])}%.`],
  [/^\. Doublon : \+1 étoile \(max (\d+)\), puis \+(\d+) gemmes\.$/, '. Duplicate: +1 star (max $1), then +$2 gems.'],
  [/^(\d+) étoiles?$/, (m) => `${m[1]} ${pl(m[1], 'star', 'stars')}`],

  // Arbre et Renaissance
  [/^Nécessite (.+) niveau (\d+)\.$/, (m) => `Requires ${tr(m[1])} level ${m[2]}.`],
  [/^(\d+) effectuées?$/, '$1 done'],
  [/^Étape max (.+) : renaître rapporte$/, 'Max stage $1: rebirth grants'],
  [/^Atteins l'étape (.+) pour renaître \(actuelle (.+)\)\.$/, 'Reach stage $1 to be reborn (current $2).'],
  [/^Renaître \(\+(\d+)$/, 'Rebirth (+$1'],
  [/^Chaque Renaissance ajoute (.+) pour toujours\. Les bonus éternels s'achètent avec les fragments anciens\.$/, (m) => `Each Rebirth adds ${tr(m[1])} forever. Eternal bonuses are bought with ancient fragments.`],

  // Donjons et Codex
  [/^(\d+) victoires?$/, (m) => `${m[1]} ${pl(m[1], 'victory', 'victories')}`],
  [/^ennemis niv\. (\d+)$/, 'enemies lv. $1'],
  [rx('^PV ×#$'), 'HP ×$1'],
  [/^Donjon « (.+) »$/, (m) => `Dungeon “${tr(m[1])}”`],
  [/^Épique\+ garanti dans (\d+) relances?$/, (m) => `Epic+ guaranteed within ${m[1]} ${pl(m[1], 'reroll', 'rerolls')}`],
  [/^Pouvoirs actifs (\d+)\/(\d+)$/, 'Active powers $1/$2'],
  [/^(\d+) pouvoirs actifs à la fois\. Synergie : 2 pouvoirs de la même famille = effets \+(\d+) %\.$/, '$1 active powers at once. Synergy: 2 powers of the same family = effects +$2%.'],
  [/^Pouvoir ancestral : (.+)$/, (m) => `Ancestral power: ${tr(m[1])}`],

  // Missions et contrats
  [/^Vaincre ([\d  ]+) monstres$/, (m) => `Defeat ${m[1].replace(/\s/g, ',')} monsters`],
  [/^Vaincre ([\d  ]+) boss$/, (m) => `Defeat ${m[1].replace(/\s/g, ',')} ${pl(m[1], 'boss', 'bosses')}`],
  [/^Gagner ([\d  ]+) or$/, 'Earn $1 gold'],
  [/^Trouver (\d+) objets Rares ou mieux$/, 'Find $1 Rare or better items'],
  [/^Recycler (\d+) objets$/, 'Recycle $1 items'],
  [/^Franchir (\d+) étapes$/, 'Clear $1 stages'],
  [/^Récupérer (\d+) objets$/, 'Collect $1 items'],
  [/^Terminer (\d+) donjons$/, 'Clear $1 dungeons'],
  [/^Faire (\d+) invocations$/, 'Do $1 summons'],
  [/^Se connecter (\d+) jours$/, 'Log in on $1 days'],
  [/^J(\d+)$/, 'D$1'],
  [/^Récompense complète \((\d+)\/(\d+)\)$/, 'Full reward ($1/$2)'],
  [/^dans (.+)$/, (m) => (/\d/.test(m[1]) ? `in ${dur(m[1])}` : null)],

  // v9.0.4
  [/^\+(.+) Étoiles de Transcendance$/, '+$1 Transcendence Stars'],
  [/^Tous vos compagnons et familiers passent à (\d+) étoiles$/, 'All your companions and pets go to $1 stars'],
  [/^Ennemi muté — (.+) : (.+) \(or ×3, objet garanti\)$/, (m) => `Mutated enemy — ${tr(m[1])}: ${tr(m[2])} (gold ×3, guaranteed item)`],
  [/^Arrêter : (.+) en boucle$/, (m) => `Stop: ${tr(m[1])} on repeat`],
  [/^(.+) : le chevalier l'affronte en boucle \(mode farm\) — bouton « Arrêter » sur la scène pour reprendre$/, (m) => `${tr(m[1])}: the knight fights it on repeat (farm mode) — “Stop” button on the scene to resume`],
  [/^Recycler les doublons \((\d+)\)$/, 'Recycle duplicates ($1)'],
  [/^(\d+) doublons? du Musée recyclés? : \+(.+) or$/, (m) => `${m[1]} Museum duplicate${pl(m[1], '', 's')} recycled: +${m[2]} gold`],
  [/^(\d+) objets? ancestra(?:l|ux) du sac (?:sont des doublons|est un doublon) : la vitrine expose déjà un exemplaire au moins aussi bon\. Les objets ancestraux ne sont jamais recyclés automatiquement\.$/, (m) => `${m[1]} ancestral item${pl(m[1], ' in the bag is a duplicate', 's in the bag are duplicates')}: the case already displays a copy at least as good. Ancestral items are never recycled automatically.`],
  // v9.0
  [/^(\d+) objets? ancestra(?:l|ux) exposés? au Musée$/, (m) => `${m[1]} ancestral item${pl(m[1], '', 's')} displayed in the Museum`],
  [/^La version (\S+) a été téléchargée, mais le jeu est toujours en version (\S+)\.$/, (m) => `Version ${m[1]} was downloaded, but the game is still version ${m[2]}.`],
  [/^à (\d+) : (.+)$/, (m) => `at ${m[1]}: ${tr(m[2])}`],
  [/^Manquants \((\d+)\)$/, 'Missing ($1)'],
  [/^Récompense du palier (\d+)$/, 'Reward for tier $1'],
  [/^Musée (\d+)\/(\d+)$/, 'Museum $1/$2'],
  [/^(.+) exposé au Musée$/, (m) => `${tr(m[1])} displayed in the Museum`],
  [/^Butin de (.+)$/, (m) => `Dropped by ${tr(m[1])}`],
  [/^Le Musée expose tes objets ancestraux, un par vitrine\. Chaque pièce exposée : dégâts, PV et or \+(\d+) % \(multiplicatif, ×2 si Légendaire\)\. Collection complète : dégâts et PV \+(\d+) % de plus\. Une pièce exposée n'est pas portée : reprends-la \(↩\) pour l'équiper\.$/, 'The Museum displays your ancestral items, one per case. Each displayed piece: damage, HP and gold +$1% (multiplicative, ×2 if Legendary). Full collection: damage and HP +$2% more. A displayed piece is not worn: take it back (↩) to equip it.'],
  // v8.9
  [/^Espace disque insuffisant : (\d+) Mo libres, il en faut environ (\d+) Mo\. Videz la Corbeille ou supprimez des fichiers, puis réessaie\.$/, 'Not enough disk space: $1 MB free, about $2 MB needed. Empty the Recycle Bin or delete some files, then try again.'],
  [/^(.+) — (.+)\. Cliquer \(ou touche (\S+)\) pour l'activer\.$/, (m) => `${tr(m[1])} — ${tr(m[2])}. Click (or key ${m[3]}) to activate.`],
  [/^(.+) — (.+)\. Débloqué au niveau (\d+) du héros\.$/, (m) => `${tr(m[1])} — ${tr(m[2])}. Unlocked at hero level ${m[3]}.`],
  [/^(.+) \(niv\. (\d+)\) — se lance toute seule toutes les (\d+) s environ$/, (m) => `${tr(m[1])} (lv. ${m[2]}) — casts itself about every ${m[3]} s`],
  [/^(.+) — pas encore apprise \(onglet Compétences\)$/, (m) => `${tr(m[1])} — not learned yet (Skills tab)`],
  [/^Apprendre tout ce que les fragments permettent dans la région (.+) \(le moins cher d'abord\)$/, (m) => `Learn everything fragments allow in the ${tr(m[1])} region (cheapest first)`],
  [/^— rend les (.+) fragments investis$/, '— refunds the $1 invested fragments'],
  [/^: s'ouvre à l'étape (.+) \(monde 11 en difficulté ×3\)\.$/, ': opens at stage $1 (world 11 on ×3 difficulty).'],
  [/^Renaissances et Transcendances : dégâts, PV et or ×(.+)$/, 'Rebirths and Transcendences: damage, HP and gold ×$1'],
  [/^⚔ Prochain boss \(étape (.+)\) : pas encore — il lui resterait$/, '⚔ Next boss (stage $1): not yet — it would still have'],
  [/^de PV\. Améliore Dégâts \/ PV, l'équipement ou l'équipe\.$/, 'HP left. Upgrade Damage / HP, gear or the team.'],
  [/^Coffre (\d+)\/(\d+)$/, 'Chest $1/$2'],
  [/^Ranger au coffre \((\d+)\/(\d+)\)$/, 'Store in chest ($1/$2)'],
  [/^(\d+)\/(\d+) pièces$/, '$1/$2 pieces'],
  [/^(\d+) pièces? d'ensemble équipées?$/, (m) => `${m[1]} set piece${pl(m[1], '', 's')} equipped`],
  [/^(.+) rangé sur le mannequin « (.*) »$/, (m) => `${tr(m[1])} placed on the “${tr(m[2])}” mannequin`],
  [/^Le coffre garde (\d+) objets de plus que le sac\. Ce qui y est rangé n'est$/, 'The chest holds $1 more items than the bag. What you store there is'],
  [/^toutes les (\d+) s$/, 'every $1 s'],
  [/^Ultime · (\d+) étoiles \((\d+) doublons\)$/, 'Ultimate · $1 stars ($2 duplicates)'],
  [/^\(puissance ×([\d,]+) : rareté × (\d+) étoiles? — chaque doublon \+(\d+) %\)$/, (m) => `(power ×${m[1].replace(',', '.')}: rarity × ${m[2]} star${pl(m[2], '', 's')} — each duplicate +${m[3]}%)`],
  [/^bouclier −(\d+) %$/, 'shield −$1%'],
  [/^Frappe à (\d+) % des dégâts du héros$/, 'Hits for $1% of the hero\'s damage'],
  [/^Frappe tous les ennemis \((\d+) % des dégâts\)$/, 'Hits all enemies ($1% of damage)'],
  [/^Soigne (\d+) % des PV$/, 'Heals $1% HP'],
  [/^Réduit les dégâts de (\d+) % pendant (\d+) s$/, 'Reduces damage by $1% for $2 s'],
  [/^\+(\d+) % dégâts pendant (\d+) s$/, '+$1% damage for $2 s'],
  [/^\((\d+) terminées? · elles avancent aussi jeu fermé\)$/, '($1 finished · they also progress while the game is closed)'],
  [/^(.+) — prévu : (.+)$/, (m) => { const a = translate(m[1]); const b = translate(m[2]); return a === m[1] && b === m[2] ? null : `${a} — expected: ${b}`; }],
  [/^· (\d+) encore cachés$/, '· $1 still hidden'],
  [/^(\d+) encore cachés$/, '$1 still hidden'],
  [/^étage (\d+)$/, 'floor $1'],
  [/^étages?$/, (m) => (m[0] === 'étage' ? 'floor' : 'floors')],
  [/^(\d+) vagues?$/, (m) => `${m[1]} wave${pl(m[1], '', 's')}`],
  [/^vagues?$/, (m) => (m[0] === 'vague' ? 'wave' : 'waves')],
  [/^vaincu à l'étage (\d+)$/, 'defeated on floor $1'],
  [/^Semaine du (\d+)\/(\d+)$/, 'Week of $2/$1'],
  [/^salle (\d+)\/(\d+)$/, 'room $1/$2'],
  [/^\((\d+) essais?\)$/, (m) => `(${m[1]} attempt${pl(m[1], '', 's')})`],
  [/^Transcendance (\d+)$/, 'Transcendence $1'],
  [/^Nouveau monde (.+)$/, (m) => `New world ${tr(m[1])}`],
  [/^Tour de l'Éternité · étage (\d+)$/, 'Tower of Eternity · floor $1'],
  [/^\+(.+) Étoiles · dégâts, PV et or ×(.+)$/, '+$1 Stars · damage, HP and gold ×$2'],
  [/^🎯 Prime du jour : (.+)$/, (m) => `🎯 Daily bounty: ${tr(m[1])}`],
  [/^Prime du jour : ([^()]+)$/, (m) => `Daily bounty: ${tr(m[1])}`], // v9.1.3 (doc3 lot 4) : sans 🎯
  [/^Prime du jour : (.+) \((.+)\) et \+(\d+) gemmes$/, (m) => `Daily bounty: ${tr(m[1])} (${tr(m[2])}) and +${m[3]} gems`],
  [/^(\d+)\/(\d+) vaincus$/, '$1/$2 defeated'],
  [/^et (\d+) gemmes\. Nouvelle prime chaque jour\.$/, 'and $1 gems. New bounty every day.'],
  [/^(.+) : vide$/, (m) => `${tr(m[1])}: empty`],

  // Boîte de récompenses, paramètres
  [/^Version (\S+)$/, (m) => m[0]],
  [/^Dernière sauvegarde : il y a (.+)$/, (m) => `Last save: ${dur(m[1])} ago`],
  [/^Automatique toutes les (\d+) s, à chaque action et à la fermeture\.$/, 'Automatic every $1 s, after each action and on close.'],
  [/^Gains hors ligne : (\d+) % du rythme actif, (\d+) h max\.$/, 'Offline gains: $1% of the active pace, $2h max.'],

  // Messages (main.js)
  [/^Configuration « (.+) » enregistrée$/, (m) => `Loadout “${tr(m[1])}” saved`],
  [/^Configuration « (.+) » équipée$/, (m) => `Loadout “${tr(m[1])}” equipped`],
  [/^Emplacements pleins \((\d+)\) : retire d'abord un pouvoir actif\.$/, 'Slots full ($1): remove an active power first.'],

  // Durées seules (« 4 h 59 », « 5 min 03 s », « 3 j », « 12 s », « 1 h »)
  [/^\d+ (?:h|min|s|j)(?: \d+(?: min| s)?)?$/, (m) => dur(m[0])],
];

// --- Moteur (commun, voir ./engine.js) ----------------------------------------------------------

const engine = createTranslator(EXACT, PATTERNS);
export const lookup = engine.lookup;

// Traduit une chaîne (espaces internes normalisés) ; renvoie l'original si aucune règle ne s'applique.
// v9.1.0 : textes de la grosse mise à jour (fichier à part, ajouté ici).
Object.assign(EXACT, EXACT_910);
PATTERNS.unshift(...PATTERNS_910);
setTranslator((s) => translate(s));
// v9.1.9 : textes complétés (./en-919.js) ; les motifs passent en tête.
Object.assign(EXACT, EXACT_919);
Object.assign(EXACT, EXACT_920_OCEAN); // v9.2.0 (monde marin) : Royaume englouti
PATTERNS.unshift(...PATTERNS_919);
setEnLookup(lookup);

export function translate(text) {
  return engine.translate(text);
}

// v9.2.0 : nouvelles améliorations (./en-920-upg.js).
Object.assign(EXACT, EXACT_920_UPG);
PATTERNS.unshift(...patterns920Upg(lookup));

// v9.2.1 : malus d'environnement (./en-921.js).
Object.assign(EXACT, EXACT_921);
PATTERNS.unshift(...patterns921(lookup));

// v9.2.2 : sous-onglet Héros › Apparences (./en-922.js).
Object.assign(EXACT, EXACT_922);
PATTERNS.unshift(...patterns922(lookup));

// v9.2.3 : ennemis mutés lisibles (./en-923.js).
Object.assign(EXACT, EXACT_923);
PATTERNS.unshift(...patterns923(lookup));

// v9.2.5 : vitrine d'invocation, « Tout récupérer » qui dit où (./en-925.js).
Object.assign(EXACT, EXACT_925);
PATTERNS.unshift(...patterns925(lookup));
// v9.2.6 : effets de l'interface (./en-926.js).
Object.assign(EXACT, EXACT_926);
PATTERNS.unshift(...patterns926(lookup));
// v9.2.7 : arbre de talents refait (./en-927.js).
Object.assign(EXACT, EXACT_927);
PATTERNS.unshift(...patterns927(lookup));
// v9.2.7 : vitrine animée des fiches (./en-927-vitrine.js).
Object.assign(EXACT, EXACT_927_SHOWCASE);
// v9.2.8 : Défense, Double attaque, fiche de stats (./en-928.js).
Object.assign(EXACT, EXACT_928);
PATTERNS.unshift(...patterns928(lookup));
// v9.2.8 : économie — bannières, boutique, cosmétiques, événements (./en-928-eco.js).
for (const [k, v] of Object.entries(EXACT_928_ECO)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v; // sans écraser l'existant
PATTERNS.unshift(...patterns928Eco(lookup));
// v9.2.9 : boutique en haut, World Boss en vrai combat (./en-929.js) — sans écraser l'existant.
for (const [k, v] of Object.entries(EXACT_929)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns929(lookup));
// v9.2.9 : textes relevés par la passe de stabilité (./en-929-stab.js) — sans écraser l'existant.
import { EXACT_929_STAB, patterns929Stab } from './en-929-stab.js';
for (const [k, v] of Object.entries(EXACT_929_STAB)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns929Stab(lookup));
// v9.3.0 : attaques du Colosse du World Boss (./en-930.js) — sans écraser l'existant.
import { EXACT_930 } from './en-930.js';
for (const [k, v] of Object.entries(EXACT_930)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v9.3.2 / v9.3.3 : Arène, Guilde, Boss commun, affinités, armes, compétences, ressources, équipement (./en-932.js).
import { EXACT_932, patterns932 } from './en-932.js';
for (const [k, v] of Object.entries(EXACT_932)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns932(lookup)); // en dernier : les motifs existants (dates, etc.) gardent la priorité
// v9.3.4 : refonte de l'interface (./en-934.js).
import { EXACT_934, patterns934 } from './en-934.js';
for (const [k, v] of Object.entries(EXACT_934)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns934(lookup));
// v9.7.1 : cadrage, sac de butin, menus allégés (./en-971.js).
import { EXACT_971, patterns971 } from './en-971.js';
for (const [k, v] of Object.entries(EXACT_971)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns971(lookup));
// v10.3 (audit des parties 0 à 7) : Réserve, onglet Arène, dos de carte doré (./en-103-audit.js). Motifs placés en tête :
// « Tri : … » et « … en attente … » existent déjà avec l'ancien mot « coffre ».
import { EXACT_103A, patterns103a } from './en-103-audit.js';
for (const [k, v] of Object.entries(EXACT_103A)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns103a(lookup));
// v10.3 (parties 8 et 9) : Équipement et Forge (./en-103-equip.js) — sans écraser l'existant.
import { EXACT_103_EQUIP, patterns103Equip } from './en-103-equip.js';
for (const [k, v] of Object.entries(EXACT_103_EQUIP)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns103Equip(lookup)); // en tête : ces motifs sont précis et passent avant les règles générales (« Il manque … »)
// v10.3 (partie 10) : le Bastion (./en-103-bastion.js).
import { EXACT_103_BASTION, patterns103Bastion } from './en-103-bastion.js';
for (const [k, v] of Object.entries(EXACT_103_BASTION)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns103Bastion(lookup));
// v10.3.1 : feuille de donjon (./en-1031-dungeons.js).
import { EXACT_1031 as EXACT_1031_DUNGEONS } from './en-1031-dungeons.js';
for (const [k, v] of Object.entries(EXACT_1031_DUNGEONS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.3.1 : finitions — lexique du Bastion, ligne « maintenant » de la Forge (./en-1031-finitions.js).
import { EXACT_1031, patterns1031 } from './en-1031-finitions.js';
for (const [k, v] of Object.entries(EXACT_1031)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns1031(lookup));
// v10.3.1 : Arène jouée sur la carte, fin de la partie 6 (./en-1031-arena.js) — sans écraser l'existant.
import { EXACT_1031 as EXACT_1031_ARENA, patterns1031 as patterns1031Arena } from './en-1031-arena.js';
for (const [k, v] of Object.entries(EXACT_1031_ARENA)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1031Arena(lookup));
// v10.3.1 (partie 7) : coffre de butin dessiné dans la scène (./en-1031-chest.js).
import { EXACT_1031_CHEST, patterns1031Chest } from './en-1031-chest.js';
for (const [k, v] of Object.entries(EXACT_1031_CHEST)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1031Chest());
// v10.4 (partie 3) : étiquettes de type d'effet des compétences (./en-1040-skills.js).
import { EXACT_1040_SKILLS, patterns1040Skills } from './en-1040-skills.js';
for (const [k, v] of Object.entries(EXACT_1040_SKILLS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1040Skills());
// v10.4 (partie 7) : libellés du Sceau en mots du joueur (./en-1040-defauts.js).
import { EXACT_1040_DEFAUTS, patterns1040Defauts } from './en-1040-defauts.js';
for (const [k, v] of Object.entries(EXACT_1040_DEFAUTS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1040Defauts(lookup));
// v10.4 (partie 5) : bulles de rareté du coffre de butin (./en-1040-chest.js).
import { EXACT_1040_CHEST, patterns1040Chest } from './en-1040-chest.js';
for (const [k, v] of Object.entries(EXACT_1040_CHEST)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1040Chest());
// v10.4 (parties 1 et 2) : pages plein écran Personnage et Forge, gain réel des renforts (./en-1040-pages.js).
import { EXACT_1040_PAGES, patterns1040Pages } from './en-1040-pages.js';
for (const [k, v] of Object.entries(EXACT_1040_PAGES)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns1040Pages(lookup));
// v10.4 (partie 4) : liste en bannières et page du donjon (./en-1040-dungeons.js).
import { EXACT_1040_DUNGEONS, patterns1040Dungeons } from './en-1040-dungeons.js';
for (const [k, v] of Object.entries(EXACT_1040_DUNGEONS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1040Dungeons(lookup));
// v10.4 (partie 6) : le Bastion en page, démarrage, tour, « Pendant ton absence » (./en-1040-bastion.js).
import { EXACT_1040_BASTION, patterns1040Bastion } from './en-1040-bastion.js';
for (const [k, v] of Object.entries(EXACT_1040_BASTION)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1040Bastion(lookup)); // en tête : « Nain guerrier, forgeron : +25 % » avant les motifs plus larges
// v10.8 : raretés, Âges du Bastion, paliers de recherche (./en-108.js).
import { EXACT_108, patterns108 } from './en-108.js';
for (const [k, v] of Object.entries(EXACT_108)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns108(lookup));
// v10.13 (lot 5) : Héros › Talents et Renaissance sur PC (./en-1013-talents.js).
import { EXACT_1013_TALENTS, patterns1013Talents } from './en-1013-talents.js';
for (const [k, v] of Object.entries(EXACT_1013_TALENTS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1013Talents(lookup));
// v10.13 (lot 8) : écran de combat (./en-1013-hud.js).
import { EXACT_1013_HUD, OVERRIDE_1013_HUD, patterns1013Hud } from './en-1013-hud.js';
Object.assign(EXACT, OVERRIDE_1013_HUD);
for (const [k, v] of Object.entries(EXACT_1013_HUD)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1013Hud());
// v10.13 (lot 3) : Héros › Équipement et fiche d'objet sur PC, « Objet dépassé » (./en-1013-equip.js).
import { EXACT_1013_EQUIP, patterns1013Equip } from './en-1013-equip.js';
for (const [k, v] of Object.entries(EXACT_1013_EQUIP)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1013Equip());
// v10.14.1 (lot 4) : Fêtes du mois (./en-1014.js).
import { EXACT_1014, patterns1014 } from './en-1014.js';
for (const [k, v] of Object.entries(EXACT_1014)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1014(lookup));
// v10.14.2 : nouveaux textes téléphone (./en-1014-2.js).
import { EXACT_1014_2, patterns1014_2 } from './en-1014-2.js';
for (const [k, v] of Object.entries(EXACT_1014_2)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1014_2());
// v10.15.1 : les 8 Géants (./en-1015.js).
import { EXACT_1015 } from './en-1015.js';
for (const [k, v] of Object.entries(EXACT_1015)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.16 : combat de boss — « Garde brisée ! », compteur de combo (./en-1016.js).
import { EXACT_1016, patterns1016 } from './en-1016.js';
for (const [k, v] of Object.entries(EXACT_1016)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1016());
// v10.16 (partie B) : Menus et ergonomie — onglet Plus, Objectifs, grands nombres, boutons grisés, Classement et Guilde sans compte (./en-1016-menus.js).
import { EXACT_1016_MENUS, patterns1016Menus } from './en-1016-menus.js';
for (const [k, v] of Object.entries(EXACT_1016_MENUS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1016Menus());
// v10.16 : compétences des 7 Titans du jour (./en-1016-titans.js).
import { EXACT_1016_TITANS } from './en-1016-titans.js';
for (const [k, v] of Object.entries(EXACT_1016_TITANS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.17 (B) : touches d'attaque — « ✓ en attente » (./en-1017.js).
import { EXACT_1017 } from './en-1017.js';
for (const [k, v] of Object.entries(EXACT_1017)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.17 (C, D, E) : tout le jeu propre et homogène — points de compétence, fragments, Boutique, Bastion (./en-1017-ui.js).
import { EXACT_1017_UI, patterns1017Ui } from './en-1017-ui.js';
for (const [k, v] of Object.entries(EXACT_1017_UI)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1017Ui());
// v10.18 (partie 4) : barre du boss sur téléphone (./en-1018-boss.js).
import { EXACT_1018_BOSS, patterns1018Boss } from './en-1018-boss.js';
for (const [k, v] of Object.entries(EXACT_1018_BOSS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1018Boss());
// v10.18 (parties 2 et 3) : écran de combat et fenêtres sur téléphone (./en-1018.js).
import { EXACT_1018, patterns1018 } from './en-1018.js';
for (const [k, v] of Object.entries(EXACT_1018)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1018(lookup));
// v10.19 (partie 1) : ouvriers du Bastion — niveaux, bonus en clair, départ signalé (./en-1019-bastion.js).
import { EXACT_1019_BASTION, patterns1019Bastion } from './en-1019-bastion.js';
for (const [k, v] of Object.entries(EXACT_1019_BASTION)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1019Bastion(lookup));
// v10.19 (partie 4) : Second souffle et prévision du prochain boss (./en-1019-survie.js).
import { EXACT_1019_SURVIE, patterns1019Survie } from './en-1019-survie.js';
for (const [k, v] of Object.entries(EXACT_1019_SURVIE)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1019Survie());
// v10.19 (partie 6) : début de partie, bulles des menus ouverts un par un (./en-1019-debut.js).
import { EXACT_1019_DEBUT } from './en-1019-debut.js';
for (const [k, v] of Object.entries(EXACT_1019_DEBUT)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.19 (parties 2, 3 et 7) : Équipement sur téléphone (./en-1019-ui.js).
import { EXACT_1019_UI, patterns1019Ui } from './en-1019-ui.js';
for (const [k, v] of Object.entries(EXACT_1019_UI)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1019Ui(lookup));
// v10.20 (parties 1 à 3) : PC — Équipement et Améliorations en grande page (./en-1020.js). Ajoutés à la fin : les motifs existants restent prioritaires.
import { EXACT_1020, patterns1020 } from './en-1020.js';
for (const [k, v] of Object.entries(EXACT_1020)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns1020(lookup));
// v10.20 (parties 4 et 5) : Forge et Compagnons sur PC (./en-1020-pc.js).
import { EXACT_1020_PC } from './en-1020-pc.js';
for (const [k, v] of Object.entries(EXACT_1020_PC)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.20 (partie 6) : téléphone, sections repliables des Objectifs (./en-1020-tel.js).
import { EXACT_1020_TEL } from './en-1020-tel.js';
for (const [k, v] of Object.entries(EXACT_1020_TEL)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.22 (3.3, 3.4) : world boss et personnages du Festival des Aurores (./en-1022-boss.js).
import { EXACT_1022_BOSS } from './en-1022-boss.js';
for (const [k, v] of Object.entries(EXACT_1022_BOSS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.22 : Festival des Aurores (./en-1022-fete.js).
import { EXACT_1022_FETE, patterns1022Fete } from './en-1022-fete.js';
for (const [k, v] of Object.entries(EXACT_1022_FETE)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns1022Fete(lookup));
// v10.22 (3.5) : modes du Festival des Aurores — Brèche, Pêche, Histoire, Missions (./en-1022-modes.js). Ajoutés à la fin : les motifs existants restent prioritaires.
import { EXACT_1022_MODES, patterns1022Modes } from './en-1022-modes.js';
for (const [k, v] of Object.entries(EXACT_1022_MODES)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns1022Modes());
// v10.23 lot C-4 : personnages du mois et révélation d'invocation (./en-1023-units.js).
import { EXACT_1023_UNITS } from './en-1023-units.js';
for (const [k, v] of Object.entries(EXACT_1023_UNITS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.23 lot E : écran Événements, page du grand événement, aide « ? » de la fête (./en-1023-events.js).
import { EXACT_1023_EVENTS, patterns1023Events } from './en-1023-events.js';
for (const [k, v] of Object.entries(EXACT_1023_EVENTS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns1023Events());
// v10.23 lot C-5 : missions en 5 onglets (./en-1023-missions.js).
import { EXACT_1023_MISSIONS, patterns1023Missions } from './en-1023-missions.js';
for (const [k, v] of Object.entries(EXACT_1023_MISSIONS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns1023Missions());
// v10.24 (§ 1) : World Boss du mois : Narvalorn, Ignarok, Sylvamante, Nyxapode (./en-1024-boss.js).
import { EXACT_1024_BOSS } from './en-1024-boss.js';
for (const [k, v] of Object.entries(EXACT_1024_BOSS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.24 lot 4bis : quêtes d'histoire, missions des nouveaux boss, écran Récompenses (./en-1024-quests.js).
import { EXACT_1024_QUESTS, patterns1024Quests } from './en-1024-quests.js';
for (const [k, v] of Object.entries(EXACT_1024_QUESTS)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns1024Quests());
// v10.28.0 : Tour, carte « héros gratuit au max », Expédition continue (./en-1028.js).
import { EXACT_1028, patterns1028 } from './en-1028.js';
for (const [k, v] of Object.entries(EXACT_1028)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.push(...patterns1028());
// v10.31 (point F) : phrases restées en français et grands nombres (./en-1031.js) ; motifs en tête de liste.
import { EXACT_1031F, patterns1031F } from './en-1031.js';
for (const [k, v] of Object.entries(EXACT_1031F)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1031F(lookup));
// v10.31.0 : ligne « rareté · titre » (Carnet du jour) : « rare · Tueur de boss » → « rare · Boss Slayer ».
PATTERNS.unshift([/^(commun|rare|épique|légendaire) · ([^·]+)$/, (m) => { const r = lookup(m[1]); const x = lookup(m[2]); return x ? `${r ?? m[1]} · ${x}` : null; }]);
// v10.32 (G) : XP d'ouvrier et étiquette « équipe / expédition » (./en-1032-g.js) ; motifs en tête de liste.
import { EXACT_1032G, patterns1032G } from './en-1032-g.js';
for (const [k, v] of Object.entries(EXACT_1032G)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1032G(lookup));
// v10.33 (AC) : carte 1/3 du tutoriel, coffre de butin en attente (./en-1033-ac.js).
import { EXACT_1033AC } from './en-1033-ac.js';
for (const [k, v] of Object.entries(EXACT_1033AC)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.33 (A.3, A.4) : badge de bonus, ligne rouge de baisse de stat, boutons de la partie neuve (./en-1033-a34.js).
import { EXACT_1033A34, patterns1033A34 } from './en-1033-a34.js';
for (const [k, v] of Object.entries(EXACT_1033A34)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1033A34());
// v10.34.0 : vraie Survie (./en-1034.js).
import { EXACT_1034, patterns1034 } from './en-1034.js';
for (const [k, v] of Object.entries(EXACT_1034)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1034());
// v10.41 (test d'un débutant) : Talents (le Cœur d'abord), Abonnements, Familiers, Collections, Expéditions (./en-1041.js).
import { EXACT_1041, patterns1041 } from './en-1041.js';
for (const [k, v] of Object.entries(EXACT_1041)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
{ const p = patterns1041(lookup); PATTERNS.unshift(...p.slice(0, 2)); PATTERNS.push(...p.slice(2)); } // « Collections : … » en dernier (après « Collections : palier … »)

// v10.42 (B-6) : verdict d'équipement unique (./en-1042-coherence.js).
import { EXACT_1042_COH } from './en-1042-coherence.js';
for (const [k, v] of Object.entries(EXACT_1042_COH)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.42 (lisibilité) : toasts de récompenses et conseil de boss (./en-1042.js).
import { EXACT_1042, patterns1042 } from './en-1042.js';
for (const [k, v] of Object.entries(EXACT_1042)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1042());
// v10.42 (audit lisibilité) : fiche d'objet à mi-hauteur (./en-1042-audit.js).
import { EXACT_1042_AUDIT } from './en-1042-audit.js';
for (const [k, v] of Object.entries(EXACT_1042_AUDIT)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.43 (audit mobile et performance) : fiche d'objet qui tranche, bouton « + » des équipes (./en-1043.js).
import { EXACT_1043 } from './en-1043.js';
for (const [k, v] of Object.entries(EXACT_1043)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.44 (menus instantanés) : qualité automatique de la scène (./en-1044.js).
import { EXACT_1044 } from './en-1044.js';
for (const [k, v] of Object.entries(EXACT_1044)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
// v10.45 (audit v10.43, plaisir de jeu) : conseil chiffré du boss, … (./en-1045.js).
import { EXACT_1045, patterns1045 } from './en-1045.js';
for (const [k, v] of Object.entries(EXACT_1045)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1045(tr));
// v10.46 (audit v10.45) : souffle avant le boss, conseil du boss (./en-1046.js).
import { EXACT_1046, patterns1046 } from './en-1046.js';
for (const [k, v] of Object.entries(EXACT_1046)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1046());
// v10.47 (refonte de l'écran de combat) : emplacements libres de la barre de sorts (./en-1047.js).
import { EXACT_1047, patterns1047 } from './en-1047.js';
for (const [k, v] of Object.entries(EXACT_1047)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1047());
// v10.48 (audit v10.47) : affiche du Festival des Aurores, Tourne ton téléphone, sauvegarde illisible, paliers… (./en-1048.js).
import { EXACT_1048, patterns1048 } from './en-1048.js';
for (const [k, v] of Object.entries(EXACT_1048)) if (!Object.hasOwn(EXACT, k)) EXACT[k] = v;
PATTERNS.unshift(...patterns1048());

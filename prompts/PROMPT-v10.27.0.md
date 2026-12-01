# PROMPT v10.27.0 : événement jouable pour de vrai, Bram et Hivria comme les autres, ergonomie

Tu travailles sur le jeu (repo idleproject), version actuelle 10.26.1. Objectif de la 10.27.0 : corriger tout ce que le joueur a relevé en jouant la 10.26.1, et ce que le test complet a trouvé. Les images sont dans `v10.27.0-images/`, et le bilan dans `BILAN-v10.26.1.md`.

## Règles
- **PC et téléphone sont séparés.** Une correction PC ne touche pas le téléphone, et inversement, sauf pour les dessins (Bram et Hivria doivent être identiques partout).
- Pas de faux dessin : ce qui manque reste une silhouette ou une case « Dessin à faire ».
- Tout en français, lisible, rien de coupé ni d'écrasé.
- Vérifier chaque écran avec de vraies captures sur PC (1920 et 2560) et téléphone (390×844), avec une partie où Bram et Hivria sont dans l'équipe.
- Monter la version à 10.27.0, ajouter les tests et mettre à jour le changelog.

## Partie A : correctifs déjà testés (à appliquer tels quels)
Fichier `v10.27.0-images/correctifs-testes.diff`, avec les images binaires et `tests/v1027.test.js`. 1246 tests sur 1246 passent.

1. **Bram trop petit en combat** (image 02). Son sprite et ses animations passent à l'échelle `0.9643` au lieu de `0.8214`, soit 54 px de haut comme l'Archange. Fichiers : `src/render/art.js` (`ally_bram`, `_w1`, `_w2`), `art-anim-allies.js` et `art-anim-allies-extra.js` (toutes les images `ally_bram_*`).
2. **Image de présentation** (image 01). `assets/hd/px/awake/ally_bram.webp` et `ally_hivria.webp` sont recadrées : le personnage remplit le cadre de 645×855 avec une marge de 33 px, comme les autres. À faire en plus : ajouter le liseré doré lumineux des autres illustrations éveillées.
3. **Fond de la bannière d'invocation coupé sur PC** (image 03). Nouveau fichier `assets/hd/px/banner/ally_hivria_wide.webp` (1920×384, décor prolongé). Il est déclaré dans `event-units.js` (`bannerWide`), et `summon.js` l'utilise sur PC seulement (`mBannerBody(state, pool, desk)` et le bandeau PC). Le téléphone garde l'image d'origine. **Règle pour les prochains héros : fournir aussi une bannière large.**
4. **« Invoquer › » ne menait pas à l'Invocation** (image 04). Dans `ui.js`, `case 'open-tab'` ferme d'abord l'écran de l'événement (`.ev1023`) et le hub de la fête (`closeFestHub`). Avant, l'Invocation s'ouvrait derrière.
5. **Narvalorn ne faisait que le coup de queue.** Dans `grand-bosses.js`, les 3 attaques des World Boss du mois tournent dès le début (`from = 0`) : queue › corne › queue › évent. Avant, la corne ne venait qu'à 66 % de vie et l'évent qu'à 33 %.
6. **Améliorations trop chères** (image 09). Dans `economy.js` (`upgradeCost`), le prix minimum (60 ennemis de l'étape) suit maintenant l'étape de **la partie en cours** (`maxStage`) et non plus le record de tous les temps. Après une Renaissance, tout coûtait le prix de l'étape record : rien n'était achetable.

## Partie B : l'Expédition doit être un vrai combat sur une vraie carte (image 05)
Aujourd'hui, « Combattre » calcule la victoire d'un coup : l'étape suivante s'allume sans aucun combat à l'écran.
1. « Combattre » lance un **vrai combat** de 30 s dans la scène, comme le World Boss : décor de la région (Avant-poste gelé, Forêt de sapins, Sanctuaire de glace), l'équipe du joueur à gauche, le gardien de l'étape à droite.
   - Gardiens des étapes : des monstres de glace existants (loups de givre, gluants de glace, golems…).
   - Étapes 10, 20 et 30 : un mini-boss plus grand.
   - Barre de vie du gardien, compte à rebours, puis Victoire ou Défaite avec les étoiles gagnées.
2. Pendant le combat, la carte se met en retrait. À la victoire, le héros avance d'un nœud sur la carte (petite animation de marche), puis le nœud se coche.
3. Ajouter « Combat rapide » (le calcul instantané actuel) **seulement** pour les étapes déjà gagnées à 3 étoiles.
4. La carte doit montrer **les 3 régions en entier**. Aujourd'hui, le Sanctuaire de glace est caché derrière l'encart « Étape 2 ». Mettre l'encart à droite, sous Hivria, ou réduire la hauteur des bandes.
5. Sur la page Événement, la tuile « Expédition » montre une carte en parchemin vide : la remplacer par un aperçu des 3 régions avec le chemin.

## Partie C : Narvalorn, des attaques qui collent à une baleine (image 06)
1. **Coup de queue** : la queue s'abat, puis une **vague** part du point d'impact et déferle sur l'équipe, de droite à gauche. Elle touche l'équipe à son arrivée, avec écume et éclaboussures.
2. **Corne de cristal** : plus de rocher. Narvalorn charge vers l'avant, corne pointée, puis recule. Au contact : éclats de cristal et tremblement. Aujourd'hui, l'animation « throw » lance le projectile `wb_boulder`, qui est le rocher du Colosse. Ajouter un réglage par boss (par exemple `art.throwAs: 'charge'`) dans `world-boss-scene.js` (`attackStep`).
3. **Jet d'évent gelé** : un jet vertical sort de l'évent, puis une pluie de glaçons tombe du haut de l'écran sur toute l'équipe.
4. Phases : « La banquise se brise » (66 %) fait des fissures au sol, et « Plongée » (33 %) existe déjà.
5. Ajouter 2 attaques de plus pour varier le combat :
   - **Chant des profondeurs** : l'équipe ralentit pendant 3 s, avec des ondes bleues ;
   - **Iceberg** : l'iceberg sur son dos lâche un bloc de glace qui écrase le héros de devant.
6. Même travail pour Ignarok, Sylvamante et Nyxapode : chaque attaque doit avoir **son** effet visuel, jamais le rocher générique.

## Partie D : Défis de l'événement (image 08)
Aujourd'hui c'est une petite fenêtre au texte écrasé, avec des codes comme « gardien niv. 6-18 ×2 » et aucun bouton pour jouer.
1. En faire une **page** dans le hub de la fête, avec une carte par défi :
   - une petite illustration ;
   - le nom en gros ;
   - la règle en une phrase (« Seulement des Mages dans l'équipe ») ;
   - des icônes pour les modificateurs (Canon de verre, Peau de pierre, Rage…) avec une bulle d'explication ;
   - la récompense ;
   - un bouton doré **Combattre**.
2. Si l'équipe ne respecte pas la règle, afficher un bouton **« Préparer l'équipe »** qui ouvre Compagnons avec le filtre déjà posé (par exemple Mages), au lieu du simple texte rouge.
3. Remplacer « gardien niv. 6-18 ×2 » par « Gardien : X PV · tu fais Y en 30 s », avec la jauge verte ou rouge de l'Expédition.
4. Défis pas encore ouverts : carte grisée « Ouvre le jour 4 » avec un cadenas.
5. Le combat d'un défi est un vrai combat à l'écran, comme pour l'Expédition (partie B).

## Partie E : des images différentes (image 07)
La baleine de la bannière « La Nuit du Grand Gel » est la même que celle de la tuile World Boss.
- **Bannière** : paysage du Grand Gel (aurores, banquise, village), avec Bram et Hivria posés par le code ; Narvalorn au loin seulement, ou absent.
- **Tuile World Boss** : Narvalorn en gros plan, en train d'attaquer.

## Partie F : niveau des compagnons (image 10)
Tous les compagnons affichent « Niv. 20/20 » : c'est le **niveau d'équipe**, partagé et plafonné à 20 (`COMPANION_RULES.maxLevel`). Chaque nouveau héros arrive donc directement au maximum. C'est voulu depuis la 9.5, mais le joueur le vit comme un bug.
- À faire au minimum : écrire clairement « Niveau d'équipe 20/20 (max) : tous tes compagnons sont à ce niveau » dans Compagnons et sur la fiche, avec une info-bulle. Montrer ce qui reste à faire pour progresser : étoiles (copies), éveil, compétences.
- Option à valider par le joueur avant de la coder : monter le plafond à 40, avec des paliers payés en or et en éclats.

## Partie G : vérifier les mises à jour
« Vérifier » affichait « À jour · 10.26.0 » alors que la 10.26.1 venait de sortir : la version Windows n'était sans doute pas encore construite.
- Afficher la dernière version publiée vue sur GitHub, l'heure de la vérification et l'erreur s'il y en a une.
- Si un tag plus récent existe sans installateur : « 10.26.1 en préparation, réessaie dans quelques minutes ».
- Le bouton doit montrer qu'il travaille (« Vérification… ») puis afficher un message, même quand tout est à jour.

## Partie H : finitions trouvées au tour complet (image 11)
- **PC Carte** : le sélecteur de monde, en bas, est coupé.
- **PC Apparences** : la vitrine est coupée, et la moitié droite est vide. Mettre la vitrine à droite, en grand.
- **PC Compagnons** : la fiche de Bram affiche « Vie (Arène) 0 ». Corriger la valeur.
- **Téléphone Classement et Guilde** : le texte des récompenses passe sous « Créer mon compte ». Ajouter de l'espace en bas ou rendre la zone défilable au-dessus du bouton (CSS téléphone seulement).
- **Bastion PC** : le message « Ton Bastion se met au travail » cache la liste des compagnons libres.

## Vérification attendue
- Captures avant / après de chaque point, aux tailles ci-dessus.
- Une capture d'un combat d'Expédition et d'un combat de Défi en cours.
- Une capture de chaque attaque de Narvalorn (vague, charge, évent).
- Bram et Hivria à la même taille que les autres en combat, et identiques partout : combat, portrait, éveil, bannière, révélation.
- Tous les tests passent.

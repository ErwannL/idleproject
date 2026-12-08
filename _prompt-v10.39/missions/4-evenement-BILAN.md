# Grand événement (v10.38.0) : bilan du test

Test fait le 7 décembre 2026 sur la version 10.38.0 (commit `83171d4f`), pendant « La Nuit du Grand Gel » (jour 8/14).
Le jeu a été lancé pour de vrai dans un navigateur, sur PC (1920 × 1080 et 1280 × 800) et sur téléphone (390 × 844 et 347 × 768).
Trois comptes ont été utilisés : un compte de fin de jeu (la sauvegarde de test `endgame.json`), un compte de 7 jours et un compte de 30 jours avec une renaissance.

Tous les modes ont été joués : Expédition (carte, course, coffres d'étoiles, reliques, effets), World Boss du mois, Survie, Brèche, Défis, Missions (6 onglets), Boutique, Invocation limitée avec ses jalons, page Événement, calendrier et récompenses.

## En bref

- **4 bugs graves corrigés.** Des récompenses étaient invisibles. Sur téléphone, la moitié des onglets était inaccessible. Le World Boss « de 14 jours » mourait en un seul essai. L'Expédition se finissait en 3 minutes dès le premier jour.
- **4 défauts plus petits corrigés** : la course de l'Expédition rejouait les étapes déjà faites, la Boutique n'expliquait pas « Épuisé », les reliques affichaient « Dessin à faire » et le texte du gardien de la Brèche était peu clair.
- **15 propositions d'amélioration** non faites, regroupées dans [PROMPT.md](PROMPT.md).
- Aucune erreur dans la console pendant tout le test.

## Ce qui marche bien

- **Le combat du World Boss est très beau** : les phases, les dégâts par membre, les paliers 25/50/75/100 %. C'est le moment le plus spectaculaire de l'événement.
- **La Survie est vraiment amusante** pour un compte normal. Le compte de 7 jours est arrivé à la vague 49, avec des choix de bonus qui changent la partie.
- Les quêtes d'histoire, la progression de Bram (héros gratuit), les 6 onglets de missions, la boutique, les jalons d'invocation et le calendrier fonctionnent.
- La carte de l'Expédition, avec ses 3 régions dessinées, donne envie d'avancer.

## Bugs corrigés

### 🔴 1. Les tickets et le fragment Légendaire étaient invisibles dans les fenêtres de récompense

La fenêtre « coffre » ne connaissait pas les tickets ni le fragment Légendaire. Un achat de ticket en boutique ouvrait donc une fenêtre vide. Les coffres de 20 et 30 étoiles, les paliers du World Boss, les étages 5 et 10 de la Brèche, les missions et les récompenses cachaient aussi ces gains.
**Correction** : ces récompenses ont maintenant un nom et une icône (`src/ui/common.js`). Capture : `apres-achat-ticket-visible.png`.

### 🔴 2. Sur téléphone, Survie, Missions et Boutique étaient inaccessibles

La 2ᵉ rangée d'onglets du hub passait sous la barre du bas du jeu. Le bouton « Partir en expédition » était lui aussi caché tant qu'on ne faisait pas défiler.
**Correction** : le hub s'arrête au-dessus de la barre du bas (`src/ui/evenement-correctifs.css`, chargée avant `v1038-cadres.css`). Captures : `avant-telephone-onglets-caches.png` et `apres-telephone-onglets-visibles.png`.

### 🔴 3. Le World Boss du mois mourait en un seul essai

La barre commune aux 14 jours était plafonnée à environ 2,5 × 10²¹ PV. Un compte de fin de jeu frappe à 10¹⁰⁵, donc il la vidait d'un coup.
Ensuite, plus rien n'était cohérent :
- la fin du combat affichait « Plus de tentative aujourd'hui » et « Dégâts du jour 0 » ;
- l'onglet du hub affichait « Titan verrouillé / Libère l'étape 10 » ;
- la page affichait « 0/3 essais ».

**Correction** :
- le plafond passe de 10¹² à 10²⁸⁰ (`event-boss.js`, `grand-bosses.js`). Un essai du même compte retire maintenant environ 2 % de la barre ;
- la fin du combat a son propre écran : meilleur essai, dégâts du jour, part de la barre du mois qui reste, gain et ce qu'il faut faire ensuite ;
- l'onglet affiche « ✓ Narvalorn est vaincu ce mois-ci » avec les paliers du mois, et la page affiche « Vaincu ✓ ».

Captures : `avant-world-boss-tue-en-un-essai.png` et `apres-world-boss-barre-du-mois.png`.

### 🔴 4. L'Expédition était trop facile, ou trop dure, selon le compte

Les PV du gardien étaient « le plus petit » de deux calculs, et le premier, basé sur le niveau du record, était presque toujours minuscule.
- Compte de 7 jours : le gardien demandait 1,2 M contre une force de 3,4 B. Les 30 étapes ont été faites en 3 min 30, toutes à 3 étoiles, dès le 1er jour.
- Compte de 30 jours après une renaissance : c'était l'inverse, il bloquait à l'étape 16.
- Les Défis avaient le même problème : « vaincu en moins d'une seconde ».

**Correction** : le gardien suit maintenant la force du joueur au début de l'événement. L'étape 1 vaut 0,285 × cette force, l'étape 21 vaut 0,985 × et l'étape 30 vaut 1,3 ×. Le réglage est dans `src/data/fest.js` (`guardianV2`) et les Défis utilisent la même base.
Résultat sur le compte de 7 jours : les étapes 1 à 21 passent le 1er jour, avec de moins en moins d'étoiles. L'étape 22 demande 3,5 B contre 3,4 B, il manque 2 %. Il faut donc progresser pendant les 14 jours pour finir, ce qui est le but d'un événement. Capture : `apres-expedition-compte-7-jours.png`.

### 🟠 5. La course de l'Expédition rejouait les étapes déjà franchies

« Partir en expédition » repartait de la première étape sans 3 étoiles. Avec la nouvelle difficulté, cela voulait dire rejouer 20 étapes avant d'arriver à la nouvelle.
**Correction** : la course part de la prochaine étape jamais franchie. Rejouer une étape pour les étoiles reste possible depuis la carte (bouton « Rejouer »).

### 🟠 6. Les petits défauts

- **Boutique** : le fragment Légendaire affichait « Épuisé » sans explication. Il affiche maintenant « Déjà obtenu ce mois-ci (1 par mois : étape 30 de l'Expédition ou boutique) ».
- **Reliques** : certaines montraient « Dessin à faire ». Elles reprennent maintenant le dessin de la relique d'une autre saison.
- **Brèche** : « Gardien du palier 1 : niv. 10-9 ×2 » devient « … aussi fort que l'étape 10-9 ×2 ».
- Tous les nouveaux textes sont traduits en anglais et en coréen.

## Remarques non corrigées (dans le prompt)

**Cohérence de l'événement**
- Le hub a un onglet Brèche, mais la page Événement n'a pas de tuile Brèche. À l'inverse, les Défis ont une tuile sur la page mais pas d'onglet dans le hub.
- Les pastilles rouges ne sont pas les mêmes entre le hub et la page (Survie : 3 sur le hub, 0 sur la page).
- Pendant le combat du World Boss, la barre en haut montre la tentative (17 %) alors que la fin du combat parle de la barre du mois (98 %). C'est déroutant.
- Les récompenses en or fixes (20 K, 50 K) ne valent rien en fin de jeu. Elles devraient suivre le niveau du joueur.

**Ergonomie**
- Défis : « Préparer l'équipe » pour « Mages seulement » ne compose pas l'équipe et ne ramène pas aux Défis.
- Sur PC, la fenêtre des reliques et la fenêtre des récompenses sont trop étroites : le texte passe à la ligne à chaque mot.
- La Survie laisse un grand vide sur PC, et ses boutons « Récupérer » n'ont pas tous la même taille.
- Les cartes de la bannière limitée coupent les noms (« aladin d'azur », « Ultime débloq »).
- Le récapitulatif de la course d'Expédition défile sans aucun signe qu'il y a de la suite.
- En ouvrant Compagnons depuis les Défis, une petite vue noire apparaît.
- Sur téléphone, la barre d'onglets du hub n'affiche que 3 onglets par rangée. Elle prend 2 rangées, soit 100 px de l'écran.

**Plaisir de jeu (service sur la durée)**
- La Brèche est moins soignée que le reste : ses gardiens fantômes ne collent pas au thème du mois.
- La sauvegarde de test `endgame.json` a une force (10¹⁰⁵) bien au-dessus de son record. Avec elle, tous les modes paraissent trivials, ce qui fausse les tests automatiques de difficulté.
- Il manque un rendez-vous quotidien clair : un résumé « aujourd'hui : 3 essais de boss, 1 Survie, 2 missions » à l'ouverture du hub ferait revenir chaque jour.
- Il manque un classement ou une comparaison pour le World Boss (même entre ses propres essais), alors que le combat est le moment fort.

## Tests

- Suite complète lancée (1 518 tests). 7 échecs au premier passage, tous traités :
  - 4 venaient des corrections (2 traductions mal formées, 1 nom de boss non traduit en coréen, 1 test qui supposait l'ancienne difficulté) : corrigés ;
  - 2 vérifiaient l'ordre des feuilles de style : la nouvelle feuille est maintenant placée avant `v1038-cadres.css` ;
  - 1 test de capture a expiré parce que la machine était chargée : il passe seul.
  Les fichiers concernés ont été relancés et passent tous.
- Fichiers de test adaptés à la nouvelle difficulté : `tests/v1023-expedition.test.js` et `tests/v1014-fest.test.js`. Le héros doit maintenant progresser pour finir les 30 étapes.
- Fichier de textes à traduire mis à jour : `tests/helpers/fest-texts.js`.

## Fichiers livrés

- `BILAN.md` : ce bilan.
- `correctifs-grand-evenement.diff` : toutes les corrections, à appliquer sur `main` (83171d4f) avec `git apply`.
- `PROMPT.md` : le prompt pour Claude, avec le nombre d'agents et le modèle de chacun.
- `captures/` : les captures avant/après.

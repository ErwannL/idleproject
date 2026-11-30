# PROMPT v10.25.0 : cadrages, lisibilité et ergonomie (suite du test complet v10.24.4)

Tu travailles sur le jeu (repo idleproject), version actuelle 10.24.4. Objectif de la 10.25.0 : corriger tous les cadrages, les écrans vides et les choses peu lisibles trouvés en testant chaque onglet sur PC (2250×1360, 1920×1080, 1366×768) et sur téléphone (390×844).

## Règles à respecter
- **PC et téléphone sont séparés.** Une correction PC ne doit pas changer le téléphone, et inversement. Les fichiers CSS PC utilisent `#app:not(.m-phone)`, les fichiers téléphone `#app.m-phone` (voir `tests/pc-guard.test.js`).
- Pas de faux dessin : une illustration manquante reste une silhouette ou une case « Dessin à faire ».
- Tout le texte en français, lisible (12 px minimum sur PC), aucun texte coupé ni écrasé.
- Vérifie chaque écran avec de vraies captures aux 4 tailles, avec une partie de fin de jeu (20 compagnons, sac rempli).
- Monte la version à 10.25.0 et ajoute les tests.

## Partie A : appliquer les correctifs déjà testés
Images : `v10.25.0-images/01` à `04`. Le diff complet est dans `v10.25.0-images/correctifs-testes.diff` (1216 tests sur 1216 passent).

1. **Vignette qui fait sortir les persos** (image 01). Dans `src/ui/page.js`, `copyFrame()` découpait la scène à 40 % fixe. Quand une page s'ouvre, la scène passe de 768 à 320 px logiques, donc le héros sortait du cadre. Remplacer par :
   ```js
   const hf = r?.heroScreenX && r?.width && r?.scale ? r.heroScreenX / (r.width * r.scale) : 0.4;
   const sx = Math.max(0, Math.min(W - sw, W * hf - sw * 0.45));
   ```
   En plus : ne pas changer la largeur logique de la scène quand une page s'ouvre ou se ferme (ou figer `heroScreenX` pendant l'ouverture), pour supprimer la glissade d'environ 1 s à la fermeture.
2. **Bastion : retour depuis Recherches** (image 04). Dans `src/ui/panels/camp.js`, une fonction `deskModes(view, canFill)` construit les onglets **Constructions / Recherches / Ouvriers**. Elle est utilisée par `renderBastionDesk` et par `researchDesk`. Le petit bouton « ‹ Carte du Bastion » est remplacé par ces onglets, et le titre de la page devient « Bastion ». Le libellé « Carte » devient « Constructions » (PC seulement).
3. **Compagnons : 3e rangée écrasée** (image 02). Nouveau fichier `src/ui/pc1025.css`, chargé en dernier dans `index.html`. Au-delà de 14 cartes (`:has(> :nth-child(15 of .dc-card))`), la grille passe en rangées automatiques, les cartes font 150 px et la grille défile.
4. **Sac : badges qui débordent** (image 03). Dans `pc1025.css`, le badge `.m-gain` passe sous la case, en pleine largeur. L'espace entre rangées passe à 26 px, et la flèche `.m-up` est masquée quand la case a un badge.
5. **Événement PC : pas de « Enchaîner »**. Dans `src/ui/panels/event.js`, l'ancienne page `grand()` n'a plus que « Combattre » (doré).

## Partie B : Événement (image 05)
1. L'utilisateur voyait sur PC l'ancienne page « Expédition des Anciens » avec « Enchaîner ». Il faut que **toutes les entrées** (onglet Aventure → Événement, icône Fête, bannière) ouvrent la nouvelle page du grand événement (`event-page.js`), et que l'ancienne page `grand()` ne soit plus jamais affichée sur PC (la rediriger vers la nouvelle page). Retirer aussi « Enchaîner » de `fest-hub.js` et `aurora-hub.js` **sur PC**.
2. Ajouter au démarrage de l'appli PC (`desktop/main.cjs`) un message clair quand une nouvelle version existe (« Mise à jour disponible : 10.25.0 — Installer »), pour éviter de rester sur une vieille version.
3. Page PC : le tiers bas est vide. Agrandir les 6 tuiles (Expédition, World Boss, Survie, Défis, Missions, Boutique) pour remplir la hauteur, ou ajouter dessous le **calendrier des 4 semaines** (1 world boss par semaine, avec la semaine en cours en surbrillance).
4. Le ✕ en haut à droite doit **fermer**. Ajouter à gauche un bouton « ‹ Événements » pour revenir à la liste.

## Partie C : PC, écrans vides ou coupés
Images `06` à `09`.
1. **Améliorations** : moitié basse vide. Afficher la liste des améliorations sur 2 colonnes pour remplir la hauteur.
2. **Forge** : moitié basse vide. Agrandir la grille des objets à recycler pour qu'elle prenne la hauteur.
3. **Classement** et **Guilde** : presque vides. Ajouter un aperçu illustré, par exemple un podium exemple avec 3 places en silhouette et « Dessin à faire » si besoin, et les récompenses de rang. Garder « Créer mon compte » en bas.
4. **Équipement** : le vide au milieu de la colonne Détails est à remplir avec les bonus de l'objet et la comparaison avec l'objet porté. Les 3 boutons du bas (« Équipement rapide », « Ensembles », « Toute l'équipe ») doivent tenir sur une ligne.
5. **Boutique** : s'ouvre en vraie page comme Héros, pas en panneau latéral. Aligner les prix en bas de chaque carte.
6. **Plus** : Collections, Boss, Apparences, Classement, Guilde et Statistiques s'ouvrent en vraie page comme Objectifs (image 08).
7. **Donjons** : « Glacier éternel » affiche encore « Essences » (supprimées en 9.1.3). Mettre la vraie récompense.
8. **Bastion** : le message « Ton Bastion se met au travail » ne doit couvrir ni la carte ni la fiche. Le placer dans un toast en bas, qui disparaît seul. La carte ne doit pas défiler à 1920 et au-dessus.

## Partie D : PC 1366×768 (image 07)
- **Défis** : « Étages et récompenses » est caché derrière « Monter ». Les deux boutons doivent être visibles.
- **Carte** : la carte des mondes doit tenir entière, en la réduisant si besoin.
- **Arène** : la formation doit tenir entière.
- **Objectifs** : la section « Ça dort » est coupée.
- **Expéditions** : la liste passe sous la barre du bas.
- **Talents** : barre de défilement à supprimer.

## Partie E : téléphone (image 10, ne pas toucher au PC)
- **Bastion** : le bloc « Âge IV · La Couronne » est écrasé dans une colonne étroite, un mot par ligne. Le mettre en pleine largeur sous le message du Bastion.
- **Classement** et **Guilde** : même enrichissement que sur PC, en version téléphone.

## Partie F : Hivria et Bram identiques partout (images 11 à 14)
Problème : Hivria existe en 5 versions qui ne se ressemblent pas, et Bram en 2 (image 12) :
- le personnage en combat ;
- le portrait « Héros du mois » ;
- la bannière d'invocation ;
- l'image de révélation ;
- les petits personnages dessinés dans la bannière de l'événement.

Coiffure, couronne, robe et armure changent d'une image à l'autre. **Règle : un seul dessin de référence par personnage**, le portrait HD (`assets/hd/px/ally_hivria.webp`, `assets/hd/px/ally_bram.webp`). Toutes les autres images en sont tirées.

Déjà fait et testé (dans `correctifs-testes.diff`, avec les images binaires) :
1. **Bannière d'invocation coupée** (image 11). Le bandeau faisait 135 px de haut avec l'image en « cover » : on ne voyait qu'une tranche. Dans `pc1025.css`, le bandeau passe à 230 px et l'image est montrée entière en hauteur, calée à droite (PC seulement).
2. `assets/hd/px/banner/ally_hivria.webp` a été refait à partir du décor de la bannière et du portrait de référence. `assets/hd/px/reveal/ally_hivria.webp` a été refait de la même façon (image 13).

À faire :
3. **Combat** : refaire le sprite de Hivria (`ally_hivria.png`) et ses 4 animations (idle, walk, attack, cast) à partir du portrait. Ce sont les cheveux longs ondulés, la grande couronne de glace et la robe bleu nuit à motifs blancs. Même chose pour Bram : son sprite a les cheveux blancs avec bandeau et une cape de fourrure, alors que son portrait a un casque à cornes et une armure (image 14). Choisir le portrait comme référence et refaire le sprite et les animations (PixelLab avec le portrait en image de référence). Garder la taille des autres compagnons.
4. **Bannière de l'événement** (`assets/ui/art1024/2027-01/banner.png`) : Bram et Hivria y sont dessinés dans le décor, dans un 3e style. Refaire le décor **sans** les personnages et poser par-dessus, dans le code, les vrais portraits.
5. Ajouter un test qui vérifie que chaque héros d'événement a un portrait, une bannière et une révélation, et que la bannière n'est pas rognée de plus de 10 % en hauteur sur PC.
6. Téléphone : vérifier que le titre « Hivria / Légendaire · Mage » ne passe plus sur le visage dans la bannière (modifier seulement le CSS téléphone).

### F bis. Fiche complète des personnages (reprise du prompt v10.24.0, section 3 ; image 15)
**Rappel v10.25 : le portrait HD est la référence unique. Toutes les images ci-dessous doivent le reproduire à l'identique (même visage, même coiffure, même couronne ou casque, même tenue, mêmes couleurs).**

Ils existent dans `src/data/event-units.js`, avec leurs compétences et leur équilibrage. Leurs dessins existent depuis la v10.24, mais ils ne se ressemblent pas d'une image à l'autre : il faut refaire ceux qui s'écartent du portrait. Les **deux personnages sont obligatoires**. Pour Kael, Séraphine, Moussette, Lysandre, Orin et Nyx, ce sera la même recette aux versions suivantes, un mois à la fois.

| | Bram, Brise-Glace (gratuit, Épique, Eau, Gardien) | Hivria, Sorcière du Blizzard (bannière, Légendaire, Eau, Mage) |
|---|---|---|
| Allure | Grand guerrier nordique, barbe pleine de givre, armure de fourrure et de plaques bleu acier, grand **marteau de glace**, cape de fourrure blanche | Robe bleu nuit et argent, **couronne de stalactites**, longs cheveux blancs qui flottent, **bâton-cristal**, flocons autour d'elle |
| Couleurs | Bleu acier, blanc, brun fourrure | Bleu nuit, argent, blanc glacé, touches cyan |

Pour chacun, produire au même format que les alliés actuels (voir `tools/art/allies_ssr.py`, `hd_allies_r.py` et `assets/hd/px/awake/`) :
- le **sprite de combat** : repos, marche, attaque, compétence (`assets/sprites/ally_bram*.png`, `ally_hivria*.png`), à la même taille que les autres alliés et tourné du même côté ;
- le **portrait** pour les cartes, la boutique et l'écran Événements ;
- l'**illustration éveillée** en 645×855 (`assets/hd/px/awake/ally_<id>.webp`) ;
- pour Hivria seulement, la **bannière d'invocation** et la **révélation** (grande image, nom, rôle, élément), dans le même style que la Reine démone.

Ensuite : retirer la recoloration (`EVENT_RECOLOR`), passer `portrait` à son vrai chemin, et vérifier que ces dessins s'affichent dans l'Invocation, l'Équipe, la Boutique, l'écran Événements et le combat.

## Partie G : Expédition accessible à tous (déjà corrigé et testé)
Problème : pour lancer l'Expédition, il fallait déjà avoir passé beaucoup trop d'étapes. Le niveau du gardien suivait le **record de tous les temps** (`records.bestStage`, jamais remis à zéro) × 0,57. Avec un record de 120, le gardien de l'étape 1 est au niveau 69 (« Gardien niv. 4-9 »). Après une Renaissance, c'est pire : record 480, donc étape 1 au niveau 275. En simulation, un joueur à l'étape 13 fait 0,18 × les PV du gardien de l'étape 1 et ne peut jamais commencer.

Correctif (dans `correctifs-testes.diff`) :
1. `src/data/fest.js` : nouveau réglage `map.guardian: { from: 0.4, per: 0.05 }`.
2. `src/core/fest.js` : `festGuardianHp(state, n, dps)`. La force du joueur est mesurée à son 1er combat de la fête, puis figée (`rec.powerRef`). Les PV du gardien = cette force × 30 s × (0,4 + 0,05 n) : l'étape 1 demande 45 % de la force de départ, l'étape 12 100 %, l'étape 30 1,9 ×. `festFight` prend le **plus petit** de l'ancien et du nouveau gardien : ce n'est jamais plus dur qu'avant.
3. `src/core/event-challenges.js` : les Défis utilisent la même force de référence (prise à l'Expédition).
4. `src/ui/fest-hub.js` : « Gardien niv. 4-9 » devient « Gardien : X PV max » (ou « Gardien à ta mesure » avant le 1er combat).
5. Tests : `tests/v1023-expedition.test.js` mis à jour, et ajout du test « v10.25 : gardien de l'Expédition à la mesure du joueur ». 1217 tests sur 1217 passent.

Résultat en simulation : un joueur à l'étape 13 passe les étapes 1 à 12 tout de suite, puis doit progresser un peu pour la suite. Une partie de fin de jeu passe les 30 étapes.
À faire en plus : afficher sur la page Expédition la force demandée et la force actuelle (barre verte ou rouge), pour que le joueur sache s'il peut gagner avant de combattre.

## Vérification attendue
- Captures avant / après de chaque écran corrigé, aux 4 tailles.
- Aucun texte coupé, aucune barre de défilement visible sur PC à 1920 et au-dessus, rien de caché derrière la barre du bas.
- Ouvrir et fermer chaque menu : la vignette montre toujours le héros et les monstres, sans glissade à la fermeture.
- Tous les tests passent, avec des nouveaux tests pour la grille des Compagnons, les onglets du Bastion et l'absence de « Enchaîner » sur la page Événement PC.

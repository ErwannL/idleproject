# Bastion : qui peut aller dans quel bâtiment (test v10.38.0)

Version testée : **v10.38.0** (`main` @ 83171d4f, 7 décembre 2026). Testé dans le vrai jeu (Chrome) en PC 1920 × 1080 et téléphone 390 × 844, avec une partie qui reproduit ta capture : Âge IV, **7 places d'ouvrier sur 7 prises**, 10 bâtiments ouverts, 20 compagnons (3 dans l'équipe), ouvriers niveau 10. Rien n'a été modifié ni poussé.

## En une phrase
**Tous tes compagnons libres peuvent aller dans tous les bâtiments.** Rien n'est interdit. Ce qui change, c'est le bonus, et surtout **le nombre de places** : tu as 7 places pour 10 bâtiments. Et l'écran montre l'inverse de la réalité : les portraits allumés (★ Nain +45 %) **sont refusés quand on les touche**, alors que les portraits grisés **sont acceptés** (et vident un autre bâtiment).

## La règle actuelle (dans le code)
- **Qui peut travailler** : un compagnon possédé, pas à l'essai, **pas dans l'équipe, pas en expédition** (`canWork`, `src/core/bastion-base.js`).
- **Places** : 2 au départ, +1 au Bastion niveau 4, +1 au niveau 8, puis +1 par Âge. À l'Âge IV : **7 places**. À l'Âge V : 8.
- **Bonus d'un ouvrier dans un bâtiment** = rareté (+5 % rare, +10 % épique, +20 % légendaire) + **métier** (+20 % s'il va dans un bâtiment de son métier) + niveau d'ouvrier (+2 % par niveau, +20 % au niveau 10) + recherches.
  - Exemple de ta capture : Nain (rare, Forgeron, niv. 10) à l'Enchantement = 5 + 20 + 20 = **+45 %**. Lame rose (épique, Marchande) = 10 + 0 + 20 = **+30 %**.
- **Métier → bâtiments** (le +20 %) :

| Métier | Bâtiments | Compagnons |
|---|---|---|
| ⚒ Forgeron | Forge, Atelier d'enchantement, Atelier d'Ascension | Nain, Pyromancienne, Barbare, Reine démone |
| 📖 Savant | Bibliothèque, Observatoire, Sanctuaire des runes | Prêtresse, Sorcière, Grand prêtre, Archange |
| ⛏ Mineur | Mine de cristal | Rôdeur, Ombre, Ninja, Impératrice des glaces |
| ⚔ Entraîneur | Camp d'entraînement, Ménagerie | Écuyer, Lancier, Paladin d'azur, Seigneur de l'ombre |
| 🪙 Marchand | Comptoir, Merveille de saison | Mercenaire, Lame rose, Archère elfe, Gardienne sylvestre |

Les héros de bannière (Bram, etc.) prennent le métier de leur rôle : Gardien → Entraîneur, Archer/Assassin → Mineur, Mage/Soigneur → Savant, Berserker → Forgeron.

- **À quoi sert vraiment l'ouvrier** (c'est très différent selon le bâtiment) :
  - **Forge, Bibliothèque, Mine, Camp, Ménagerie** : il fait tourner la production (commandes, recherches, éclats, grimoires, essences). Sans lui : 50 % (production) ou rien.
  - **Comptoir, Enchantement, Observatoire, Runes, Ascension, Merveille** : leur effet marche **même sans ouvrier**. L'ouvrier sert **seulement à faire avancer un chantier** (amélioration).

## Ce qui rend ça incompréhensible (vu en jeu)
| # | Ce que tu vois | Ce qui se passe vraiment |
|---|---|---|
| 1 | 🔴 Le Nain a l'étoile « meilleur choix », un cadre vert et +45 %. Tu le touches : rien. | Les 7 places sont prises : le jeu refuse (« Toutes les places d'ouvrier sont prises (7) »), en un message bref. Tous les portraits « libres » sont refusés, mais rien ne le montre. *(image 01)* |
| 2 | 🔴 Les portraits grisés (« Forge », « Camp », « Comptoir »…) ont l'air interdits. | Ce sont les **seuls** qu'on peut poser : toucher la Pyromancienne la retire de la Forge, qui s'arrête, **sans prévenir**. Gris = « travaille ailleurs », pas « interdit ». Et le gris est le même que pour « Équipe » (vraiment interdit). |
| 3 | 🔴 Trois « + » rouges sur la carte (Enchantement, Observatoire, Ascension), « Ce bâtiment est à l'arrêt », « sans ouvrier, rien n'avance ». | Avec 7 places pour 10 bâtiments, **il y aura toujours 3 bâtiments sans ouvrier**. Et pour ceux-là, ce n'est pas grave : leur effet marche, seul le chantier attend. Le jeu sonne l'alarme pour rien. |
| 4 | 🟠 Aucune indication du bon métier sur Enchantement, Ménagerie, Observatoire, Runes, Ascension, Merveille. | L'icône « métier conseillé » du titre « Ouvrier » ne cherche que les 5 premiers bâtiments (`TRADES[].building`). Pour les bâtiments des Âges, elle n'apparaît jamais. Le petit outil dans le coin du portrait n'a aucune légende. |
| 5 | 🟠 Un portrait grisé n'affiche pas son bonus ici. | Le nom du bâtiment remplace le « +45 % ». On ne peut pas comparer. |
| 6 | 🟠 Noms différents : la carte dit « Marché » et « Runes », les portraits disent « Comptoir » et « Sanctuaire ». | Deux fonctions de noms courts (`SHORT_NAME` dans camp.js et `shortBuilding` dans worker-xp-info.js). |
| 7 | 🟡 Ménagerie : « Tes familiers y travaillent ». | Il faut pourtant un **compagnon** (Entraîneur) comme ouvrier. |
| 8 | 🟡 PC 1920 × 1080 : la bulle « Compris » et l'encadré orange prennent la moitié de la fiche ; on ne voit que la 1re rangée de portraits. Onglet Ouvriers : « Compagnons libres (11) » mais la grille mêle libres, posés et équipe. *(images 01, 03)* | |

## Fichiers
- `images/01-pc-enchantement-nain-refuse.png` : PC, juste après avoir touché le Nain ★ (refusé, la fiche reste « à l'arrêt »).
- `images/02-tel-enchantement.png` : téléphone 390 × 844, même fiche.
- `images/03-pc-onglet-ouvriers.png` : onglet Ouvriers sur PC.

---

## Agents et modèles pour faire les modifications
**1 agent : Claude Opus 5.5.** Les changements touchent surtout un seul fichier d'interface (`src/ui/panels/camp.js`) et un peu `src/core/bastion-base.js`. Diviser en plusieurs agents créerait des conflits dans ce même fichier. Opus 5.5, parce qu'il faut vérifier PC et téléphone dans le vrai jeu et garder les ~1 500 tests au vert.

## Prompt pour Claude

```
Projet : Ascendrya (dépôt ErwannL/idleproject, branche main, version de départ v10.38.0). Réponds en français.
Objectif (v10.39.0) : au Bastion, le joueur doit voir d'un coup d'œil QUI il peut poser dans QUEL bâtiment, avec QUEL
bonus, et POURQUOI. Aujourd'hui il n'y arrive pas. Ne change aucune valeur d'équilibrage (WORKER_RULES, places, bonus).

Règle actuelle (ne pas la changer) :
- Tout compagnon libre (possédé, pas à l'essai, pas dans l'équipe, pas en expédition) peut aller dans tout bâtiment.
- Bonus = rareté (+5/+5/+10/+20) + métier (+20 % au bâtiment de son métier) + niveau d'ouvrier (+2 %/niv.) + recherches.
- Métiers : Forgeron → Forge, Enchantement, Ascension ; Savant → Bibliothèque, Observatoire, Sanctuaire des runes ;
  Mineur → Mine ; Entraîneur → Camp, Ménagerie ; Marchand → Comptoir, Merveille.
- Places : 7 à l'Âge IV pour 10 bâtiments ouverts. L'ouvrier fait tourner la production de Forge, Bibliothèque, Mine,
  Camp, Ménagerie (50 % ou rien sans lui) ; pour Comptoir, Enchantement, Observatoire, Runes, Ascension, Merveille,
  l'effet marche sans ouvrier, il ne sert qu'à faire avancer un chantier.

Problèmes constatés en jeu (Chrome, PC 1920×1080 et téléphone 390×844, partie Âge IV, 7/7 places prises) :
1. Fiche d'un bâtiment sans ouvrier, places pleines : les portraits libres sont allumés (★ « meilleur choix », +45 %)
   mais assignWorker les refuse (« Toutes les places d'ouvrier sont prises »). Les portraits grisés « Forge », « Camp »…
   sont acceptés et vident l'autre bâtiment sans prévenir. L'affichage dit l'inverse de ce qui marche.
2. Les « + » rouges et « Ce bâtiment est à l'arrêt… sans ouvrier, rien n'avance » s'affichent même quand aucune place
   n'est libre, et même pour les bâtiments dont l'effet marche sans ouvrier.
3. workerBlock (src/ui/panels/camp.js) cherche le métier conseillé via TRADES[].building : rien pour les bâtiments des
   Âges. Utiliser buildingDef(id).trade.
4. Un portrait « au travail ailleurs » cache son bonus ici (le nom du bâtiment remplace le %).
5. Noms courts incohérents : carte « Marché »/« Runes », portraits « Comptoir »/« Sanctuaire » (SHORT_NAME de camp.js
   contre shortBuilding de src/ui/worker-xp-info.js). Une seule source de noms courts partout.
6. Ménagerie (src/data/bastion.js) : « Tes familiers y travaillent » alors qu'il faut un compagnon Entraîneur.

À faire :
A. Trois états de portrait, nets et différents (pas seulement l'opacité), sur PC et téléphone :
   - « Libre » : posable, bonus ici en grand, vert si bon métier.
   - « Ailleurs : <bâtiment> » : posable (= déplacement). Afficher aussi le bonus ici. Au toucher, si son bâtiment actuel
     tourne, confirmation courte : « Déplacer <Nom> ici ? <Bâtiment> s'arrêtera. » [Déplacer] [Annuler].
   - « Équipe » / « Expédition » : non posable, cadenas, raison en clair.
   Ordre : libres (par bonus), puis ailleurs (par bonus), puis équipe/expédition.
B. Places pleines et bâtiment sans ouvrier : les portraits libres ne sont plus présentés comme posables (pas d'étoile,
   étiquette « Pas de place »). Bandeau en haut de la fiche : « Tes 7 places d'ouvrier sont prises. Pour faire travailler
   ce bâtiment, déplace un ouvrier depuis un autre bâtiment. Prochaine place : Âge V. » Si on touche quand même un libre,
   proposer un échange : « Remplacer qui ? » avec la liste des ouvriers posés (bâtiment, ce qu'il perd), en mettant
   d'abord ceux des bâtiments où l'ouvrier ne sert qu'au chantier et sans chantier en cours.
C. Titre du bloc « Ouvrier » de chaque bâtiment, en texte (pas seulement une icône à survoler) :
   « Métier conseillé : Forgeron (+20 %) » avec l'icône, et une ligne qui dit à quoi sert l'ouvrier ICI :
   - bâtiments de production : « Sans ouvrier : production à 50 % (ou arrêtée) ».
   - autres : « Son effet marche sans ouvrier. Un ouvrier sert seulement à l'améliorer. »
   Le texte « à l'arrêt / rien n'avance » ne s'affiche que s'il est vrai (production, ou chantier en cours).
D. Carte : « + » rouge seulement s'il reste une place ET un compagnon libre. Sinon, pour un bâtiment sans ouvrier dont
   l'effet marche quand même : pas d'alarme (petit badge neutre « sans ouvrier »). Le compteur « Ouvriers 7/7 » ne doit
   plus ressembler à une erreur quand tout est plein.
E. Sur chaque portrait : l'icône de métier + le nom du métier en clair (ou au moins une coche « bon métier +20 % »).
   Dans le « ? » du Bastion et en tête de l'onglet Ouvriers : le tableau Métier → bâtiments ci-dessus, avec les
   compagnons possédés de chaque métier.
F. Onglet Ouvriers : séparer « Libres (n) », « Au travail (n) », « Équipe / expédition (n) ». Bouton « Réorganiser au
   mieux » (en plus de « Poser au mieux ») : remplit d'abord Forge, Bibliothèque, Mine, Camp, Ménagerie et les bâtiments
   avec un chantier en cours, chacun avec le meilleur bonus, sans toucher l'équipe. Il montre l'avant/après et demande
   confirmation.
G. Corriger les points 3, 5 et 6. PC 1920×1080 : la bulle « Compris » et le bandeau ne doivent pas cacher les portraits ;
   au moins deux rangées visibles.

Contraintes : français simple, pas d'abréviations ; même logique PC et téléphone (#app.m-phone) ; aucune valeur de jeu
changée ; pas d'erreur console. Ajoute des tests (tests/v1039-ouvriers.test.js) : refus places pleines visible, portrait
« ailleurs » qui demande confirmation, métier conseillé présent pour les 11 bâtiments, noms courts identiques carte et
portraits, « + » rouge absent quand 7/7. Lance npm test complet, puis vérifie dans le vrai jeu (Chrome) en 1920×1080,
1366×768 et 390×844 avec une partie Âge IV à 7/7 places, captures avant/après.
Livrable : un diff (git apply sur v10.38.0) + BILAN.md (ce qui change, captures, résultat des tests), sans pousser.
```

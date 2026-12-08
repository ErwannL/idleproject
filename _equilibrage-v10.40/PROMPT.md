# Prompt : appliquer l'équilibrage v10.40 (missions et boucle de jeu)

Un seul agent suffit : **Claude Sonnet 5.5** (`claude-sonnet-5-5`). Le code est déjà écrit et mesuré : il s'agit de
l'appliquer, de vérifier et de monter la version. Prends Opus 5.5 seulement si le diff ne s'applique plus.

```
Tu travailles sur Ascendrya (dépôt ErwannL/idleproject), base main @ 11958718 (v10.39.0). Réponds en français simple.
Ne pousse rien sur main.

1. Copie equilibrage-plaisir-v10.40/ à la racine du dépôt sous _equilibrage-v10.40/, puis :
   git apply --binary _equilibrage-v10.40/correctifs-v10.40.diff
   Si main a bougé et que le diff ne s'applique plus, refais les 6 changements à la main (liste dans BILAN.md,
   « Ce qui change »). Ne change aucun autre chiffre.
2. Lance : node --test tests/v1040-equilibrage.test.js tests/v1000.test.js tests/v9100.test.js tests/v1080.test.js
   tests/v1039-retour-moteur.test.js tests/v919.test.js. Tout doit passer.
3. Repères : node tools/sim-butin.mjs --hours 4 --days 60 --seed 1 (puis 2 et 3). Compare avec
   _equilibrage-v10.40/mesures/apres-graine*.txt : monde 4 vers 2 h à 2 h 40, étapes aux jours 7, 14, 30, 60 à ±10 %,
   3 ou 4 Renaissances, au moins 1 amélioration par session (ligne « Jours 2 à 14 »).
   Les résultats ne dépendent plus du jour où tu lances l'outil (tools/sim-clock.mjs).
4. Dans le vrai jeu (tools/lib-1013.mjs, startApp), avec une partie à l'étape 130 : onglet Missions, Semaine.
   « Terminer 6 donjons » à 6/6 doit afficher « Fait » et se récupérer. Capture PC 1366×768 et téléphone 390×844.
5. npm test complet une fois. Ensuite, relance seulement les tests qui échouent. Les tests de capture peuvent échouer
   quand la machine est chargée : relance-les seuls.
6. Version 10.40.0 dans package.json, package-lock.json et src/version.js. Ajoute en tête de docs/RELEASE_NOTES.md :
   « Missions de la semaine faisables après l'étape 120, écran des missions corrigé, une amélioration d'objet garantie
   toutes les 20 min, Renaissance proposée au bon moment avec la Chasse intelligente. »
7. Livre un diff unique et un court BILAN.md (tests, repères, captures).
```

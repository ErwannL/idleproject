# Équilibrage des missions et de la boucle de jeu (v10.40, sur la v10.39.0)

Version testée : `main` @ 11958718 (v10.39.0), dépôt ErwannL/idleproject. Rien n'est poussé : tout est dans
`correctifs-v10.40.diff` (`git apply --binary`, vérifié sur 11958718).
Méthode : le compte test du jeu (`tools/sim-butin.mjs`, vrai moteur), 4 h d'affilée puis 60 jours à 2 connexions de
20 min (8 h et 19 h), graines 1, 2 et 3, avant et après. Mesures complètes dans `mesures/`.

## En bref

Le moteur « envie de revenir » de la v10.39 est bien là (Chasse intelligente, Coffre du Camp, jauge de fusion, héritage
des renforts, garantie). Il restait quatre défauts. Je les ai corrigés :

1. **L'outil de mesure dépendait du jour où on le lançait.** Ça faussait tous les repères.
2. **La semaine n'était plus faisable à partir de l'étape 120**, et l'écran des missions avait un bug qui doublait l'objectif.
3. **Moins d'une amélioration d'objet par session** (0,88 à 0,96).
4. **2 à 3 Renaissances en 60 jours au lieu de 4**, parce que la Chasse fait passer les murs étape par étape.

## Ce que j'ai trouvé

### 1. 🔴 Le compte test lisait la vraie date (pas la date de la partie simulée)
La partie simulée commence le 7 décembre. Mais le jeu lit l'heure du système à beaucoup d'endroits (jour du Carnet, Tour,
Arène, contenus du Sceau, bannière, week-end). Résultat : le même compte test donnait des résultats très différents selon
le jour du lancement. Exemple, graine 1 :
- lancé le 7 décembre : monde 4 en 2 h 48 ;
- lancé le 8 décembre : jamais au-delà du monde 2 en 4 h.

C'est pour ça que les repères de la v10.39 (« monde 3 jamais atteint en 4 h ») ne collaient pas avec ceux de la v10.37.
Ce n'était **pas** un vrai blocage du jeu : dans le jeu, toutes les dates sont cohérentes.
**Correction (outil seulement) :** `tools/sim-clock.mjs`. `Date.now()` et `new Date()` suivent la partie simulée dans
`sim-compte.mjs` et `sim-butin.mjs`. Les résultats sont maintenant les mêmes quel que soit le jour (vérifié les 7, 8 et 12 décembre).

Vrai début de partie, avec l'horloge corrigée : monde 2 en 23 à 31 min, monde 3 en 56 à 81 min, **monde 4 en 2 h 06 à 2 h 38**. C'est bon.

### 2. 🔴 Missions de la semaine : impossibles après l'étape 120, et un bug d'écran
- **« Améliorer ou fusionner 20 fois » : 0 à 10 par semaine.** L'équipement porté est déjà renforcé +10, et l'héritage
  des renforts (v10.39) évite de renforcer chaque nouvel objet. Il ne reste presque rien à « améliorer ».
- **« Trouver 60 objets Rares » : 54 à 60** par semaine, donc souvent raté.
- **Bug d'affichage** : l'écran des missions multipliait l'objectif **deux fois** à partir de l'étape 120.
  - « Terminer 6 donjons » affichait 6/6 mais n'était jamais « Fait » (il en fallait 9 en vrai).
  - La mission ne se récupérait que par la liste des récompenses.
  - Même chose pour les missions du jour à partir de l'étape 350.

### 3. 🟠 Améliorations d'objet : un peu moins d'une par session
Jours 2 à 14 : 0,88, 0,96 et 0,92 amélioration par session de 20 min. L'objectif est d'au moins 1. L'agent de la v10.39
l'avait déjà vu : avec une garantie toutes les 30 min, ça ne suffit pas.

### 4. 🟠 Renaissance : 2 à 3 en 60 jours au lieu de 4
Pour être « rentable », la Renaissance demande 4 h sans nouveau record. Mais avec la Chasse, le héros gagne une étape de
temps en temps, et ce compteur repart à zéro à chaque fois.

## Ce qui change

| # | Où | Changement |
|---|---|---|
| 1 | `tools/sim-clock.mjs` (nouveau), `sim-compte.mjs`, `sim-butin.mjs` | Horloge simulée. Les fusions du compte test comptent pour la mission, comme « Fusionner tout » dans le jeu. Les missions manquées affichent leur avancée. |
| 2 | `core/missions.js`, `core/claimables.js` | Une mission déjà mise au palier n'est plus remise au palier (fin du « 6/6 jamais Fait »). La liste des récompenses montre le bon libellé (« Vaincre 600 monstres »). |
| 3 | `core/missions.js` | Semaine : **améliorations 10 → 10 → 15** (avant 10 → 20 → 30) et **objets Rares 30 → 45 → 60** (avant 30 → 60 → 90). La récompense suit toujours le palier (×1,5, ×2). |
| 4 | `core/forge.js` | Un **héritage de renforts compte comme une amélioration** pour la mission. |
| 5 | `core/inventory.js` | **Garantie d'amélioration : 30 → 20 min** de jeu actif. |
| 6 | `core/combat.js`, `core/rebirth.js`, `data/rebirth.js`, `core/state.js` | Renaissance : être « bloqué » veut maintenant dire **moins de 5 étapes de record gagnées en 4 h** (8 h la 1re fois). Avant, il fallait n'avoir battu **aucun** record pendant ce temps. Nouveau champ de sauvegarde `plateau`. Sans lui, le jeu reprend l'ancien calcul, donc pas besoin de migration. |

Aucun texte nouveau, donc rien à traduire. Aucun changement d'interface.

## Avant / après (60 jours, 2 × 20 min par jour)

| Mesure | Avant (graines 1 / 2 / 3) | Après (graines 1 / 2 / 3) | Objectif |
|---|---|---|---|
| Monde 4 atteint | 2 h 14 / 2 h 38 / 2 h 06 | 2 h 02 / 2 h 32 / 2 h 05 | ≈ 2 h 20 |
| Étape au jour 2 / 7 / 14 | 87·111·121 / 76·111·120 / 73·111·120 | 74·109·121 / 80·114·120 / 89·113·121 | ±10 % |
| Étape au jour 30 / 60 | 137·155 / 138·155 / 138·155 | 137·157 / 140·160 / 139·155 | ±10 % |
| Renaissances (jour) | 3 (J11, 41, 60) / 2 (J14, 39) / 3 (J14, 39, 60) | **4** (J10, 24, 36, 52) / **3** (J12, 32, 45) / **4** (J12, 33, 47, 58) | 4 |
| Améliorations d'objet par session (J2–14) | 0,88 / 0,96 / 0,92 | **1,12 / 1,04 / 1,04** | ≥ 1 |
| Monstres par minute au mur (J6–14) | 18,5 / 16,6 / 14,1 | 19,2 / 18,3 / 17,6 | ≥ 15 |
| Missions du jour (fin de journée) | 5/5, coffre 57 à 59 jours sur 60 | 5/5, coffre 59 jours sur 60 | |
| Missions de la semaine (à partir de la 3e semaine) | 4/7, coffre jamais gagné | **7/7 chaque semaine** (graine 1, écran corrigé) | |
| Piste du mois (2e mois) | 86 à 89 % | **100 %** | |

Note : le jour 2 de la graine 3 (89 au lieu de 73) dépasse ±10 %. Le jour 2 bouge de ±8 étapes d'une graine à l'autre
selon qu'un boss tombe avant ou après la connexion du soir. Les jours 7, 14, 30 et 60 restent dans ±3 %.

## Tests
- Nouveau fichier : `tests/v1040-equilibrage.test.js` (8 tests) : palier de la Renaissance, repli sans palier, sauvegarde,
  garantie à 20 min, paliers de la semaine, héritage compté, horloge des comptes test.
- Suite complète (`node --test`) : **1 635 tests, 1 631 réussis, 2 sautés, 2 échecs sous charge** (`v1033-fin-boutique`,
  capture dans le vrai jeu, et `v919`, butin hors ligne). Les deux passent quand on les relance seuls.

## À décider
1. **La semaine est peut-être trop facile maintenant** pour un joueur qui vient 2 fois 20 min par jour (7/7 chaque
   semaine). Si tu veux qu'elle demande un effort, monte « Trouver N objets Rares » à 50 au palier 1, plutôt que de
   remonter les améliorations.
2. **Les missions du jour se font toutes seules** (5/5 presque chaque jour, surtout grâce au hors-ligne). Bien pour un
   idle, mais elles ne donnent pas de but pendant la session. Une piste : remplacer « Recycler 8 objets » par
   « Ouvrir le Coffre du Camp » ou « Battre ton record une fois ». Ce serait un nouveau texte, à traduire.
3. **58 % des sessions finissent sans nouvelle étape** au plateau. La Chasse remplit l'écran, mais le record bouge peu.
   C'est voulu (plateaux de plusieurs jours), mais un petit objectif de session visible (« +3 étapes aujourd'hui »)
   aiderait à le ressentir.

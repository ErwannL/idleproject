# v10.48 — Lots 3 + 4 B appliqués au jeu : simulation de contrôle (données réelles du jeu, aucun réglage par variable)

Commande : `node tools/sim-audit.mjs --profiles occasionnel,regulier,tres-actif --seeds 1,2,3 --days 180 --fast --out docs/mesures/v10.48/v10.48-final`.
V4 = variante simulée au lot 4 A (économie seule, ancienne courbe). « v10.48-final » = jeu de la branche (économie V4 + courbe lot 3).

## F2P occasionnel (1 × 10 min/j) — cible : 150 à 200 invocations de héros par mois

| Variante | Invoc. héros, cumul J30 / J90 / J180 | Par mois : M1 · M2-3 · M4-6 | Légendaires héros tirés J30 / J180 | Légendaires distincts J180 (héros · familiers) | Héros au max J30 / J90 / J180 | Familiers au max J180 | Record d'étape J30 / J90 / J180 | Gemmes gagnées J180 |
|---|---|---|---|---|---|---|---|---|
| Référence v10.47 | 784 (768–800) / 2 561 (2 509–2 614) / 5 518 (5 426–5 638) | 784 · 889 · 986 | 15 (11–18) / 126 (120–133) | 5 · 5 | 15 / 16,7 (16–18) / 19,7 (19–20) | 11,3 (10–12) | 135 (134–137) / 168 (160–173) / 188 (185–190) | 598 987 (590 368–611 919) |
| V4 | 197 / 532 (514–544) / 1 055 (1 045–1 065) | 197 · 168 · 174 | 4 (3–5) / 26,3 (22–31) | 4,3 (4–5) · 4,3 (4–5) | 12 (11–14) / 15 / 15,7 (15–16) | 6,3 (6–7) | 130 (129–130) / 155 (151–160) / 186 (184–190) | 122 009 (120 918–124 151) |
| v10.48-final | 216 (213–223) / 586 (553–618) / 1 174 (1 166–1 186) | 216 · 185 · 196 | 7,7 (4–14) / 29,7 (25–33) | 4,3 (4–5) · 4 (3–5) | 15 / 15 / 15,3 (15–16) | 7,7 (7–9) | 133 (131–137) / 163 (155–174) / 321 (289–363) | 136 734 (136 088–137 882) |

Sources de gemmes au jour 180 (moyenne des graines, parts ≥ 3 %) :

- **Référence v10.47** : Expéditions 53 %, Remboursement des doublons 14 %, Piste du mois 8 %, Missions 6 %, Donjons 5 %, Bonus de missions 5 %, Connexion quotidienne 4 %, Gains hors ligne 4 %
- **V4** : Donjons 21 %, Expéditions 16 %, Gains hors ligne 16 %, Combat (boss, événements) 10 %, Piste du mois 10 %, Missions 7 %, Bonus de temps de jeu (V4) 6 %, Remboursement des doublons 6 %, Connexion quotidienne 5 %, Bonus de missions 4 %
- **v10.48-final** : Donjons 20 %, Gains hors ligne 18 %, Expéditions 14 %, Combat (boss, événements) 11 %, Piste du mois 8 %, Bonus de début (jeu) 8 %, Missions 6 %, Remboursement des doublons 6 %, Connexion quotidienne 4 %, Bonus de missions 3 %

## F2P régulier (2 × 20 min/j) — cible : 300 invocations de héros par mois

| Variante | Invoc. héros, cumul J30 / J90 / J180 | Par mois : M1 · M2-3 · M4-6 | Légendaires héros tirés J30 / J180 | Légendaires distincts J180 (héros · familiers) | Héros au max J30 / J90 / J180 | Familiers au max J180 | Record d'étape J30 / J90 / J180 | Gemmes gagnées J180 |
|---|---|---|---|---|---|---|---|---|
| Référence v10.47 | 868 (846–888) / 2 951 (2 932–2 972) / 6 501 (6 476–6 550) | 868 · 1 041 · 1 184 | 20,3 (18–24) / 161 (159–164) | 5 · 5 | 15 / 16,7 (16–17) / 20 | 11 (10–12) | 140 / 189 (188–190) / 447 (311–541) | 717 805 (713 433–725 606) |
| V4 | 312 (302–322) / 892 (879–904) / 1 774 (1 741–1 801) | 312 · 290 · 294 | 7 (4–9) / 39,7 (36–42) | 5 · 5 | 14,7 (14–15) / 15,3 (15–16) / 16,3 (16–17) | 7,7 (7–9) | 140 / 190 / 460 (393–535) | 215 908 (211 429–219 090) |
| v10.48-final | 342 (329–349) / 924 (884–949) / 1 810 (1 732–1 872) | 342 · 291 · 295 | 8,7 (6–10) / 43,3 (36–54) | 4,7 (4–5) · 4,7 (4–5) | 15 / 15 / 16 (15–17) | 8 (7–9) | 140 (139–142) / 290 (277–310) / 562 (521–606) | 219 555 (209 909–227 926) |

Sources de gemmes au jour 180 (moyenne des graines, parts ≥ 3 %) :

- **Référence v10.47** : Expéditions 46 %, Remboursement des doublons 14 %, Combat (boss, événements) 11 %, Piste du mois 7 %, Donjons 5 %, Missions 5 %, Bonus de missions 5 %, Connexion quotidienne 3 %
- **V4** : Combat (boss, événements) 30 %, Donjons 17 %, Bonus de temps de jeu (V4) 14 %, Expéditions 9 %, Gains hors ligne 8 %, Remboursement des doublons 6 %, Piste du mois 6 %, Missions 4 %, Bonus de missions 3 %
- **v10.48-final** : Combat (boss, événements) 25 %, Donjons 18 %, Bonus de début (jeu) 15 %, Gains hors ligne 10 %, Expéditions 9 %, Remboursement des doublons 6 %, Piste du mois 5 %, Missions 5 %, Bonus de missions 3 %

## F2P très actif (4 × 20 min/j) — cible : 500 invocations de héros par mois

| Variante | Invoc. héros, cumul J30 / J90 / J180 | Par mois : M1 · M2-3 · M4-6 | Légendaires héros tirés J30 / J180 | Légendaires distincts J180 (héros · familiers) | Héros au max J30 / J90 / J180 | Familiers au max J180 | Record d'étape J30 / J90 / J180 | Gemmes gagnées J180 |
|---|---|---|---|---|---|---|---|---|
| Référence v10.47 | 1 350 / 4 782 (4 722–4 834) / 11 625 (11 336–12 048) | 1 350 · 1 716 · 2 281 | 36,7 (31–40) / 280 (276–285) | 5 · 4,7 (4–5) | 15,7 (15–17) / 19,7 (19–20) / 20 | 12 (11–13) | 153 (150–155) / 339 (227–425) / 790 (765–834) | 1 411 226 (1 372 279–1 468 749) |
| V4 | 549 (542–562) / 1 722 (1 629–1 789) / 3 816 (3 556–4 096) | 549 · 587 · 698 | 10,7 (10–11) / 91,7 (80–109) | 5 · 5 | 15 / 15 / 19,3 (19–20) | 10 | 152 (147–155) / 326 (220–472) / 799 (760–826) | 490 854 (455 622–528 266) |
| v10.48-final | 559 / 1 679 (1 639–1 739) / 3 829 (3 632–4 022) | 559 · 560 · 717 | 11,7 (7–15) / 95,7 (76–115) | 5 · 4,7 (4–5) | 15 / 15 / 19,3 (19–20) | 10,3 (10–11) | 156 (154–160) / 526 (516–535) / 763 (759–765) | 491 499 (464 621–516 935) |

Sources de gemmes au jour 180 (moyenne des graines, parts ≥ 3 %) :

- **Référence v10.47** : Expéditions 47 %, Combat (boss, événements) 22 %, Remboursement des doublons 13 %, Donjons 5 %, Piste du mois 3 %, Missions 3 %
- **V4** : Combat (boss, événements) 48 %, Donjons 13 %, Bonus de temps de jeu (V4) 13 %, Expéditions 8 %, Remboursement des doublons 6 %, Gains hors ligne 5 %
- **v10.48-final** : Combat (boss, événements) 46 %, Donjons 14 %, Bonus de début (jeu) 13 %, Expéditions 8 %, Remboursement des doublons 6 %, Gains hors ligne 5 %


## Lot 3 (n° 6 et n° 7) : plus longue période sans record avant J180 — cible : 14 jours au plus

| Profil | Graine | Référence v10.47 | v10.48 (branche) |
|---|---|---|---|
| Occasionnel | 1 | 52 j (J129 → fin, étape 190) | 10 j (J41 → J51, étape 140) |
| Occasionnel | 2 | 32 j (J149 → fin, étape 190) | 13 j (J74 → J87, étape 160) |
| Occasionnel | 3 | 51 j (J120 → J171, étape 180) | **16 j** (J68 → J84, étape 150) |
| Régulier | 1 | 24 j (J98 → J122, étape 195) | 13 j (J164 → J177, étape 500) |
| Régulier | 2 | 29 j (J116 → J145, étape 195) | **17 j** (J148 → J165, étape 555) |
| Régulier | 3 | 28 j (J95 → J123, étape 195) | **21 j** (J105 → J126, étape 305) |
| Très actif | 1 | 19 j (J51 → J70, étape 195) | 14 j (J132 → J146, étape 655) |
| Très actif | 2 | 14 j (J145 → J159, étape 655) | **18 j** (J135 → J153, étape 655) |
| Très actif | 3 | 16 j (J50 → J66, étape 190) | **19 j** (J123 → J142, étape 655) |

Le mur des mondes 8 à 10 (étapes 180 à 195) a disparu pour tous les profils : record à J180 occasionnel 289 à 363 (avant 185 à 190),
régulier 521 à 606 (avant 311 à 541). **La cible de 14 jours n'est pas tenue partout** : 5 parties sur 9 dépassent 14 jours,
toutes plus tard dans la partie, aux mêmes endroits des cycles suivants (étapes 305, 555 et 655). Le mur de l'étape 655 existait
déjà en v10.47 (très actif graine 2 : 14 jours). À traiter dans une suite : adoucir aussi ces zones dans les cycles 2 à 4.

Calcul : premier jour de chaque nouveau record dans `snaps` de chaque fichier de `reference-runs/` et `v10.48-final-runs/`.

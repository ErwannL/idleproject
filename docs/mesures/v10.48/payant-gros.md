# Mesure AVANT (v10.42) : revenu gratuit et invocations, vrai moteur

Outil : `node tools/sim-audit.mjs --profiles tres-actif --seeds 1,2,3 --days 180 --fast`
Le joueur dépense tickets et gemmes à chaque connexion (SPEND=1) ; chaque source de gemmes est comptée (GEMTRACE=1). Chaque case est la **moyenne des graines** (min–max entre parenthèses). Invocations de héros = bannières limitée + permanente ; familiers = bannière familiers. « Légendaires obtenus » = tirages SSR (doublons compris) ; « distincts » = Légendaires différents possédés, héros et familiers comptés séparément (l'audit les additionnait : 5 + 5 = « 10 différents »).

## F2P très actif (4 × 20 min/jour)

Graines : 1, 2, 3

| Mesure | Jour 30 | Jour 90 | Jour 180 |
|---|---|---|---|
| Invocations de héros | 982 (969–999) | 3 257 (3 180–3 320) | 7 871 (6 938–8 408) |
| Invocations de familiers | 777 (765–787) | 2 766 (2 672–2 834) | 5 659 (5 573–5 739) |
| Légendaires héros obtenus (tirages SSR) | 23 (22–25) | 82 (79–88) | 188 (164–218) |
| Légendaires familiers obtenus | 31 (28–35) | 111 (97–121) | 219 (204–228) |
| Légendaires héros distincts | 4 (3–5) | 4,7 (4–5) | 5 |
| Légendaires familiers distincts | 5 | 5 | 5 |
| Héros au maximum de copies | 15 | 18,7 (18–19) | 19,7 (19–20) |
| Familiers au maximum de copies | 9,7 (9–11) | 13 | 15 |
| Étape (record) | 158 (155–160) | 369 (229–535) | 831 (782–880) |
| Monde | 8 | 19 (12–28) | 44 (41–46) |
| Renaissances | 3,3 (3–4) | 11,3 (10–13) | 17,7 (14–20) |
| … dont jugées rentables par le jeu | 3,3 (3–4) | 11,3 (10–13) | 17,7 (14–20) |
| … dont jugées PAS rentables | 0 | 0 | 0 |
| Gemmes gagnées (cumul) | 72 422 (70 969–74 777) | 255 229 (244 807–264 151) | 694 451 (566 233–765 464) |
| Part des gemmes : Combat (boss, événements) | 16,6 % | 27,2 % | 42,9 % |
| Part des gemmes : Achats (boutique) | 38 % | 32,3 % | 24,2 % |
| Part des gemmes : Donjons | 15,2 % | 12,5 % | 9,5 % |
| Part des gemmes : Remboursement des doublons | 9,1 % | 9,7 % | 9 % |
| Part des gemmes : Expéditions | 8,7 % | 7,5 % | 5,7 % |
| Part des gemmes : Gains hors ligne | 2,1 % | 3,3 % | 3,1 % |
| Part des gemmes : Piste du mois | 4,6 % | 2,8 % | 1,7 % |
| Part des gemmes : Missions | 2,1 % | 1,8 % | 1,6 % |
| Part des gemmes : Bonus de missions | 1,8 % | 1,6 % | 1,1 % |
| Part des gemmes : Connexion quotidienne | 1,3 % | 1,1 % | 0,8 % |
| Part des gemmes : Succès | 0,6 % | 0,3 % | 0,2 % |


# Mesure AVANT (v10.42) : revenu gratuit et invocations, vrai moteur

Outil : `node tools/sim-audit.mjs --profiles occasionnel,regulier,tres-actif --seeds 1,2,3 --days 180 --fast`
Le joueur dépense tickets et gemmes à chaque connexion (SPEND=1) ; chaque source de gemmes est comptée (GEMTRACE=1). Chaque case est la **moyenne des graines** (min–max entre parenthèses). Invocations de héros = bannières limitée + permanente ; familiers = bannière familiers. « Légendaires obtenus » = tirages SSR (doublons compris) ; « distincts » = Légendaires différents possédés, héros et familiers comptés séparément (l'audit les additionnait : 5 + 5 = « 10 différents »).

## F2P très actif (4 × 20 min/jour)

Graines : 1, 2, 3

| Mesure | Jour 30 | Jour 90 | Jour 180 |
|---|---|---|---|
| Invocations de héros | 1 350 | 4 782 (4 722–4 834) | 11 625 (11 336–12 048) |
| Invocations de familiers | 80 (78–81) | 221 (219–224) | 428 (424–433) |
| Légendaires héros obtenus (tirages SSR) | 37 (31–40) | 120 (115–127) | 280 (276–285) |
| Légendaires familiers obtenus | 2 (1–3) | 8 (6–9) | 17 (14–20) |
| Légendaires héros distincts | 5 | 5 | 5 |
| Légendaires familiers distincts | 1,7 (1–2) | 3,3 (2–4) | 4,7 (4–5) |
| Héros au maximum de copies | 15,7 (15–17) | 19,7 (19–20) | 20 |
| Familiers au maximum de copies | 7,3 (7–8) | 9,3 (9–10) | 12 (11–13) |
| Étape (record) | 153 (150–155) | 339 (227–425) | 790 (765–834) |
| Monde | 8 | 18 (12–22) | 42 (40–44) |
| Renaissances | 3 | 11,7 (11–12) | 17,7 (17–19) |
| … dont jugées rentables par le jeu | 3 | 11,7 (11–12) | 17,7 (17–19) |
| … dont jugées PAS rentables | 0 | 0 | 0 |
| Gemmes gagnées (cumul) | 161 223 (161 120–161 296) | 569 519 (561 739–575 687) | 1 411 226 (1 372 279–1 468 749) |
| Part des gemmes : Expéditions | 54 % | 53,7 % | 47,1 % |
| Part des gemmes : Combat (boss, événements) | 7,3 % | 12,4 % | 22,2 % |
| Part des gemmes : Remboursement des doublons | 11,7 % | 12,9 % | 13,3 % |
| Part des gemmes : Donjons | 7,2 % | 5,9 % | 4,8 % |
| Part des gemmes : Piste du mois | 8,2 % | 4,9 % | 3,4 % |
| Part des gemmes : Missions | 3,8 % | 3,1 % | 3,2 % |
| Part des gemmes : Bonus de missions | 3,6 % | 3,1 % | 2,4 % |
| Part des gemmes : Gains hors ligne | 1 % | 1,5 % | 1,8 % |
| Part des gemmes : Connexion quotidienne | 2,3 % | 2 % | 1,6 % |
| Part des gemmes : Succès | 0,9 % | 0,4 % | 0,3 % |

## F2P régulier (2 × 20 min/jour)

Graines : 1, 2, 3

| Mesure | Jour 30 | Jour 90 | Jour 180 |
|---|---|---|---|
| Invocations de héros | 868 (846–888) | 2 951 (2 932–2 972) | 6 501 (6 476–6 550) |
| Invocations de familiers | 79 (76–82) | 231 (229–233) | 442 (437–447) |
| Légendaires héros obtenus (tirages SSR) | 20 (18–24) | 69 (63–75) | 161 (159–164) |
| Légendaires familiers obtenus | 4 (2–6) | 10 (7–13) | 17 (14–21) |
| Légendaires héros distincts | 4,3 (4–5) | 5 | 5 |
| Légendaires familiers distincts | 2,7 (2–4) | 4 (3–5) | 5 |
| Héros au maximum de copies | 15 | 16,7 (16–17) | 20 |
| Familiers au maximum de copies | 7,3 (7–8) | 8,7 (8–9) | 11 (10–12) |
| Étape (record) | 140 | 189 (188–190) | 447 (311–541) |
| Monde | 7 | 10 | 24 (17–29) |
| Renaissances | 1 | 6 (5–7) | 12 |
| … dont jugées rentables par le jeu | 1 | 6 (5–7) | 12 |
| … dont jugées PAS rentables | 0 | 0 | 0 |
| Gemmes gagnées (cumul) | 95 121 (92 003–98 774) | 321 251 (319 284–323 337) | 717 805 (713 433–725 606) |
| Part des gemmes : Expéditions | 44 % | 47,2 % | 45,9 % |
| Part des gemmes : Remboursement des doublons | 12,1 % | 13,6 % | 14,2 % |
| Part des gemmes : Combat (boss, événements) | 5,6 % | 7,5 % | 11,4 % |
| Part des gemmes : Piste du mois | 11,5 % | 8,3 % | 6,7 % |
| Part des gemmes : Donjons | 7,7 % | 6,2 % | 5,5 % |
| Part des gemmes : Missions | 6,3 % | 5,5 % | 5,1 % |
| Part des gemmes : Bonus de missions | 5,9 % | 5,4 % | 4,8 % |
| Part des gemmes : Connexion quotidienne | 4 % | 3,5 % | 3,2 % |
| Part des gemmes : Gains hors ligne | 1,6 % | 2,2 % | 2,8 % |
| Part des gemmes : Succès | 1,3 % | 0,6 % | 0,5 % |

## F2P occasionnel (1 × 10 min/jour)

Graines : 1, 2, 3

| Mesure | Jour 30 | Jour 90 | Jour 180 |
|---|---|---|---|
| Invocations de héros | 784 (768–800) | 2 561 (2 509–2 614) | 5 518 (5 426–5 638) |
| Invocations de familiers | 68 (62–81) | 210 (199–231) | 412 (408–418) |
| Légendaires héros obtenus (tirages SSR) | 15 (11–18) | 57 (52–61) | 126 (120–133) |
| Légendaires familiers obtenus | 3 (2–3) | 8 (6–9) | 16 (13–20) |
| Légendaires héros distincts | 4 | 5 | 5 |
| Légendaires familiers distincts | 2 | 4 | 5 |
| Héros au maximum de copies | 15 | 16,7 (16–18) | 19,7 (19–20) |
| Familiers au maximum de copies | 6 | 8,7 (8–9) | 11,3 (10–12) |
| Étape (record) | 135 (134–137) | 168 (160–173) | 188 (185–190) |
| Monde | 7 | 9 (8–9) | 10 |
| Renaissances | 1 | 2 | 3,7 (3–4) |
| … dont jugées rentables par le jeu | 1 | 2 | 3,7 (3–4) |
| … dont jugées PAS rentables | 0 | 0 | 0 |
| Gemmes gagnées (cumul) | 89 393 (88 832–90 279) | 277 379 (273 825–284 387) | 598 987 (590 368–611 919) |
| Part des gemmes : Expéditions | 45,5 % | 50,8 % | 53,2 % |
| Part des gemmes : Remboursement des doublons | 11 % | 13,2 % | 14,1 % |
| Part des gemmes : Piste du mois | 11,3 % | 9,1 % | 7,8 % |
| Part des gemmes : Missions | 6,4 % | 6,1 % | 5,7 % |
| Part des gemmes : Donjons | 5,9 % | 5,1 % | 4,6 % |
| Part des gemmes : Bonus de missions | 5,2 % | 4,8 % | 4,6 % |
| Part des gemmes : Connexion quotidienne | 4,2 % | 4,1 % | 3,8 % |
| Part des gemmes : Gains hors ligne | 4,4 % | 3,5 % | 3,5 % |
| Part des gemmes : Combat (boss, événements) | 4,7 % | 2,7 % | 2,4 % |
| Part des gemmes : Succès | 1,5 % | 0,6 % | 0,4 % |


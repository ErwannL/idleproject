# Mesure AVANT (v10.42) : revenu gratuit et invocations, vrai moteur

Outil : `node tools/sim-audit.mjs --profiles regulier --seeds 1,2,3 --days 180 --fast`
Le joueur dépense tickets et gemmes à chaque connexion (SPEND=1) ; chaque source de gemmes est comptée (GEMTRACE=1). Chaque case est la **moyenne des graines** (min–max entre parenthèses). Invocations de héros = bannières limitée + permanente ; familiers = bannière familiers. « Légendaires obtenus » = tirages SSR (doublons compris) ; « distincts » = Légendaires différents possédés, héros et familiers comptés séparément (l'audit les additionnait : 5 + 5 = « 10 différents »).

## F2P régulier (2 × 20 min/jour)

Graines : 1, 2, 3

| Mesure | Jour 30 | Jour 90 | Jour 180 |
|---|---|---|---|
| Invocations de héros | 250 (237–267) | 852 (834–884) | 2 014 (1 981–2 071) |
| Invocations de familiers | 67 (64–70) | 212 (211–214) | 416 (403–424) |
| Légendaires héros obtenus (tirages SSR) | 7 (5–11) | 22 (19–28) | 50 (41–63) |
| Légendaires familiers obtenus | 2 (1–3) | 7 (5–9) | 13 (10–15) |
| Légendaires héros distincts | 2 (1–3) | 4,3 (4–5) | 5 |
| Légendaires familiers distincts | 1,3 (1–2) | 3,7 (3–5) | 5 |
| Héros au maximum de copies | 14 | 15 | 16,7 (16–18) |
| Familiers au maximum de copies | 5,7 (4–7) | 7 | 8,3 (8–9) |
| Étape (record) | 140 (139–140) | 188 (184–190) | 545 (497–582) |
| Monde | 7 | 10 | 29 (26–31) |
| Renaissances | 1,7 (1–2) | 6,3 (6–7) | 12 |
| … dont jugées rentables par le jeu | 1,7 (1–2) | 6,3 (6–7) | 12 |
| … dont jugées PAS rentables | 0 | 0 | 0 |
| Gemmes gagnées (cumul) | 28 243 (27 135–29 888) | 92 937 (90 524–96 841) | 223 907 (219 296–230 921) |
| Part des gemmes : Combat (boss, événements) | 20 % | 26 % | 34,7 % |
| Part des gemmes : Donjons | 23,8 % | 20,2 % | 16,5 % |
| Part des gemmes : Achats (boutique) | 12,3 % | 11,3 % | 9,4 % |
| Part des gemmes : Gains hors ligne | 5,7 % | 7 % | 8,9 % |
| Part des gemmes : Expéditions | 11,1 % | 10,4 % | 8,6 % |
| Part des gemmes : Remboursement des doublons | 3,7 % | 5,8 % | 6,2 % |
| Part des gemmes : Piste du mois | 9,7 % | 7,6 % | 5,4 % |
| Part des gemmes : Missions | 5,1 % | 4,6 % | 4,1 % |
| Part des gemmes : Bonus de missions | 4 % | 3,6 % | 3,1 % |
| Part des gemmes : Connexion quotidienne | 3,4 % | 3,1 % | 2,6 % |
| Part des gemmes : Succès | 1,2 % | 0,5 % | 0,4 % |


# Bilan : application de l'équilibrage v10.40.0

Base : `main` @ 11958718 (v10.39.0). Diff unique : `v10.40.0.diff` (`git apply --binary`, tout sauf ce dossier).
L'analyse d'origine est dans `BILAN-analyse.md`.

## Ce qui a été fait
1. `correctifs-v10.40.diff` s'applique tel quel (aucune reprise à la main). Aucun autre chiffre n'a été changé.
2. Version **10.40.0** dans `package.json`, `package-lock.json` (2 endroits) et `src/version.js`.
3. Nouvelle section en tête de `docs/RELEASE_NOTES.md` (la v10.39.0 passe dans un bloc replié `<details>`).

## Tests
- Tests ciblés (`v1040-equilibrage`, `v1000`, `v9100`, `v1080`, `v1039-retour-moteur`, `v919`) : **59/59 réussis**.
- `npm test` complet : **1 635 tests, 1 632 réussis, 2 sautés, 1 échec** (`v1034-listes`, capture d'écran sous charge).
  Relancé seul : **réussi**. C'est l'instabilité déjà connue de ce test quand la machine est chargée.

## Repères (`tools/sim-butin.mjs --hours 4 --days 60`, sorties complètes dans `mesures/relance-graine*.txt`)

| Mesure | Graine 1 | Graine 2 | Graine 3 | Attendu |
|---|---|---|---|---|
| Monde 4 atteint | 2 h 02 | 2 h 32 | 2 h 05 | 2 h à 2 h 40 ✅ |
| Étape J7 · J14 · J30 · J60 | 109 · 121 · 137 · 157 | 114 · 120 · 140 · 160 | 113 · 121 · 139 · 155 | ±10 % ✅ |
| Renaissances (60 j) | 4 (J10, 24, 36, 52) | 3 (J12, 32, 45) | 4 (J12, 33, 47, 58) | 3 ou 4 ✅ |
| Améliorations par session (J2–14) | 1,12 | 1,04 | 1,04 | ≥ 1 ✅ |

- La graine 1 est **identique** octet pour octet à `mesures/apres-graine1.txt`.
- Pour les graines 2 et 3, tout est identique (étapes, puissance, Renaissances, butin) sauf le compteur « semaine x/7 » de la
  ligne de chaque jour. Il est **plus haut** dans la relance (6/7 ou 7/7 au lieu de 4/7 ou 5/7). Leurs fichiers `apres-` ont
  été mesurés avant la correction de l'écran des missions ; la graine 1, elle, l'a été après.

## Dans le vrai jeu (partie de fin ramenée à l'étape 130, palier de missions 1)
Onglet Missions › Semaine : « Terminer 6 donjons » à **6/6**, bouton « Récupérer » actif. Après le clic, la mission est
récupérée (`claimed: ["dungeons"]`) et la ligne passe en « Fait » (✔, liseré vert, 6/6). Aucune erreur JavaScript.
Captures (avant / après) : `captures/pc-1366x768-semaine-*.png` et `captures/tel-390x844-semaine-*.png`.

## Rien de nouveau à traduire, aucun changement d'interface.

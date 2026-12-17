# BILAN v10.48.4 : murs de progression des cycles suivants (suite du lot 3, audit v10.47 n° 6)

Branche `v10.48-murs-cycles`, partie de `main` (v10.48.3). Suite demandée par Erwann après la v10.48.1 : périodes de 16 à 21
jours sans record aux étapes 305, 555 et 655. Bilans précédents : `docs/bilans/`.

Étiquettes : **[SIM]** `tools/sim-audit.mjs` ; **[TEST]** test du dépôt ; **[CODE]** seulement lu dans le code.
Aucun vrai téléphone. Rien n'a été vérifié en jouant dans le vrai jeu : tout passe par la simulation et les tests.

## Causes trouvées

1. **[SIM] Retour au record après une Renaissance.** Le héros repart au niveau 1 et à l'étape 1, et ses améliorations
   repartent de zéro. En fin de partie, revenir au record prenait 4 jours (très actif) à 9 jours (régulier).
   La sonde `tools/audit-v1048/sonde-mur.mjs` (état d'une partie simulée, rejoué étape par étape) le montre : 4 jours
   après une Renaissance, le héros ne passe pas encore l'étape 296.
2. **[CODE] Renaissance conseillée trop tard à 10 min par jour.** Elle n'est conseillée qu'après 4 h de jeu sans record,
   soit 24 jours pour l'occasionnel. En simulation, celui-ci est resté 30 jours à l'étape 300.
3. **[SIM] Boss de l'étape 15 à partir du 2e cycle.** Les murs tombaient toujours sur le boss « dur » de l'étape 15 :
   - étape 305 (monde 4) ;
   - étape 425 (monde 9) ;
   - étape 555 (monde 5, cycle suivant) ;
   - étape 655 (monde 10).

   Essai avec ses PV à 0,5 au lieu de 0,85 (régulier, graines 1 et 3) : 9 jours au plus sans record, contre 17 à 21.

Essai écarté : ralentir la croissance des PV des ennemis après le 1er cycle (`PACE_CYCLE=0,99`). Le joueur va beaucoup
plus loin, mais le mur se déplace : 21 jours à l'étape 1 115.

## Ce qui change

| Changement | Où | Preuve |
|---|---|---|
| **Élan de Renaissance** : or et XP × 3 tant que le record d'avant la Renaissance n'est pas retrouvé. Affiché dans « Bonus du moment » (FR, EN, KO) | `core/boost.js` `rebirthRushMult`, `balance.rebirthRush` | [TEST] `v1048-lot3` |
| **Renaissance conseillée aussi après 3 jours réels sans record**, à condition d'avoir joué au moins 30 min depuis. La date réelle est posée sur le palier et gardée dans la sauvegarde | `core/rebirth.js` `stuckForDays`, `REBIRTH.stuckDays` | [SIM] |
| **Boss de l'étape 15 à 0,5 de PV au lieu de 0,85, à partir du 2e cycle**. Le 1er cycle ne change pas | `balance.stages.tiers.hard.hpAfterCycle`, `core/combat.js` | [TEST] `v1048-lot3` (rapport exact, 1er cycle identique) |
| **Gemmes du combat dégressives selon le record de toujours** (`records.bestStage`), et plus selon l'étape atteinte depuis la Renaissance | `core/gem-rules.js` | [SIM] |
| **Plus de gemmes pour un boss déjà battu avant la Renaissance**, comme pour un boss rejoué sous le record | `core/combat.js` | [SIM] |

Pourquoi les deux derniers points : avec plus de Renaissances, chaque remontée redonnait les gemmes de tous les boss,
multipliées par la prime de Renaissance (+ 50 % de récompense par Renaissance). Dans l'essai sans ces deux corrections,
on obtenait 300 invocations par mois pour l'occasionnel et 370 pour le régulier. Choix d'Erwann : corriger les gemmes,
puis fusionner.

Sauvegarde : un seul champ ajouté, la date réelle du palier (`plateau.t`). Il est facultatif et gardé à la lecture.
Une sauvegarde sans ce champ se charge comme avant : la règle des 3 jours démarre au prochain record.

## Simulation de contrôle [SIM]

`node tools/sim-audit.mjs --profiles occasionnel,regulier,tres-actif --seeds 1,2,3 --days 180 --fast --out docs/mesures/v10.48/v10.48.4-final`.
Tableaux : `docs/mesures/v10.48/comparaison-v10.48.4.md`.

| Profil | Plus long sans record v10.48.1 → **v10.48.4** | Invocations de héros par mois, M1 · M2-3 · M4-6 : v10.48.1 → **v10.48.4** (cible) | Record J180 |
|---|---|---|---|
| Occasionnel | 10 · 13 · 16 j → **16 · 20 · 17 j** | 216 · 185 · 196 → **236 · 259 · 252** (150 à 200) | 289-363 → 538-585 |
| Régulier | 13 · 17 · 21 j → **11 · 10 · 11 j** | 342 · 291 · 295 → **346 · 320 · 272** (300) | 521-606 → 732-770 |
| Très actif | 14 · 18 · 19 j → **14 · 7 · 7 j** | 559 · 560 · 717 → **539 · 460 · 352** (500) | 759-765 → 770-830 |

- **Tenu** : régulier et très actif, 14 jours au plus sans record.
- **Pas tenu** : l'occasionnel reste bloqué 16 à 20 jours, mais il va maintenant deux fois plus loin (étape 540 à 585 au
  jour 180 au lieu de 290 à 360). Ses murs sont plus tard, aux étapes 425 à 560. Ses invocations par mois dépassent la
  cible d'environ 25 % : 250 au lieu de 200.
- Très actif, mois 4 à 6 : 352 invocations par mois au lieu de 500. Les gemmes du combat baissent avec son record élevé
  (plancher 25 %), et les boss rebattus n'en donnent plus.

## Tests

- [TEST] `v1048-lot3` 7/7 (élan, boss de l'étape 15, migration de la courbe) ; `v1048-lot4b` ; boss et combat
  (`v1016`, `v1018`, `v1022`, `v1027`, `v1012-combat`) : 45/45.

## Reste à faire

- Occasionnel : 16 à 20 jours sans record aux étapes 425 à 560, et environ 250 invocations par mois. Pistes possibles :
  baisser un peu ses gemmes hors ligne (28 % de ses gemmes), ou adoucir aussi le boss « moyen » de l'étape 10 au-delà du
  1er cycle. Chaque essai coûte environ 1 h 20 de simulation.
- Rien de ceci n'a été joué dans le vrai jeu ni sur un téléphone.

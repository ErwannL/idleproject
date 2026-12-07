# v10.37.1 : téléphone, fiche d'équipement qui saute, coûts coupés, onglets du haut

Version de départ : **v10.37.0** (`main` @ 95b3b39e, identique à `correctifs-v10.37.0-complet.diff` appliqué sur la v10.35.0, à part les notes de version).
Testé dans le vrai jeu (Chrome, partie de fin de jeu), à la taille de ton téléphone (**347 × 768**, d'après tes captures) et en 390 × 844. Rien n'a été poussé sur GitHub.

## Ce qui n'allait pas, et pourquoi
| # | Ce que tu voyais | La cause | Ce qui change |
|---|---|---|---|
| 1 | 🔴 **La fenêtre saute quand tu es dedans** : tu descends dans « Détails de l'équipement », elle remonte toute seule en haut. | L'écran se redessine environ toutes les secondes (combat). Depuis la v10.36, toute la fiche défile d'un bloc, mais le jeu ne retenait que la position de la fiche elle-même, pas celle de sa zone qui défile : elle repartait en haut à chaque rendu. **C'était un oubli de mon correctif v10.36.** | Le jeu retient aussi la position des zones qui défilent *dans* la fiche. Si tu étais tout en bas, tu y restes, même quand la fiche s'allonge (après une amélioration, une ligne « Dégâts contre les boss » apparaît). |
| 2 | 🔴 **Quand tu améliores, la fenêtre disparaît et se décale.** | À chaque rendu, la fiche était recréée et **rejouait son animation d'entrée** (fondu depuis transparent + glissement de 14 px). On voyait l'écran Équipement à travers pendant 0,18 s. | Une fiche déjà ouverte qui est seulement redessinée ne rejoue plus son entrée. L'animation reste quand tu ouvres la fiche. |
| 3 | 🟠 **Coûts coupés** : « 12 M/18,4 K » sort du panneau. | En v10.36, j'avais mis le chiffre à côté de sa case : trop étroit pour les grands nombres. | Deux colonnes égales, case de 40 px, chiffre dessous, centré sur toute la largeur de sa colonne. |
| 4 | 🟠 **Onglets du haut** (Équipement, Améliorations, Compétences, Talents, Forge) : « Équipement » coupé sur les bords, « Améliorations » plus large que sa case, Forge collée à ✕. | Le texte restait en 12 px même sur un écran étroit (347 px). | Le texte suit la largeur de l'écran (10 px à 347 px, 11,3 px à 390 px, 12 px au plus), et chaque onglet prend la place de son nom. Plus rien ne déborde. |

Mesures (fiche ouverte, descendue tout en bas, 3 s d'attente puis « Améliorer ») :
- Avant : position 237 → **0** au bout de 3 s ; après « Améliorer » : **0**, la fiche à moitié transparente.
- Après : 237 → **237** ; après « Améliorer » : **295 = tout en bas** (la fiche s'est allongée), opacité 1 et position fixe pendant tout le clic.
- Toucher Améliorer / Reforger / Changer montre toujours les onglets (comme en v10.36).

Aucune valeur de jeu touchée. Sur PC, rien ne change : les règles CSS visent `#app.m-phone`, et dans le code, seule la mémoire de défilement des fiches change (les fiches du PC ne défilent pas et n'ont pas d'animation).

## Fichiers
- `correctifs-v10.37.1-telephone.diff` : `git apply correctifs-v10.37.1-telephone.diff` sur la v10.37.0.
  - `src/ui/ui.js` : `syncSheets` garde la position des zones qui défilent dans une fiche, et ne rejoue pas l'entrée d'une fiche déjà ouverte ;
  - `src/ui/v1036-equip-tel.css` : coûts en deux colonnes ;
  - `src/ui/v1037-tel-onglets.css` (nouveau, téléphone seulement), chargé juste avant `tel1029-lisible.css` (qui reste la dernière) ;
  - `tests/v1037-1-tel.test.js` (3 tests) et `tests/v1036-equip-tel.test.js` (l'ordre des feuilles est adapté).
- `images/01-fiche-ne-saute-plus-347.png` : avant / après, 3 s plus tard et après « Améliorer ».
- `images/02-onglets-du-haut-347.png` : onglets du haut avant / après.

## Tests
- Suite complète sur v10.37.0 + ce correctif : **1 509 tests, 1 509 passent**, 0 échec.
- 0 erreur dans la console (347 × 768, 390 × 844).

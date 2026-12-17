# BILAN v10.48.2 : corrections de l'audit global v10.47 — lot 2 (performance sur téléphone)

Branche `v10.48-lot2-perf`, partie de `main` après les lots 3 et 4 B (`210b93b`, PR #24). Source : `PROMPT-CORRECTIONS-v10.48.md`.
Bilans précédents : `docs/bilans/BILAN-v10.48.0.md` (lot 1), `docs/bilans/BILAN-v10.48.1.md` (lots 3 et 4 B).

Étiquettes : **[JEU]** vrai jeu dans Chrome sans écran (Playwright, téléphone 390×844 émulé, processeur ralenti × 4 par
Chrome) ; **[TEST]** test du dépôt ; **[CODE]** seulement lu dans le code.
**Aucun vrai téléphone n'a été utilisé. Une validation sur un vrai Android d'entrée de gamme reste à faire.**
Le ralentissement × 4 de Chrome imite un processeur lent, pas un GPU lent ni la mémoire d'un vrai téléphone.

Rien ne change au combat, aux récompenses ni à la sauvegarde.

## Ce qui change

| N° | Défaut du rapport | Correction |
|---|---|---|
| 10 (P1) | Combat à 12 images/s avec le processeur × 4 | Profilé à × 4 : 7 éléments réécrits à chaque image (même classe, même attribut, même texte) relançaient le calcul des styles de toute la page (règles `:has()` sur `body`), la traduction et les textes défilants. `src/ui/dom-calm.js` saute les écritures de classe et d'attribut qui ne changent rien ; les textes sont posés sans remplacer leur nœud ; la recharge des sorts n'est écrite que si elle change (1/90 de tour) ; le conseil du Sceau, le résumé du coffre de butin, la place du bandeau de la Chasse, la colonne sous le sol et la largeur du Sceau ne sont plus recalculés à chaque image ; en qualité baissée, une petite particule sur deux est dessinée |
| 13 (P1) | Menu Améliorations lent (rafraîchi en entier) | Le menu n'est redessiné que si le nombre de niveaux achetables d'une ligne « Max » change, et seules les lignes changées sont touchées (`morph`) ; prix et boutons restent mis à jour à part. Statistiques « après achat » mémorisées : redessin ≈ 20 % plus court |

## Mesures [JEU]

Scripts de l'audit relancés sur la même machine, sans autre charge, avant (`main`, `210b93b`) puis après, deux séries
chacun. Fichiers : `docs/mesures/v10.48/perf/`.

`perf.mjs 390x844` (15 s de combat dès le ralentissement, puis 10 s par menu ouvert) :

| Scène | × 1 avant | × 1 après | × 4 avant | × 4 après |
|---|---|---|---|---|
| Combat | 57 · 60 images/s, processeur 85 · 80 % | 60 · 60 images/s, processeur **64 · 67 %** | 12,4 · 13,6 | **24,2 · 25,8** |
| Inventaire ouvert | 60 · 59 | 60 · 60 | 37,6 · 44,3 | **51 · 55,3** |
| Améliorations ouvertes | 58,6 · 57,6 | 58,7 · 56,6 | 16,9 · 18,2 | **20 · 27,8** |
| Compagnons ouverts | 60 · 60 | 60 · 60 | 42,3 · 43,4 | 47,8 · 42,8 |
| Navigation entre menus | 58,3 · 57,8 | 58,5 · 58,6 | 30,4 · 28,6 | **34,1 · 39,1** |

Combat à × 4 **après réglage de la qualité automatique** (`tools/audit-v1048/steady.mjs 4` : 20 s d'attente, puis 15 s
mesurées ; trois essais chacun) : avant **16,9 · 17 · 14,8** images/s, après **33,2 · 37,4 · 34,1**. La cible de 30 images/s
est tenue une fois la qualité baissée. La qualité automatique descend d'un cran après environ 2 s et de deux crans après
environ 9 s (mesuré pendant le profilage) ; dans les 15 premières secondes, le combat tourne donc à environ 25 images/s.

`idlemenu.mjs 390x844` (40 s par phase, menu fermé ou ouvert) : temps de jeu **1,000 s par seconde** dans toutes les phases,
avant comme après, à × 1 et à × 4 (0,996 à 1,004 ; monstres par minute identiques).

Ouverture des menus : trop variable d'une série à l'autre (par ex. Améliorations à × 4 : 377 et 324 ms avant, 635 et 307 ms
après) pour en tirer une conclusion ; pas d'amélioration annoncée.

## Captures [JEU]

`docs/screenshots/v10.48/perf/` : combat et Améliorations en 360×640, 390×844 et 1366×768, avant (`main`) et après.
Même écran, 0 erreur JS. Les chiffres de dégâts et le butin varient d'une capture à l'autre (moment du combat).

## Tests

- [TEST] Tests liés (interface, combat, Améliorations, Sceau, butin, traductions) : 693/693 après mise à jour de
  `v1011` (le test lisait le code source et attend maintenant `statsAt(key, level + 1)`).
- [TEST] Suite complète avec les lots 3, 4 B et 5 fusionnés en local : 1 802/1 808, échecs traités dans le bilan v10.48.1.

## Reste à faire

- **Vérifier sur un vrai Android d'entrée de gamme** : images par seconde au combat, menu Améliorations ouvert, chauffe.
- Les 15 premières secondes à × 4, avant que la qualité baisse : environ 25 images/s. Baisser la qualité plus tôt changerait
  l'image sur les téléphones moyens ; pas fait.

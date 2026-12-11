# BILAN v10.44.0 : menus qui s'ouvrent vite et qualité automatique de la scène (prompt 2 de l'audit mobile et performance v10.43)

Branche `v10.44-menus-instantanes`, partie de `v10.43-menus-fluides` @ 48194439 (v10.43.0, pas encore fusionnée dans `main` :
cette PR est à fusionner **après** celle de la v10.43). Le bilan de la v10.43.0 est rangé dans `docs/bilans/BILAN-v10.43.0.md`.

Tout a été mesuré dans un Chrome sans écran et sans GPU (Playwright, Chromium 158), processeur ralenti ×4 pour imiter un
téléphone modeste. **Aucun vrai téléphone n'a été testé.** Le ralentissement ×4 est bruité : je donne des médianes de 3 et je
dis quand un gain n'est pas démontré.

## En bref

| | Avant (v10.43.0) | Après (v10.44.0) | Démontré ? |
|---|---|---|---|
| Ouverture d'un menu depuis le combat, moyenne des 15 menus, 390×844 ×4, « contenu affiché » | **529 ms** | **347 ms** (−34 %) | Oui (3 séries alternées, chaque série plus rapide) |
| Même chose, mesure du rapport v10.43 (« 2 images ») | 452 ms | 294 ms | Oui |
| Travail fait par `openTab` avant le dessin (onglet déjà vu) | 150 à 200 ms | 4 à 6 ms | Oui (traces) |
| Ouverture, téléphone récent (390×844 ×1), 300 ouvertures | 94 ms | 74 ms | Oui |
| Mémoire après 300 ouvertures (20 cycles) | 110,9 Mo | 111,1 Mo | Plafonne comme avant |
| Changement rapide d'onglets, 390×844 ×4 (images/s) | 22 | 27 | Modeste (§ 7) |
| Combat seul, 390×844 ×4, qualité auto (images/s) | 9 | 18 | Probable, sans GPU (§ 7) |

**But non atteint : moins de 200 ms sur téléphone modeste.** Après ce travail, un menu met en moyenne ≈ 350 ms (×4) à
s'afficher ; 5 menus sur 15 passent sous 340 ms, Objectifs (Carnet) à 236 ms. La raison est expliquée plus bas (§ Ce qui reste) :
avec ≈ 1,9 Mo de CSS (115 feuilles, 14 000 règles, 473 `:has()`), chaque recalcul de style d'un menu coûte 20 à 50 ms ×4, et une
image de jeu (scène + interface) en coûte déjà 60 à 100 ms ×4. Deux images au minimum : on est près du plancher sans toucher au CSS.

## 1. Mesure d'abord (sur la base v10.43.0)

Scripts copiés et adaptés dans `tools/audit-v1043/` (sortie dans `.audit-out/`, non suivi) :
- `latency.mjs` (du rapport) : ajout d'une 2e mesure, **« contenu affiché »** : comme un vrai toucher (`userAt`), jusqu'à l'image
  qui suit le premier rendu du panneau de **cet** onglet. L'ancienne mesure (« 2 images ») s'arrêtait parfois avant que le panneau
  soit dessiné (l'image d'après montrait encore l'ancien contenu).
- `perf-menus.mjs` (du rapport) : `WARM=` (temps d'attente avant la mesure du combat, pour laisser la qualité auto se régler),
  `QPREF=` (impose le réglage de qualité), colonne `quality`.
- Nouveaux : `open-profile.mjs` (profil d'UNE ouverture), `open-trace.mjs` (chaque recalcul de style / mise en page d'une
  ouverture et la fonction qui l'a forcé), `same-render.mjs` (même rendu avant/après, voir § 4).

**Ce que les traces ont montré** (Inventaire, Améliorations, Apparences, Objectifs, les plus lents) : `renderPanel` ne prend que
30 à 70 ms ×4 de JavaScript. Le reste vient de **recalculs complets des styles forcés au milieu de l'ouverture** : le code change
des classes (`panel-open`, `page-ui`…), puis relit une taille (`clientWidth`, `getBoundingClientRect`, `offsetWidth`,
`getComputedStyle`, `scrollTop`), ce qui oblige le navigateur à tout recalculer tout de suite ; puis il rechange une classe, relit,
etc. Une ouverture de l'Inventaire en faisait **6 à 9**, chacune de 15 à 60 ms ×4 :

| Lecture forcée (avant) | Où | Coût ×4 |
|---|---|---|
| `root.clientWidth` (téléphone ou PC ?) ×3 | `syncMPhone`, `pageActive`, `pageNarrow` | 17–29 ms chacune |
| `root.clientHeight` (grand panneau ?) | `panelTallFor` | 29 ms |
| position des onglets, du panneau, de la mini-fenêtre | `placePage`, `syncPage` (`--pg-top-h`) | 17–62 ms |
| bornes des fiches (`getComputedStyle(panel).top`) | `syncMPhone` | 17–36 ms |
| onglets du haut : flèches, noms courts, centrage | `renderSubtabs` (`edge`, `fit`, `center`) | 11–53 ms |
| icônes animées des onglets (lecture puis écriture par bouton) | `syncIcons` / `iconLayer` | 29–57 ms |
| relance d'animation (`void el.offsetWidth`) | `pulse` (ouverture du panneau) | 23 ms |
| `body.scrollTop` lu **avant** de remplacer le contenu | `renderPanel` | 27–48 ms |
| `offsetParent` des portraits animés, de la bande, pièces d'or | `animateMenus`, `copyFrame`, `killCoinsFx` | 26–40 ms |

## 2. L'approche retenue (la plus sûre) et celle écartée

**Retenue : « lire les tailles après l'image », sans changer le HTML d'aucun panneau.**
- `src/ui/after-paint.js` (nouveau) : `afterPaint(clé, fn)` joue une mesure juste après l'image affichée (la mise en page est
  faite : la lecture ne coûte presque rien) ; `setVar` n'écrit une variable CSS que si elle change.
- Taille de `#app` gardée par le `ResizeObserver` existant (`ui.rootBox()`), relue nulle part ailleurs.
- Mesures qui ne changent qu'avec la forme de l'écran (placement de la page, bornes des fiches, noms courts et position des
  onglets du haut) : faites tout de suite **la première fois** pour une forme donnée, puis reprises de la mémoire et revérifiées
  après l'image. Le rendu est donc identique dès la première image.
- Lectures groupées avant les écritures (icônes animées), relance d'animation seulement si elle tourne encore, position de
  défilement suivie par l'événement `scroll` (plus lue ni réécrite pour rien), cadres de la bande du téléphone relus après l'image.
- L'image où le panneau est redessiné après un geste du joueur ne dessine pas la scène (elle est dessinée à l'image suivante ;
  la simulation, elle, tourne toujours).

**Essayée puis écartée : garder le DOM des 3 derniers onglets.** Je l'ai codée (contenu mis de côté en quittant l'onglet, remis
puis mis à jour sur place par `morph` au retour). Mesure en alternant Équipement et Améliorations (×4, médianes de 5) :
**189 ms sans, 245 ms avec**. Un contenu remis dans la page doit de toute façon être restylé en entier (le navigateur oublie les
styles d'un élément retiré du document), et la comparaison `morph` s'ajoute. Elle ajoutait aussi un risque (écouteurs posés
deux fois par certains `afterRender`, comme la recherche des Talents). **Retirée**, rien n'en reste dans le code.

**Construire les longues listes par morceaux** : pas fait. Le JavaScript qui génère le HTML ne coûte que 10 à 20 ms ×4
(Améliorations : ≈ 45 ms) ; le coût est dans le style, que des morceaux n'auraient pas réduit.

## 3. Onglet par onglet (commits)

Les corrections sont dans le chemin commun d'ouverture (`openTab`, `syncPage`, `renderPanel`), donc elles valent pour tous les
onglets ; aucun panneau n'a été réécrit. Commits :
1. `v10.44 (1)` : taille de `#app` en mémoire, placement de page et bornes des fiches après l'image ; scripts de mesure.
2. `v10.44 (2)` : onglets du haut, icônes animées, relance d'animation, défilement, portraits animés (`animator.js`),
   `icon-sharp.js` après l'image, Veillée (`vigilAllowed` évalué en dernier).
3. `v10.44 (3)` : image d'ouverture sans dessin de la scène, `scrollTop` ni lu ni écrit pour rien, cadres de la bande.
4. `v10.44 (4)` : qualité automatique de la scène, test `v1044-menus`, outil « même rendu ».

Ouverture depuis le combat, 390×844 ×4, **médianes de 3 séries alternées avant/après** (`docs/mesures/v10.44-ouverture-*.json`) :

| Menu | « 2 images » avant → après | « contenu affiché » avant → après |
|---|---|---|
| Équipement (inventory) | 652 → 313 | 773 → **386** |
| Améliorations | 663 → 451 | 754 → **526** |
| Compétences | 496 → 289 | 601 → 357 |
| Talents | 461 → 323 | 632 → 397 |
| Forge | 423 → 287 | 560 → 331 |
| Compagnons | 402 → 295 | 442 → 330 |
| Invocation | 444 → 300 | 496 → 322 |
| Boutique | 427 → 302 | 507 → 407 |
| Missions (Objectifs › Plus tard) | 665 → 527 | 737 → **618** |
| Objectifs (Carnet) | 406 → 207 | 481 → **236** |
| Donjons | 509 → 298 | 571 → 380 |
| Événement (page de la fête) | 115 → 49 | 136 → 87 |
| Apparences (looks) | 446 → 333 | 467 → **383** |
| Expéditions | 324 → 314 | 362 → 336 |
| Bastion | 411 → 388 | 449 → 500 |
| **Moyenne** | **452 → 294** | **529 → 347** |

Gain net sur 13 menus. **Pas de gain démontré** pour Expéditions (dans le bruit) et le **Bastion** (449 → 500 en médiane, dans le
bruit des 3 séries : 436 à 1 251 avant) : son rendu fait des mesures propres (`fitMap`, carte montrée entière) que je n'ai pas
touchées. Améliorations reste lent (526) : son rendu calcule une prévision du prochain boss et ≈ 45 ms ×4 de gains par
amélioration ; Missions (618) a la plus longue liste.

## 4. Même rendu, mêmes actions

- `tools/audit-v1043/same-render.mjs` : pour 15 menus en 390×844 et 1366×768, empreinte de la structure du panneau (balises et
  classes, sans les chiffres), des onglets du haut (dont les noms courts `use-short`), des classes de `#app`, des variables de
  placement (`--page-bottom`, `--pg-top-h`, `--m-sheet-top`…) et du défilement. **Avant et après : identiques**, sauf des pastilles
  « ! » d'amélioration qui dépendent de l'or du moment ; deux passages de la même version donnent les mêmes écarts.
- Captures avant/après des menus lents dans `docs/captures-v1044/{avant,apres}/` (390×844 réduites à 1/2,6, et 1366×768).
- Pièges du prompt vérifiés : champs tapés (`this.typed`, inchangé), défilement mémorisé (`pendingScroll` : test « défilement
  retrouvé » en téléphone et PC), rangées de pastilles (`CHIP_ROWS`, la mémoire est lue avant la taille), fiches déplacées
  (`.m-sheet`, inchangé), pied doré (`footDock`, `fillDock`, inchangés), vignettes animées (`startVignettes`, inchangé).
- Zéro erreur JavaScript dans toutes les mesures et captures.

## 5. Qualité automatique de la scène (B-6 n° 3)

- `src/render/scene-quality.js` (nouveau) : sous 30 images/s pendant 5 s **en combat** (aucun menu, rien qui couvre la scène,
  fenêtre visible) → un cran plus bas ; 30 s au-dessus de 50 → un cran plus haut. 3 crans : densité de pixels ×1, ≈ ×¾, ≈ ×½
  (toujours un nombre entier de pixels par pixel du jeu). Redescendre moins d'une minute après être remonté bloque les remontées
  5 minutes (pas de va-et-vient). Rien ne change sous un menu : le cadrage du combat y reste figé.
- La toile garde **la même taille à l'écran** et le même cadrage ; seule sa finesse baisse (`src/render/scene.js`, `resize`).
- **Visible et désactivable** : Paramètres › Interface › **Qualité de la scène** (Auto, Haute, Allégée, Basse) avec « En ce
  moment : … ». Un message le dit quand l'auto baisse la qualité (au plus une fois toutes les 10 minutes).
- C'est un réglage de l'appareil (`src/ui/prefs.js`), **pas un champ de sauvegarde** : aucune migration nécessaire.
- **Simulation non touchée** : `tick()` passe avant la qualité dans `frame()`, `applySceneQuality` ne lit ni n'écrit la partie,
  `scene-quality.js` ne connaît pas la simulation (vérifié par `tests/v1044-menus.test.js`). Dans le vrai jeu, la partie avance
  pareil en qualité basse.

Combat seul, 390×844 ×4 (1 mesure chacun, `QPREF=high` contre auto) : toile 1024×1920 → 512×960, images/s 11 → 12 et 8 → 10,
95ᵉ centile 167 → 133 ms et 200 → 183 ms. **Gain faible** : sans GPU, la scène coûte surtout en appels de dessin (JavaScript), pas
en pixels. Sur un vrai téléphone (dessin par le GPU, écran 2,6× plus dense) le gain devrait être différent : **non mesuré**.

## 6. Mémoire (session longue)

`latency.mjs long 390x844:1 20` : 20 cycles des 15 menus (300 ouvertures), ramasse-miettes forcé avant chaque relevé
(`docs/mesures/v10.44-session-longue-*.json`).

| | Début | après 5 cycles | 10 | 15 | 20 | Nœuds DOM | Écouteurs |
|---|---|---|---|---|---|---|---|
| Avant | 107,2 Mo | 109,7 | 110,4 | 110,7 | 110,9 | 516 → 741 | 114 → 125 |
| Après | 108,0 Mo | 109,8 | 110,7 | 111,9 | 111,1 | 513 → 739 | 115 → 126 |

La mémoire plafonne comme avant (≈ 111 Mo), nœuds et écouteurs ne grandissent pas d'un cycle à l'autre. +1 écouteur fixe (le
suivi du défilement du panneau). Comme aucun cache de panneaux n'a été gardé, le risque principal du prompt n'existe plus.

## 7. Mesures perf-menus (médianes de 3)

`perf-menus.mjs` (`SCEN=1-combat,2-menu,4-changements REPS=3 WARM=15000`, 6 s par mesure ; `docs/mesures/v10.44-perf-*.json`).
Le combat est mesuré après 15 s de combat, pour laisser la qualité automatique se régler (« qualité après » : 0 = haute, 2 = basse).

| Config | Scénario | images/s avant → après | p95 (ms) | CPU % | scène ms/s | qualité après | simRatio après |
|---|---|---|---|---|---|---|---|
| 390x844×4 | 1. combat | 9 → 18 | 200 → 133 | 103 → 100 | 113 → 153 | 2 | 1.01 |
| 390x844×4 | 2. menu (Équipement) | 33 → 41 | 67 → 83 | 100 → 95 | 105 → 86 | 2 | 1.01 |
| 390x844×4 | 4. changement rapide | 22 → 27 | 133 → 133 | 101 → 99 | 54 → 69 | 2 | 1.02 |
| | erreurs JS | 0 → 0 | | | | | |
| 360x640×4 | 1. combat | 14 → 27 | 150 → 117 | 103 → 103 | 153 → 223 | 2 | 1.02 |
| 360x640×4 | 2. menu (Équipement) | 41 → 37 | 50 → 83 | 100 → 91 | 98 → 86 | 2 | 1.02 |
| 360x640×4 | 4. changement rapide | 20 → 27 | 150 → 100 | 101 → 98 | 77 → 90 | 2 | 1.01 |
| | erreurs JS | 0 → 0 | | | | | |
| 1920x1080×1 | 1. combat | 59 → 59 | 17 → 17 | 51 → 53 | 110 → 102 | 0 | 1 |
| 1920x1080×1 | 2. menu (Équipement) | 60 → 59 | 17 → 17 | 27 → 28 | 43 → 31 | 0 | 1 |
| 1920x1080×1 | 4. changement rapide | 24 → 27 | 67 → 67 | 34 → 36 | 24 → 31 | 0 | 1.01 |
| | erreurs JS | 0 → 0 | | | | | |

Lecture honnête :
- **Combat sur téléphone modeste : gain probable** (9 → 18 et 14 → 27 images/s en médiane ; séries 8/9/16 → 8/18/28 et
  11/14/17 → 14/28/27). La qualité auto est descendue au cran 2 dans les deux cas. Le coût de la scène par seconde monte, parce
  qu'elle est dessinée plus souvent. Sans GPU, je ne sais pas si un vrai téléphone gagnerait autant.
- **Changement rapide d'onglets : 22 → 27 et 20 → 27 images/s**, au-dessus du seuil de 20 visé. Attention : dans ce conteneur,
  l'« avant » était déjà à 20–22 (le rapport mesurait 8–9 sur une autre machine), et ce scénario ne redessine le panneau qu'une
  fois par seconde (voir § 8). Gain modeste.
- **Menu ouvert (Équipement) : pas de gain démontré** (33 → 41 et 41 → 37, séries très dispersées : 14 à 51).
- **PC 1920×1080 : rien de dégradé** (59–60 images/s en combat et en menu, avant comme après ; qualité restée haute).
- **Idle** : temps simulé / temps réel = 1,00 à 1,02 partout après. Zéro erreur JavaScript.

## 8. Ce qui reste, et ce que je n'ai pas pu vérifier

- **Objectif < 200 ms non atteint** sur téléphone modeste émulé (≈ 350 ms en moyenne). La cause restante est le **CSS** : 115
  feuilles, 1,9 Mo, 14 000 règles dont 473 `:has()`. Chaque recalcul des styles d'un menu (≈ 300 éléments) coûte 20 à 50 ms ×4,
  et l'ouverture en garde au moins un, plus la peinture. Piste (P1, plusieurs jours) : fusionner les feuilles par écran et retirer
  les `:has()` posés sur `#app` ou `body` (chaque changement dans le panneau réévalue alors tout le document). À mesurer règle par
  règle, avec captures, car c'est là que vivent tous les correctifs de cadrage.
- Améliorations (prévision du boss calculée au rendu) et Missions (longue liste) restent les plus lents.
- Bastion et Expéditions : pas de gain démontré.
- La mesure « changement rapide » de `perf-menus.mjs` (scénario 4) appelle `openTab` sans geste du joueur : le panneau n'y est
  redessiné qu'une fois par seconde (règle `RENDER_THROTTLE_MS`), elle mesure donc surtout le coût de `openTab`, pas celui du
  rendu. Je l'ai gardée telle quelle pour comparer avec le rapport.
- **Rien n'a été mesuré sur un vrai téléphone** (ni la qualité auto, ni la chauffe). Pour le faire : `chrome://inspect` sur le PC
  avec le téléphone branché, onglet Performance pendant 10 s, en ouvrant Équipement, Améliorations et Objectifs.
- Aucune fonctionnalité retirée. Aucune probabilité ni récompense changée. Aucun champ de sauvegarde ajouté.

## Tests

- Nouveau : `tests/v1044-menus.test.js` (8 tests) : crans de qualité, règles 30 i/s × 5 s et 50 i/s × 30 s, hors combat, pas de
  va-et-vient, **idle intact** (tick avant la qualité, aucune lecture de la partie), absence des lectures forcées dans le chemin
  d'ouverture, `afterPaint`, traductions, et un test dans le vrai jeu (390×844 et 1366×768 : 4 menus lents ouverts et rendus,
  onglet du haut allumé, page placée, défilement retrouvé, qualité basse = toile moins dense de même taille, partie qui avance,
  réglage visible dans Paramètres, retour en Auto).
- `tests/v1043-cadrage.test.js` : le test de version ne fige plus « 10.43.0 » (même principe que v1042) ; `tests/v1043-fluide.test.js` reste vert.
- Suite complète, 2 passes : **1 604 tests sans navigateur réussis, 0 échec** (1 ignoré, déjà ignoré avant) ; **23 fichiers
  Playwright (128 tests), 2 en parallèle : 126 réussis, 1 échec, 1 ignoré**. L'échec (`v1039-ouvriers`, vrai jeu PC 1920 : fiche du
  Bastion) **réussit relancé seul (12/12)** : c'est le manque de temps sous charge déjà connu, pas une régression. Les appels à
  ascendrya.com sont refusés par le réseau du conteneur (sans effet sur les tests).

## Version

**10.44.0** : `package.json`, `package-lock.json`, `src/version.js` ; note de version dans `docs/RELEASE_NOTES.md` (français,
anglais, coréen), la 10.43.0 repliée.

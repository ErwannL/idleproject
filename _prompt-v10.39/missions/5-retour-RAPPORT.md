# Donner envie de revenir : butin, sessions courtes, retour (v10.38.0)

Version testée : `main` @ 83171d4 (v10.38.0), dépôt ErwannL/idleproject.
Méthode : le compte test du jeu (`tools/sim-compte.mjs`, vrai moteur) joué 4 h d'affilée puis 14 jours à 2 connexions
de 20 min (8 h et 19 h), avec en plus un relevé de chaque objet tombé, de chaque amélioration et de chaque retour hors
ligne. Script : `sim-butin.mjs` (à poser dans `tools/`, même usage que `sim-compte.mjs`, plus `GEAR=1` et `FARMTEST=1`).
Le rééquilibrage v10.37 est bien dans cette version : mêmes repères que son bilan (monde 4 vers 2 h 20, étape 120 au jour 14).

## En bref

Les premières heures sont bonnes : 9 objets sur 11 sont des améliorations dans la première demi-heure. Mais **le
butin meurt après 2 h 30 de jeu**, et à partir du jour 6 **l'écran ne montre presque plus rien** : le héros tape le
même monstre pendant une à deux minutes. Le retour après une nuit donne **un seul objet**. Ce sont les trois raisons
principales pour lesquelles un joueur n'a pas envie de « jouer 5 minutes » une fois passé le premier jour.

Les outils de routine demandés par les études sont déjà là (Carnet du jour, Roue, Chasse rapide, 7 premiers jours,
Rangs, objectifs de session) : je ne propose pas d'en ajouter. Le problème est ce qui se passe **pendant** la session
et **au moment du retour**.

## Ce que le compte test a trouvé

### 1. 🔴 Le héros reste coincé à l'étape la plus dure : écran mort, peu d'or, peu de butin

Au mur (jour 6 et après), en 20 min de session, le héros bat **12 à 57 monstres** (jour 8 : 10 394 coups pour 12 monstres,
près de 100 s par monstre). Le jeu le laisse à son étape record, et le hors-ligne mesure aussi le rythme à cette étape
(il ne recule que si le héros meurt ou ne tue rien).

Même partie, jour 9, 5 minutes de combat à chaque étape :

| Étape | Monstres / min | Or / min | Objets / h |
|---|---|---|---|
| 114 (record) | 1,8 | 1,2 × 10⁵ | 12 |
| 109 (−5) | 7,6 | 4,8 × 10⁵ | 12 |
| 104 (−10) | 19,8 | 7,2 × 10⁵ | 24 |
| 99 (−15) | 37,8 | **7,9 × 10⁵ (×6)** | **96 (×8)** |
| 94 (−20) | 41,4 | 6,0 × 10⁵ | 84 |

Reculer de 15 étapes donne 20 fois plus de monstres à l'écran, 6 fois plus d'or et 8 fois plus d'objets. Le joueur ne
le sait pas, et rien ne le lui propose. Le hors-ligne de la nuit passe de 30 000 monstres (jour 2) à **693** (jour 15).

### 2. 🔴 Le butin n'améliore plus rien après le premier jour

| Moment | Objets tombés | Améliorations |
|---|---|---|
| 0–30 min | 11 | 9 |
| 30–60 min | 10 | 5 |
| 60–150 min | 34 | 7 |
| 150–240 min | 9 | **0** (93 min sans amélioration) |
| Jours 2 à 15 (28 sessions) | 143 | **4** en 14 jours |

Au jour 14, le héros porte **6 Légendaires renforcés +10** (niveaux 80 à 115). Sur 2 000 objets tirés à l'étape 120,
**2,1 %** sont une amélioration, et ce sont tous des Légendaires frais. Comme seuls 6 % du butin courant sont
Légendaires et qu'il tombe ~5 objets par session, le joueur voit une flèche verte **environ une fois tous les 5 jours**.
Les renforts (+12 % par niveau, 10 niveaux) bloquent tout objet neuf : un Légendaire de niveau 120 sans renfort perd
contre un Légendaire de niveau 106 +10.

La suite existe pourtant (5 Légendaires → Mythique par la fusion), mais le joueur ne voit pas qu'un Légendaire
« inutile » le rapproche d'un Mythique.

### 3. 🔴 Le retour après une nuit : un seul objet, le reste fondu en or sans le dire

`offline.maxItems = 1` : après 10 à 20 h d'absence, le joueur reçoit **0 ou 1 objet** (jours 14 et 15 : 0, 1, 0, 0).
Les 137 à 831 autres objets sont convertis en or, et l'information est cachée sous le bouton « i ». L'écran de retour
montre de l'or, de l'XP, des gemmes, des éclats : aucun coffre à ouvrir, aucune surprise. C'est pourtant le moment
le plus important de la journée pour un idle (étude « retour quotidien », ingrédient 3 : un moment de chance).

### 4. 🟠 Plus de flèche verte, plus de raison d'ouvrir l'équipement

Pendant les sessions du jour 6 au jour 15, les gains de puissance à la connexion tombent à 0 % (équipement) et
0 à 13 % (forge, renforts). Les sessions ne se terminent sur aucun « je suis plus fort ».

## Ce que je propose (dans l'ordre)

| # | Proposition | Ce que le joueur ressent | Risque d'équilibrage |
|---|---|---|---|
| 1 | **Chasse intelligente** : au mur (pas de record depuis 3 min, ou plus de 6 s par monstre), le héros recule tout seul vers l'étape la plus rentable (or/min mesuré, recul plafonné), avec un bandeau « Le héros s'entraîne à l'étape 99 · ×6 d'or ». Il retente le record toutes les 5 min et après chaque amélioration. Le hors-ligne mesure à cette même étape. Interrupteur dans ⚙. | L'écran redevient vivant (20 à 40 monstres/min), l'or et le butin reviennent | 🔴 Fort : l'or au plateau peut monter ×3 à ×6. À compenser (voir prompt) |
| 2 | **Coffre du Camp** au retour : un vrai coffre à ouvrir (1 objet par tranche de 2 h, 8 au plus), objets révélés un par un du moins rare au plus rare, flèche ▲ et « +X % » sur les améliorations, puis « 312 autres objets fondus : +1,2 M or ». | Le moment de chance quotidien | Faible : quelques objets de plus, l'or total ne change pas |
| 3 | **Jauge de fusion sur le butin** : chaque Épique ou Légendaire non équipé affiche sa place dans la prochaine fusion (« Arme Légendaire 3/5 → Mythique »), sur le coffre de la scène, dans le Coffre du Camp et dans le sac. Bouton direct vers la fusion à 5/5. | Un Légendaire n'est plus jamais « inutile » | Nul (affichage) |
| 4 | **Héritage des renforts** : à l'équipement d'un objet de même place et de rareté au moins égale, ses renforts passent au nouvel objet (gratuit, ou 50 % des éclats). | Un Légendaire de niveau plus haut redevient une vraie amélioration | 🟠 Moyen : à mesurer |
| 5 | **Garantie d'amélioration** : si 30 min de jeu actif passent sans amélioration, le prochain boss donne un objet qui en est une (même logique que le « premier objet » du débutant, `combat.js`). | Une flèche verte au moins toutes les 30 min | Faible |

Garde-fous : rien sur la Renaissance, les Sceaux ni les missions de la v10.37. Le premier plateau doit rester le
monde 4 vers 2 h 20, et les repères du compte test (jours 2, 7, 14, 30, 60) doivent rester à ±10 % d'étapes.

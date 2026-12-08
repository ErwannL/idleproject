# Prompt : donner envie de revenir (butin, écran vivant, retour) — à partir de la v10.38.0

## Agents à lancer

**2 agents, l'un après l'autre** (le 2e affiche ce que le 1er calcule) :

| Agent | Modèle | Travail | Pourquoi ce modèle |
|---|---|---|---|
| 1. Moteur et équilibrage | **Claude Opus 5.5** (`claude-opus-5-5`) | Parties A, B, C, D (logique) + mesures avant/après | Touche au combat, au hors-ligne et à l'économie : une erreur casse le rééquilibrage v10.37 |
| 2. Mise en scène | **Claude Sonnet 5.5** (`claude-sonnet-5-5`) | Parties E, F, G (écrans PC et téléphone) + captures | Travail d'interface bien cadré, sur des fonctions déjà prêtes |

L'agent 1 finit par une relecture du travail de l'agent 2 (tests + compte test relancé une fois).

---

## Contexte (pour les deux agents)

Jeu : Ascendrya, RPG idle gacha en pixel art (PC et téléphone). Dépôt `ErwannL/idleproject`, base `main` @ 83171d4
(v10.38.0). Réponds et écris en français simple. Ne pousse rien sur `main` : travaille sur une branche, livre un diff et un
`BILAN.md`.

Rapport complet : `envie-de-revenir-v10.38/RAPPORT.md` (dossier du projet). Outil de mesure : `envie-de-revenir-v10.38/sim-butin.mjs`
à copier dans `tools/` (même usage que `tools/sim-compte.mjs`, plus `GEAR=1` pour l'équipement porté et `FARMTEST=1` pour
le rendement par étape).

Ce qui a été mesuré (graine 1, 4 h puis 14 jours à 2 × 20 min) :
- Au mur (jour 6+), le héros reste à son étape record : 12 à 57 monstres par session de 20 min (≈ 100 s par monstre).
  15 étapes plus bas : ×20 monstres, ×6 or, ×8 objets. Le hors-ligne mesure aussi à l'étape record (`measureFarmRate`).
- Butin : 21 améliorations dans les 4 premières heures, **0** entre 2 h 30 et 4 h, **4 en 14 jours**. Au jour 14 le héros porte
  6 Légendaires +10 ; seuls 2,1 % des objets neufs sont meilleurs (les renforts bloquent tout objet neuf).
- Retour hors ligne : `offline.maxItems = 1`, donc 0 ou 1 objet par nuit, le reste fondu en or et caché sous « i ».

**À ne pas casser** (rééquilibrage v10.37, voir `equilibrage-v10.37.0/BILAN.md`) : Renaissance proposée seulement quand
elle est rentable, Sceaux de monde, paliers des missions, début rapide (`campaign.early`), plafond des coups de boss.
Repères à garder à **±10 %** avec `node tools/sim-compte.mjs --hours 4 --days 60` (graines 1, 2 et 3) : monde 4 vers 2 h 20 ;
étape au jour 2, 7, 14, 30 et 60 (graine 1 : 80, 110, 120, 140, 160) ; nombre de Renaissances (graine 1 : 4).
Note les valeurs **avant** tes changements, sur les trois graines, avant d'écrire du code.

---

## Agent 1 — Moteur et équilibrage (Opus 5.5)

### A. Chasse intelligente (au mur)
- Nouvelle fonction dans `src/core/` (par ex. `smart-hunt.js`) : `bestFarmStage(state)` mesure quelques étapes sous le record
  (−0, −3, −6, −10, −15, −20 ; jamais de boss, jamais sous l'étape 1) avec la vraie simulation courte (comme `measureAt` dans
  `offline.js`, à exporter ou partager) et renvoie celle qui rapporte le plus d'or par minute, avec ses chiffres (monstres/min,
  or/min, objets/h, rapport à l'étape record). Résultat mis en cache (pas plus d'une mesure par 5 min de jeu).
- Déclenchement : pas de nouveau record depuis 3 min de jeu actif **ou** plus de 6 s par monstre en moyenne sur la dernière minute.
  Le héros descend à l'étape choisie (`autoAdvance` coupé), puis retente le record : toutes les 5 min, et tout de suite après
  une amélioration d'objet, un renfort, un talent ou un niveau de compagnon. S'il bat le record, la chasse s'arrête.
- Le hors-ligne et la Chasse rapide utilisent la même étape (`measureFarmRate`).
- Réglage dans ⚙ « Chasse intelligente » (activé par défaut), et le joueur garde la main : choisir une étape à la main coupe la
  chasse jusqu'au prochain record.
- **Équilibrage** : cette chasse augmente l'or et le butin au plateau. Mesure l'effet avec `sim-compte`, puis compense pour rester
  dans les ±10 % : d'abord en plafonnant le recul (par ex. étape où un monstre tombe en ≤ 3 s, au plus 10 étapes), ensuite
  si besoin par `goldGrowth` ou le coût des améliorations au-delà du monde 4. Le but est que le joueur **voie** plus de combat
  et plus de butin, pas qu'il avance deux fois plus vite. Dis dans le bilan ce que tu as choisi et pourquoi.

### B. Butin du retour hors ligne
- `computeOfflineRewards` : nombre d'objets réels = 1 par tranche de 2 h comptée, 8 au plus (Chasse rapide : 2). Le surplus
  reste converti en or comme aujourd'hui : **l'or total ne doit pas changer**. Renvoie aussi le nombre d'objets fondus et leur or.
- Marque chaque objet : `isUpgrade`, gain de puissance en % (`heroGains` ou `statsWithItem`), et sa place dans la fusion (C).

### C. Jauge de fusion
- Fonction `fusionProgress(state, item)` → `{ have, need, next }` (ex. arme Légendaire 3/5 → Mythique), à partir de
  `fusionPool` / `fusionRule` de `forge.js`. Pour Épique, Légendaire et Mythique.

### D. Héritage des renforts et garantie d'amélioration
- À l'équipement d'un objet de même place et de rareté au moins égale, ses renforts (`upgrades`, `boosts`, effets renforcés)
  passent au nouvel objet, dans la limite de `maxUpgrades` de sa rareté ; l'ancien objet les perd. Coût : 50 % des éclats déjà
  dépensés (règle à confirmer par la mesure). `isUpgrade` et `equipBest` comparent l'objet **avec** les renforts hérités, sinon
  la flèche verte n'apparaît jamais.
- Garantie : après 30 min de jeu actif sans amélioration ramassée, le prochain boss ou élite vaincu donne un objet qui est une
  amélioration (même méthode que le « premier objet » du débutant dans `combat.js`, 120 essais au plus). Compteur dans la sauvegarde.
- Migration de sauvegarde si un nouveau champ est ajouté (voir les `migrations-*.js`).

### Mesures et tests (agent 1)
- Relance `sim-butin.mjs --hours 4 --days 14` et `sim-compte.mjs --days 60` sur les graines 1, 2, 3. Objectifs :
  au moins une amélioration ramassée par session de 20 min en moyenne du jour 2 au jour 14 (avant : 4 en 28 sessions) ;
  au moins 15 monstres/min au mur (avant : 1 à 3) ; repères v10.37 à ±10 %.
- Tests `node --test` pour A, B, C, D (dont : or total hors ligne identique, héritage qui ne crée pas de renforts, garantie
  qui se remet à zéro). `npm test` complet une fois à la fin ; ensuite ne relance que les tests qui échouent.
- `BILAN.md` : tableau avant/après, choix de compensation, ce qui reste à décider.

---

## Agent 2 — Mise en scène (Sonnet 5.5), après l'agent 1

Lis le `BILAN.md` de l'agent 1 et utilise ses fonctions ; ne change aucun chiffre d'équilibrage.

### E. Coffre du Camp (écran de retour, `showOffline` dans `src/ui/ui.js`)
- Le coffre de la scène (`src/render/loot-chest.js`, images `art104/loot_chest_lid_N.png`) sert d'écran de retour : un appui
  ouvre le coffre, les objets sortent un par un du moins rare au plus rare (≈ 0,3 s chacun, un appui passe tout), lueur à la
  couleur de la rareté, flash et cloche pour un Légendaire ou mieux.
- Sur chaque objet : ▲ vert et « +X % puissance » si c'est une amélioration, sinon sa jauge de fusion (« 3/5 → Mythique »).
- Sous les objets, une ligne visible (plus cachée sous « i ») : « 312 autres objets fondus : +1,2 M or ».
- Boutons : « Tout équiper » (s'il y a des améliorations), puis « Récupérer » et « ×2 » comme aujourd'hui.
- Même chose pour la Chasse rapide. « Réduire les animations » : pas d'ouverture animée, tout s'affiche d'un coup.

### F. Chasse intelligente à l'écran
- Petit bandeau sur la scène quand la chasse est active : « Le héros s'entraîne à l'étape 99 · ×6 or » avec un compte à rebours
  « Nouvel essai du record dans 4:12 » et un bouton « Retenter maintenant ». Il disparaît au nouveau record (avec l'effet de record habituel).
- Réglage dans ⚙, texte d'aide d'une ligne.

### G. Jauge de fusion partout où on voit un objet
- Coffre de la scène (bulle), sac de butin, fiche d'objet, Coffre du Camp. À 5/5 : la jauge brille et mène à la fusion.

### Vérifications (agent 2)
- Captures PC 1366 × 768 et téléphone 390 × 844 : retour après 8 h (avec et sans amélioration), Légendaire révélé, bandeau de
  chasse, jauge 5/5. Rien de coupé, rien qui déborde (outils `tools/capture*.mjs`).
- Tests UI existants + nouveaux ; même règle : `npm test` complet une fois, puis seulement ceux qui échouent.

Livraison finale : un diff unique qui s'applique sur `main` @ 83171d4, `BILAN.md` (avant/après, captures), version passée à la
prochaine version libre.

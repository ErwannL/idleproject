# v10.39 · Bilan de l'agent 8 : « Envie de revenir », moteur et équilibrage

Mesures : `node tools/sim-butin.mjs --hours 4 --days 60 --seed N`. Ce script suit exactement la même partie que `sim-compte.mjs` (même trajectoire, vérifiée sur la graine 1), et il ajoute à la fin le résumé « Butin ».
« Avant » = base de l'étape 0 (dce87713) avec le même outil.
Sessions de 20 min, 2 par jour (8 h et 19 h). Le reste du temps, le joueur est hors ligne.

## 1. Les objectifs

| Mesure (jours 2 à 14) | Graine 1 avant → après | Graine 2 avant → après | Graine 3 avant → après | Objectif |
|---|---|---|---|---|
| Améliorations par session de 20 min (combat + retour hors ligne) | 0,23 → **0,92** | 0,19 → **0,88** | 0,19 → **1,04** | ≥ 1 |
| … dont pendant la session | 0,23 → 0,77 | 0,12 → 0,62 | 0,12 → 0,81 | |
| Objets ramassés en session (26 sessions) | 137 → 408 | 122 → 339 | 122 → 340 | |
| Objets des retours hors ligne (26 retours) | 11 → 120 | 12 → 145 | 9 → 125 | |
| Monstres par minute au mur (jours 6 à 14), moyenne | 6,5 → **18,7** | 5,9 → **16,8** | 5,2 → **16,8** | ≥ 15 |
| … pire session | 0,1 → 9,2 | 0,1 → 7,7 | 0,0 → 9,6 | |

Phase 1 (4 premières heures), graine 1 : 150–240 min, 20 objets / 1 amélioration → 37 objets / 3 améliorations.

**L'objectif « ≥ 1 amélioration par session » n'est atteint que sur la graine 3 (1,04). Sur les graines 1 et 2, on est à 0,9.**
C'est une limite de structure : seul environ 1 objet neuf sur 80 est une amélioration au jour 7 (presque toujours un Légendaire).
Avec une garantie toutes les 30 min de jeu actif et 40 min de jeu par jour, la garantie donne au plus environ 0,6 à 0,7 amélioration par session. Le reste vient du hasard.
Variante mesurée (graine 1, `GUARANTEE_MIN=20`) : **1,27 amélioration par session**, sans autre changement.
**Décision pour le chef : passer `UPGRADE_GUARANTEE.seconds` de 1800 à 1200 (20 min) suffit à atteindre l'objectif.** Je ne l'ai pas fait, parce que la mission dit « 30 min ».

## 2. Repères (±10 %)

| Graine | J2 | J7 | J14 | J30 | J60 | Renaissances (jour) |
|---|---|---|---|---|---|---|
| 1 avant | 71 | 100 | 120 | 140 | 155 | J13, J31, J40, J55 (4) |
| 1 après | 73 (+3 %) | 108 (+8 %) | 120 | 139 | 155 | J12, J37 (2) |
| 2 avant | 79 | 109 | 120 | 140 | 156 | J12, J31, J40, J54 (4) |
| 2 après | 76 (−4 %) | 109 | 119 | 138 | 155 | J15, J39 (2) |
| 3 avant | 75 | 110 | 120 | 140 | 155 | J13, J33, J43, J55 (4) |
| 3 après | 80 (+7 %) | 100 (−9 %) | 117 (−3 %) | 136 (−3 %) | 153 | J16, J42 (2) |

**Les étapes restent dans les ±10 % sur les 3 graines.**
**Le nombre de Renaissances, lui, ne tient pas : 2 au lieu de 4 en 60 jours.**

Pourquoi : la Renaissance « rentable » demande 4 h de jeu sans nouveau record (`REBIRTH.stuckSecondsNext`).
- Avant, le héros restait bloqué des heures devant un boss (exemple, graine 2 : 4,2 h à l'étape 130), puis il renaissait.
- Avec la chasse, il s'entraîne plus bas, retente le record toutes les 5 min et passe ces murs petit à petit. Le compteur de 4 h repart donc souvent à zéro.

Ce n'est pas un gain d'or : avec la chasse coupée (`SMART_HUNT=0`) mais tout le reste de la mission, on a 4 Renaissances (J15, J33, J43, J56).
Ce n'est pas non plus un gain d'XP : avec le plafond à ×1, le résultat est le même qu'à ×1,5.

**Décision pour le chef** (le fichier rebirth.js n'est pas à moi) : il y a deux pistes.
- Garder ce rythme : moins de Renaissances, mais moins de longues heures bloqué, ce qui va dans le sens de la mise à jour.
- Ou bien compter le temps de chasse comme du temps « au mur » dans `rebirthWorth`. Par exemple : bloqué = pas de record depuis 4 h, ou 2 h passées en chasse.

## 3. Choix de compensation

La chasse ne doit pas faire avancer le héros plus vite. Elle doit montrer plus de combat et plus de butin.
1. **Recul plafonné.** On mesure les étapes en descendant (record, −3, −6, −10). On s'arrête à la première étape où un monstre tombe en 3 s au plus, et jamais plus de 10 étapes sous le record. Parmi les étapes mesurées, on prend la plus rentable. Si deux étapes sont à 10 % près pour l'or, on prend celle où il tombe le plus de monstres.
2. **Or et XP de la chasse plafonnés à ×1** (`SMART_HUNT.gainCap`) par rapport à l'étape de référence. L'étape de référence est la plus haute étape qui rapporte : le record, ou juste en dessous si le héros meurt au record. C'est là que le jeu le faisait déjà reculer.
   - En jeu : `huntGain`.
   - Hors ligne : `OFFLINE_HUNT`, plafonné par rapport à l'ancien calcul (`legacy`).
   - Mesures :
     - ×1,5 faisait avancer la graine 1 de 13 % au jour 7 (113 au lieu de 100), et on n'avait plus que 3 Renaissances ;
     - sans plafond, le hors-ligne mesuré à l'étape de chasse faisait progresser beaucoup trop vite.
   - Correction trouvée en route : un record mortel donnait un rapport infini, et donc aucun plafond. C'est corrigé avec l'étape de référence.
3. **Le butin, lui, n'est pas plafonné.** Pendant la chasse, les objets gardent le niveau de l'étape record (`huntLootLevel`). Sinon, la chasse ne donnerait que des objets dépassés.
4. **Combat de boss en cours.** La chasse attend la fin du combat avant de se déclencher.
5. **Monstres déjà vaincus à l'étape record.** Ils sont gardés pour le prochain essai (`recordKills`, 50 au plus). Sans ça, un mur « 20 s par monstre » ne tombait jamais.
6. **Or total du retour hors ligne inchangé.** Les objets en plus (1 par 2 h, 8 au plus ; 2 pour la Chasse rapide) ne retirent rien à l'or. L'or des objets fondus garde l'ancienne formule.

## 4. Héritage des renforts : coût à 50 % des éclats, confirmé

On a mesuré l'héritage gratuit (part 0) contre l'héritage à 50 % : la progression et le nombre d'améliorations sont les mêmes. À 50 %, le coût ne bloque jamais.
On garde donc 50 % (`INHERIT.shardShare`). Le coût est la moitié des éclats de base des niveaux transmis, arrondie au-dessus.
La transmission est limitée par le nombre de renforts maximum du nouvel objet.
À noter : les Mythiques ont `maxUpgrades` 0, donc ils ne reçoivent rien. C'est à décider plus tard.

## 5. Garantie d'amélioration (30 min de jeu actif)

- Sans amélioration ramassée depuis 30 min de jeu actif, le prochain boss ou la prochaine élite vaincus donnent un objet meilleur que l'objet porté (renforts hérités compris).
  - Le jeu essaie au plus 120 objets.
  - La seconde moitié des essais se fait au niveau du record.
  - Si aucun ne convient, la garantie reste armée.
- Ajouts nécessaires pour que la garantie tombe vraiment pendant la session :
  - en campagne, une élite arrive avec la prochaine vague dès que la garantie est armée (au plus une toutes les 5 min) ;
  - le retour hors ligne tient aussi la garantie : son dernier objet devient une amélioration (`guaranteed` = sa position).
- Résultat : sur 60 jours, environ 45 garanties tenues, dont 11 à 12 pendant les sessions des jours 2 à 14.

## 6. Ce qui reste à décider

- La garantie à 20 min au lieu de 30, pour atteindre ≥ 1 amélioration par session (voir 1).
- Le nombre de Renaissances (voir 2).
- Les Mythiques n'héritent d'aucun renfort (`maxUpgrades` 0).
- Pour l'agent 9 (ui.js) : pendant la chasse, ne pas afficher le message « Le héros reste sur l'étape… ». Le guide ne propose déjà plus « Reprendre l'avance » pendant la chasse.
- Le test `tests/core.test.js` (hors ligne) a été mis à jour : 8 objets au plus au lieu de 1. C'est une règle voulue par la mission (partie B).

## 7. Fonctions pour l'interface (agent 9)

Chasse intelligente : `src/core/smart-hunt.js`
- `smartHuntEnabled(state)` → booléen. C'est le réglage ⚙, `state.ui.smartHunt !== false`.
- `setSmartHunt(state, on)` : coupe ou remet la chasse. Couper la chasse pendant qu'elle tourne fait repartir l'avance automatique.
- `smartHuntView(state)` → `null` (pas de chasse), sinon `{ phase: 'farm'|'retry'|'off', stage, record, goldRatio, killsRatio, killsPerMin, retryIn }`.
  - `goldRatio` est plafonné (×1).
  - `retryIn` = secondes avant le prochain essai du record.
- `smartHuntRetryNow(state)` → booléen. C'est le bouton « Retenter maintenant » ; il renvoie true si un essai est demandé.
- `bestFarmStage(state, balance?, { force?, seconds? })` → `{ stage, record, back, ok, killsPerMin, secondsPerKill, goldPerMin, itemsPerHour, ratio: { gold, kills, items, xp }, rows: [{ stage, back, killsPerMin, secondsPerKill, goldPerMin, itemsPerHour, xpPerMin, died }], at }`.
  - Le résultat est gardé 5 min.
  - `ok` vaut false si le héros meurt partout.
- `offlineFarmStage(state)` → l'étape mesurée par le hors-ligne et la Chasse rapide.
- Événements (`world.events`) :
  - `smartHuntStart { stage, record, goldRatio }`
  - `smartHuntRetry { stage, record, kills }`
  - `smartHuntEnd { record }`
  - `guaranteedUpgrade { rarity, itemId }`
- Sauvegarde : `state.smartHunt = { phase, stage, record, since, retryAt, power, manualUntil, recordKills, nudge }`.

Retour hors ligne : `src/core/offline.js`
- `OFFLINE_LOOT = { hoursPerItem: 2, maxItems: 8, quickItems: 2 }`.
- `offlineItemCap(countedSeconds, { quick })` → nombre d'objets (entre 1 et 8 ; 2 pour la Chasse rapide).
- `computeOfflineRewards(...)` renvoie en plus :
  - `marks[i] = markItem(...)` pour chaque objet ;
  - `guaranteed` = position de l'objet garanti, ou null ;
  - `huntStage` = l'étape mesurée ;
  - `melted` et `meltedGold`.

Forge : `src/core/forge.js`
- `fusionProgress(state, item, balance?, keep?)` → `null`, sinon `{ have, need, next, chance, ready, slot, rarity }`.
  - Exemple : 3/5 vers un Mythique.
  - `keep` = `fusionKeep(state)`, à calculer une fois pour une liste d'objets.
- `markItem(state, item, balance?, keep?)` → `{ isUpgrade, gainPct, fusion, inherit }`.
  - C'est la marque à afficher sur un objet.
  - `inherit` = `{ levels, shards }`.
- `inheritPlan(state, item)` → `null`, sinon `{ from, levels, shards, canPay }`. C'est l'aperçu avant d'équiper.
- `applyInheritance(state, item)` → `{ levels, shards, from }`. Elle est appelée par `equipItem`. Le dernier héritage est noté dans `state.lastInherit = { itemId, from, levels, shards }`.
- `withInherited(state, item)` → copie de l'objet avec les renforts qu'il recevrait.

Équipement : `src/core/inventory.js`
- `equipItem(state, itemId, { inherit = true })`. Les tenues passent `{ inherit: false }`.
- `upgradeGuarantee(state)` → `{ elapsed, remaining, due }`, en secondes de jeu actif. Sert à un compte à rebours.
- `UPGRADE_GUARANTEE = { seconds: 1800, tries: 120 }`.
- `noteUpgradeFound(state)` remet la garantie à zéro (appelée par `collectItem`).
- `isUpgrade`, `equipBest`, `heroGains` et `compareWithEquipped` comptent maintenant les renforts hérités.

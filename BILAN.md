# BILAN v10.42.0 : outils de mesure et lisibilité (prompt 1 de l'audit v10.41)

Branche `v10.42-audit-lisibilite`, base `main` @ 0acfbb1 (v10.41.0). Aucun chiffre d'économie ni de difficulté n'a changé.
Tout a été vérifié par des tests automatiques, des parcours Playwright et des captures. Personne n'a joué de vraies journées : les chiffres sur 180 jours viennent du simulateur.

## Partie A : l'outil de mesure

- `tools/sim-audit.mjs` (+ `tools/lib-sim-audit.mjs`) : une commande pour 3 profils × 3 graines :
  `node tools/sim-audit.mjs --profiles occasionnel,regulier,tres-actif --seeds 1,2,3 --days 180 --fast --out docs/mesures/<nom>`
  Occasionnel 1 × 10 min/jour, régulier 2 × 20 min, très actif 4 × 20 min. 4 processus en parallèle.
- **Mode rapide `--fast`** : même moteur de combat, pas de combat ×2 (0,1 s), regard du joueur toutes les 5 s. Contrôle sur 30 jours, graine 1, normal → rapide :
  occasionnel −1,3 % invocations / −2,8 % gemmes / +2,3 % étape ; régulier −1,1 / −2,1 / 0,0 ; très actif +3,3 / +3,6 / +2,0. Tous dans ±5 %.
  Réserve : sur la graine 2, l'occasionnel est à +6,9 % d'invocations (bruit d'une seule graine ; moyenne des 3 graines +1,8 %). Les petits nombres (Légendaires, Renaissances) bougent plus que 5 %.
- Sorties : `docs/mesures/v10.42-avant.json` et `docs/mesures/v10.42-avant.md` (tableaux jours 30/90/180, part de chaque source de gemmes). Sans `--out`, l'outil écrit dans `docs/mesures/essai-<date>/` pour ne jamais écraser la référence.
- `tools/sim-economy.mjs` lit les gemmes par mois dans ce JSON (repli sur les anciennes estimations si le fichier manque).
- B-10 : `pullsOf` (`src/core/store.js`) utilise `GEMS_PER_PULL` (150) au lieu de 100.

### Tableau AVANT (moyenne des graines 1, 2, 3, mode rapide)

| Profil | Invocations héros J30 / J90 / J180 | Familiers J30 / J90 / J180 | Légendaires héros J30 / J90 / J180 | Étape J180 | Renaissances J180 |
|---|---|---|---|---|---|
| Occasionnel | 798 / 2 605 / 5 559 | 72 / 217 / 422 | 19 / 65 / 134 | 187 | ≈ 3 |
| Régulier | 868 / 2 951 / 6 501 | 79 / 231 / 442 | 20 / 69 / 161 | 447 | 12 (11 rentables) |
| Très actif | 1 357 / 4 847 / 11 594 | 81 / 223 / 435 | 37 / 119 / 282 | 789 | 17,7 (16,7 rentables) |

Gemmes : les Expéditions fournissent 45 à 54 % des gemmes ; les remboursements de doublons 11 à 14 %. Gemmes par mois : environ 100 000 (occasionnel), 120 000 (régulier), 235 000 (très actif), soit 6 à 12 fois les anciennes estimations de `sim-economy` (8 000 / 14 000 / 20 000).

**Comparaison avec l'audit § E-2** (héros + familiers) : occasionnel 870 / 2 822 / 5 981 contre 895 / 2 765 / 5 937 ; régulier 947 / 3 182 / 6 943 contre 960–1 071 / 3 212 / 7 049. Aucun écart au-dessus de 15 %. Les Légendaires du jour 180 de l'occasionnel sont à −11 % (134 contre 151) : l'audit comptait aussi les familiers. « 10 Légendaires différents » (audit) = 5 héros + 5 familiers, comptés séparément ici.
Le très actif n'a pas de comparaison (l'audit s'était arrêté au jour 66).

## Partie B : lisibilité

1. **B-7, récompenses** : « Tout récupérer » affiche une petite notification dans le ciel du combat, à droite (3 au plus, regroupées). Une vraie fenêtre seulement pour un nouveau héros ou compagnon, un objet Légendaire ou mieux (y compris celui de la Prime du jour), un nouveau monde, un palier de piste.
   Limite : la fenêtre « nouveau monde » s'ouvre au prochain « Tout récupérer », pas à l'instant exact ; le dernier monde vu n'est pas sauvegardé.
2. **B-5, boss** : après 2 défaites contre le même boss, le Sceau donne un seul conseil chiffré (« Monte Dégâts de N niveaux : +X % » ou « Farme l'étape S pendant 3 min »), et « Retenter » disparaît jusqu'à ce que le conseil soit suivi ou que 3 min passent. Le texte « Boss trop fort » ne revient plus tant que le boss n'est pas battu. Nouveau champ `state.bossTip`, créé seulement après une défaite (migration `src/core/migrations-v1042.js`).
   Non touché : la carte Campagne affiche encore « Boss trop fort pour l'instant » quand « Retenter » est visible.
3. **B-6, conseil d'équipement** : un seul calcul, `equipAdvice` (`src/core/inventory.js`), pour le Sceau, la fiche téléphone et la fiche PC. Test sur 60 objets au hasard (emplacement vide et occupé), vérifié aussi dans le vrai inventaire sur 21 objets. `itemPopup` (`equip-sheet.js`) n'est appelé nulle part : laissé en place, pas utilisé.
4. **B-11, Donjons** : « N clé(s) » au lieu de « N/1 » (il n'y a pas de plafond de clés dans le code), carte de 50 px au lieu de 128.
5. **B-12, pastilles du Héros** : « ✦ 152 » au-dessus du bouton, flèche verte à droite, hors de l'icône, en 390×844 et 360×640. Petit défaut restant : en 1920×1080 la flèche touche la pastille.
6. **B-15, effets d'armes** : Mythique, Astrale et Ascendante ont leur effet (traînée, aura, éclat au critique, chacun un cran au-dessus). La Légendaire gagne un petit éclat au critique pour que l'échelle soit régulière.
7. **Fiche d'objet sur téléphone** : à mi-écran (58 à 66 % de la hauteur selon l'objet ; le combat reste visible), lignes « avant → après » en % complets (« +13 100 % »), rouge si ça baisse, 3 boutons + « ⋯ » (Reforger, Verrouiller, Ranger, Musée, Recycler, Trouver mieux), un seul ✕. Sur PC, les mêmes lignes en %.
   Pas exactement la moitié de l'écran : à 360×640 on ne peut pas avoir à la fois une demi-hauteur et 3 lignes de chiffres lisibles.
   L'étiquette « ▲+1,4 K % » des cases du sac reste courte (une case de 56 px ne peut pas afficher un % complet).
8. **« ? » et Records** : vérifié en 390×844 et 360×640, le « ? » ne cache pas Records. Rien à corriger.

### Trouvé pendant les captures (corrigé)

- **Compagnons à 360×640** (défaut ancien, v10.28) : bande d'équipe plus basse, « Niv. d'équipe » ne recouvre plus les « ! », boutons lisibles. Une partie de la première rangée de cartes seulement reste visible sans défiler.
- **Invocation à 360×640** : boutons « Invoquer » au-dessus de la barre du bas, Jalons sur une ligne fine (28 px, sous la taille tactile habituelle de 44 px), fondus au lieu de coupures nettes quand le bandeau « Gagner des gemmes » est là. Quand rien n'est payable, les boutons (grisés) s'atteignent en défilant. En bas de la liste, les cartes qui sortent par le haut sont coupées comme dans toute liste qui défile.

## Partie C : vérification

**Partie neuve de 12 minutes** (`tools/audit/beginner.mjs`, détail dans `docs/mesures/v10.42-debutant.md`) :

| 12 min | Audit PC | v10.42 PC | Audit téléphone | v10.42 téléphone |
|---|---|---|---|---|
| Fenêtres bloquantes | 27 (25 au journal) | **3** | 29 (32 au journal) | **3** |
| « Boss trop fort » | ≈ 40 (34 au journal) | **2** | 1 | **2** |
| Erreurs JavaScript | 1 (réseau, hors jeu) | **0** | 0 | **0** |

**Captures** : les 24 onglets (+ la vue combat) aux 4 tailles, en WebP, dans `docs/captures-v10.42/onglets/`, 0 erreur JavaScript. L'onglet « contracts » ouvre Objectifs depuis v10.16. Autres captures dans `docs/captures-v10.42/`.
Parcours téléphone `tools/tour-telephone-1029.mjs` : 0 en 390×844 et 360×640.

**Tests** : `node --test --test-concurrency=4 tests/*.test.js` : 1 696 réussis, 1 échec corrigé ensuite (`v1012-shop` : sélecteurs `#app#app.m-phone` réécrits en `#app.m-phone#app`, test relancé : OK), 2 ignorés.
Nouveaux fichiers : `tests/v1042-audit.test.js`, `v1042-audit-sim`, `v1042-audit-toasts`, `v1042-audit-coherence`, `v1042-audit-ui`.

## Fonctionnalités retirées

Aucune. Dans la fiche d'objet téléphone, les onglets et le cadenas de l'en-tête sont remplacés par le menu « ⋯ » (mêmes actions).

## Sauvegardes

Aucune partie ne perd rien : `tests/fixtures/endgame.json` et une partie neuve chargées par `loadGame` gardent tous leurs champs. Seul nouveau champ : `bossTip`.

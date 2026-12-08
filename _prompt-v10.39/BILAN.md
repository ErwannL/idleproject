# Bilan v10.39.0

**Livraison :**
- `_prompt-v10.39/v10.39.0.diff` : un seul diff sur `83171d4f`, binaires compris. Il ne contient pas les captures ni les images de travail PixelLab (`tools/art/pixellab1039/`) ; ces deux dossiers sont sur la branche de travail.
- Branche de travail : `claude/optimistic-feynman-bqqc56`. Rien n'est poussé sur `main`.

**Version :** 10.39.0 dans `package.json`, `package-lock.json` et `src/version.js`. Le résumé en français est en tête de `docs/RELEASE_NOTES.md`.

## Ce qui change, par domaine

### Envie de revenir (agents 8 et 9)
- **Chasse intelligente** (`src/core/smart-hunt.js`) :
  - Bloqué sur une étape, le héros recule vers l'étape la plus rentable, de 10 étapes au plus.
  - Il retente le record toutes les 5 min, ou tout de suite après un meilleur objet ou +15 % de Puissance.
  - Un bandeau sur la scène l'explique, avec « Retenter maintenant » et ✕.
  - Réglage dans ⚙ › Interface, ajouté par le chef sur PC et téléphone.
  - L'or et l'XP de la chasse ne dépassent pas ceux de l'étape de référence : la chasse donne plus de monstres et d'objets, pas plus d'or.
- **Retour hors ligne :**
  - 1 objet toutes les 2 h, 8 au plus ; 2 pour la Chasse rapide. L'or total ne change pas.
  - Un coffre du Camp révèle les objets un par un, avec ▲ « +X % puissance » ou la jauge « 3/5 → Mythique ».
  - Les objets fondus sont indiqués en or, et un bouton « Tout équiper » équipe les améliorations.
  - « Réduire les animations » est respecté.
- **Héritage des renforts :** un nouvel objet équipé reprend les renforts de l'ancien pour 50 % des éclats.
- **Garantie :** une amélioration tombe au plus tard 30 min après le début du jeu actif.
- **Jauge de fusion :** partout où on voit un objet (fiche, sac, bulle du coffre).

### Bastion (agent 1)
- Chaque portrait dit où est l'ouvrier : libre, ici, ailleurs, équipe ou expédition. « Déplacer X ici ? » dit ce que l'autre bâtiment perd.
- Quand les places sont pleines : encart « Tes 7 places sont prises », « Remplacer qui ? », « Réorganiser au mieux » (avant → après).
- Métier conseillé pour les 11 bâtiments.
- Signes calmés : le « + » rouge n'apparaît que s'il y a une place ET un compagnon libre, et le compteur 7/7 passe au vert.
- Noms courts des bâtiments au même endroit (`data/bastion.js`).
- Aucune valeur de `WORKER_RULES` ne change.

### Grand événement (agents 5, 6, 7)
- **Page et hub :**
  - tuile Brèche, et onglet Défis dans le hub (7 tuiles et 7 onglets) ;
  - pastilles calculées par une seule fonction ;
  - résumé du jour en haut du hub ;
  - 5 meilleurs essais du World Boss du mois, dans l'onglet et sur l'écran de fin ;
  - barre du mois pendant le combat.
- **Défis :** « Préparer l'équipe » compose l'équipe du défi.
- **Vue noire ou figée :** corrigée en partant de la page Événement. Le chef a aussi corrigé les boutons « Y aller » dans `ui.js`.
- **Économie :**
  - L'or des missions et de la Survie suit la progression : au moins 15 min de gain par tranche de 10 000.
  - La Brèche oppose les monstres de la région du mois, dans la scène de l'Expédition.
  - Nouvelle courbe du gardien : la force demandée double toutes les 10 étapes. Le 1er jour, on passe 21 à 23 étapes. Les Défis utilisent la même courbe.
- **Ergonomie :**
  - fenêtres Reliques et Récompenses plus larges sur PC ;
  - Survie en deux colonnes ;
  - noms entiers sur les cartes de l'invocation x10 ;
  - flèche ▾ en bas du récapitulatif de course.

### Compagnons (agents 2, 3, 4)
- Bram redessiné (proposition B sur 4). Hivria régénérée sur une vraie grille de pixels.
- Ysolde et Nouki dessinées (illustration, vignette, éveil), et l'image du Festival refaite.
- Éveils de Kael, Séraphine, Moussette, Lysandre, Orin et Nyx recadrés, avec leur liseré.
- Liste des éveils (`AWAKE_PX`) et repli sur l'illustration normale : plus de case vide au niveau 20.
- Halo doré `.awake-art` retiré : les 30 éveils ont leur liseré, qui couvre 92 à 100 % du contour.
- Chef : `hdArtId` ne coupe plus l'illustration des compagnons du Festival (Pompon garde son sprite).

### Traductions (agent 10)
- Environ 75 textes exacts et 50 motifs par langue, en anglais et en coréen, pour les agents 1, 5, 7 et 9 et pour le chef.
- `tests/fixtures/compte-7-jours.json` et `tests/v1039-compte-7-jours.test.js` : l'étape 30 de l'Expédition n'est pas gagnable le 1er jour.
- Chef : l'agent 10 avait remplacé la traduction coréenne existante de « Butin épique ! ». La traduction d'origine est gardée.

## Tests
- **Après les ajouts du 8 décembre :** `npm test` complet, 1622 tests, 1621 réussis. Le seul échec (`v1034-listes`, déjà vu en phase 0 sous la charge) passe quand on le relance seul. Les simulations des 3 graines donnent exactement les mêmes étapes et les mêmes jours de Renaissance qu'avant le plafond du Bastion.
- **`npm test` complet :** 1613 tests, 1609 réussis, 2 en échec. Ces 2 tests (ordre des feuilles de style et traduction coréenne) ont été corrigés puis relancés avec les tests proches : 61 sur 61. Le complet n'a pas été relancé, comme le prévoit la consigne.
- **Nouveaux tests :** `v1039-ouvriers`, `-compagnons-art`, `-compagnons-bram`, `-ysolde-nouki`, `-evenement-coherence`, `-evenement-ergonomie`, `-evenement-economie`, `-retour-moteur`, `-retour-ecran`, `-compte-7-jours`.
- **Anciens tests mis à jour :**
  - `v1012-team`, `v1016-menus` : noms courts du Bastion ;
  - `v1027-art`, `v1031-i-artworks` : éveils faits avec `awaken()`, liseré Eau ;
  - `v1023-expedition`, `v1031-breche` : nouvelle courbe et Brèche du mois ;
  - `core.test` : 8 objets hors ligne ;
  - `v1027-fest` : « Préparer l'équipe ».

## Équilibrage (sim-compte, 4 h par jour, 60 jours)

| Graine | J2 | J7 | J14 | J30 | J60 | Renaissances |
|---|---|---|---|---|---|---|
| 1 avant → après | 71 → 73 | 100 → 108 | 120 → 120 | 140 → 139 | 155 → 155 | 4 → 2 |
| 2 avant → après | 79 → 76 | 109 → 109 | 120 → 119 | 140 → 138 | 156 → 155 | 4 → 2 |
| 3 avant → après | 75 → 80 | 110 → 100 | 120 → 117 | 140 → 136 | 155 → 153 | 4 → 2 |

Toutes les étapes restent dans les ±10 %. Les plus gros écarts sont : graine 1 J7 +8 %, graine 3 J7 −9 %, graine 3 J2 +7 %.

Mesures de l'agent 8 (jours 2 à 14) :
- **Améliorations par session de 20 min :** 0,92, 0,88 et 1,04, pour un objectif de 1 ou plus.
- **Monstres par minute au mur :** 18,7, 16,8 et 16,8, pour un objectif de 15 ou plus.

## Captures (`_prompt-v10.39/captures/`)
- `chef-menus/` : les 13 menus aux 4 tailles (`capture-1038-menus.mjs`). Aucun « ? » ni onglet sous le ✕ sur les captures regardées.
- `chef-final/` : hub de l'événement et World Boss du mois aux 4 tailles.
  - Sur téléphone, la barre des 7 onglets (4 + 3, texte de 12 px) finit pile au-dessus de la barre du bas : y = 786 à 390 px de large, y = 710 à 347 px.
  - 0 erreur JavaScript.
- `compagnons-final/` : planche avant/après des 30 compagnons aux niveaux 1 et 20.
- `compagnons-bram/` et `compagnons-ysolde-nouki/` : planches avant/après et fiches aux 4 tailles.
- `bastion/` : Bastion à l'Âge IV, 7/7 places (fixture `bastion-age4-plein.json`) : carte, déplacer, remplacer, réorganiser.
- `retour-ecran/` : retour après 8 h (coffre fermé, ouverture, ouvert), bandeau de chasse, fiche avec jauge, sac. Aussi en mode calme.
- `evenement-coherence/`, `evenement-economie/`, `evenement-ergonomie/` : page, hub, Défis, boss du mois pendant le combat, Brèche du mois, avant/après.

## À décider
1. **Renaissances : 2 au lieu de 4 en 60 jours.**
   - Cause : la Renaissance attend 4 h sans record, et la chasse fait passer les murs petit à petit.
   - Options : accepter ce rythme, ou compter le temps de chasse comme du temps « au mur » dans `rebirthWorth` (`src/core/rebirth.js`).
2. **Garantie d'amélioration à 20 min au lieu de 30.** L'agent 8 a mesuré 1,27 amélioration par session sur la graine 1 ; l'objectif de 1 serait atteint. La mission dit 30 min, donc on garde 30 pour l'instant.
3. **Courbe de l'Expédition et compte de 7 jours.** Le joueur régulier (compte de 30 jours) atteint l'étape 30 aux jours 5 à 10, mais le compte de 7 jours y arrive dès les jours 2 à 4, car sa force double en 2 jours.

## Fait après la première livraison (demande du 8 décembre)
- **Bastion plafonné au niveau 10.**
  - Au niveau 10, plus d'amélioration possible (« Niveau maximal (10) »). Avant, les Âges laissaient lancer le chantier 10 → 11 : on payait l'or et les éclats, puis `advance()` ramenait le bâtiment au niveau 10.
  - `maxBuildingLevel` et `ageCapForStage` sont plafonnés à `BASTION_MAX_LEVEL`. Une sauvegarde au-dessus de 10 est ramenée à 10.
  - L'Âge V demande maintenant Bastion niveau 100 (les 10 premiers bâtiments au maximum) au lieu de 240, devenu impossible à atteindre.
  - La partie de test `bastion-age4-plein.json` est ramenée au niveau 10.
- **Sprites de combat d'Ysolde et Nouki** dessinés dans PixelLab :
  - une vue, 2 pas et 7 gestes chacun (marche, attaque, repos, compétence, ultime, coup reçu, victoire) ;
  - plus de recoloration (Pompon garde la sienne) ;
  - leurs portraits sont déclarés : plus de « Portrait à faire · sprite provisoire » à l'invocation.
  - Captures : `captures/sprites-ysolde-nouki/`.
- **Faille de la petite fête :** elle se joue dans la scène de l'Expédition, avec la région et les monstres du grand événement du même mois. Les chiffres ne changent pas : l'aperçu donne toujours l'issue réelle. Captures : `captures/faille-petite-fete/`.
- **Écran Équipement du téléphone :** un compagnon éveillé montre son image d'éveil dans le portrait.
- **Code mort retiré :** `characterBlock` (`equip-phone.js`) et `unitPopup` (`unit-popup.js`).
- **Aide « ? » du Bastion :** la table « Quel métier pour quel bâtiment (+20 %) » y est.
- **Carte du Bastion sur téléphone :** « sans ouvrier » passe sur 2 lignes ; à 347 et 390 px, il ne touche plus son voisin.
- **Pastille Défis :** elle compte les défis jamais tentés, comme le résumé du jour.
- **Résumé du jour sur téléphone :** une seule ligne qui glisse sur le côté, au lieu de 2 rangées de boutons.

- **Mythiques, Astraux et Ascendants :** ils se renforcent jusqu'à +10, comme les Légendaires. Les raretés ajoutées en v10.8 n'avaient pas d'entrée dans la Forge : l'objet le plus rare ne se renforçait pas et ne pouvait rien hériter.
  - Simulations, étapes au jour 60 : 155, 155 et 149 (phase 0 : 155, 156 et 155), donc dans les ±10 %.
  - Renaissances : 3, 2 et 2.

- **Tour des Épreuves** (l'autre mode de la petite fête) : elle se joue aussi dans la scène de l'Expédition.
  - Décor de la région du mois, gardien de l'étage, règle de l'étage affichée.
  - Les chiffres ne changent pas : `towerPreview` donne la même issue que `towerFight`.
  - Captures : `captures/tour-petite-fete/`.
- **Fin de combat de la Brèche, de la Faille et de la Tour :** « X vaincu en … » est maintenant traduit en anglais et en coréen.
- **Tests finaux :** `npm test` complet, 1627 tests et 1 échec (`v1034-listes`, sensible à la charge). Ce test passe quand on le relance seul, avec `v1031-traductions` : 8 sur 8.

## Reste (non corrigé)
- Rien, en dehors des 3 points « À décider » ci-dessus (Renaissances, améliorations par session, Expédition), laissés tels quels à ta demande.

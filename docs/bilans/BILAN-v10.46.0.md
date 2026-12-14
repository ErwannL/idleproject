# BILAN v10.46.0 : audit v10.45, lots 1 à 3 (premier mur honnête, formats, finitions)

Branche `v10.46-audit`, partie de `main` (v10.45.0, PR #19). L'audit v10.45 (13 décembre 2026) proposait 5 lots ; cette version
fait les lots 1 à 3. **Pas touchés ici** : le lot 4 (économie : gemmes d'expédition, doublons, 2e cycle de mondes, à simuler et à
valider avant d'appliquer) et le lot 5 (serveur d'autorité, paiements), chantiers à part.

Étiquettes : **[MOTEUR]** vrai moteur en Node, sans affichage ; **[SCRIPT]** vrai jeu dans Chrome sans écran (Playwright) ;
**[AVIS]** jugement. Aucun vrai téléphone, aucun exe Windows, aucun APK.

## Lot 1 : premier mur honnête (B-4 à B-7, § 1.3 de l'audit)

Choix du créateur : **souffle avant le boss + bon diagnostic**.

- **Souffle avant le boss** (`src/core/combat.js`, `recordBossBreath`) : en campagne, en arrivant sur l'étape du boss de son record,
  le héros revient à 100 % de ses PV (« Souffle repris ! » sur la scène). Pas dans les donjons, la Tour, les défis ni les mondes.
- **Conseil en puissance contre CE boss** (`src/core/boss-tip.js`, `bossFightPower`) : dégâts/s × secondes de survie. La survie
  rejoue les coups du boss un par un comme le combat : coup lourd ×2,5 toutes les 8 s, plafonds en % des PV (30 %, lourd 40 %),
  Régénération entre deux coups, Second souffle, rage à partir du monde 3. Un premier calcul « en continu » surestimait la
  Régénération (3 niveaux annoncés +62 % pour un coup de plus en vrai) [MOTEUR].
- **Dégâts, Points de vie et Régénération** comparés avec cette mesure ; le moins cher qui suffit est proposé ; le texte dit
  « de puissance » et nomme le levier. Un objet du Sac qui suffit passe toujours en premier.
- **Meilleur des combats perdus** (`bossTip.left`, `bossTip.fp`, relus par `migrations-v1042.js`), pas le dernier.
- **Achat partiel** : prix et gain des niveaux qui restent.
- **Fin de partie** : quand un niveau rapporte moins de 1 %, plus de « farme 3 min » mais « les améliorations n'y suffisent plus,
  passe par la Renaissance, la Forge ou tes compagnons » (le Sceau ouvre la Renaissance).
- **Visible** : en tête du Sceau tant que « Retenter » est caché (avant « Tout récupérer »), avec « Retenter dans 2:40 » (Sceau et
  Carte). La fenêtre « Défaite » (1re défaite) n'a plus qu'une carte, la même phrase que le conseil.
- Recherche des niveaux par moitiés : 14 ms pour le 1er calcul sur la partie de fin, 0,35 ms par lecture ensuite [MOTEUR].

Vérification [MOTEUR], `node tools/audit-v1046/tip-calib.mjs 20 90` (20 parties neuves, joueur prudent, 6 combats par essai),
journaux dans `docs/mesures/v10.46/` :

| | v10.45.0 | v10.46.0 |
|---|---|---|
| Parties avec un mur (2 défaites contre le même boss) | 12 / 20 | 10 / 20 |
| Moment du premier conseil | 27 à 83 min | 44 à 89 min |
| PV du héros à l'arrivée du boss (le plus bas) | 3 à 69 % | 100 % (boss du record) |
| Conseils donnés pour un boss battable tel quel (≥ 3/6) | **7 / 12** | **1 / 10** |
| Conseil suivi → boss battu (≥ 3/6) | 12 / 12 | 9 / 10 |

Lecture : en 10.45, le conseil « marchait » toujours parce que n'importe quel achat suffisait (7 boss sur 12 étaient battables sans
rien changer). En 10.46, presque tous les conseils visent un vrai mur, et 9 sur 10 le font tomber. Le raté (graine 8, boss 2-15) :
« monte Régénération de 6 niveaux » laisse le boss à 4-12 % de vie ; la Régénération reste le levier le moins bien prédit.

## Lot 2 : formats (B-9, B-10)

- **PC 800×600 et 1024×600, Améliorations** (`src/ui/v1046-formats.css`, requêtes sur la largeur du cadre `mframe`) : sous 620 px de
  cadre, une colonne, « Meilleur achat » et « Tout acheter » sur toute la largeur ; sous 780 px, prix de 120 px et noms entiers.
  Vérifié [SCRIPT] par `tests/v1046-formats.test.js` (noms ≥ 100 px, rien hors du cadre, prix qui ne recouvre pas le nom). 1366 et
  1920 inchangés.
- **Téléphone à l'horizontale** : l'APK verrouille déjà le portrait sur téléphone depuis la v10.8 (`MainActivity.java`, petit côté
  < 600 dp ; les tablettes tournent). Le 844×390 cassé de l'audit n'existe que dans un navigateur de téléphone (version web). Pas
  de mise en page paysage dans cette version.
- **Pas fait** : taille mini de la fenêtre Electron (260×110, voulue pour la fenêtre compacte), « Atteins l'étap » coupé sur le
  Chemin du héros et roue ⚙ sous le panneau d'Invocation en 1024×600, onglets du haut coupés en 800×600.

## Lot 3 : petites finitions (P2)

- **Sceau « Équiper [compagnon] : objet »** : un clic équipe (avant : la fiche s'ouvrait, et le Sceau proposait 14 fois la même pièce).
- **Chiffres de dégâts** au-delà des suffixes : « 7,2e103 » dans la police pixel (lettre « e » ajoutée) au lieu de « 7,2×10¹⁰³ » en
  petite police de secours.
- **Compagnons (téléphone)** : noms détourés et étoiles vides plus visibles sous le fondu de la liste (le fondu de 56 px reste : il
  dit qu'il y a une suite).
- **Renaissance** : « N déjà faite » sur PC comme sur téléphone.
- **Pas fait** : fiche d'objet sur la ligne des ressources (B-12, pas reproduit), icônes de cristaux de la Boutique (dessin),
  bulles de compétences superposées, nettoyage des sélecteurs `#app×7` de `v1045-plaisir.css` (B-13 : à faire en réordonnant les
  feuilles, risqué sans revue visuelle de tous les écrans).

## Tests

- Nouveaux : `tests/v1046-premier-mur.test.js` (10), `tests/v1046-formats.test.js` (3, dont 1 navigateur), `tests/v1046-finitions.test.js` (4).
- Mis à jour : `tests/v1042-audit-toasts.test.js`, `tests/v1045-plaisir.test.js` (« de puissance », levier Dégâts / PV / Régénération),
  `tests/v1040-icones.test.js` (feuilles v1046 dans l'ordre).
- Suite complète : voir la description de la PR.

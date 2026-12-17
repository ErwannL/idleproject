# BILAN v10.47.0 : refonte de l'écran de combat et des menus

Branche `v10.47-refonte-combat`, partie de `main` (v10.46.0, PR #20). Source : le dossier « Refonte_combat_v10.47 » (2 prompts :
combat, puis menus). Choix du créateur : **combat et menus dans la même version**.

Étiquettes : **[SCRIPT]** vrai jeu dans Chrome sans écran (Playwright) ; **[AVIS]** jugement. Aucun vrai téléphone, aucun exe
Windows, aucun APK. Rien ne touche aux mécaniques de combat, aux récompenses ni aux prix : seul l'affichage change.

## 1. Écran de combat (patch du dossier, appliqué tel quel)

`git am refonte-combat-v10.47.patch` s'applique sans conflit sur la v10.46.0 (commit d'origine conservé).

- `src/ui/v1047-combat.css` (nouveau, 9 `#app`) : console du bas du téléphone sur 2 rangées (3 sorts | Tout récupérer | coffre ;
  vague + Boosts ; 3e rangée seulement pour Avancer, le malus du monde ou Quitter), tailles fluides, format serré sous 700 px de haut ;
  coffre `overflow: visible` (pastilles entières) ; carte de zone à bordure dorée fine, badge ×n dans la carte ; Chemin du héros plus
  bas ; rencontres compactes ; avance auto masquée pendant une rencontre ; PC : « Moment fort » sous les cadres si le passage est étroit.
- `src/ui/ui.js` : `emptySkillSlots()`, 3 emplacements toujours visibles (cadenas + niveau requis, ou « + » qui ouvre Héros › Compétences).
- `src/render/scene.js` : `TALL_MIN_VIEW = 180`, `TALL_MAIN_LIFT = 0.8` (sol posé sur la console, ennemis entiers en 412×915).
- `src/ui/hud-quests.js` (`--free-below`, `.free-narrow`), `src/core/road.js` (prix de la clé du Marchand nain via `formatNumber`).
- Textes des emplacements libres en EN et KO (`src/i18n/en-1047.js`, `ko-1047.js`).

Vérification [SCRIPT] `node tools/audit-v1047/captures.mjs --tag avant|apres` (partie de fin, 360×740, 390×844, 412×915, 1366×768,
1920×1080 ; « avant » lancé depuis une copie de la v10.46.0) : 0 erreur JS, rendu conforme aux captures du dossier.
Planches : `docs/screenshots/v10.47/combat-telephone-avant-apres.jpg`, `combat-pc-avant-apres.jpg`.

## 2. Menus (2e prompt)

Audit [SCRIPT] `node tools/audit-v1047/menus-audit.mjs` (13 menus × 5 tailles) et captures `tools/audit-v1047/menus.mjs`
(15 écrans : Équipement, Améliorations, Compétences, Talents, Forge, Compagnons, Bastion, Expéditions, Invocation, Boutique,
Événement, Objectifs, Missions, coffre, fiche d'objet).

Constaté (v10.46.0 + combat) :

| Problème | Mesure |
|---|---|
| Onglets du menu Héros de tailles différentes (téléphone) | 390×844 : 79 / 89 / 85 / 58 / 55 px (Talents et Forge plus petits) ; Équipe : 136 / 110 / 130 |
| ✕ du menu hors du cadre (téléphone) | 4 px dehors partout, 12 px sur Équipement et Événement |
| Contours noirs épais (style « Autocollant » v10.38) | bordure 3 px `#1a1020` + ombre noire sur onglets, plaques de titre, ✕, boutons dorés, tuiles ; icônes détourées en noir (4 ombres de 1,5 px) |
| Tailles incohérentes dans une rangée | « Préréglages ▾ » en 15 px à côté de « Compagnons 9 » et « Familiers 11 » en 12 px |
| Textes coupés, débordements hors des cartes | aucun mesuré (0 sur 65 écrans) ; « Invocation » est entier dans la barre du bas aux 3 tailles |

Corrigé dans **une seule nouvelle feuille** `src/ui/v1047-menus.css` (10 `#app`, liée juste après `v1047-combat.css`), sans réécrire
les anciennes :

- **Jetons adoucis dans les menus seulement** (`#panel`, `#modal`, fiches) : `--c-contour` devient une ombre bleu nuit à 50 %,
  les icônes ont une ombre douce au lieu du détourage noir, le texte blanc une ombre légère. La barre du bas et l'écran de combat
  ne changent pas. Sur le panneau crème (Équipement, fiche d'objet), le texte blanc garde un contour, mais brun doux.
- **Bordures 1,5 px** de la couleur de la lèvre du bouton (bleu, or, rouge) au lieu de 3 px noires ; pastilles 1 px.
- **Texte brun foncé sur l'or** (plaques de titre, gros boutons dorés, onglet actif) : lisible sans détourage.
- **Téléphone** : onglets d'un menu à largeur égale (`flex: 1 1 0`) ; ✕ ramené dans le cadre (38 px) ; en-tête du cadre avec la
  même marge à gauche et à droite (plaque centrée entre « ? » et ✕) ; « Préréglages » en 12 px comme sa rangée.

Après [SCRIPT] : téléphone 360/390/412, onglets égaux (± 1 px), ✕ dans le cadre sur les 13 menus, 0 texte coupé, 0 débordement,
0 contour noir ≥ 2 px autour d'une image. Sur PC, le ✕ reste à droite de la rangée d'onglets (choix de mise en page PC inchangé).
Planches : `docs/screenshots/v10.47/menus-<taille>-avant-apres.jpg` (5 tailles).

**Pas fait ici** [AVIS] : le panneau crème de l'Équipement (v10.38) reste crème ; le passer en bleu nuit comme les autres menus
serait plus cohérent, mais c'est un changement de direction artistique à valider d'abord. Aucun nouveau texte : rien à traduire
pour les menus (les textes du combat sont dans `en-1047.js` / `ko-1047.js`).

## 3. Tests

- Nouveaux : `tests/v1047-combat.test.js` (du dossier) ; `tests/v1047-menus.test.js` (ordre des feuilles, 10 `#app`, aucune
  animation, jetons adoucis, et vrai jeu 360/390/412 : onglets égaux, ✕ dans le cadre, libellés entiers).
- Mis à jour : `v1033-tour` (badge ×n dans la carte), `v1040-icones` (feuilles v1047 ignorées dans l'ordre), `v1047-combat`
  (la feuille des menus suit celle du combat).
- `npm test` (`node --test`, ~25 min) : **1774 / 1783**. Les 7 échecs sont les 4 connus de l'événement de décembre, qui existaient
  avant (traductions EN « Ysolde… » en 1920 et 412 ; barre de la fête en 360/390 ; page Événement en 405×896, comptée 2 fois ;
  Récompenses de l'événement), plus `v1041-cartes-badges` (1366×768, « 9 cartes vues, 11 attendues » : le clic sur Familiers
  n'avait pas encore rafraîchi la liste), qui passe seul 2 fois sur 2 avec la v10.47 : test instable sous charge.
- Avec le combat seul (avant la feuille des menus) : 1771 / 1779, mêmes 4 échecs connus.

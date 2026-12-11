<!-- v10.45 : bilan du prompt 1 (v10.43), gardé ici ; le BILAN.md de la racine est celui de la dernière version. -->
# BILAN v10.43.0 : menus fluides, cadrage et fiche d'objet (prompt 1 de l'audit mobile et performance v10.43)

Branche `v10.43-menus-fluides`, base `main` @ 7752b2b (v10.42.0). Les 2 premiers commits (menus fluides, cadrage téléphone,
World Boss) viennent de l'audit ; ce bilan couvre ce qui a été ajouté pour terminer la version.
Tout a été vérifié dans Chrome sans écran (Playwright) et par des tests. **Aucun vrai téléphone n'a été testé, aucun APK n'a été construit.**

## Partie A : la version

- Version **10.43.0** : `package.json`, `package-lock.json`, `src/version.js` (la version Android en est tirée).
- `tests/v1042-audit.test.js` ne fige plus « 10.42.0 » : il vérifie que la version courante est partout et que la note 10.42.0 existe toujours.
- Note de version `docs/RELEASE_NOTES.md` en français, avec un résumé en anglais et en coréen ; la 10.42.0 est repliée.

## Partie B : cadrage restant (A-2)

| Défaut | Correction | Vérifié |
|---|---|---|
| **PC 1024 × 600** : fiche d'objet serrée en 3e colonne, boutons « Amél / Refor / Équip » tronqués, « Réserve » qui chevauche | Sous 1100 px de large, la fiche passe **sous** le personnage et le Sac, sur toute la largeur ; le cadre défile et, quand on touche un objet, il descend jusqu'à la fiche (`showDeskDetails`, `src/ui/ui.js`) | Captures 1024 × 600 et 700 × 900 : boutons entiers, plus de chevauchement dans le Sac (sonde : 6 boutons recouverts → 0 sur l'écran Équipement) |
| **Apparences** (1024 × 600, 768 × 1024, 700 × 900) : 5 colonnes de 45 px forcées, noms les uns sur les autres | Sous 1100 px : colonnes d'au moins 64 px, nom sur 2 lignes au plus ; sous 900 px, l'en-tête « Apparence équipée » passe en colonne | Captures 1024 × 600 et 768 × 1024 |
| **Fenêtre 700 × 900** : « Compagnot », « + Enregistrer » qui déborde | Titre en `clamp()` (cadre de moins de 700 px) ; sous 120 px par bouton, « + » seul (le bouton garde le titre « Enregistrer l'équipe ») | Capture 700 × 900 |
| **Tablette 768 × 1024** : pastilles « ! » de l'équipe qui mordent sur le portrait voisin | Sous 1100 px, la pastille se range dans le coin du portrait | Capture 768 × 1024 |
| **Android, téléphone à l'horizontale** | **Déjà fait depuis la v10.8** : `MainActivity.java` bloque le portrait sur téléphone (`SCREEN_ORIENTATION_USER_PORTRAIT` si le petit côté fait moins de 600 dp) et laisse tourner les tablettes. Le constat de l'audit venait d'un Chrome émulé et du seul manifeste. Je n'ai **pas** ajouté `sensorPortrait` au manifeste : il bloquerait aussi les tablettes, ce que la v10.8 a voulu éviter. `npx cap sync` ne réécrit ni le manifeste ni `MainActivity`. Un test garde ce verrou. | **Non testé sur un appareil** |

Toutes les nouvelles règles CSS PC sont sous `@media (max-width: 1099px)` ou un `@container` étroit, jamais sous `.m-phone` : le téléphone et le PC large ne changent pas.

## Partie C : la fiche d'objet qui se contredisait (D-2)

D'où venait chaque chiffre [CODE] :
- **Puissance** = `combatPower` = 10 × √(dégâts/s × PV effectifs) (`src/core/stats.js`). Le verdict « meilleur » (`isUpgrade`, utilisé par le Sceau et la fiche) compare exactement la même chose : log(dégâts/s) + log(survie). Sur la Cuirasse de la capture, la vie est ×132 et les dégâts −1,7 % : la Puissance monte de +1 104 %, et l'objet est bien meilleur. Les chiffres étaient justes, mais rien ne disait lequel compte.
- **Le bouton doré** suivait une autre règle : doré sauf si la Puissance baisse de plus de 5 %. Un objet entre −5 % et 0 % avait donc un gros « Équiper » doré sans être meilleur. Sur 146 objets tirés au hasard (3 parties), **39 avaient un bouton doré en désaccord avec le verdict ; maintenant 0.**

Ce qui change (téléphone et PC, même calcul) :
1. **Une seule vérité en premier** : la ligne **Puissance** (dégâts et survie ensemble), puis ses deux moitiés **Dégâts/s** et **Survie** (PV effectifs : vie et armure), puis le reste (Vitesse, Armure, Critique, Or).
2. Quand Dégâts/s et Survie vont en sens contraire, une phrase tranche : « Plus solide, moins de dégâts : meilleur au total. » (ou « moins bon au total »), avec le même verdict que le bouton.
3. Le bouton « Équiper » est **doré seulement si l'objet est meilleur** selon ce verdict.

**Retiré :** la ligne « Vie » de la comparaison. Elle est remplacée par « Survie », qui est ce que le verdict compte (la vie avec l'armure). La vie seule reste affichée dans la colonne du personnage.

## Partie D : écran de combat sur téléphone (P1)

Trois maquettes ont été montrées (`docs/captures-v1043/maquettes-*-planche.png`). **Choix retenu : « c + a » sur les téléphones hauts.**

- **Combat principal d'un téléphone de plus de 800 px de haut** (390 × 844, 412 × 915…) : personnages **×1,25** (échelle arrondie au-dessus pour rester nette, d'où ×1,2 environ selon l'écran) et décor lointain **×2** (montagnes, arbres, château). Le facteur est entier, donc les pixels restent nets. Le bas de chaque calque reste à sa place. Le sol, les calques de premier plan et ceux accrochés en haut ne changent pas (`src/render/scene.js`, `tallPhone`).
- **Inchangé** : téléphone court (360 × 640, le ciel n'y est pas vide), PC (le mode « téléphone » n'existe que sous 700 px de large), autres scènes (vitrine, World Boss). La simulation n'est pas touchée.
- **Bande des menus** (`#page-mini`) : elle garde le zoom du combat et montre toujours les personnages (capture `combat-412x915-menu-bande.png`).
- Captures : `combat-<format>-avant.png` / `-apres.png` en 360 × 640, 390 × 844, 412 × 915 et 1366 × 768 (PC identique).
- Revers : en 390 × 844, la scène montre environ 170 px logiques de large au lieu de 205, donc les ennemis arrivent un peu plus tard dans le champ.

## Tests

- Nouveau : `tests/v1043-cadrage.test.js` (version, Puissance ⇔ verdict sur 3 × 60 objets, phrase « au total », bouton doré, règles PC étroit, Android, anglais et coréen).
- Tests sans navigateur : **1 604 réussis, 0 échec** (1 ignoré, déjà ignoré sur `main`).
- Tests navigateur (22 fichiers Playwright, 2 en parallèle) : **118 réussis, 1 échec** à chacune des 2 passes, dû à la lenteur du conteneur et chaque fois sur un test différent (`v1041-cartes-badges` puis `pc-guard`, 1920 × 1080 Arène : 745 px pour 739). Relancés seuls, les deux réussissent. 1 ignoré (déjà ignoré sur `main`).
- PC 1366 × 768 et 1920 × 1080 : captures Équipement et Apparences avant et après identiques (`docs/captures-v1043/pc-*`). Seul le contenu change : objets du sac tirés au hasard, animations.
- Aucune erreur JavaScript dans les captures.

## Sauvegardes

Aucun champ ajouté, retiré ou renommé : pas de migration. La partie de fin de jeu (`tests/fixtures/endgame.json`) se charge et joue dans toutes les captures.

## Ce que je n'ai pas pu vérifier

- Aucun vrai téléphone ni tablette ; pas d'APK construit (orientation Android non testée sur appareil).
- Pas d'Electron : le « petit PC » est une fenêtre Chrome de 1024 × 600.
- Les gains de fluidité des 2 premiers commits sont ceux mesurés par l'audit (Chrome émulé sans GPU) ; je ne les ai pas remesurés.

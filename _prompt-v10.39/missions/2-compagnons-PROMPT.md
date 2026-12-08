# Prompt : illustrations des compagnons (Bram, Hivria, héros des événements, Ysolde et Nouki)

**Version de départ : v10.38.0** (`main` @ 83171d4f, dépôt `ErwannL/idleproject`).
Planche de l'état actuel, capturée dans le vrai jeu (PC 1920 × 1080, fiche Compagnons) : `01-compagnons-avant.png`.

## Agents à lancer : 3

| Agent | Modèle | Travail | Pourquoi ce modèle |
|---|---|---|---|
| 1. Dessin Bram et Hivria | **Claude Opus 5.5** | Parties A et B (PixelLab) | Il faut juger à l'œil si le style colle aux 20 autres, refaire des générations, choisir la bonne |
| 2. Dessin Ysolde et Nouki | **Claude Opus 5.5** | Partie C (PixelLab) | Même raison : deux personnages entiers à créer (illustration, éveil, vignette, sprites) |
| 3. Code, retouches par script, tests | **Claude Sonnet 5.5** | Parties D et E, puis la vérification finale F une fois les agents 1 et 2 terminés | Travail mécanique et bien cadré : un script Python, une règle de repli dans le code, des tests |

Les agents 1, 2 et 3 peuvent démarrer en même temps (fichiers différents). L'agent 3 fait la partie F en dernier.
Clé PixelLab : `PIXELLAB_API_KEY` (jamais affichée). Ne rien pousser sur GitHub sans mon accord.

## Ce qui ne va pas (mesuré sur les fichiers)

Les 20 compagnons d'origine partagent un style : **chibi** (grosse tête, environ un tiers de la hauteur), **contour noir épais**,
**pixels d'art francs de 12 px** dans `assets/hd/px/ally_<id>.webp` (9 px pour Barbare et Mercenaire), personnage qui remplit
la hauteur (≈ 720 à 756 px de haut). L'éveil (`assets/hd/px/awake/`) = la même image + aura de l'élément + **liseré coloré
qui suit la silhouette** (`tools/art/pl10_fiches.py`, `awaken()`), marge de 30 px tout autour.

1. **Bram, illustration normale** (`ally_bram.webp`) : proportions réalistes (pas chibi), **pas de grille de pixels**
   (agrandi avec lissage : les plages de couleur font 1 px), contour bleu-gris au lieu de noir. C'est le seul compagnon dessiné ainsi.
2. **Bram, éveillé** (`awake/ally_bram.webp`, ce que montre ta capture au niveau 20) :
   - la source PixelLab (`tools/art/pixellab1024/heroes/bram/awake_v0.png`, 233 × 233) remplit tout son cadre : **les volutes
     d'aura sont coupées net à gauche et à droite** ;
   - le liseré de `tools/art/pl1027_awake_border.py` bouche les creux entre les volutes : on obtient un **bloc carré beige-doré**
     (18,8 % de pixels semi-transparents, contre 2,5 % pour les autres) au lieu d'un liseré qui suit le corps ;
   - **le tiers du haut est vide** (seulement des étincelles) : posé en bas de la case, le personnage paraît petit ;
   - le CSS `.awake-art` ajoute encore un halo doré de 14 px (`src/ui/style.css:4078`).
3. **Hivria** : mêmes défauts que Bram pour l'éveil, et son illustration normale est aussi lissée (pas de grille de pixels),
   même si elle est bien chibi.
4. **Kael, Séraphine, Moussette, Lysandre, Orin, Nyx** (héros des mois suivants, `data/event-units.js`) : illustrations
   normales correctes mais en pixels de 6 px (deux fois plus fins). Leurs **éveils n'ont pas de liseré** et ont **un tiers
   vide en haut** (le personnage commence à y = 221 à 329 sur 855) : ils paraissent petits à côté des autres éveils.
5. **Héros du Festival des Aurores** (l'événement en cours, `data/festival-units.js`) :
   - **Ysolde** (Légendaire, bannière limitée, le personnage invocable) : **aucune illustration de compagnon**. La fiche
     Compagnons montre la Lame rose recolorée en vert. Sa seule image, `assets/ui/art1022/aurora_ysolde.png` (page de
     l'événement), est réaliste (pas chibi) et touche le bord du haut et celui du bas (rien n'est laissé autour).
   - **Nouki** (Épique, donnée par la carte de l'événement) : aucune illustration non plus, l'Archère elfe recolorée la remplace.
   - **Au niveau 20, leur image disparaît** : la fiche cherche `assets/hd/px/awake/ally_aurora_blade.webp` (et `snow_hunter`),
     qui n'existent pas. Même chose dans `unit-popup.js` (lignes 131 et 183) et `equip-phone.js` (ligne 158).

## A. Bram, illustration normale (agent 1, Opus 5.5)
- Régénérer Bram dans PixelLab **dans le style des 20 d'origine** : donner en références de style `ally_squire.webp`,
  `ally_dwarf.webp` et `ally_azure_paladin.webp` (réduits à leur taille d'art, pixel 12 → 1). Même personnage : vieux nain
  guerrier à barbe blanche, casque à cornes de glace, armure bleu acier, cape de fourrure blanche, marteau de glace. Chibi,
  contour noir, palette limitée, fond transparent, en pied, de face trois-quarts, rien de coupé.
- Faire 4 propositions, en choisir une, la mettre dans `tools/art/pixellab1039/bram/` et l'installer comme les autres :
  agrandissement **au plus proche voisin** à pixel 12, marge 30 px (ou celle du script d'origine, `tools/art/pl98_portraits.py`
  / `pl10_fiches.py`), `assets/hd/px/ally_bram.webp` + vignette `assets/hd/px/thumb/ally_bram.webp`.
- Les sprites de combat de Bram (`assets/sprites/ally_bram*.png`, `src/render/art-anim-allies.js`) restent tels quels,
  sauf si la nouvelle tête ne ressemble plus du tout : dans ce cas, le dire dans le bilan, ne pas les refaire.

## B. Bram et Hivria, éveil (agent 1, Opus 5.5)
- Partir de la **nouvelle** illustration de Bram (A) et de l'illustration actuelle d'Hivria remise sur une grille de pixels
  (ou régénérée de la même façon si la remise sur grille donne un mauvais résultat).
- Produire l'éveil **avec la même recette que les 20 autres** : `awaken()` de `tools/art/pl10_fiches.py` (aura Eau,
  liseré qui suit la silhouette, croix de lumière), puis marge et ×3 comme eux. **Ne plus utiliser** `pl1027_awake_border.py`
  (fermeture + trous bouchés = le bloc carré). Si une aura PixelLab est ajoutée, elle doit tenir **entière** dans l'image
  (laisser au moins 10 % de vide autour de la génération, rejeter toute proposition qui touche un bord).
- Le personnage doit occuper la hauteur comme l'Écuyer éveillé : pas de bande vide en haut (au plus 40 px au-dessus de la tête).

## C. Ysolde et Nouki (agent 2, Opus 5.5)
- Créer leurs illustrations de compagnon, dans le style des 20 d'origine (mêmes références que A) :
  - Ysolde, Lame des Aurores : cheveux argentés, tenue argent et vert aurore, épée d'énergie verte (reprendre les couleurs
    de `assets/ui/art1022/aurora_ysolde.png`), Lumière, Assassin ;
  - Nouki, Chasseuse des neiges : archère, bleu glacier, fourrure, petit renard des neiges Pompon à ses pieds, Eau.
- Installer : `assets/hd/px/ally_aurora_blade.webp`, `ally_snow_hunter.webp`, leurs vignettes `thumb/`, leurs éveils `awake/`
  (recette `awaken()`), et les déclarer là où le jeu liste les illustrations disponibles (`HD_PX` dans `src/data/hd-px.js`).
- Refaire aussi l'image de la page de l'événement (`aurora_ysolde.png`) à partir de la nouvelle Ysolde, avec une marge
  (rien ne touche les bords).
- Sprites de combat : s'il reste du temps, les générer (marche, attaque) et retirer leur recoloration de
  `render/recolor-units.js` ; sinon garder la recoloration et le noter dans le bilan.

## D. Les 6 éveils des mois suivants (agent 3, Sonnet 5.5)
- Kael, Séraphine, Moussette, Lysandre, Orin, Nyx : script `tools/art/pl1039_awake_fix.py` qui, pour chaque
  `awake/ally_<id>.webp` : recadre sur le personnage (bande vide du haut retirée), ajoute le liseré de l'élément **qui suit la
  silhouette** (même épaisseur et même alpha qu'`awaken()` : bande pleine alpha 200, frange en damier alpha 110), remet la
  marge de 30 px. Aligner les blocs du liseré sur la grille de pixels de l'image (6 px pour eux).
- Planche avant / après dans `tools/art/preview_1039_awake.png`.

## E. Code (agent 3, Sonnet 5.5)
- Un éveil sans image ne doit jamais donner une case vide : ajouter une liste des éveils disponibles (à côté de `HD_PX`, `src/data/hd-px.js`) et,
  si l'image d'éveil n'existe pas, afficher l'illustration normale (ou le portrait). À appliquer aux 3 endroits :
  `src/ui/panels/companions-desk.js:112`, `src/ui/panels/unit-popup.js:131` et `:183`, `src/ui/panels/equip-phone.js:158`.
- Retirer le halo doré en plus de `.awake-art` (`src/ui/style.css:4078`) **seulement** si, après A à D, tous les éveils ont
  leur liseré dans l'image ; sinon le laisser.
- Tests (`tests/v1039-compagnons-art.test.js`) :
  - chaque compagnon jouable (permanents, `EVENT_UNITS`, `FESTIVAL_UNITS` de type `ally`) a une illustration et un éveil,
    ou un repli qui affiche quelque chose ;
  - aucune illustration ni éveil ne touche un bord (marge ≥ 15 px), et la part de pixels semi-transparents reste sous 6 % ;
  - aucune bande vide de plus de 15 % de la hauteur en haut d'un éveil.

## F. Vérification finale (agent 3, après les agents 1 et 2)
- Dans le vrai jeu (Chrome, partie `tests/fixtures/endgame.json` avec tous les compagnons possédés), fiche Compagnons de
  **chacun des 30 compagnons** (28 + Ysolde + Nouki), au **niveau 1 et au niveau 20**, en PC 1920 × 1080, PC 1366 × 768 et
  téléphone 390 × 844 ; aussi la bulle d'un compagnon (`unit-popup`), l'écran Équipement du téléphone et la page du Festival.
- Rendre une planche avant / après (même mise en page que `01-compagnons-avant.png`) et un `BILAN.md` court : ce qui a changé,
  les éventuels écarts restants, le résultat de `npm test` (relancer seulement les tests en échec pendant les corrections).
- Aucune valeur de jeu ne change. Monter la version en **10.39.0**.

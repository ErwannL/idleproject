# PROMPT v10.38.0 — fenêtres qui ne sautent plus (v10.37.1) + nouveaux cadres de menus (style « Autocollant »)

Pars de la v10.37.0 (`PROMPT-v10.37.0-complet.md` appliqué, `npm test` vert). Deux étapes, **dans cet ordre**. À la fin, passe la version à **10.38.0** (`package.json`, `package-lock.json`, `src/version.js`).

## Étape 1 — Correctif téléphone v10.37.1 (déjà écrit et testé)

Applique `correctif-v10.37.1-tel/correctifs-v10.37.1-telephone.diff` tel quel (`git apply`), puis `npm test` (attendu : 1 509 tests, 1 509 passent). Détail et captures : `correctif-v10.37.1-tel/BILAN.md` et `correctif-v10.37.1-tel/images/`.
- La fiche « Détails de l'équipement » ne remonte plus toute seule : le jeu retient aussi la position des zones qui défilent **dans** la fiche (`sheetScrolls` / `restoreSheetScrolls` dans `src/ui/ui.js`).
- Après « Améliorer », la fiche ne disparaît plus et ne se décale plus : une fiche déjà ouverte qui est seulement redessinée ne rejoue pas son animation d'entrée.
- Coûts en deux colonnes égales, case de 40 px, chiffre dessous (`v1036-equip-tel.css`) : « 12 M/18,4 K » n'est plus coupé.
- Onglets du haut lisibles sur téléphone étroit (nouvelle feuille `src/ui/v1037-tel-onglets.css`, texte `clamp(9.5px, 2.9vw, 12px)`).

Si le diff refuse de s'appliquer, refais ses quatre points à la main d'après le `BILAN.md` et le diff (il est court).

## Étape 2 — Nouveaux cadres de menus

Maquettes de référence (à regarder avant de coder) : `prompts/v10.38.0-cadres/maquette-equipement.png` et `prompts/v10.38.0-cadres/maquette-fiche-objet.png` (téléphone 390 × 844, rendues à ×2). Les sprites y sont les vrais sprites du jeu ; les textes et chiffres sont ceux d'une partie en cours. Sur la fiche objet, la maquette montre les coûts à côté de leur icône : c'est ce prompt qui fait foi (icône au-dessus, chiffre dessous, comme en v10.37.1).

**But :** des cadres de menus plus propres et plus « jeu mobile », sans toucher à aucune valeur de jeu ni à la logique. Uniquement du CSS, plus de petits ajouts de balisage si un élément décoratif ne peut pas se faire en CSS seul.

## 0. Règles

- **Inspiré, pas copié.** Le style reprend des principes courants des jeux mobiles (contours épais, boutons en relief, texte détouré, panneau clair) avec la palette d'Ascendrya (bleu royal, crème, or, vert). Aucune image, icône, police ou mise en page reprise d'un autre jeu, aucun nom d'un autre jeu dans le code ou les textes.

- Nouvelle feuille `src/ui/v1038-cadres.css`, chargée dans `index.html` **juste avant `v1037-tel-onglets.css`**. Ordre de fin obligatoire : … `v1036-equip-tel.css`, `v1038-cadres.css`, `v1037-tel-onglets.css`, `tel1029-lisible.css` (**toujours la dernière**). Le test `tests/v1037-1-tel.test.js` vérifie que `v1037-tel-onglets.css` est l'avant-dernière : ne le casse pas.
- **Ne défais rien de la v10.37.1** (voir « Compatibilité avec la v10.37.1 » plus bas).
- Pas de nouvelle image : tout le décor (contours, plaques, reliefs, texte détouré) se fait en CSS (`box-shadow`, `linear-gradient`, `clip-path`, pseudo-éléments). Les icônes pixel existantes restent, avec `image-rendering: pixelated`.
- Polices : titres en **Lilita One**, texte en **Nunito** 700/800/900 (licence OFL). Si le jeu charge déjà ses polices en local, ajoute ces deux-là en local de la même façon (le jeu doit marcher hors ligne). Sinon garde la police actuelle pour le texte et n'ajoute que Lilita One pour les titres.
- Cibles tactiles ≥ 44 px sur téléphone. Contraste du texte ≥ 4,5:1.
- Aucun changement de valeur de jeu, de sauvegarde ou de logique.

## 1. Jetons (en tête de `v1038-cadres.css`)

```css
:root{
  --c-contour:#1a1020;            /* contour de TOUT : panneaux, boutons, cases, icônes */
  --c-fond:#141a3a;
  --c-cadre-haut:#5e86e6; --c-cadre-bas:#3c5fc0; --c-cadre-clair:#9dbbff; --c-cadre-sombre:#2a4596;
  --c-creme:#f6ead0; --c-creme-filet:#e8d4a8; --c-carte:#fff8e8; --c-carte-filet:#c9ad78; --c-creux:#efe0bd;
  --c-onglet-off:#e3cfa4; --c-onglet-off-filet:#b59866; --c-texte-brun:#7a5a32; --c-texte-fonce:#4a3216;
  --c-jaune-h:#ffe066; --c-jaune-b:#ffc928; --c-jaune-levre:#e09a00;
  --c-vert-h:#a6f05a;  --c-vert-b:#6fd23a;  --c-vert-levre:#3f9a1c;
  --c-bleu-h:#5b8cf0;  --c-bleu-b:#3f6fd8;  --c-bleu-levre:#2a4fa8;
  --c-rouge-h:#ff6a5a; --c-rouge-b:#ee3f38; --c-rouge-levre:#b8231f;
  --c-epique-h:#b98aff; --c-epique-b:#8b55e6; --c-epique-levre:#6a36c4;
  --c-legend-h:#ffc061; --c-legend-b:#f39a1f; --c-legend-levre:#c46e00;
}
```

## 2. Briques réutilisables (classes utilitaires dans la même feuille)

- **`.v38-relief`** (bouton « bonbon ») : `background: linear-gradient(var(--h) 0 48%, var(--b) 52%)` (moitié haute plus claire, coupure nette), `border: 3px solid var(--c-contour)`, `border-radius: 12px`, `box-shadow: inset 0 -5px 0 var(--levre), inset 0 2px 0 #fff8, 0 3px 0 var(--c-contour)`. Variantes `.v38-jaune`, `.v38-vert`, `.v38-bleu`, `.v38-rouge` qui posent `--h`, `--b`, `--levre`. À l'appui : `transform: translateY(3px)` et l'ombre basse passe à 0.
- **`.v38-detoure`** (texte blanc détouré, partout sur les boutons et titres) : `color:#fff; text-shadow:` 8 ombres de 2 px dans toutes les directions en `var(--c-contour)` + `0 3px 0 var(--c-contour)`. Version fine (1,2 px) pour les petits libellés. Police Lilita One.
- **`.v38-plaque`** (titre de panneau) : plaque jaune posée **à cheval sur le bord haut** du panneau (`top:-22px`, centrée), relief jaune, texte détouré 24 px (21 px si le titre est long).
- **`.v38-fermer`** : carré rouge 42 px en relief, « X » détouré, posé **sur le coin haut droit** du panneau (`top:-14px; right:-12px`).

## 3. Composants

1. **Panneau** : contour 3 px, cadre bleu épais (dégradé `--c-cadre-haut` → `--c-cadre-bas`, filet clair en haut, filet sombre en bas, ombre `0 6px 0` contour + ombre portée), coins 20 px, 8 px de cadre. À l'intérieur, une **surface crème** (`--c-creme`, contour 3 px, filet interne `--c-creme-filet`, coins 14 px). Tout le contenu du menu est sur le crème : texte brun foncé, plus de texte gris-bleu sur fond sombre.
2. **Onglets du haut** : tuiles bleues en relief avec icône contourée et libellé détouré. L'onglet actif est **jaune, plus haut (66 px contre 58)**, et son icône (40 px) **dépasse du haut de la tuile**. Notification : rond rouge contouré avec « ! ». Le ✕ quitte cette rangée (il est sur le coin du panneau), donc les 5 onglets prennent toute la largeur.
3. **Sous-onglets** : actif = bouton bleu en relief, libellé détouré ; inactifs = tuiles beige (`--c-onglet-off`, filet `--c-onglet-off-filet`, texte `--c-texte-brun`).
4. **Carte du héros** : carte claire (`--c-carte`, filet `--c-carte-filet`), portrait dans un carré bleu en relief, nom et « Puissance » en texte détouré (Puissance en jaune), Or et Cristaux en pastilles sombres contourées avec l'icône qui déborde à gauche.
5. **Cases d'équipement** : carrés de rareté en relief (dégradé + lèvre de la couleur de rareté), contour 3 px, « +6 » détouré en bas à droite, libellé brun en dessous.
6. **Ligne « objet meilleur »** : bandeau vert pâle contouré de vert, texte vert foncé, qui dit pour quelle case (« ▲ 1 objet meilleur pour le Bracelet »).
7. **Sac / Réserve** : même logique que les sous-onglets (bleu actif, beige inactif).
8. **Bouton principal** (Équiper le meilleur, Améliorer) : `.v38-relief.v38-vert`, 58 px, texte détouré 24-26 px, **ancré en bas du panneau** (`margin-top:auto` dans une colonne flex).
9. **Barre du bas** : bleu nuit, contour en haut. L'onglet actif est une tuile jaune en relief, un peu plus large, qui **monte de 10 px** au-dessus de la barre avec son icône qui dépasse. Les autres : icône + libellé détouré, sans fond.
10. **Fiche « Détails de l'objet »** (téléphone) : la scène est assombrie derrière, panneau plus haut. En haut, carte de l'objet sur fond teinté de sa rareté (icône 70 px, nom détouré, pastille « Épique · Niv. d'objet 71 », « +15 % de ta puissance totale » en vert). Au milieu, les stats et le passif dans un creux (`--c-creux`) : **seule cette zone défile**. En bas, un bloc « atelier » de hauteur fixe sur carte claire : sous-onglets Améliorer / Reforger / Changer, « +5 ▶ +6 » en gros détouré, ligne stat avant ▶ après, deux coûts (structure de la v10.37.1, habillage décrit dans « Compatibilité avec la v10.37.1 », point 3), puis le bouton vert. Ce bloc ne bouge jamais quand on améliore. Les badges « actif » sont de petites pastilles vertes contourées.

## 4. Intégration des illustrations (à soigner, c'est le point qui fait « propre »)

Les maquettes ont montré que le style ne marche que si les sprites sont bien posés. Règles :

1. **Fond transparent obligatoire.** Une icône ne doit jamais apporter son propre carré de fond : c'est le cadre CSS (case de rareté, tuile d'onglet) qui fait le fond. Fais la liste des sprites utilisés par l'écran Équipement, la fiche objet, les onglets du haut et la barre du bas. Si l'un a un fond opaque, utilise sa version transparente si elle existe ; sinon **note-le dans le bilan** (liste des fichiers à refaire), sans le retoucher au hasard.
2. **Pixel net.** `image-rendering: pixelated` sur toutes les icônes et portraits. Taille d'affichage = un multiple entier de la taille native du sprite (×1, ×2, ×3) quand c'est possible ; sinon la taille la plus proche par en dessous. Jamais d'icône floue.
3. **Jamais rogné.** `object-fit: contain` (pas `cover`) sur les icônes d'objets, d'onglets, de monnaie et le portrait du héros. L'icône occupe 75 à 80 % de sa case, centrée.
4. **Contour des icônes posées sur un fond coloré** (onglets du haut, barre du bas, sous-onglets « atelier ») : `filter: drop-shadow(1.5px 0 0 var(--c-contour)) drop-shadow(-1.5px 0 0 var(--c-contour)) drop-shadow(0 1.5px 0 var(--c-contour)) drop-shadow(0 -1.5px 0 var(--c-contour))`. Icônes dans les cases d'objet : juste une ombre douce `drop-shadow(0 2px 0 #0006)`.
5. **L'icône active déborde.** Onglet du haut actif : icône 44 px qui dépasse de 16 px au-dessus de la tuile. Barre du bas : icône 48 px qui dépasse de 22 px. Le parent doit avoir `overflow: visible` et rien ne doit la couper (vérifie les conteneurs avec `overflow: hidden` au-dessus).
6. **Le niveau « +6 » est du texte CSS** (détouré, en bas à droite de la case), jamais une partie de l'image.
7. **La rareté passe par le cadre**, pas par l'icône : dégradé + lèvre de la couleur de rareté sur la case (`--c-epique-*`, `--c-legend-*`, et les autres raretés du jeu sur le même modèle à partir de leurs couleurs actuelles).
8. **Grille du sac** sous « Sac / Réserve » : 6 colonnes, cases carrées de rareté, icône à 76 %, et sous chaque case une petite étiquette contourée avec l'écart de puissance (verte si positif, rouge si négatif), qui déborde de 7 px sous la case.
9. **Monnaies** : l'icône (30 px) déborde à gauche de sa pastille sombre.
10. **Portrait du héros** : sprite entier visible (contain) dans un carré bleu en relief, jamais coupé à la tête ou aux pieds.

## Compatibilité avec la v10.37.1 (à respecter, c'est ce qui empêche les fenêtres de resauter)

1. **Pas d'animation qui se rejoue.** Le jeu redessine les fiches environ toutes les secondes. La v10.37.1 coupe l'animation d'entrée de la fiche elle-même lors d'un simple redessin, mais pas celle de ses enfants. Donc dans `v1038-cadres.css` : **aucune `animation`** sur les éléments à l'intérieur d'une fiche ou du panneau (plaque, boutons, cases, étiquettes du sac, onglets). Le seul mouvement autorisé est l'appui (`:active` → `translateY(3px)`), qui ne se déclenche jamais tout seul. Une éventuelle animation d'entrée reste sur la fiche elle-même, comme aujourd'hui.
2. **Zone qui défile repérable.** `sheetScrolls` retrouve chaque zone qui défile par **sa première classe et son rang**. La zone qui défile de la fiche objet (point 3.10) doit donc être un élément **avec une classe stable en première position**, toujours présent (même vide), et le bloc « atelier » doit être **en dehors** de cette zone. N'ajoute pas d'autre élément qui défile dans la fiche sans classe.
3. **Coûts** : garde la grille en deux colonnes de la v10.37.1 (case de 40 px, chiffre dessous, `flex-direction: column`). L'habillage du point 3.10 s'applique à cette structure : chaque colonne devient une carte claire à liseré vert, icône en haut, montant requis en gros vert dessous, « tu as 20,6 K » en petit tout en bas. Ne remets pas le chiffre à côté de la case.
4. **Onglets du haut** : ne redéfinis pas leur `font-size`, `letter-spacing`, `flex` ni leurs marges intérieures sur téléphone : c'est `v1037-tel-onglets.css` qui décide (le texte suit la largeur de l'écran, chaque onglet prend la place de son nom). Sur téléphone, `v1038-cadres.css` n'habille que le fond, le contour, le relief, l'icône et la couleur du texte. L'onglet actif garde sa hauteur de 66 px et son icône qui dépasse. La sortie du ✕ de la rangée (point 3.2) leur laisse plus de place.
5. Les règles téléphone de `v1038-cadres.css` visent `#app.m-phone` comme les feuilles précédentes.

## 5. PC

Applique les mêmes habillages (jetons, panneau crème, plaque, onglets, boutons en relief) sans changer la mise en page PC. Vérifie en 1366 × 768 et 1920 × 1080 que rien n'est coupé.

## 6. Tests et vérifications

- Nouveau test `tests/v1038-cadres.test.js` : la feuille existe, elle est chargée juste avant `v1037-tel-onglets.css`, elle ne contient aucune propriété `animation`, elle ne touche pas au `font-size` des onglets du haut sur téléphone, le ✕ n'est plus dans la rangée d'onglets, le bouton principal de la fiche objet est dans le bloc fixe.
- Le même test vérifie dans `v1038-cadres.css` : `image-rendering: pixelated` sur les icônes, `object-fit: contain` (et aucun `cover`) sur les icônes d'objets, d'onglets et le portrait, et `overflow: visible` sur l'onglet actif et la tuile active de la barre du bas.
- `npm test` vert.
- Téléphone (390 × 844) : écran Équipement, les 5 onglets sont lisibles en entier ; la plaque de titre ne cache aucun onglet ; ouvre un objet, descends tout en bas, attends 5 secondes : la fiche ne remonte pas. Appuie 5 fois sur Améliorer : la fiche ne clignote pas, ne se décale pas, les onglets et le bouton ne bougent pas, les coûts ne sont pas coupés. Refais-le en 347 × 768 (le téléphone du joueur).
- **Contrôle des illustrations** (téléphone 390 × 844, puis PC 1366 × 768) : fais une capture de l'écran Équipement, de la fiche objet et de la barre du bas, et vérifie : aucune icône floue, coupée ou avec un carré de fond ; l'icône de l'onglet actif et celle de la barre du bas dépassent sans être rognées ; le « +6 » n'est écrit qu'une fois ; les étiquettes du sac ne chevauchent pas la ligne suivante. Mets les captures dans `test-cadres-v10.38.0/` (dont 347 × 768) avec un `BILAN.md` qui liste ce qui a été vérifié et les sprites à refaire (point 4.1).

# PROMPT v10.24.4 · Événement fluide, combats de Brèche et Survie visibles, Narvalorn et Hivria cohérents, lisibilité

Images : `prompts/v10.24.4-images/` (01 à 05). Base : `main` en **10.24.3**.
Code déjà écrit et testé : branche `fix/v10.24.4-retours-evenement` (1 commit), et `v10.24.4.patch` dans le zip (`git am v10.24.4.patch`).

## Ce que dit le joueur
> « On peut enfin tester l'événement. Il y a du bon mais ça freeze et ça rame beaucoup. La baleine est différente de l'icône World Boss. Dans la Brèche et la Survie, on ne voit pas les combats. Pour le nouveau perso limité, je n'ai pas exactement le même personnage entre la photo du portail d'invocation et la liste des persos : la couleur de peau est différente. Ensuite, améliore encore l'ergonomie et la lisibilité. »

## Constat (test de la 10.24.3 le 30/11/2026 : téléphone 412×915 et PC)
1. **Freeze et RAM.** Trois causes se cumulaient :
   - la scène de combat (canvas 825×1605) se dessinait à 60 images/s derrière les écrans plein écran opaques (`.fest-hub`, `.ev1023`, `.wb-overlay`) ;
   - `renderFestHub` et `renderEventsScreen` reconstruisaient tout le HTML (avec les images) jusqu'à 6 fois par seconde, même sans changement ;
   - le HUD caché sous l'écran était réécrit à chaque image.
   - Mesure : environ 15 s de tâches longues par tranche de 15 s, et 300 mutations du DOM en 5 s.
2. **Brèche et Survie** : `riftFight` et `survivalFight` donnent le résultat tout de suite. Rien n'était montré.
3. **Baleine** : la tuile `tile_boss.png`, la grande image `key.png` et la bannière `banner.png` (dossier `2027-01`) montraient d'autres baleines réalistes que le sprite du combat (`frost_colossus`). Les personnages de la grande image n'étaient pas Bram ni Hivria.
4. **Hivria** : `assets/hd/px/banner/ally_hivria.webp` avait une peau blanc bleuté, alors que le portrait, l'image de révélation, l'éveil, la vignette et le sprite ont une peau pêche.
5. **Android** : le titre passait sous la barre d'état (heure, batterie) sur les captures du joueur.

## Ce que fait la 10.24.4 (déjà codé, à relire, fusionner et publier)

### 1. Fluidité
- `src/main.js` :
  - si un écran plein écran couvre le jeu (`ui.arenaOpen`, `ui.festHub`, `ui.events` ou `.wb-overlay`), la scène ne se dessine plus ;
  - le HUD n'est mis à jour que toutes les 200 ms dans ce cas.
- `ui/fest-hub.js` et `ui/events-screen.js` : le HTML n'est réécrit que s'il a changé (`el.__html`).
- Résultat mesuré : 0 tâche longue et 24 mutations en 5 s (au lieu de 300).

### 2. Combats de Brèche et Survie (images 01 et 02)
- Nouveau `src/ui/fight-show.js` :
  - `showFight(ui, opts, done)` affiche les alliés face aux ennemis ;
  - la barre de vie de l'ennemi descend jusqu'au vrai résultat, avec des dégâts qui s'affichent ;
  - le combat finit sur « Victoire ! » ou « Défaite » ;
  - le bouton « Passer » devient « Continuer », et le combat se ferme tout seul ;
  - le mode « mouvement réduit » est respecté.
- `riftFoes(palier)` : chevaliers du vide et spectres, avec l'Empereur du vide au palier 10. `survivalFoes(vague)` : loups-garous, avec l'Alpha toutes les 10 vagues.
- `ui.js` :
  - `rift-fight` montre le héros et les compagnons équipés ;
  - `fest-survival fight` montre le compagnon de la course ;
  - le coffre et la fin de course s'affichent après le combat, comme avant.

### 3. Narvalorn (images 03 et 04)
- `tile_boss.png`, `key.png` et `banner.png` (`assets/ui/art1024/2027-01/`) sont recomposés avec le vrai sprite du boss (image 0 de `frost_colossus_idle.png`) sur le décor du sanctuaire de glace.
- **Plus tard** : redessiner ces images avec PixelLab (Narvalorn, Bram et Hivria ensemble) serait plus beau. Ce n'était pas possible dans cette session.

### 4. Hivria (image 05)
- La peau du visage de `banner/ally_hivria.webp` est recolorée avec la palette du portrait. Les cheveux restent blancs.

### 5. Lisibilité et ergonomie (image 03)
- Téléphone :
  - chaque tuile illustrée de la page de l'événement affiche son état : étoiles et étapes, essais ou étape requise du World Boss, record de Survie, défis réussis, missions à récupérer ;
  - le fond derrière le texte est plus sombre ;
  - les étiquettes « Héros gratuit » et « Invocation limitée » sont plus larges (112 px) et en 11 px.
- Festival des Aurores : le nom d'Aurorax est plus clair et a une ombre.
- Android :
  - `capacitor.config.json` contient `android.adjustMarginsForEdgeToEdge: "auto"` ;
  - `styles.xml` met la barre d'état et la barre de navigation à la couleur du jeu (`colors.xml` : `#0B1124`).
  - **Il faut lancer `npx cap sync android` puis recompiler l'APK.**

## Vérifications
- `npm test` : 1216 réussis, 0 échec (2 ignorés).
- Captures téléphone 412×915 : page de l'événement, Aventure, World Boss, Boutique, combat de Brèche et combat de Survie. Aucune erreur dans la console.
- À vérifier sur un vrai téléphone : la barre d'état Android après recompilation, et la fluidité en ouvrant et en fermant l'événement plusieurs fois.

## Version
- 10.24.4 dans `src/version.js`, `package.json` et `package-lock.json`.
- `docs/RELEASE_NOTES.md` : la 10.24.4 est dépliée en haut, et la 10.24.3 passe dans `<details>`.

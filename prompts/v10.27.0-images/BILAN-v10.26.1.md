# Bilan du test de la v10.26.1 (30/11/2026)

Testé : tes 13 remarques une par une, puis tous les onglets sur PC (1920, 2560) et téléphone (390×844), avec une partie de fin de jeu où Bram et Hivria sont dans l'équipe. Images dans `images/`.

Légende : 🟢 = bon ou corrigé, 🔴 = à corriger.

## 1. Tes remarques

| | Remarque | Ce que j'ai trouvé | État |
|---|---|---|---|
| 🟢 | Bram plus petit que les autres en combat | Son sprite était réduit à 46 px de haut, contre 48 à 54 px pour les autres héros. Hivria est à 50 px, comme les autres. | Corrigé et testé : Bram fait 54 px, comme l'Archange (image 02) |
| 🟢 | Image de présentation pas comme les autres | Les illustrations « éveillées » de Bram et Hivria n'occupaient que le bas du cadre. | Corrigé : recadrées comme les autres (image 01). Il leur manque le liseré doré des autres, à refaire au dessin |
| 🟢 | Invocation : il manque une partie du fond | Sur grand écran, le bandeau était plus large que l'image. | Corrigé : version large du décor, utilisée sur PC seulement (image 03) |
| 🟢 | Le bouton « Invoquer » ne mène pas aux invocations | L'Invocation s'ouvrait **derrière** l'écran de l'événement. | Corrigé et testé (image 04) |
| 🔴 | Expédition : pas de monstre, on saute l'étape, pas de carte | « Combattre » calcule la victoire d'un coup, sans scène de combat. La carte existe, mais la 3e région (Sanctuaire) est cachée derrière l'encart de combat. | À faire, dans le prompt (image 05) |
| 🟢/🔴 | Narvalorn : presque que le coup de queue | Sa 2e attaque ne s'ouvrait qu'à 66 % de vie et la 3e qu'à 33 %. | 🟢 Corrigé : les 3 attaques tournent dès le début (queue › corne › queue › évent). 🔴 À faire : la corne lance un **rocher** (même projectile que le Colosse), et le coup de queue ne fait pas de vague (image 06) |
| 🔴 | Défis pas ergonomiques | Petite fenêtre, texte écrasé, codes du type « gardien niv. 6-18 ×2 », **aucun bouton pour jouer** ni pour préparer l'équipe. | À faire (image 08) |
| 🔴 | Bannière du Grand Gel = image du World Boss | La même baleine sert dans la bannière et dans la tuile World Boss. | À faire : une image propre à chaque endroit (image 07) |
| ℹ️ | Compagnons tous niveau 20 | C'est le **niveau d'équipe** (depuis la 9.5) : tous les compagnons partagent un seul niveau, plafonné à 20. Une fois à 20, chaque nouveau héros arrive directement à 20/20. | À décider, voir le prompt (image 10) |
| 🟢 | Améliorations trop chères | Le prix minimum suivait ton **record de tous les temps**. Après une Renaissance, une amélioration coûtait 83 Qa alors que tu gagnes quelques millions. | Corrigé et testé : le prix suit l'étape de ta partie en cours, soit 89,9 M au lieu de 83 Qa dans l'exemple (image 09) |
| ❓ | « Vérifier » la version ne marche pas | La 10.26.1 a été publiée à 23 h 10, et tu as testé à 23 h 33. La version Windows met du temps à se construire : GitHub annonçait sans doute encore la 10.26.0 comme dernière version, d'où « À jour ». Je n'ai pas accès au dépôt pour le confirmer. | À améliorer : afficher l'heure, l'erreur et la version vue |

## 2. Tour complet

### Ce qui va bien 🟢
- Compagnons sur 3 rangées, onglets du Bastion, Forge en 4 étapes, Améliorations sur 2 colonnes, Boutique en vraie page, podium Classement et Guilde, page Événement avec calendrier.
- Le texte de l'Âge du Bastion est lisible sur téléphone.
- Aucune erreur dans la console, 1246 tests sur 1246 passent avec les correctifs.

### À corriger 🔴 (image 11)
- **PC Carte** : le sélecteur de monde, en bas, est encore coupé.
- **PC Apparences** : la vitrine est coupée en bas, et la moitié droite de la page est vide.
- **PC Compagnons** : Bram affiche « Vie (Arène) 0 ».
- **Téléphone Classement et Guilde** : le texte des récompenses passe sous « Créer mon compte ».
- **Bastion PC** : le message « Ton Bastion se met au travail » cache encore la liste des compagnons libres.

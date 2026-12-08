# Bilan compagnons v10.39

## Ce qui a été fait
- **Agent 2** : Bram et Hivria redessinés (illustration + éveil), Ysolde et Nouki dessinées (illustration, vignette, éveil) et déclarées dans `HD_PX` et `AWAKE_PX`. Image de la page du Festival refaite.
- **Agent 3** : les 6 éveils des mois suivants (Kael, Séraphine, Moussette, Lysandre, Orin, Nyx) recadrés, avec un liseré de l'élément qui suit la silhouette (script `tools/art/pl1039_awake_fix.py`). Si un éveil manque, le jeu montre l'illustration normale (liste `AWAKE_PX`, fonction `awakeArtUrl`) : plus de case vide.
- **Agent 4 (partie F)** : vérification finale dans le vrai jeu, planche avant / après, retrait du halo doré `.awake-art`, test de contrôle.

## Vérifications (partie de fin `endgame`, 30 compagnons, niveau 1 et 20)
- Fiche Compagnons en PC 1920×1080, 1366×768 et téléphone 390×844, 347×768 (fiche téléphone `unitSheetPhone` comprise) : image présente et chargée pour les 30 × 2 niveaux, éveil affiché au niveau 20.
- Équipement : l'image d'éveil (`eq-art`) ne s'affiche que sur PC, dans Héros › Équipement (colonne du personnage). Vérifiée avec Kael, Ysolde, Nouki et Bram à 1920 et 1366 : éveil chargé.
- Page du Festival des Aurores (Ysolde, simulée au 15 décembre 2026) et page du mois : aucune image vide, aux 4 tailles.
- 0 image en erreur 404, 0 erreur console, 0 erreur JavaScript.
- Tests : `v1039-compagnons-art`, `v1039-compagnons-bram`, `v1039-ysolde-nouki`, `v1027-art`, `v1031-i-artworks` : 16 sur 16 réussis.

## Halo `.awake-art`
Retiré. Mesure sur les 30 fichiers `assets/hd/px/awake/*.webp` : tous ont une bande pleine (alpha 200, 27 000 à 120 000 pixels) et une frange (alpha 110, 5 700 à 14 600 pixels), qui couvre 92 à 100 % du contour du personnage. Les 6 éveils récents ont un liseré plus épais (image plus grande), il est bien présent.

## Captures
`_prompt-v10.39/captures/compagnons-final/` : planche `planche-compagnons-avant-apres.png` (30 compagnons, niveau 1 et 20, avant = v10.38.0), fiches PC 1920 et téléphone 390 de chaque compagnon aux niveaux 1 et 20, pages du Festival aux 4 tailles.

## Ce qui reste
- Sprites de combat d'Ysolde et de Nouki : toujours les anciens sprites recolorés (`render/recolor-units.js`). Ils ne sont pas refaits.
- `characterBlock` (`src/ui/panels/equip-phone.js`) n'est plus utilisé par le téléphone : code mort à retirer plus tard.

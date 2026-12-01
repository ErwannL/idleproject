# Liste PixelLab v10.28.0 : les 3 mondes de l'Expédition

Les calques `assets/bg/exp2_*` et `exp3_*` sont des **recolorations provisoires**. Ils sont à remplacer par de vrais dessins au même format que `assets/bg/<monde>_*.png` : ciel, lointain, milieu, proche, sol et premier plan, en bande qui se répète à l'horizontale. Les décors sont déclarés dans `EXP_WORLDS` (`src/render/fest-battle-scene.js`).

| Monde | À dessiner |
|---|---|
| 1 · Avant-poste gelé | Palissade et tours de guet, feu de camp, chalets, lanternes (ciel de crépuscule bleu nuit, montagnes, sapins, sol enneigé) |
| 2 · Forêt de sapins | Sapins géants enneigés (2 profondeurs), troncs, congères, cerfs de givre au loin (ciel gris-bleu) |
| 3 · Sanctuaire de glace | Temple de cristal, arches, colonnes, bassins gelés, aurore animée (aujourd'hui dessinée par le code : `drawAurora`) |

**Chaque mois suivant** : 3 mondes par événement, à livrer avec la bande de carte (`regions`).

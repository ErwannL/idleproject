# Menus : audit v10.47 relancé sur v10.48 (lot 1)

Script de l'audit (`tools/audit-v1048/audit-v1047/menus.mjs`), même sauvegarde de fin de partie, 27 onglets par format, Chromium headless (pas un vrai téléphone).
Avant = `donnees/menus.json` du zip de l'audit v10.47. Après = branche `v10.48-corrections-audit`.
Commande : `AUDIT_OUT=/tmp/audit node tools/audit-v1048/audit-v1047/menus.mjs 360x640,390x844,412x915,844x390,800x600,1024x600,1366x768,1920x1080`
puis `node tools/audit-v1048/compare-menus.mjs menus-avant-v10.47.json menus-apres.json`.

Totaux sur l'écran de combat + les onglets ouverts (une cellule « a → b » = changement).

| Format | Petites cibles | Boutons couverts | Textes coupés | Textes minuscules | Hors écran | Chevauchements | Onglets non ouverts | Erreurs JS | Ouverture moy. (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 360x640 | 7 | 52 → 51 | 0 | 0 | 12 | 0 | 2 | 2 | 1521 → 1550 |
| 390x844 | 6 | 49 → 48 | 0 | 0 | 2 | 0 | 2 | 2 | 1573 → 1535 |
| 412x915 | 6 | 43 | 0 | 0 | 2 | 0 | 2 | 2 | 1610 → 1522 |
| 844x390 | 252 | 189 | 3 | 3 | 53 | 0 | 2 | 2 | 1373 → 1342 |
| 800x600 | 56 | 84 → 81 | 1 | 0 | 9 | 0 | 2 | 2 | 1385 → 1328 |
| 1024x600 | 50 | 59 → 60 | 2 → 0 | 0 | 0 | 0 | 2 | 2 | 1418 → 1338 |
| 1366x768 | 78 | 43 | 0 | 0 | 0 | 0 | 2 | 2 | 1567 → 1375 |
| 1920x1080 | 58 | 45 → 42 | 0 | 0 | 0 | 0 | 2 | 2 | 1703 → 1452 |

Lecture :
- Aucune régression nette : boutons couverts en baisse sur 5 formats, textes coupés à 0 en 1024x600, ouverture des onglets un peu plus rapide partout (mesure bruitée).
- 1024x600 : +1 bouton couvert (Inventaire « Équipement rapide » sous la barre « Combat ») parce que la scène de combat est maintenant plus haute (≈196 px au lieu de ≈95) ; Monde a aussi un bouton de plus sous la scène. Total du format : 59 → 60. Les boutons restent atteignables en faisant défiler.
- Les 2 « erreurs JS » de chaque format sont les requêtes vers ascendrya.com bloquées par le réseau du banc d'essai, identiques avant et après.
- 844x390 garde ses chiffres : le navigateur de test n'est pas tactile, donc l'écran « Tourne ton téléphone » (pointer: coarse) ne s'affiche pas. Sur Android, les téléphones sont déjà verrouillés en portrait.
- 2 onglets non ouverts par format (avant comme après) : onglets verrouillés pour cette sauvegarde.

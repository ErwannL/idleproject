# BILAN v10.48.0 : corrections de l'audit global v10.47 — lot 1 (finitions de sortie)

Branche `v10.48-corrections-audit`, partie de `main` (v10.47.0, `fe5f597`). Source : `PROMPT-CORRECTIONS-v10.48.md` (phases 3 et 4).
Le dossier `audit-v10.47/` (rapport, captures, données, scripts `menus.mjs`, `edge.mjs`, `perf.mjs`, `idlemenu.mjs`, `debut.mjs`)
n'était pas fourni avec le prompt ; il a été déposé ensuite (version légère). Les scripts sont copiés dans
`tools/audit-v1048/audit-v1047/` (chemins relatifs, sortie dans `$AUDIT_OUT`) et `menus.mjs` a été relancé : voir plus bas.

Étiquettes : **[JEU]** vrai jeu dans Chrome sans écran (Playwright, émulation téléphone : ce n'est **pas** un vrai téléphone) ;
**[TEST]** test du dépôt ; **[CODE]** seulement lu dans le code. Aucun vrai téléphone, aucun exe Windows, aucun APK.
Lot 1 : aucune mécanique, aucun taux, aucune récompense, aucun prix touchés. Format de sauvegarde inchangé (pas de migration).

## Lot 1, correction par correction

| N° | Défaut | Correction | Preuve |
|---|---|---|---|
| 4 (P0) | Téléphone couché : Chemin du héros sur « Tout récupérer » | Android : déjà verrouillé en vertical par `MainActivity.java` (`SCREEN_ORIENTATION_USER_PORTRAIT` si petit côté < 600 dp, les tablettes tournent) : **manifeste inchangé** pour ne pas bloquer les tablettes. Navigateur : écran « Tourne ton téléphone » (FR/EN/KO) en paysage, ≤ 500 px de haut, au doigt | [JEU] `docs/screenshots/v10.48/combat/844x390-avant-apres.jpg` ; [CODE] Android |
| 11 (P1) | PC 1024×600 : scène écrasée, « Moment fort » sur le combat | Fenêtre PC < 700 px de haut → mise en page compacte existante (`hud-narrow`) ; bandeau rangé sous les événements | [JEU] 1024×600 : ~196 px entre la rangée des événements et la console (avant ~95) ; 1366×768 et 1920×1080 identiques |
| 12 (P1) | Festival en français en EN ; onglet de la fête qui défile | `en-1048.js` / `ko-1048.js` ; fondu du bas à la marge réelle (4 px de défilement de côté) ; titre de la Carte sur 2 lignes ; 4 portes sur une rangée (≥ 380 px) | [TEST] `v1031-traductions` 6/6, « chaque onglet de la fête entier » (contrôle aussi le Festival de décembre), `pc-guard` 405×896 |
| 14 (P2) | « 2,5e102 » et « 5×10¹⁰² » mélangés | `scene.js` : coups du héros/alliés et total de garde en `formatCombatNumber` ; écart vertical selon la taille réelle des chiffres | [TEST] `v1048-lot1` (tous les `addText` chiffrés, 3 chiffres simultanés sans chevauchement) |
| 15 (P2) | Message avec `idle-rpg.save.broken` | Fenêtre « Ta sauvegarde n'a pas pu être lue. Une copie est gardée. » + « Importer une sauvegarde » (ouvre Paramètres › Général, zone d'import). Le secours `idle-rpg.save.backup` était déjà essayé d'abord (`save.js`, inchangé) | [TEST] `v1048-lot1` ; [JEU] 390×844 FR et EN, bouton → zone d'import |
| 16 (P2) | Panneau Équipement crème | **Essai désactivé par défaut** : `v1048-equipement-nuit.css`, actif si `localStorage['idle-rpg.equip-nuit'] = '1'` | [JEU] `docs/screenshots/v10.48/equipement/` (avant / après) — **à valider** |
| 17 (P2) | Gemmes Mini ≈ Découverte | 1 cristal → amas → tas → gros tas → coffret → écrin doré ; anciennes icônes dans `assets/ui/shop/_variantes/`, générateur `tools/art/gems_1048.py` | `docs/screenshots/v10.48/boutique/gemmes-avant.png`, `gemmes-apres.png` |
| 18 (P2) | Pastille « ✦ n » sur le bord de la barre | Remontée de 7 px : entièrement au-dessus de la barre, 10 px sous la console | [JEU] 360×640 et 390×844 |
| 18 (P2) | « Moment fort » très pâle en 360×640 | La capture de l'audit montre le bandeau **en train de disparaître** (fondu de sortie lent). Fondu de sortie raccourci à 0,2 s puis bandeau masqué : plus d'état pâle durable | [CODE] cause lue sur la capture de l'audit ; règle CSS seulement, pas de relevé en jeu |
| 19 (P2) | Nouveau joueur : 1 compagnon, 2 400 gemmes | **Vérifié, rien ajouté** : partie neuve de 14 min en 390×844 (`tools/audit/beginner.mjs 390x844 14 5`) : le Sceau propose « Première invocation » (114 s) puis « Invoquer un compagnon (place libre) » (238 s) ; il ouvre l'Invocation, mais le script ne touche pas « Invoquer ». Fin : 1 compagnon, 2 544 gemmes, comme dans l'audit | [JEU] journal du Sceau |

Remarque n° 19 [CODE] : après 3 apparitions sans être suivie, une consigne est mise de côté 10 min, et une amélioration payable
pendant 40 s la met de côté 60 s (`ui.js`) ; l'Invocation revient donc rarement une fois proposée. Pas changé : la règle demandée
(« une seule fois par place libre ») est déjà tenue.

## Tests

- [TEST] `npm test` complet (1 791 tests, Chrome sans écran, 4 cœurs) : 1 785 réussis, 4 échecs, tous traités :
  `pc-guard` « 405x896 event : défile pour 50 px » (**déjà en échec sur la v10.47.0**, vérifié sur une copie de `fe5f597` ; corrigé,
  4 portes du Festival sur une rangée) ; `v1034-recompenses` « rendu réel » (**déjà en échec** : la page du grand événement n'existe
  pas pendant le Festival de décembre ; le test contrôle maintenant les écrans du Festival) ; `v1013-combat` (test figé de la
  scène étroite, mis à jour pour la fenêtre PC basse, n° 11) ; `v1041-cartes-badges` (instable sous charge, connu : réussi seul).
  Relancés seuls après correction : 4/4 réussis. `v1031-traductions` (1920×1080, 412×915) et « chaque onglet de la fête entier »,
  en échec sur la v10.47.0 : réussis. Plus aucun échec lié à la fête de décembre.
- [JEU] Combat sur les 8 formats (360×640, 390×844, 412×915, 844×390, 800×600, 1024×600, 1366×768, 1920×1080), partie de fin :
  0 erreur JS ; planches `docs/screenshots/v10.48/combat/*-avant-apres.jpg` (avant = v10.47.0).
  Script : `node tools/audit-v1048/combat.mjs --tag avant|apres [--sizes …] [--tabs …] [--lang en]`.

## Menus : scripts de l'audit relancés

[JEU] `menus.mjs` de l'audit, 8 formats, 27 onglets, même sauvegarde. Détail : `docs/mesures/v10.48/menus/comparaison.md`.
Boutons couverts en baisse sur 5 formats (ex. 1920×1080 : 45 → 42), textes coupés 2 → 0 en 1024×600, aucun nouveau
chevauchement, mêmes 2 erreurs réseau (ascendrya.com bloqué sur le banc). Seul recul : 1024×600 passe de 59 à 60 boutons
couverts, car la scène de combat y est plus haute (Inventaire et Monde : un bouton de plus sous la scène, atteignable en défilant).

## Reste à faire

- Lot 4 étape A (simulations économie) : réglages prêts sur la branche `v10.48-lot4-simulations` ; tableaux à présenter avant
  toute valeur changée. Puis lots 3, 4 B, 2 et 5 dans l'ordre du prompt.
- `edge.mjs`, `perf.mjs`, `idlemenu.mjs` et `debut.mjs` de l'audit : à relancer avec le lot 2 (performance).
- Panneau Équipement bleu nuit (n° 16) : laissé désactivé par défaut, comme le demande le prompt
  (`localStorage['idle-rpg.equip-nuit'] = '1'` pour l'essayer).
- Vérifier sur un vrai téléphone Android (orientation, pastille, chiffres de dégâts).

# Prompt unique v10.39.0 : menus, compagnons, Bastion, grand événement, envie de revenir

Ce prompt réunit les cinq tests faits sur la v10.38.0 (7 décembre 2026). À coller tel quel dans Claude Code, ouvert sur le dépôt du jeu, **avec Claude Opus 5.5 comme session principale**. Avant, décompresse `prompt-unique-v10.39.zip` à la racine du dépôt (dossier `_prompt-v10.39/`).

## L'équipe : 11 agents

| # | Agent | Modèle | Phase | Vient de |
|---|---|---|---|---|
| 0 | Chef de projet (la session principale) | **Opus 5.5** | 0, puis 4 | tous |
| 1 | Bastion : qui va dans quel bâtiment | **Opus 5.5** | 1 | Bastion |
| 2 | Dessin de Bram et Hivria (PixelLab) | **Opus 5.5** | 1 | Compagnons |
| 3 | Dessin d'Ysolde et Nouki (PixelLab) | **Opus 5.5** | 1 | Compagnons |
| 4 | Compagnons : code, éveils par script, vérification | **Sonnet 5.5** | 1, puis 2 | Compagnons |
| 5 | Événement : cohérence | **Sonnet 5.5** | 1 | Grand événement |
| 6 | Événement : ergonomie PC et téléphone | **Sonnet 5.5** | 1 | Grand événement |
| 7 | Événement : plaisir de jeu et économie | **Opus 5.5** | 1 | Grand événement |
| 8 | Envie de revenir : moteur et équilibrage | **Opus 5.5** | 1 | Envie de revenir |
| 9 | Envie de revenir : mise en scène | **Sonnet 5.5** | 2 | Envie de revenir |
| 10 | Traductions EN/KO et tests | **Haiku 5.5** | 3 | Grand événement |

**Total : 6 Opus 5.5, 4 Sonnet 5.5, 1 Haiku 5.5.**

Ce qui a été dédoublonné :
- L'agent « menus » (Sonnet) n'existe plus : son correctif est déjà écrit et testé, le chef l'applique à l'étape 0 avec celui de l'événement.
- Un seul chef de projet, une seule montée de version (10.39.0), une seule passe de traductions et un seul `npm test` complet à la fin.

Si tu veux moins d'agents en même temps, lance la phase 1 en deux vagues : d'abord 1, 7 et 8 (les plus risqués), puis 2, 3, 4, 5 et 6.

---

## Le prompt (à copier)

```
Tu es le chef de projet (Claude Opus 5.5) de la mise à jour v10.39.0 d'Ascendrya, RPG idle gacha en pixel art (PC et
téléphone), jeu en service sur la durée. Dépôt ErwannL/idleproject, base main @ 83171d4f (v10.38.0). Réponds et écris en
français simple. Ne pousse rien sur GitHub et ne fais pas de commit sur main : tu livres un diff et un BILAN.md.

Tout le détail est dans _prompt-v10.39/ (décompressé à la racine du dépôt) :
- etape0-correctifs-menus-et-evenement.diff : correctifs déjà écrits et testés (menus v10.38.1 + grand événement).
- missions/1-menus-PROMPT.md, 2-compagnons-PROMPT.md (+ 2-compagnons-avant.png), 3-bastion-BILAN.md,
  4-evenement-PROMPT.md (+ BILAN), 5-retour-PROMPT.md (+ RAPPORT, sim-butin.mjs).
Donne à chaque agent : sa mission ci-dessous, le chemin de son fichier de mission détaillé, les RÈGLES COMMUNES et la
liste de SES fichiers. Où un fichier de mission dit autre chose que ce prompt (version, ordre, qui fait les traductions,
qui touche index.html), CE PROMPT GAGNE.

═══ PHASE 0 : toi seul ═══
1. git apply _prompt-v10.39/etape0-correctifs-menus-et-evenement.diff
   (un seul diff : les deux correctifs ajoutaient chacun une ligne au même endroit d'index.html et ne s'appliquaient pas
   l'un après l'autre ; c'est réglé). Il apporte : ✕ qui ne cache plus le « ? » ni des onglets sur téléphone, menu Plus,
   barre du bas, Compagnons en 3 colonnes à 347 px, Tour/Boutique/Compétences sur PC ; récompenses invisibles de
   l'événement, onglets du hub cachés sur téléphone, World Boss du mois tué en un essai (plafond 1e12 → 1e280),
   courbe du gardien de l'Expédition (guardianV2), course qui rejouait les étapes.
2. cp _prompt-v10.39/missions/sim-butin.mjs tools/
3. Crée les feuilles vides src/ui/v1039-ouvriers.css et src/ui/v1039-retour.css et ajoute leurs <link> dans index.html
   JUSTE AVANT celui de src/ui/evenement-correctifs.css. L'ordre de la fin doit rester :
   … evenement-correctifs.css → v10381-menus.css → v1038-cadres.css → v1037-tel-onglets.css → tel1029-lisible.css (dernière).
   Toi seul modifies index.html.
4. Note les repères d'équilibrage AVANT tout changement :
   node tools/sim-compte.mjs --hours 4 --days 60 sur les graines 1, 2 et 3 (monde 4 vers 2 h 20 ; graine 1 : étape 80,
   110, 120, 140, 160 aux jours 2, 7, 14, 30, 60 ; 4 Renaissances). Donne ces chiffres aux agents 7 et 8.
5. npm test complet. Tout doit passer avant la phase 1 (un test de capture qui expire parce que la machine est chargée :
   relance-le seul). Les tests qui appellent ascendrya.com peuvent échouer sans réseau : note-les, ce n'est pas bloquant.
6. Lance chaque agent dans son propre worktree git (isolation worktree) à partir de cet état.

═══ RÈGLES COMMUNES (à donner à chaque agent) ═══
- JavaScript sans framework (modules ES). Tests : node --test (≈ 1 520 tests). Playwright est installé ;
  tools/lib-1013.mjs a startApp et closeAll pour piloter le vrai jeu.
- Ne touche QUE tes fichiers (liste ci-dessous). Besoin d'un autre fichier : demande au chef. Ne touche jamais
  index.html, package.json, src/version.js, ni les tests existants d'un autre domaine.
- CSS : uniquement dans ta feuille. Pour passer devant v1038-cadres.css (5 × #app), écris tes sélecteurs avec
  6 × #app (#app#app#app#app#app#app…), comme v10381-menus.css. Ne modifie pas v1038-cadres.css ni tel1029-lisible.css.
- Textes : en français, sans abréviation. N'ajoute PAS toi-même l'anglais et le coréen : liste chaque nouveau texte
  visible (fichier, texte exact, avec nombre/nom ou non) dans ton résumé ; l'agent 10 traduit tout à la fin.
- Aucune valeur de jeu ne change, sauf pour les agents 7 et 8, et seulement dans les limites de leur mission.
- Téléphone (#app.m-phone) et PC ont la même logique. Cibles tactiles ≥ 44 px. Images de personnage en pixelated,
  jamais en cover.
- Vérifie chaque changement visible dans le vrai jeu, captures avant/après : PC 1920×1080 et 1366×768, téléphone
  390×844 et 347×768 (la taille du téléphone du joueur). 0 erreur dans la console.
- Tes tests : un NOUVEAU fichier tests/v1039-<ton-domaine>.test.js. Lance tes tests et ceux de ton domaine ; si un test
  échoue, ne relance que celui-là après chaque correction. Pas de npm test complet (le chef le fait).
- Pas de commit sur main. Rends : ce qui a changé, tes fichiers, tes captures, tes tests, la liste des textes à traduire.
- Clé PixelLab (agents 2 et 3) : variable PIXELLAB_API_KEY, jamais affichée.

═══ PHASE 1 : en parallèle ═══

AGENT 1 — Bastion (Opus 5.5). Mission : missions/3-bastion-BILAN.md, partie « Prompt pour Claude », points A à G.
Le joueur doit voir qui il peut poser dans quel bâtiment, avec quel bonus et pourquoi : trois états de portrait
(libre / ailleurs avec confirmation de déplacement / équipe-expédition verrouillé), bandeau « 7 places prises » et
échange « Remplacer qui ? », métier conseillé en texte pour les 11 bâtiments (buildingDef(id).trade), « + » rouge
seulement s'il reste une place, onglet Ouvriers en 3 groupes + « Réorganiser au mieux », une seule source de noms
courts, texte de la Ménagerie. Aucune valeur de WORKER_RULES ne change.
Fichiers : src/ui/panels/camp.js, src/core/bastion-base.js (sans changer les règles), src/data/bastion.js (textes),
src/ui/worker-xp-info.js, src/ui/v1039-ouvriers.css, tests/v1039-ouvriers.test.js.
Partie de test : Âge IV, 7/7 places prises (crée tests/fixtures/bastion-age4-plein.json).

AGENT 2 — Dessin Bram et Hivria (Opus 5.5). Mission : missions/2-compagnons-PROMPT.md, parties A et B.
Bram redessiné dans PixelLab dans le style des 20 compagnons d'origine (chibi, contour noir, pixel 12, références
ally_squire / ally_dwarf / ally_azure_paladin), 4 propositions, une choisie. Éveils de Bram et Hivria avec la recette
awaken() de tools/art/pl10_fiches.py (plus jamais pl1027_awake_border.py), aura entière, pas de bande vide en haut.
Fichiers : tools/art/pixellab1039/bram/, assets/hd/px/ally_bram.webp, ally_hivria.webp, leurs thumb/ et awake/.
Les sprites de combat ne changent pas.

AGENT 3 — Dessin Ysolde et Nouki (Opus 5.5). Mission : missions/2-compagnons-PROMPT.md, partie C.
Illustration, vignette et éveil d'Ysolde (ally_aurora_blade) et Nouki (ally_snow_hunter) dans le même style, nouvelle
assets/ui/art1022/aurora_ysolde.png avec une marge. Sprites de combat seulement s'il reste du temps.
Fichiers : tools/art/pixellab1039/ysolde/ et nouki/, assets/hd/px/ally_aurora_blade.webp, ally_snow_hunter.webp, leurs
thumb/ et awake/, assets/ui/art1022/aurora_ysolde.png, (si sprites) assets/sprites/ et src/render/recolor-units.js.
Ne touche pas src/data/hd-px.js : donne à l'agent 4 la liste des images créées.

AGENT 4 — Compagnons, code et éveils (Sonnet 5.5). Mission : missions/2-compagnons-PROMPT.md, parties D et E.
Script tools/art/pl1039_awake_fix.py pour les éveils de Kael, Séraphine, Moussette, Lysandre, Orin, Nyx (recadrage,
liseré qui suit la silhouette, grille de 6 px). Liste des éveils disponibles à côté de HD_PX, repli sur l'illustration
normale à companions-desk.js:112, unit-popup.js:131 et :183, equip-phone.js:158 (fini les cases vides au niveau 20).
Fichiers : tools/art/pl1039_awake_fix.py, tools/art/preview_1039_awake.png, assets/hd/px/awake/ des 6 héros,
src/data/hd-px.js (aussi pour déclarer Ysolde et Nouki), src/ui/panels/companions-desk.js, unit-popup.js,
equip-phone.js (seulement le bloc de l'image d'éveil), src/ui/style.css (seulement le halo .awake-art, ligne ≈ 4078,
et seulement en phase 2), tests/v1039-compagnons-art.test.js.

AGENT 5 — Événement, cohérence (Sonnet 5.5). Mission : missions/4-evenement-PROMPT.md, « AGENT 1 », points 1 à 6.
Tuile Brèche sur la page, Défis présents au même endroit sur la page et le hub, pastilles calculées par une seule
fonction, barre du mois pendant le combat du World Boss du mois, « Préparer l'équipe » des Défis qui compose
l'équipe et revient, vue noire en ouvrant Compagnons depuis les Défis.
Fichiers : src/ui/event-page.js, src/ui/fest-hub.js, src/ui/world-boss.js, fichiers de l'équipe des Défis,
tests/v1039-evenement-coherence.test.js.

AGENT 6 — Événement, ergonomie (Sonnet 5.5). Mission : missions/4-evenement-PROMPT.md, « AGENT 2 », points 1 à 5.
Fenêtres reliques et récompenses plus larges sur PC, Survie équilibrée, noms entiers sur les cartes de la bannière,
dégradé et flèche dans le récapitulatif de course, barre d'onglets du hub sur téléphone (une rangée si lisible à 347 px).
Fichiers : src/ui/evenement-correctifs.css, src/ui/fest-tabs.js (reliques, récompenses, Survie),
src/ui/event-expedition.js, tests/v1039-evenement-ergonomie.test.js.
Attention : v10381-menus.css met la barre du bas du jeu (#tabs) en z-index 51 quand un panneau est ouvert ; vérifie
sur téléphone que le hub reste au-dessus de cette barre et que ses onglets restent touchables.

AGENT 7 — Événement, plaisir de jeu et économie (Opus 5.5). Mission : missions/4-evenement-PROMPT.md, « AGENT 3 »,
points 1 à 5. Or de l'événement qui suit la progression (récompenses « en minutes » existantes), résumé du jour en haut
du hub, 5 meilleurs essais du World Boss du mois avec record, Brèche aux monstres de la région du mois, vérification de
guardianV2 sur 3 comptes (≈ 20 étapes le 1er jour, 30 vers les jours 8 à 10, 90 étoiles en fin d'événement).
Fichiers : src/core/fest.js, src/data/fest.js, src/core/event-boss.js, fichiers de la Brèche,
tests/v1039-evenement-economie.test.js. Pour le résumé du jour et la liste des records : écris les fonctions de données
dans src/core/fest.js et src/core/event-boss.js, et envoie à l'agent 5 (via le chef) ce qu'il faut afficher dans
fest-hub.js et world-boss.js. Ne touche pas src/core/offline.js ni combat.js (agent 8).

AGENT 8 — Envie de revenir, moteur et équilibrage (Opus 5.5). Mission : missions/5-retour-PROMPT.md, « Agent 1 »,
parties A à D (+ missions/5-retour-RAPPORT.md). Chasse intelligente au mur (bestFarmStage, recul plafonné, retentative
du record), butin du retour hors ligne (1 objet par 2 h, 8 au plus, or total inchangé), fusionProgress(), héritage des
renforts et amélioration garantie toutes les 30 min, migration de sauvegarde.
Fichiers : src/core/smart-hunt.js (nouveau), src/core/offline.js, src/core/forge.js, src/core/combat.js, le moteur
d'équipement (isUpgrade, equipBest), src/core/migrations-*.js (nouveau fichier), tools/sim-butin.mjs,
tests/v1039-retour-moteur.test.js. Pas d'interface (agent 9).
Objectifs : ≥ 1 amélioration par session de 20 min du jour 2 au jour 14, ≥ 15 monstres/min au mur, repères v10.37 à
±10 % sur les 3 graines. Écris tes chiffres avant/après et ton choix de compensation dans _prompt-v10.39/BILAN-retour.md.

═══ PHASE 2 : quand la phase 1 est fusionnée ═══
Le chef fusionne les worktrees de la phase 1 (ordre : 8, 7, 1, 5, 6, 4, puis les images de 2 et 3), relance les tests
de chaque domaine, puis lance :

AGENT 9 — Envie de revenir, mise en scène (Sonnet 5.5). Mission : missions/5-retour-PROMPT.md, « Agent 2 », parties
E, F, G. Lis BILAN-retour.md de l'agent 8 et utilise ses fonctions ; ne change aucun chiffre. Coffre du Camp comme écran
de retour (objets révélés un par un, ▲ « +X % puissance » ou jauge « 3/5 → Mythique », ligne « N autres objets fondus :
+X or » visible, « Tout équiper »), bandeau de chasse sur la scène, jauge de fusion partout où on voit un objet,
« Réduire les animations » respecté.
Fichiers : src/ui/ui.js (showOffline seulement), src/render/loot-chest.js, src/ui/loot-bag.js, la fiche d'objet
(src/ui/common.js, equip-desk.js, equip-phone.js : seulement l'affichage d'un objet, pas le bloc d'éveil de l'agent 4),
src/ui/v1039-retour.css, tests/v1039-retour-ecran.test.js.

AGENT 4, suite — partie F de missions/2-compagnons-PROMPT.md (après les agents 2 et 3) : planche avant/après des 30
compagnons au niveau 1 et 20, bulle, Équipement téléphone, page du Festival ; retrait du halo .awake-art seulement si
tous les éveils ont leur liseré.

═══ PHASE 3 ═══
AGENT 10 — Traductions et tests (Haiku 5.5). Mission : missions/4-evenement-PROMPT.md, « AGENT 4 », étendue à TOUS
les agents.
1. Traduis en anglais et en coréen chaque nouveau texte listé par les agents 1, 4, 5, 6, 7, 9 : textes exacts dans
   src/i18n/en-971.js et ko-971.js (outil tools/i18n-add.py, JSON {"fr": ["en", "ko"]}), textes avec nombre ou nom en
   motifs dans src/i18n/en-1014.js et ko-1014.js. Clés sans espace au début ni à la fin. Ajoute les textes de la fête dans
   tests/helpers/fest-texts.js.
2. Crée tests/fixtures/compte-7-jours.json (sans toucher endgame.json) et un test : l'étape 30 de l'Expédition n'est PAS
   gagnable le 1er jour.
3. Lance les tests touchés ; signale au chef les échecs qui viennent du code d'un autre agent.
Si les traductions coréennes semblent faibles, le chef relance cette partie avec Sonnet 5.5.

═══ PHASE 4 : toi ═══
1. Relis tout : aucun agent n'a cassé le travail d'un autre, aucune valeur de jeu changée hors agents 7 et 8.
2. npm test complet une fois. Ensuite, ne relance que les tests en échec.
3. node tools/sim-compte.mjs --hours 4 --days 60 (graines 1, 2, 3) : repères à ±10 % de la phase 0.
4. Passage dans le vrai jeu, captures PC 1920×1080, 1366×768 et téléphone 390×844, 347×768 :
   - menus : aucun « ? » ni onglet sous le ✕ (node tools/capture-1038-menus.mjs --sizes 390x844,347x768,1366x768,1920x1080
     --tabs upgrades,skills,tree,forge,companions,camp,shop,summon,dungeons,arena,tower,daybook,stats) ;
   - compagnons : Bram, Hivria, Ysolde, Nouki au niveau 1 et 20 ;
   - Bastion à 7/7 places ;
   - hub de l'événement sur téléphone (onglets visibles au-dessus de la barre du bas), World Boss du mois ;
   - retour après 8 h (coffre), bandeau de chasse.
5. Version 10.39.0 dans package.json, package-lock.json et src/version.js, résumé de version en français.
6. Livre un diff unique sur 83171d4f et _prompt-v10.39/BILAN.md : ce qui change par domaine, captures, résultat des
   tests, ce qui reste à décider. Ne pousse rien.
```

---

## Pourquoi ce découpage

- **Opus 5.5 là où une erreur coûte cher** : l'équilibrage (agents 7 et 8, qui peuvent casser le rééquilibrage v10.37), le Bastion (un seul gros fichier d'interface à repenser), le jugement à l'œil des dessins PixelLab (agents 2 et 3), et le chef qui arbitre et fusionne.
- **Sonnet 5.5 pour l'interface bien délimitée** (agents 4, 5, 6, 9).
- **Haiku 5.5 pour le mécanique** (traductions, sauvegarde de test).

## Fichiers partagés : qui a le droit d'y toucher

| Fichier | Seul propriétaire | Les autres |
|---|---|---|
| `index.html`, version, `package.json` | Chef | demandent au chef |
| `src/ui/fest-hub.js`, `world-boss.js` | Agent 5 | l'agent 7 lui envoie ce qu'il faut afficher |
| `src/core/offline.js`, `combat.js`, `forge.js` | Agent 8 | l'agent 7 n'y touche pas |
| `src/ui/panels/equip-phone.js` | Agent 4 (bloc d'éveil, phase 1) puis agent 9 (affichage d'objet, phase 2) | tour à tour, jamais en même temps |
| `src/data/hd-px.js` | Agent 4 | l'agent 3 lui donne ses images |
| `src/i18n/*`, `tests/helpers/*`, `tests/fixtures/*` | Agent 10 | sauf la partie Bastion de l'agent 1 |
| Feuilles CSS | une par domaine : `v1039-ouvriers.css` (1), `evenement-correctifs.css` (6), `v1039-retour.css` (9) | `v10381-menus.css` et `v1038-cadres.css` ne bougent pas |

## Vérifié pour ce prompt

- Le dépôt est toujours en v10.38.0 (`83171d4f`).
- Les deux correctifs ne s'appliquaient pas ensemble (même ligne d'`index.html`). Le diff unique de l'étape 0 s'applique proprement sur `83171d4f`.
- Après application, 391 tests sur 391 passent : le nouveau test des menus, ceux de la fête et de l'Expédition, et les 49 tests qui vérifient `index.html` et l'ordre des feuilles. La suite complète n'a pas été relancée ici (trop longue, et certains tests appellent ascendrya.com) : le chef la lance en phase 0.

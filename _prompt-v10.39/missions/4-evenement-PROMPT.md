# Prompt pour Claude : améliorer le grand événement (après le test de v10.38.0)

## Équipe conseillée : 5 agents

| Agent | Modèle | Rôle | Pourquoi ce modèle |
|---|---|---|---|
| 0. Chef de projet (la session principale) | **Opus 5.5** | Applique le diff, répartit le travail, relit, lance les tests, fait la version | Il doit juger l'ensemble et arbitrer |
| 1. Cohérence de l'événement | **Sonnet 5.5** | Hub et page Événement, pastilles, barre du World Boss, Défis | Code UI précis, bien délimité |
| 2. Ergonomie PC et téléphone | **Sonnet 5.5** | Fenêtres trop étroites, Survie, bannière, défilement, barre d'onglets | CSS et mise en page, vérifiés par captures |
| 3. Plaisir de jeu et économie | **Opus 5.5** | Or qui suit le niveau, résumé du jour, record du World Boss, Brèche au thème du mois | Réglages d'équilibre et décisions de design |
| 4. Traductions et tests | **Haiku 5.5** | Textes EN/KO de tout ce qui est nouveau, sauvegarde de test, lancer les tests | Travail répétitif et mécanique |

Les agents 1, 2 et 3 peuvent travailler en même temps, car ils touchent des fichiers différents (voir « Fichiers par agent »). L'agent 4 passe à la fin.

---

## Le prompt (à copier tel quel dans Claude Code, sur le dépôt du jeu)

```
Tu es le chef de projet (Opus 5.5) d'une mise à jour du « grand événement » de notre jeu idle/gacha, un jeu en service sur la durée (un événement de 14 jours chaque mois). Tu travailles sur la branche main à partir de la v10.38.0 (commit 83171d4f).

ÉTAPE 0 : applique les correctifs déjà faits
- Applique le diff fourni : git apply correctifs-grand-evenement.diff
- Il corrige : les récompenses invisibles (tickets, fragment Légendaire), les onglets du hub cachés sur téléphone, le World Boss du mois tué en un essai (plafond 1e12 → 1e280 et nouvel écran de fin), la difficulté de l'Expédition (courbe guardianV2 dans src/data/fest.js), la course qui rejouait les étapes déjà faites, et 3 petits textes.
- Lance npm test. Tout doit passer avant de continuer. Si un test de capture expire (timeout) parce que la machine est chargée, relance-le seul.

ÉTAPE 1 : lance 3 agents en parallèle, puis le 4ᵉ à la fin. Donne à chacun sa liste ci-dessous, la règle des fichiers et les règles communes.

RÈGLES COMMUNES (à donner à chaque agent)
- Jeu en JavaScript sans framework (modules ES). Tests : node --test (environ 1 500 tests ; Playwright est installé ; tools/lib-1013.mjs a startApp et closeAll pour piloter le vrai jeu).
- Tout le texte du jeu est en français. Chaque nouveau texte visible doit être traduit en anglais et en coréen : textes exacts dans src/i18n/en-971.js et ko-971.js (outil : tools/i18n-add.py, avec un JSON {"fr": ["en", "ko"]}), textes avec un nombre ou un nom par des motifs dans src/i18n/en-1014.js et ko-1014.js. Les clés sont sans espace au début ni à la fin. Ajoute les nouveaux textes de la fête dans tests/helpers/fest-texts.js.
- CSS : src/ui/tel1029-lisible.css doit rester la DERNIÈRE feuille de style de index.html. Mets les nouvelles règles de l'événement dans src/ui/evenement-correctifs.css (déjà créé par le diff).
- Vérifie chaque changement visible dans le vrai jeu avec des captures, en PC 1920×1080 et 1280×800, et en téléphone 390×844 et 347×768. Utilise une sauvegarde de compte de 7 jours, pas seulement tests/fixtures/endgame.json.
- Ne touche pas aux fichiers d'un autre agent. Si tu en as besoin, dis-le au chef de projet.
- Ne fais pas de commit. Rends un résumé : ce qui a changé, les fichiers, les captures avant/après, les tests lancés.

AGENT 1 : Cohérence de l'événement (Sonnet 5.5)
1. La page Événement (src/ui/event-page.js) n'a pas de tuile Brèche, alors que le hub a un onglet Brèche. Ajoute la tuile, avec le même style que les autres.
2. Les Défis ont une tuile sur la page mais pas d'onglet dans le hub (src/ui/fest-hub.js). Choisis la solution la plus simple pour que les deux montrent les mêmes modes, et explique ton choix.
3. Les pastilles rouges diffèrent entre le hub et la page (exemple : Survie 3 sur le hub, 0 sur la page). Fais-les calculer par une seule fonction partagée.
4. Pendant le combat du World Boss du mois (src/ui/world-boss.js), la barre du haut montre la tentative (exemple : 17 %) alors que l'écran de fin parle de la barre du mois (98 %). Pour le World Boss du mois, montre la barre du mois pendant le combat, avec les dégâts de l'essai en cours qui la font baisser.
5. Défis : « Préparer l'équipe » pour « Mages seulement » ne compose pas l'équipe et ne ramène pas aux Défis. Il doit placer les mages possédés, puis revenir à l'écran du Défi.
6. En ouvrant Compagnons depuis les Défis, une petite vue noire apparaît : trouve la cause et corrige-la.

AGENT 2 : Ergonomie PC et téléphone (Sonnet 5.5)
1. Sur PC, la fenêtre des reliques et la fenêtre des récompenses de l'événement sont trop étroites : le texte passe à la ligne à chaque mot. Donne-leur une largeur confortable (environ 640 à 760 px).
2. Survie sur PC : un grand vide à droite, et des boutons « Récupérer » de tailles différentes. Équilibre la mise en page et donne la même taille aux boutons.
3. Cartes de la bannière limitée : les noms sont coupés (« aladin d'azur », « Ultime débloq »). Les noms doivent tenir en entier (2 lignes autorisées, ou une taille de texte plus petite).
4. Récapitulatif de la course d'Expédition : il défile sans signe visible. Ajoute un dégradé en bas et une flèche tant qu'il reste du contenu.
5. Téléphone : la barre d'onglets du hub prend 2 rangées de 3 (environ 100 px). Essaie une seule rangée de 6 onglets avec icônes et texte court, en vérifiant à 347 px de large que tout reste lisible et touchable (44 px minimum). Si ce n'est pas lisible, garde 2 rangées mais plus basses.
Fichiers : CSS (evenement-correctifs.css) et, si besoin, le HTML des fenêtres concernées dans src/ui/fest-tabs.js et src/ui/event-expedition.js.

AGENT 3 : Plaisir de jeu et économie (Opus 5.5)
Rappel : c'est un jeu en service sur la durée. Chaque mois doit donner envie de revenir chaque jour, sans rendre l'événement trivial pour les gros comptes ni impossible pour les nouveaux.
1. Les récompenses en or fixes (20 K, 50 K) de l'événement ne valent rien en fin de jeu. Fais-les suivre la progression du joueur (par exemple X minutes de gain d'or au niveau actuel). Réutilise ce qui existe déjà dans le jeu pour les récompenses « en minutes ».
2. Ajoute un résumé du jour en haut du hub : « Aujourd'hui : 2/3 essais de boss · 1 Survie · 3 missions à récupérer », chaque élément cliquable vers son onglet. Il doit disparaître quand tout est fait, avec un petit « Tout est fait pour aujourd'hui ✓ ».
3. World Boss du mois : ajoute la liste de ses 5 meilleurs essais du mois (date et dégâts), et marque le nouveau record dans l'écran de fin. C'est le moment le plus spectaculaire de l'événement : donne-lui un objectif personnel.
4. Brèche : ses gardiens fantômes ne collent pas au thème du mois. Utilise les monstres de la région du mois (comme l'Expédition) et vérifie que ses combats ont le même soin visuel que ceux de l'Expédition.
5. Vérifie la nouvelle courbe du gardien (guardianV2 dans src/data/fest.js) sur 3 comptes : 7 jours, 30 jours avec renaissance, fin de jeu. Objectif : environ 20 étapes le 1er jour, les 30 vers le jour 8 à 10 pour un joueur régulier, 90 étoiles à la fin pour un joueur assidu. Ajuste « from » et « per » si besoin et documente les chiffres trouvés.

AGENT 4 : Traductions et tests (Haiku 5.5), APRÈS les 3 autres
1. Rassemble tous les nouveaux textes français des agents 1 à 3 et ajoute leurs traductions anglaises et coréennes (règles communes).
2. La sauvegarde tests/fixtures/endgame.json a une force (environ 1e105) bien au-dessus de son record, ce qui rend tous les modes triviaux dans les tests. Ajoute une 2ᵉ sauvegarde réaliste (compte de 7 jours) dans tests/fixtures/, sans modifier endgame.json, et utilise-la dans un test qui vérifie que l'étape 30 de l'Expédition n'est PAS gagnable le 1er jour.
3. Lance npm test. Si des tests échouent, relance seulement ceux-là après chaque correction. Signale au chef de projet les échecs qui viennent du code d'un autre agent.

ÉTAPE 2 (toi, le chef de projet)
- Relis chaque changement. Vérifie qu'aucun agent n'a cassé le travail d'un autre.
- Lance npm test en entier une fois, puis fais un passage dans le vrai jeu sur téléphone et sur PC avec les captures.
- Passe la version à 10.39.0 (package.json et l'endroit où le jeu affiche sa version), puis rédige le résumé de la version en français.
```

---

## Fichiers par agent (pour éviter les conflits)

- **Agent 1** : `src/ui/event-page.js`, `src/ui/fest-hub.js`, `src/ui/world-boss.js`, et les fichiers de l'équipe des Défis.
- **Agent 2** : `src/ui/evenement-correctifs.css`, les fenêtres de `src/ui/fest-tabs.js` (reliques, récompenses, Survie) et `src/ui/event-expedition.js`.
- **Agent 3** : `src/core/fest.js`, `src/data/fest.js`, `src/core/event-boss.js`, et les fichiers de la Brèche. S'il doit toucher l'interface du hub, il passe par le chef de projet, car `fest-hub.js` est à l'agent 1.
- **Agent 4** : `src/i18n/*`, `tests/*`.

## Coût et durée attendus

- Le diff seul (étape 0) prend quelques minutes, plus le temps de la suite de tests (environ 20 à 30 minutes, à cause des tests de capture).
- Les agents 1 et 2 sont du travail d'interface bien délimité : Sonnet 5.5 suffit et coûte moins cher.
- L'agent 3 prend des décisions d'équilibre qui comptent sur la durée : c'est là qu'Opus 5.5 vaut son prix.
- L'agent 4 est mécanique : Haiku 5.5 suffit. Si ses traductions coréennes semblent faibles, relance cette partie avec Sonnet 5.5.

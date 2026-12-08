# Consignes communes à tous les agents (v10.39.0) — donné par le chef de projet

Tu travailles dans TON worktree git (copie isolée du dépôt), partie de la base commune `dce87713`
(v10.38.0 + étape 0 déjà appliquée : correctifs menus v10.38.1 et grand événement, feuilles v1039-ouvriers.css et v1039-retour.css
déjà créées et chargées dans index.html). Tout le détail est dans `_prompt-v10.39/` :
- `_prompt-v10.39/PROMPT-UNIQUE.md` : lis le bloc « RÈGLES COMMUNES » et le bloc de TON agent (« AGENT N »).
- ton fichier de mission dans `_prompt-v10.39/missions/`.
- `_prompt-v10.39/reperes/REPERES.md` : repères d'équilibrage mesurés en phase 0 (graines 1, 2, 3).
Où un fichier de mission dit autre chose que PROMPT-UNIQUE.md (version, ordre, traductions, index.html), PROMPT-UNIQUE.md gagne.

Rappels importants :
- Réponds et écris en français simple. Ne touche QUE tes fichiers (liste dans ton bloc). Jamais index.html, package.json,
  src/version.js, ni les tests existants d'un autre domaine. Ne fais pas de montée de version.
- CSS : seulement dans ta feuille, sélecteurs avec 6 × #app pour passer devant v1038-cadres.css.
- Textes nouveaux : en français seulement, liste-les (fichier, texte exact, avec nombre/nom ou non) dans ton résumé.
- Vérifie dans le vrai jeu (Playwright, tools/lib-1013.mjs : startApp, openGame, openTab, closeAll) : PC 1920×1080 et 1366×768,
  téléphone 390×844 et 347×768. Mets tes captures dans `_prompt-v10.39/captures/<ton-domaine>/`. 0 erreur console.
- Tes tests : un NOUVEAU fichier tests/v1039-<ton-domaine>.test.js. Lance tes tests et ceux de ton domaine (node --test <fichiers>),
  jamais `npm test` complet. La machine est partagée avec d'autres agents : un test de capture qui expire, relance-le seul.
- À la FIN : fais un commit dans ton worktree (sur la branche du worktree, PAS sur main, ne pousse rien), message
  « v10.39 agent N : … ». Ton résumé final doit donner : le nom de la branche et le hash du commit, ce qui a changé,
  tes fichiers, tes captures, tes tests (résultat), la liste des textes à traduire, et ce que tu n'as pas pu faire.

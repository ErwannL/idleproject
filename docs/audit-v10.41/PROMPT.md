# Prompts : corriger tout ce qu'a trouvé l'audit complet de la v10.41.0

À coller dans Claude Code ouvert sur le dépôt du jeu. **4 prompts, l'un après l'autre**, chacun dans une **nouvelle session**,
avec **1 seul agent : Claude Opus 5.5** (`claude-opus-5-5`). Chaque prompt part de `main` une fois le précédent fusionné.
Tout faire d'un coup est trop gros pour une session : l'économie seule touche 6 fichiers sensibles et doit être simulée avant.

À joindre à chaque fois : le dossier `audit-complet-v10.41/` en entier (rapport, captures, données, scripts).
Vérifié le 10 décembre : `main` est toujours sur `0acfbb1` (v10.41.0).

| Prompt | Version | Contenu (lots du rapport, § H) | Arrêt prévu pour ta validation |
|---|---|---|---|
| 1 | v10.42.0 | L1 outils de mesure + L6 lisibilité + bugs B-5 à B-12 et B-15 | Non |
| 2 | v10.43.0 | L2 économie + L3 progression (B-1, B-4, B-14, mur des 40 min) | **Oui** : après les simulations, avant de changer un chiffre |
| 3 | v10.44.0 | L11 équipement et menus (§ J) + L12 Voyage de saison (§ K) | **Oui** : après le plan des récompenses de saison simulé |
| 4 | v10.45.0 | L4 serveur + L5 paiements (B-2, B-3, B-13) | **Oui** : il faut d'abord tes choix (boutiques, comptes) |

Plus tard (pas de prompt ici) : L7 allègement des menus, L8 une mécanique par compagnon, L9 sons des moments forts,
L10 mode économie pour petits téléphones, 3 à 5 nouveaux héros Légendaires permanents (dessins), vérification légale
des invocations payantes selon les pays de sortie.

---

## Règles communes (elles sont recopiées en tête de chaque prompt)

```
RÈGLES (à respecter pendant toute la session)
- Ascendrya, RPG idle gacha en pixel art (PC et téléphone), dépôt ErwannL/idleproject. Réponds en français simple ;
  dans les textes du jeu, tutoie le joueur.
- Ne pousse rien sur main. Travaille sur la branche indiquée, commits clairs, puis ouvre une pull request.
- Lis d'abord audit-complet-v10.41/RAPPORT-AUDIT.md (sections indiquées). Les étiquettes [TESTÉ], [SIMULÉ], [CODE]
  disent d'où vient chaque constat : vérifie un constat [CODE] avant de le corriger.
- Sauvegardes : aucune partie existante ne doit perdre quoi que ce soit (monnaies, héros, objets, progrès).
  Tout nouveau champ passe par une migration (modèle : src/core/migrations-v1039.js) et un test qui charge
  tests/fixtures/endgame.json et une partie neuve.
- Ne supprime aucune fonctionnalité sans l'écrire dans BILAN.md avec sa raison et ce qui la remplace.
- Ne change aucune probabilité ni récompense sans simulation avant/après (outil du prompt 1 : tools/sim-audit.mjs).
- Chaque texte changé ou ajouté : anglais et coréen aussi (src/i18n/, comme d'habitude).
- Tests : un fichier de test par prompt (nom indiqué). Lance d'abord les tests liés aux fichiers touchés, puis
  npm test une seule fois à la fin. Ensuite ne relance que ceux qui échouent. Ceux qui appellent ascendrya.com
  peuvent échouer sans réseau : note-les seulement.
- Vérifie dans le vrai jeu avec Playwright (tools/lib-1013.mjs : startApp, openGame, ALL_TABS) en PC 1366×768 et
  1920×1080, téléphone 390×844 et 360×640. Captures dans docs/captures-vX/ ; zéro erreur JavaScript attendue.
- Livre BILAN.md à la racine de la branche : ce qui est fait, chiffres avant/après, ce qui reste, ce que tu n'as
  pas pu vérifier (dis-le clairement, ne prétends jamais avoir joué des jours).
```

---

## Prompt 1 : outils de mesure et lisibilité (v10.42.0)

```
[Colle ici les RÈGLES communes]

Base : main @ 0acfbb1 (v10.41.0). Branche : « v10.42-audit-lisibilite ». Test : tests/v1042-audit.test.js.
À lire : RAPPORT-AUDIT.md § 0, B (B-5 à B-12, B-15), F, J-a, et les captures 01 à 13.
Ce prompt ne change AUCUN chiffre d'économie ni de difficulté.

PARTIE A : l'outil de mesure (lot L1, B-9, B-10)
1. Crée tools/sim-audit.mjs à partir de audit-complet-v10.41/scripts/sim-audit.mjs (c'est une copie de
   tools/sim-butin.mjs avec SPEND=1 qui dépense tickets et gemmes, et GEMTRACE=1 qui compte chaque source de gemmes).
   Remets les imports en chemins relatifs du dépôt.
2. Une seule commande pour les 3 profils × 3 graines :
   node tools/sim-audit.mjs --profiles occasionnel,regulier,tres-actif --seeds 1,2,3 --days 180
   (occasionnel = 1 × 10 min par jour, régulier = 2 × 20 min, très actif = 4 × 20 min).
   Le profil très actif était trop lent pendant l'audit (arrêté au jour 66) : ajoute un mode rapide qui simule
   les sessions sans rendu et garde le même moteur de combat (vérifie sur 30 jours que les résultats restent à ±5 %).
3. Sortie : un tableau par profil aux jours 30, 90 et 180 : invocations (héros, familiers), Légendaires obtenus,
   copies au maximum, étape, monde, Renaissances (et si le jeu les jugeait rentables), part de chaque source de gemmes.
   Écris aussi un JSON (docs/mesures/) pour comparer avant/après au prompt 2.
4. tools/sim-economy.mjs ne suppose plus les gemmes (lignes 42-46) : il lit le JSON de l'étape 3.
5. B-10 : src/core/store.js:131 pullsOf(give, gemsPerPull = 100) → utilise GEMS_PER_PULL (150).
6. Lance la commande et mets le tableau AVANT dans BILAN.md. Il doit ressembler à l'audit
   (§ E-2 : occasionnel ≈ 895 invocations au jour 30, régulier ≈ 960 à 1 071). Si l'écart dépasse 15 %, explique pourquoi.

PARTIE B : lisibilité (lot L6)
1. B-7 : la fenêtre « N récompense(s) récupérée(s) … Super ! » s'ouvre toutes les 25 s au début (27 fois en 12 min).
   Remplace-la par un toast en coin d'écran qui s'empile (3 au plus, regroupés). Une vraie fenêtre seulement pour :
   nouveau héros ou compagnon, objet Légendaire ou mieux, nouveau monde, palier de piste. Objectif mesuré par la partie
   neuve de l'audit (audit-complet-v10.41/scripts/beginner.mjs) : au plus 5 fenêtres en 12 min.
2. B-5 : le Sceau répète « Boss trop fort : améliore-toi (86 %) » environ 40 fois. Après 2 défaites contre le même boss :
   un seul conseil chiffré, calculé par le jeu (« Monte Dégâts de 5 niveaux : +18 % » ou « Farme l'étape 2-19 pendant
   3 min »), et le bouton « Retenter » disparaît jusqu'à ce que le conseil soit suivi ou que 3 min passent.
3. B-6 : Sceau et fiche d'objet se contredisent sur le collier (src/core/guide.js:166-174, isUpgrade). Un seul calcul
   pour les deux ; jamais deux conseils qui s'annulent. Test : 20 objets aléatoires, le Sceau et la fiche disent pareil.
4. B-11 : Donjons, carte des clés « 4/1 » (capture 04). Écris « 4 clés » ou le vrai plafond ; réduis le grand cadre vide.
5. B-12 : pastille « +152 » et flèche verte sur l'icône Héros en 390×844 et 360×640 (captures 05, 06). Pastilles en haut
   à droite, hors de l'icône, comme les ★ des autres onglets.
6. B-15 : src/data/weapon-fx.js:15 n'a que common, rare, epic, legendary ; les armes Mythiques, Astrales et Ascendantes
   brillent comme une Commune. Ajoute 3 effets qui montent d'un cran à chaque rareté (traînée, éclat au critique, aura),
   même style que les 4 existants. Test : chaque rareté de RARITIES a son effet.
7. Fiche d'objet sur téléphone (capture 13, maquette § J-3) : mi-hauteur au lieu de plein écran, le combat reste visible.
   Chaque ligne qui change montre avant → après en %, en rouge si ça baisse ; 3 boutons au plus, le reste dans « ⋯ ».
   Sur PC, même contenu dans la fiche actuelle.
8. Défaut v10.40 non revérifié par l'audit : sur téléphone, le « ? » cachait l'onglet Records de la fiche Héros.
   Vérifie-le en 390×844 et 360×640 et corrige s'il est encore là.

PARTIE C : vérifier
- Relance beginner.mjs (PC 1366×768 et téléphone 390×844, 12 min) : nombre de fenêtres, nombre de conseils « Boss trop
  fort », 0 erreur JavaScript. Mets les chiffres avant/après dans BILAN.md.
- Captures des 24 onglets aux 4 tailles (comme audit-complet-v10.41/scripts/menus.mjs).
```

---

## Prompt 2 : économie et progression (v10.43.0)

```
[Colle ici les RÈGLES communes]

Base : main avec la v10.42.0 fusionnée. Branche : « v10.43-economie ». Test : tests/v1043-economie.test.js.
À lire : RAPPORT-AUDIT.md § B (B-1, B-4, B-14), C, E (tout), K-3 point 2 et K-5. Outil : tools/sim-audit.mjs (prompt 1).

CE PROMPT A DEUX PHASES. À LA FIN DE LA PHASE A, ARRÊTE-TOI : écris SIMULATIONS.md, ouvre la pull request en brouillon
et attends que je choisisse une option. Ne modifie aucun chiffre du jeu pendant la phase A (seulement des copies de
réglages passées à l'outil de mesure).

PHASE A : simuler
Cibles (§ E-4), toutes monnaies premium comptées (gemmes / 150 + tickets), moyenne des graines 1, 2, 3 :
- occasionnel ≈ 150 invocations par mois, régulier ≈ 300, très actif 450 à 500 ;
- un joueur régulier ne doit PAS avoir les 5 héros Légendaires permanents à 6 copies avant le jour 180 ;
- les gemmes ne doivent plus venir à 45 % des expéditions : aucune source au-dessus de 30 %.
Options à simuler (au moins ces trois, tu peux en ajouter une) :
  O1. Expéditions : gemmes fixes (Exploration 10, Grande 30), sans le multiplicateur de puissance p ni le bonus de
      100 gemmes (src/core/expeditions.js:52). Rien d'autre.
  O2. O1 + Piste du mois réduite de moitié (src/data/missions.js, MISSION_TRACK.tiers) + revue des donjons.
  O3. O1 + Piste du mois remplacée par le budget de la Piste de saison du § K-3 (≈ 40 invocations par mois gratuites),
      sans coder la saison (elle vient au prompt 3) : seulement son budget dans la simulation.
Note de l'audit : O1 seul ne suffira sans doute pas ; il faut diviser le revenu gratuit par 4 à 6.
Progression, à simuler en même temps :
  P1. Murs de monde (src/core/seals.js:59, WORLD_GATES) : le jeu ne doit jamais imposer une Renaissance qu'il juge
      « PAS rentable » (B-4 : jours 12, 16 et 86 selon le profil). Propose : mur annoncé un monde à l'avance, et passage
      possible si la Renaissance n'est pas rentable (Bastion plus bas, ou mur repoussé jusqu'à ce qu'elle le soit).
  P2. Après le monde 12, difficulté (B-14 : étape 229 bloquée 6 jours puis +36 étapes par jour jusqu'à 572) :
      un rythme proche de celui des mondes 7 à 12 (src/data/balance.js enemyScaling, hpLate plafonné à ×20 ;
      src/core/combat.js cycleForStage).
  P3. Mur des 40 premières minutes (B-5 : boss à 86 %) : vérifie que le conseil du prompt 1 suffit à le passer en
      moins de 5 min de jeu ; sinon propose un réglage de ce boss seul.
SIMULATIONS.md : pour chaque option, le tableau des 3 profils aux jours 30, 90, 180 (comme au prompt 1), à côté du
tableau AVANT, plus les effets sur la boutique (invocations par euro avec GEMS_PER_PULL = 150). Termine par ta
recommandation en 5 lignes. Puis ARRÊTE-TOI.

PHASE B : appliquer (seulement après ma réponse, avec l'option que j'ai choisie)
1. Applique l'option choisie.
2. Parties existantes : on ne retire rien de ce qui est déjà gagné (gemmes, tickets, héros, copies). Les expéditions
   déjà en cours finissent avec l'ancienne règle.
3. Relance tools/sim-audit.mjs (3 profils × 3 graines × 180 jours) : les résultats doivent rester à ±10 % de la
   simulation de l'option en phase A. Tableau avant/après dans BILAN.md.
4. Repères à garder : début rapide (campaign.early), monde 4 vers 2 h 20 de jeu (node tools/sim-compte.mjs --hours 4).
5. Tests : la formule des expéditions, les murs de monde (jamais de Renaissance non rentable imposée), la courbe
   après le monde 12 (pas plus de 2 fois le rythme des mondes 7 à 12), migration sur tests/fixtures/endgame.json.
```

---

## Prompt 3 : équipement, menus et Voyage de saison (v10.44.0)

```
[Colle ici les RÈGLES communes]

Base : main avec la v10.43.0 fusionnée. Branche : « v10.44-voyage ». Test : tests/v1044-voyage.test.js.
À lire : RAPPORT-AUDIT.md § J (tout) et § K (tout). Le § K est une conception : rien n'y est codé ni joué.
Règle du § K : AUCUN nouveau menu, chaque ajout en remplace un autre, jamais de punition pour l'absence.

PARTIE A : équipement (§ J-2)
1. J-b : porte les effets majeurs (src/data/major-effects.js) de 4 à 15 au moins. Une phrase chacun, un seul par objet,
   qui change la façon de jouer (ex. « chaque 5e coup frappe deux fois », « le premier coup sur un boss est critique »,
   « l'ultime touche une cible de plus »). Garde MAJOR_CHANCE. Simule l'effet sur la puissance (tools/sim-butin.mjs,
   GEAR=1) : aucun effet ne doit dépasser +15 % de dégâts réels moyens.
2. J-c : le bouton « Équiper le meilleur » propose deux choix : « Meilleur pour les boss » et « Meilleur pour avancer »
   (affixes damageVsBossPct et damageVsNormalPct, effets majeurs). Le Sceau suit le même calcul.
3. J-e : moment Légendaire : arrêt de 0,6 s, rayon de lumière, son dédié, puis la fiche s'ouvre. Une fois par rareté et
   par jour au plus. Pas pendant un combat de boss.
4. J-g : écran Améliorations (maquette § J-3) : gain en % et en temps contre le boss actuel (« 43 s → 41 s »), le
   prochain palier ×1,35 / ×1,75 visible, achat par ×10 par défaut en fin de jeu. Plus jamais « +0,01 % » seul.
5. J-h : Parer, Point faible et Ultime à la main existent déjà (src/ui/ui.js:1239-1241 et 2618) mais n'apparaissent
   que par moments. Mesure d'abord combien de fois par combat de boss (note-le dans BILAN.md). S'ils sont rares,
   propose-les à chaque boss, +10 à 15 % d'efficacité si bien utilisés ; l'idle doit rester gagnant sans eux.
6. J-d : 4 bases de plus pour le casque et l'armure. Si tu n'as pas PixelLab, mets-les dans la liste des dessins
   à faire (comme todo dans data/seasons) et n'ajoute pas de faux dessin.

PARTIE B : menus (§ J-4) : pas de nouveau menu
Dans les 5 menus ouverts chaque jour (Carnet du jour, Héros, Invocation, Donjons, Boss) : barres qui se remplissent
(0,4 s), récompenses qui volent vers la barre de monnaie (même code que src/ui/equip-fx.js), tampons du Carnet qui
tombent avec un petit choc, transitions latérales entre onglets sur téléphone. Respecte « animations réduites » des
Paramètres. Statistiques, Classement, Guilde, Tour : une image d'en-tête si un dessin existe, sinon rien.

PARTIE C : le Voyage de saison (§ K-3), dans cet ordre
1. Carnet du jour (src/core/daybook.js) : 3 gestes par jour tirés parmi les activités existantes (donjon, Tour, Titan,
   expédition, Chasse rapide, Prime du jour, Roue, boss de la fête), 8 à 12 min en tout. 3 gestes faits = 1 Étoile
   de voyage + le coffre existant (DAYBOOK_CHEST). Réserve : 1 Étoile par jour manqué, 7 au plus ; tant qu'elle n'est
   pas vide, un Carnet fini en donne 2. La Roue n'ouvre plus de fenêtre au démarrage : elle devient un geste possible.
   Missions journalières et Tâches du Héraut comptent toujours, mais ne s'affichent plus en listes séparées.
2. Piste de saison : 3 fêtes du mois = 1 saison (data/seasons/ : 2027-01 à 2027-03 = « Hiver »). 50 paliers, 1 palier =
   2 Étoiles ; 3 Étoiles par semaine pour le défi de la semaine (boss de la fête ou Titan). Elle remplace la Piste du
   mois (MISSION_TRACK) : la piste du mois en cours se termine normalement, la saison commence au mois suivant.
   Récompenses gratuites : budget validé au prompt 2 (≈ 60 tickets limités, 40 permanents, 20 de familier par saison,
   à reprendre de SIMULATIONS.md), tenue du chevalier aux paliers 25 et 50 (cosmetics.js), un titre, un cadre, et au
   palier 50 un sélecteur de héros Légendaire permanent. Pas de piste payante (elle attend les paiements, prompt 4) :
   prévois seulement la place dans les données.
   AVANT DE CODER LES RÉCOMPENSES : relance tools/sim-audit.mjs avec la saison et vérifie que les 3 profils restent
   dans les cibles du prompt 2 (±10 %). Mets le tableau dans BILAN.md, ouvre la PR en brouillon et attends mon accord.
3. Liens des compagnons : réutilise l'affinité existante (src/core/companions.js:145) au lieu d'un nouveau système.
   Dans le Carnet, 1 compagnon de veillée par jour (30 s : une phrase, un cadeau) : +1 niveau de Lien, 10 niveaux.
   Niveaux 2, 4, 6, 8, 10 : une scène de 5 à 8 lignes (texte dans src/data/, portrait en pose), +2 % au plus par
   palier (+10 % au total), au niveau 10 un portrait alternatif ou un effet d'ultime (si pas de dessin : effet
   d'ultime seulement). Écris les scènes des 5 Légendaires permanents (archangel, demon_queen, ice_empress,
   shadow_lord, sylvan_guardian) et des compagnons des 7 premiers jours (FIRST_WEEK_PRIZE) ; pour les autres, une
   phrase par défaut et la liste « scènes à écrire » dans BILAN.md. Ton : chaleureux, court, jamais de reproche.
4. Bandeau « Ton voyage » sur l'écran principal (maquette § K-3) : palier de saison, Lien en cours, prochain grand
   objectif (mur de monde, rang, palier). Il remplace la ligne d'objectif de session. PC : 3 lignes ; téléphone :
   1 ligne qui tourne, sans cacher le combat ni les boutons.
5. Retour après 3 jours ou plus : l'écran « Bon retour » montre la réserve d'Étoiles, un coffre qui grandit avec
   l'absence (7 jours au plus) et une phrase du compagnon de veillée.
6. Notifications (src/core/notify-plan.js, 2 par jour au plus) : « Ta veillée avec X t'attend » et « Palier N : ta
   récompense est prête », à la place des moins utiles.
7. Mesures (src/core/metrics.js) : jours avec Carnet fini, durée de session, jours d'absence, palier de saison.
8. Migration : une partie existante commence la saison au palier 0 avec sa réserve vide ; l'affinité déjà gagnée
   devient des niveaux de Lien (règle de conversion écrite dans BILAN.md).

PARTIE D : vérifier
- Tests : 3 gestes → 1 Étoile ; 3 jours d'absence → réserve 3 puis 2 Étoiles par Carnet ; 7 au plus ; fin de la
  piste du mois puis début de saison ; Lien +1 par jour seulement ; aucune perte sur tests/fixtures/endgame.json.
- Simulation 91 jours (une saison) : régulier finit la piste vers la semaine 11, occasionnel atteint ≈ 70 %.
- Playwright aux 4 tailles : Carnet, bandeau, écran de retour (avance l'horloge de 3 jours), une scène de Lien,
  la fiche d'objet, les Améliorations, l'écran de boss avec ses 3 boutons. Une session complète de 15 min en
  1366×768 et 390×844 : chronomètre le Carnet (cible 8 à 12 min) et compte les fenêtres.
```

---

## Prompt 4 : serveur et paiements (v10.45.0)

```
[Colle ici les RÈGLES communes]

Base : main avec la v10.44.0 fusionnée. Branche : « v10.45-serveur-paiements ». Test : tests/v1045-serveur.test.js.
À lire : RAPPORT-AUDIT.md § B (B-2, B-3, B-13), E-3, et server/ (app.mjs, checkSave ligne 170, live-ops).

AVANT DE CODER, pose-moi ces questions en une fois, puis attends mes réponses :
- Où le jeu sera-t-il vendu au départ : Google Play, Steam, site web (Stripe), plusieurs ?
- Les comptes de ces boutiques existent-ils déjà (identifiant d'application, clés de test) ?
- Peut-on jouer sans réseau ? (Recommandation de l'audit : oui pour le combat, non pour les invocations payées
  et les achats.)

Puis :
1. B-2 : invocations et monnaies premium validées par le serveur quand le joueur est en ligne : le serveur tire les
   invocations (mêmes taux, même pity, même 50/50 que src/data/economy.js, même code partagé), tient un journal
   signé, et refuse une sauvegarde dont les gemmes ou tickets dépassent ce que le journal permet. Hors ligne, les
   invocations gratuites restent possibles et sont rejouées à la reconnexion. Test : la sauvegarde modifiée de
   l'audit (100 000 000 gemmes, 5 000 tickets ; donnees/edge.json cas 11) est refusée ou ramenée au journal.
2. Classements : le serveur ne garde un score que s'il est cohérent avec le journal.
3. B-13 : gains hors ligne calculés avec l'heure du serveur quand elle est connue (live.js la reçoit déjà).
4. B-3 : paiements : une interface unique dans src/core/store.js (setPaymentProvider existe) et un fournisseur par
   boutique choisie, en mode test seulement. Le serveur vérifie chaque reçu avant de donner quoi que ce soit ;
   restauration des achats ; remboursement = retrait de ce qui a été donné. Bonus ×2 du premier achat gardé.
5. Piste payante de la saison (prévue au prompt 3) : seulement des tenues, cadres, effets d'invocation et un peu plus
   de tickets ; aucune puissance exclusive.
6. Boutique : vérifie l'affichage des taux, de la pity et des prix ; liste dans BILAN.md ce qu'il reste à vérifier
   pour la loi des pays de sortie (je le ferai vérifier).
7. Tests : tirage serveur identique au tirage local sur 100 000 tirages (même graine), journal falsifié refusé,
   reçu invalide refusé, restauration, remboursement, hors ligne puis reconnexion.
```

---

## Ce que tu dois faire entre les prompts
1. Après le prompt 1 : relire la PR et la fusionner.
2. Au milieu du prompt 2 : lire SIMULATIONS.md et répondre avec l'option choisie (ou « recommandation »).
3. Au milieu du prompt 3 : valider le tableau de la saison, puis relire et fusionner.
4. Au début du prompt 4 : répondre aux 3 questions sur les boutiques.

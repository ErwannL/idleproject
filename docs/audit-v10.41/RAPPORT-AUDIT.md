# Ascendrya : audit complet (QA, game design, gacha, économie, UX)

**Version auditée :** dépôt `ErwannL/idleproject`, branche `main` @ `0acfbb1` (**v10.41.0**, poussée le 10 décembre à 11 h 30). Elle intègre déjà les correctifs du test débutant de la v10.40 (icônes, Bastion, conseils de compagnon, boutons dorés).
**Date :** 10 décembre 2026. **Rien n'a été modifié dans le jeu** (phase d'audit) : aucun commit, aucun réglage changé.
**Preuves :** `captures/` (13 captures commentées + `toutes-captures-brutes.zip`, 150 images), `donnees/` (journaux bruts), `scripts/` (tout ce qui a servi, relançable).

---

## 0. Ce qui a vraiment été exécuté, et ce qui ne l'a pas été

C'est la règle de lecture de tout le rapport. Chaque constat porte une étiquette :
**[TESTÉ]** = exécuté et observé · **[SIMULÉ]** = calculé avec le vrai moteur du jeu, sans interface · **[CODE]** = lu dans le code, pas exécuté · **[AVIS]** = jugement de game design.

| Ce qui a été fait | Comment | Résultat |
|---|---|---|
| Suite de tests du dépôt | `node --test` sur les 231 fichiers sans navigateur | **1 418 tests, 1 417 réussis, 0 échec, 1 sauté** [TESTÉ] |
| Deux parties neuves, en suivant seulement le doigt du tutoriel et le Sceau | Vrai jeu dans Chrome (Playwright), téléphone 390×844 et PC 1366×768, 12 min réelles chacune (4 min à ×1, puis ×5), soit environ 45 min de jeu chacune. Un robot clique ce que le jeu montre. | 0 erreur JavaScript, journaux complets [TESTÉ] |
| Les 24 menus d'une partie avancée | Sauvegarde de fin de partie du dépôt (`tests/fixtures/endgame.json`), 4 tailles : 1366×768, 1920×1080, 390×844, 360×640. **96 captures**, sonde automatique (boutons recouverts, trop petits, hors écran, textes coupés, bulles qui se chevauchent) | 0 erreur JavaScript [TESTÉ] |
| 14 cas limites | Ressources insuffisantes, double récupération, sauvegarde/rechargement, hors ligne 8 h, rechargement sans cliquer, horloge reculée, inventaire plein, forge sans éclats, sauvegarde corrompue, triche locale | 13 conformes, 1 faille (triche locale acceptée) [TESTÉ] |
| Performances | Images par seconde sur 15 s, mémoire JS ; téléphone avec processeur ralenti ×4 | voir § F [TESTÉ] |
| Économie sur 1 à 6 mois | Copie instrumentée de l'outil du jeu `tools/sim-butin.mjs` (vrai moteur de combat, vraies missions, vrai hors ligne, vraies expéditions) + **le joueur dépense tous ses tickets et gemmes en invocations à chaque connexion**, + traçage de **chaque gemme gagnée par source** | voir § E [SIMULÉ] |
| Outil d'économie du jeu | `tools/sim-economy.mjs`, 3 000 parties par profil, 7 profils, 6 mois | voir § E [SIMULÉ] |

**Ce que je n'ai PAS pu faire (ne pas considérer comme testé) :**
- Jouer **plusieurs jours en temps réel** : les « jours » et « mois » viennent tous de simulations accélérées.
- Un **vrai téléphone** : téléphone émulé dans Chrome, sans GPU (les images par seconde sont donc pessimistes).
- **Écouter le son** : la musique et les bruitages sont générés par le code (aucun fichier audio). Jugés sur le code seulement.
- **Les achats** : aucun moyen de paiement n'est branché dans le jeu (voir B-3).
- **Le serveur en ligne** (classements, guilde, World Boss mondial) : l'accès à ascendrya.com est bloqué depuis ma machine.
- **L'exe Windows, l'APK Android, le redimensionnement de fenêtre en direct, le clavier.** Seules des tailles d'écran fixes ont été testées.
- Les profils **payants** n'ont pas été joués (boutique fermée) : leurs chiffres viennent de l'outil d'économie du jeu, recoupés avec les mesures F2P.
- Les 22 tests du dépôt qui ouvrent un navigateur n'ont pas tous été menés au bout : la machine était trop chargée et la suite complète a été coupée à 907 tests (2 échecs à ce moment, non identifiés). Les 1 418 tests unitaires, eux, sont complets.

---

## A. Résumé exécutif

Ascendrya est **un jeu très riche, solide techniquement, joli, et cassé économiquement.**

**Ce qui tient :** aucun crash ni erreur JavaScript en plusieurs heures de jeu cumulées et 96 écrans ; sauvegarde robuste (copie de secours, sauvegarde corrompue récupérée, horloge reculée détectée) ; aucune duplication ni perte d'objet trouvée ; probabilités d'invocation honnêtes, affichées et exactes ; début de partie bien guidé ; pixel art soigné ; une quantité de contenu supérieure à la plupart des idle du marché.

**Ce qui empêche une sortie publique aujourd'hui :**
1. **Les gemmes coulent à flots.** Mesuré avec le vrai moteur : un joueur gratuit qui se connecte **une seule fois 10 minutes par jour** fait **≈ 6 000 invocations et obtient ≈ 150 Légendaires en 6 mois**, soit environ 33 invocations par jour ; le F2P régulier (2 × 20 min) en fait **≈ 7 000 (163 Légendaires)**. C'est **4 à 6 fois** ce que prévoit l'outil d'économie du jeu, et **70 % de ce qu'obtient un « whale » à 750 €/mois** dans ce même outil. Cause principale : les **expéditions de 12 h** (42 à 45 % des gemmes), dont le gain grandit avec la collection : plus on invoque, plus on gagne de gemmes. Conséquence : en 3 mois, tous les Légendaires sont au maximum, le gacha n'a plus d'enjeu et la boutique n'a plus rien à vendre.
2. **Aucune autorité serveur.** Gemmes, tickets, invocations et achats sont calculés et stockés dans le navigateur. J'ai mis 100 millions de gemmes dans la sauvegarde : le jeu les a acceptées, et le serveur de sauvegarde cloud ne vérifie que des bornes. Classements falsifiables. Pour un gacha avec achats, c'est bloquant.
3. **Les paiements ne sont pas branchés.** La boutique affiche « Achats bientôt disponibles ».
4. **Des murs artificiels** : aux mondes 7, 9 et 11, le jeu impose une Renaissance (ou un niveau de Bastion), même quand son propre calcul la juge « pas rentable ». Mesuré : la 1re Renaissance du joueur occasionnel est forcée au jour 16 alors qu'elle n'est « pas rentable selon le jeu ».
5. **Trop de systèmes.** 24 onglets, environ 270 actions de joueur, 9 déblocages dans la première heure, une fenêtre « Récompense récupérée – Super ! » toutes les 25 secondes au début. Le joueur de 10 minutes par jour se noie, ce que le plan de rétention du 15 novembre disait déjà.

**Potentiel commercial :** réel, si l'économie est reconstruite et sécurisée. Le cœur (combat automatique lisible, progression rapide au début, collection de personnages en pixel art) peut plaire au public idle/gacha. **Dans l'état, la communauté gacha retiendrait deux choses : « tout le monde a tout gratuitement en 2 mois » (bien au lancement, mortel ensuite) et « on peut tricher en éditant la sauvegarde ».**

**Note globale : 4,5 / 10** pour une sortie publique aujourd'hui (le jeu lui-même vaut environ 6,5 : c'est l'économie et la sécurité qui le font tomber). Détail au § 10.

---

## B. Bugs et problèmes techniques

### B.1 Bugs et défauts confirmés

| # | Gravité | Problème | Étiquette |
|---|---|---|---|
| B-1 | **Critique** | Inflation des gemmes (expéditions) | [SIMULÉ] vrai moteur |
| B-2 | **Critique** (avant sortie) | Aucune autorité serveur sur les monnaies et invocations | [TESTÉ] + [CODE] |
| B-3 | **Critique** (avant sortie) | Paiements non branchés | [TESTÉ] + [CODE] |
| B-4 | **Majeure** | Renaissance forcée « pas rentable » par les murs de monde | [SIMULÉ] + [CODE] |
| B-5 | **Majeure** | Boucle « Boss trop fort : améliore-toi (86 %) » sans issue claire | [TESTÉ] |
| B-6 | **Moyenne** | Conseil d'équipement contradictoire (Sceau et fiche) | [TESTÉ], à confirmer à la main |
| B-7 | **Moyenne** | Fenêtre « Récompense récupérée » toutes les 25 s | [TESTÉ] |
| B-8 | **Moyenne** | Téléphone d'entrée de gamme : 14 images/s en fin de partie | [TESTÉ] émulé |
| B-9 | **Moyenne** (outil) | L'outil d'économie du jeu suppose les gemmes au lieu de les mesurer | [CODE] + [SIMULÉ] |
| B-10 | Mineure (outil) | `pullsOf` compte 100 gemmes par invocation au lieu de 150 | [CODE] |
| B-11 | Mineure | « Clés 4/1 » dans les Donjons | [TESTÉ] |
| B-12 | Mineure | Pastille « +152 » et flèche verte sur l'icône Héros (téléphone) | [TESTÉ] |
| B-13 | Mineure | Gains hors ligne en avançant l'horloge du système | [CODE] |
| B-14 | **Majeure** | Après le monde 12, la difficulté s'effondre (+36 étapes par jour) | [SIMULÉ] |
| B-15 | Moyenne | Armes Mythiques, Astrales et Ascendantes affichées avec l'effet d'une arme Commune | [CODE] (§ J-a) |

**B-1 · Critique · Les expéditions font exploser les gemmes**
- *Étapes :* `node scripts/sim-audit.mjs --days 180 --hours 2 --per 1 --session 10 --seed 1` avec `SPEND=1 GEMTRACE=1` (copie de `tools/sim-butin.mjs` ; le joueur envoie ses compagnons libres en Grande expédition de 12 h, comme le fait `tools/sim-lib.mjs`, et dépense tout en invocations).
- *Attendu (cible écrite dans `src/data/economy.js`, `MONTHLY_TARGETS`) :* environ 500 invocations par mois pour un F2P **très actif** (300 tickets + 20 000 gemmes).
- *Observé :* F2P **occasionnel** (1 × 10 min/jour) : **895 invocations au jour 30, 2 765 au jour 90, 5 937 au jour 180**. F2P régulier (2 × 20 min/jour, autre graine) : **1 071 invocations en 31 jours**. Sources des gemmes sur 180 jours (F2P régulier) : **expéditions 45 %**, remboursement des doublons 14 %, monstres 10 %, piste du mois 7 %, donjons 5 %, missions 5 % ; sur les 21 premiers jours (occasionnel) : **expéditions 42 %**, piste du mois 12 %, remboursement des doublons 10 %, donjons 6 %, missions 6 %, hors ligne 6 %, bonus des missions 6 %, connexion 4 %, monstres 3 %.
- *Cause :* `src/core/expeditions.js:52` : `gems = 3 × heures × p` (+100 si p ≥ 3,5), où `p` (puissance) grandit avec la rareté, les exemplaires et le niveau du compagnon (jusqu'à environ 12 pour un Légendaire au maximum). Trois places, deux retours de 12 h par jour : plusieurs milliers de gemmes par jour, **et plus on invoque, plus on en gagne** (boucle qui s'auto-alimente).
- *Fichiers :* `src/core/expeditions.js`, `src/data/economy.js`, `src/data/balance.js` (`summon`), `src/data/missions.js` (piste du mois).

**B-2 · Critique avant sortie · Aucune autorité serveur**
- *Étapes :* modifier `idle-rpg.save` dans le stockage du navigateur (`gems: 99999999`, `ticketLimited: 5000`), recharger.
- *Attendu :* refus, ou au minimum détection.
- *Observé :* le jeu charge **100 000 000 gemmes et 5 000 tickets** sans broncher (`donnees/edge.json`, cas 11). Côté serveur, `server/app.mjs:170` (`checkSave`) ne vérifie que des bornes (niveau ≤ 1 000, monnaies finies et positives, codes de triche absents) : la sauvegarde cloud accepterait cette partie et les classements avec. L'export/import de sauvegarde permet aussi de « relancer » une invocation ratée (exporter, invoquer, réimporter).
- *Fichiers :* `src/core/save.js`, `src/core/gacha.js`, `src/core/store.js`, `server/app.mjs`.

**B-3 · Critique avant sortie · Paiements non branchés**
- `src/core/store.js` refuse tout achat tant qu'aucun fournisseur n'est branché (`setPaymentProvider`). Pas de vérification de reçu côté serveur, pas de restauration d'achats, pas de remboursement. C'est assumé dans le code, mais c'est un chantier entier (Google Play Billing, Steam, Stripe) à faire **avec** B-2. Capture 10.

**B-4 · Majeure · Murs de monde qui forcent une Renaissance non rentable**
- *Étapes :* simulation B-1. Journal : `J16 RENAISSANCE n°1 à l'étape 120 (sceau de monde, ×1.27, PAS rentable selon le jeu)`, puis `J86 … étape 160 (sceau de monde, ×1.38, PAS rentable selon le jeu)`.
- *Cause :* `src/core/seals.js:59` `WORLD_GATES = { 6: 1 Renaissance ou Bastion 60, 8: 2 ou 120, 10: 3 ou 200 }`. Un joueur qui ne s'occupe pas du Bastion est bloqué net à l'étape 120 et doit renaître, alors que l'écran de Renaissance lui dit que ce n'est pas encore rentable.
- *Attendu :* un mur annoncé à l'avance, et une Renaissance qui est toujours un bon choix au moment où le jeu l'impose.
- *Limite :* le compte test ne joue pas le Bastion (`SIM_BASTION` absent). Un joueur qui monte le Bastion franchit le mur autrement, mais rien ne l'y prépare.

**B-5 · Majeure · Premier vrai mur sans issue claire (≈ 40 min de jeu)**
- *Étapes :* partie neuve PC 1366×768, on suit le Sceau. `donnees/partie-neuve-pc-1366.json`, champ `seals`.
- *Observé :* de 441 s à 681 s réelles (≈ 20 min de jeu en ×5), le Sceau affiche **« Boss trop fort : améliore-toi (86 %) » environ 40 fois**, alterné avec de petites améliorations ; le boss de l'étape 2-20 est perdu en boucle. Le premier conseil utile (« les monstres d'avant rapportent de l'or et de l'expérience ») n'arrive qu'à 684 s. Trois fenêtres « Défaite » dans l'intervalle.
- *Attendu :* après 2 défaites, un seul conseil concret et chiffré (« Monte Dégâts de 5 niveaux : +18 % », « Farme 2-19 pendant 3 min ») et l'arrêt du bouton « Retenter ».

**B-6 · Moyenne · Conseil d'équipement contradictoire**
- *Observé (téléphone) :* de 345 s à 697 s, le Sceau propose **15 fois** « Équiper Prêtresse : Collier de saphir », en alternance avec « Équiper Collier de saphir » (pour le héros). La fiche de l'objet dit en même temps **« Rien ne change pour ton héros »**, avec deux boutons « Équiper » (bleu) et « Équiper sur Prêtresse » (vert). Capture 03.
- *Réserve :* mon robot clique le Sceau mais pas toujours le bouton vert final ; une partie de la répétition vient de là. La contradiction entre le Sceau (`src/core/guide.js:166-174`, `isUpgrade`) et la fiche (« Rien ne change ») est, elle, bien réelle. À vérifier à la main.

**B-7 · Moyenne · Une fenêtre bloquante toutes les 25 secondes**
- *Observé :* PC, 12 min : **27 fenêtres « N récompense(s) récupérée(s) … Super ! »**, souvent pour 20 gemmes ; téléphone : 29. Chaque fenêtre coupe la vue du combat et demande un clic.
- *Attendu :* un toast ou une pile en coin d'écran, et une fenêtre seulement pour ce qui compte (nouveau héros, Légendaire, nouveau monde).

**B-8 · Moyenne · Performances sur téléphone d'entrée de gamme** : voir § F (14 images/s, 127 Mo de mémoire JS).

**B-9 · Moyenne (outil) · L'outil d'économie ne mesure pas les gemmes** : `tools/sim-economy.mjs:42-46` fixe les gemmes par mois à 8 000 / 14 000 / 20 000 « (estimation) ». Le vrai moteur en donne environ **6 fois plus**. Toutes les décisions prises avec cet outil (prix, pass, rendement par euro) reposent donc sur une hypothèse fausse.

**B-10 · Mineure (outil)** : `src/core/store.js:131` `pullsOf(give, gemsPerPull = 100)` alors qu'une invocation coûte 150 gemmes (`GEMS_PER_PULL`). Le tableau « invocations par euro » de l'outil surestime les packs de gemmes de 50 %.

**B-11 · Mineure** : Donjons, PC : la carte des clés affiche **« 4/1 »** (4 clés sur un plafond de 1 ?), dans un grand cadre presque vide. Capture 04.

**B-12 · Mineure** : la pastille « +152 » et la flèche verte recouvrent encore une partie de l'icône Héros en 390×844 et 360×640 (captures 05, 06). Le défaut signalé en v10.40 est atténué sur PC, pas sur téléphone.

**B-14 · Majeure · Le 2e cycle de mondes est trop facile** : voir C-1. F2P régulier simulé : étape 229 du jour 153 au jour 159, puis 572 au jour 180. Fichiers : `src/data/balance.js` (`enemyScaling`, `hpLate` plafonné à ×20), `src/core/combat.js` (`cycleForStage`). Attendu : un rythme proche de celui des mondes 7 à 12.

**B-15 · Moyenne** : `src/data/weapon-fx.js:15` : `WEAPON_FX` ne connaît que common, rare, epic, legendary ; `weaponFx()` renvoie l'effet Commun pour les 3 raretés les plus hautes. Voir § J-a.

**B-13 · Mineure** : avancer l'horloge du système donne des gains hors ligne (plafond 24 h par lancement). Reculer l'horloge est bien détecté (« Horloge incohérente… aucun gain appliqué »). Normal pour un jeu hors ligne, mais à fermer avec l'heure du serveur si B-2 est traité.

### B.2 Cas limites testés et conformes [TESTÉ] (`donnees/edge.json`)

| Cas | Résultat |
|---|---|
| Invoquer sans gemmes ni tickets ; familiers payés en gemmes | Refusé, rien de débité |
| Invocation ×10 | 1 350 gemmes débitées, au moins 1 Épique, **sauvegardée immédiatement** (fermer l'onglet juste après ne permet pas de relancer) |
| Récompense de connexion récupérée 2 fois ; « Tout récupérer » 2 fois | La 2e fois ne donne rien |
| Sauvegarde puis rechargement | Gemmes, sac, compagnons, équipement, pity, fragments identiques |
| Hors ligne 8 h, puis rechargement sans cliquer | Gains appliqués et sauvegardés une seule fois (pas de doublon) |
| Horloge reculée de 5 h | « Horloge incohérente », aucun gain, pas de crash |
| Inventaire plein (100) + Légendaire | Le Légendaire n'est pas perdu |
| Forge sans éclats ; amélioration sans or | Refusés, rien de perdu |
| Sauvegarde principale corrompue | Reprise sur la copie de secours, la version abîmée est gardée à part (capture 12) |
| Erreurs JavaScript sur tous les tests | 0 (les seules erreurs console viennent du réseau bloqué chez moi) |

### B.3 Défauts du test débutant v10.40 : où en est-on en v10.41 ?

| Défaut v10.40 | État v10.41 | Preuve |
|---|---|---|
| Correctifs d'icônes pas intégrés | **Intégré** (`assets/hd/px/card/`, `tab_bastion` dans `ui.js:218`) | [CODE] |
| 3 bulles empilées en combat sur téléphone | **Non reproduit** en 12 min (sonde de chevauchement : 0) ; à confirmer à la main, la sonde peut en rater | [TESTÉ] partiel |
| « ? » qui cache l'onglet Records (fiche Héros) | **Non revérifié** (fiche non ouverte par mes scripts) | — |
| Conseil « compagnon de Feu » sans compagnon | **Corrigé dans le code** (`guide.js:188`, `mentor.js:20`). En partie neuve, le conseil n'est apparu qu'après le premier compagnon | [CODE] + [TESTÉ] |
| Boutons dorés par-dessus le contenu sur PC 1366 | **Corrigé** pour Boss et Collections (captures 07, 08) ; Statistiques et Expéditions : 0 bouton recouvert détecté | [TESTÉ] |

---

## C. Problèmes de game design

**C-1 · La boucle principale est saine au début, puis se casse en trois endroits.** [SIMULÉ] + [TESTÉ]
COMBAT → RÉCOMPENSES → AMÉLIORATIONS → NOUVEAU CONTENU fonctionne très bien pendant 30 à 40 minutes (monde 2 en 23 min, monde 3 en 60 min, une récompense par minute). Elle casse :
- **vers 40 min** (B-5) : premier boss qui résiste, et le jeu ne dit pas quoi faire ;
- **après 2 semaines** : la progression ralentit très fort. F2P régulier : étape 121 au jour 14, 137 au jour 30, 157 au jour 60 ; F2P occasionnel : 134 au jour 30, 160 au jour 90, 185 au jour 180. Mesures du dépôt (`_equilibrage-v10.40`) : **58 % des sessions finissent sans nouvelle étape**. Le joueur voit des nombres grandir (puissance 10¹¹ → 10¹⁶) sans avancer sur la carte.
- **après la fin du monde 12 : la difficulté s'effondre.** F2P régulier : bloqué à l'étape 229 du jour 153 au jour 159, puis **+36 étapes par jour** : étape 265 au jour 160, 390 au jour 165, **572 (monde 30) au jour 180**. Le 2e cycle de mondes, censé être plus dur, se traverse en 3 semaines, puis il n'y a plus de murs.

**C-2 · Des nombres qui ne veulent plus rien dire.** [TESTÉ] La partie avancée affiche une puissance de **1,8×10⁹³** et 323,6 Qi d'or (capture 06). Au-delà de 10¹², le joueur ne ressent plus un +10 %. Montrer le gain en % (déjà fait sur certains écrans) partout, et ramener les grands nombres à des paliers lisibles.

**C-3 · Trop de systèmes pour 10 à 15 minutes par jour.** [AVIS] + [CODE]
24 onglets, environ 270 actions joueur dans `main.js`, 4 monnaies d'invocation, des éclats, clés, fragments, grimoires, pierres d'éveil, maîtrise, ascension, écus… La forge à elle seule propose : fabriquer, renforcer, reforger, relance ciblée, changer de type, fusion (avec risque d'échec), gravure, ascension, marché noir. Le contenu n'est pas le problème ; **la quantité de décisions et de pastilles l'est.** C'est le constat n° 1 du plan de rétention du 15 novembre, toujours vrai.

**C-4 · Les compagnons sont surtout des pourcentages.** [CODE]
Chaque compagnon = un bonus passif (souvent « +x % de dégâts ») + une compétence à intervalle fixe. Exemples : Lame de rose +10 % dégâts, Barbare +12 %, Mercenaire +6 % : même rôle, chiffre différent. Ce qui les différencie vraiment : l'élément (triangle Feu > Nature > Eau, ×1,5 / ×0,7, `src/core/elements.js`), les rôles en expédition et les liens. Il manque **une mécanique qui change le combat** par compagnon (provoquer, geler, voler une vie, renvoyer un projectile). Sinon le joueur prend le plus haut chiffre.

**C-5 · Héros rares contre héros gratuits.** [SIMULÉ] La question ne se pose plus : avec B-1, tous les Légendaires sont au maximum en 3 mois. Une fois B-1 corrigé, il faudra vérifier que les Rares (8 personnages) gardent un rôle, par exemple dans les modes à éléments ou les expéditions par rôle.

**C-6 · Améliorations du chevalier : saines, avec deux réserves.** [CODE]
- Coûts exponentiels (×1,12 à ×1,5 par niveau), plafonds explicites (Critique 50 niveaux, Double attaque 20 %, Esquive 20 %, Tueur de boss +100 %, Lien des compagnons +300 %), paliers ×1,35 tous les 10 niveaux et ×1,75 tous les 25 pour Dégâts et PV : bonne structure, lisible.
- Réserve 1 : Dégâts et PV n'ont pas de plafond et dominent tout en fin de partie ; les améliorations plafonnées deviennent des cases à cocher.
- Réserve 2 : la vitesse d'attaque a des rendements décroissants au-delà de 3 attaques/s (`stats.js:38`), sans que l'écran ne le montre au moment de l'achat.

**C-7 · Missions qui se font seules.** [SIMULÉ] Les journalières sont à 5/5 presque tous les jours, même pour le joueur occasionnel, grâce au hors ligne. Elles rapportent mais ne donnent aucun but pendant la session. (Constat déjà fait dans `_equilibrage-v10.40`, toujours vrai.)

**C-8 · Renaissance mal amenée.** [SIMULÉ] Voir B-4 : imposée par un mur avant d'être rentable. Chez le joueur très actif (partiel), 9 Renaissances en 60 jours : le rythme est correct pour lui ; c'est le joueur occasionnel qui est piégé.

---

## D. Expérience joueur

### Parcours A : nouveau joueur [TESTÉ] (2 parties neuves)
**Ce qui donne envie :** un seul bouton doré à la fois et le doigt qui montre où toucher ; monde 2 en quelques minutes ; première invocation à 2 min, animation de rayon lumineux ; une récompense presque chaque minute ; beau décor.
**Ce qui fait décrocher :**
- Écran de départ sur téléphone : **la moitié haute est un ciel vide**, et le gros bouton rouge propose d'« Affronter Chef de guerre gobelin » dès l'étape 1-1, alors que le boss est « dans 4 étapes » (capture 01).
- À 3 minutes sur PC : panneau d'invocation, roue « prête », coffre, synergie annoncée, mission à récupérer, texte « Clique pour tout révéler » sur la scène (capture 02). Beaucoup trop d'un coup.
- Fenêtres « Super ! » en rafale (B-7), mur de 40 min (B-5).
- Fiche d'objet en plein écran sur téléphone : le combat disparaît (capture 13).
**Verdict A :** bonne première demi-heure, puis confusion. Un débutant risque de partir entre 30 et 60 minutes.

### Parcours B : joueur F2P [SIMULÉ]
Aucun blocage de ressources pour invoquer, au contraire : trop. Bloquants réels : les murs de monde (B-4) et la lenteur après 2 semaines (C-1).

### Parcours C : joueur régulier sur plusieurs jours [SIMULÉ, jamais joué en temps réel]
Chaque retour donne un écran « Bon retour » clair (capture 11), des missions déjà faites, des expéditions à relancer, des donjons à balayer. **Risque de répétition dès la 2e semaine** : mêmes gestes (tout récupérer, relancer, balayer, équiper le meilleur), record qui bouge peu. Le cycle d'événements de 14 jours et les fêtes du mois sont le principal renouvellement ; je ne les ai pas joués de bout en bout.

### Parcours D : joueur avancé [TESTÉ sur la partie de fin du dépôt + SIMULÉ]
Contenu de fin abondant (Tour, Arène à étages, Titans, Failles, Transcendance, Musée, Panthéon). Mais au bout de 3 mois, plus aucun personnage à viser (B-1), et des nombres illisibles (C-2).

### Parcours E : joueur payant [non joué : boutique fermée ; chiffres au § E]
Prix clairs, sans faux compte à rebours ni fausse réduction, limites mensuelles, bonus de 1er achat ×2 : **bonne éthique d'affichage.** Mais avec B-1, l'achat n'apporte presque rien (voir tableau E-3).

---

## E. Économie et gacha

### E-1. Ce qui est bien fait [CODE] + [TESTÉ]
- **Taux affichés et exacts** : Limitée 2 % / 21 % / 77 %, Permanente 1,5 %, Familiers 3 % ; « Légendaire garanti dans 100 tirages » visible (capture 09).
- **Pity** : chance qui monte en ligne droite de l'invocation 80 à 100 (familiers : 45 à 60), Épique au plus tard toutes les 10. Calcul exact : un Légendaire coûte en moyenne **40,9 invocations** (Limitée), **48,0** (Permanente), **25,8** (Familiers) ; 80 % des Légendaires de la Limitée tombent avant le début de la soft pity.
- **50/50 avec garantie** gardée d'une bannière limitée à l'autre ; **liste de souhaits** de 5 sur la Permanente ; **familiers jamais en gemmes** ; doublons au-delà de 6 convertis (jamais perdus) ; fragment Légendaire universel jamais vendu. C'est mieux que la moyenne du genre et la communauté gacha l'apprécierait.

### E-2. Ce qui est cassé [SIMULÉ, vrai moteur]

Mesuré avec le vrai moteur (le joueur dépense tout à chaque connexion) :

| Profil | Jour 30 | Jour 90 | Jour 180 |
|---|---|---|---|
| **F2P occasionnel** (1 × 10 min/j) | 895 invocations · 14 Légendaires héros | 2 765 · 67 | **5 937 · 151** (10 différents, tous au maximum) |
| **F2P régulier** (2 × 20 min/j) | 960 · 26 (graine 1) ; 1 071 · 37 (graine 2) | 3 212 · 74 | **7 049 · 163** (10 différents, tous au maximum) |
| **F2P très actif** (4 × 20 min/j) | arrêté au jour 66 (trop lent sur ma machine) : progression seulement, étape 195, 9 Renaissances au jour 60 | — | — |

Ce que prévoit l'outil du jeu (`tools/sim-economy.mjs`, gemmes **supposées**) sur 6 mois, invocations de héros : F2P occasionnel 962, régulier 1 711, très actif 2 130, petit acheteur 15 €/mois 2 045, acheteur 50 €/mois 2 545, gros acheteur 200 €/mois 4 579, whale 750 €/mois 8 534.

**Lecture :**
1. Le joueur **occasionnel réel** fait **6 fois** ce que l'outil prévoit (5 937 contre 962), le **régulier réel 4 fois** (7 049 contre 1 711) ; le régulier gratuit dépasse le gros acheteur à 200 €/mois de l'outil (4 579) et approche le whale (8 534).
2. Le **petit acheteur** (15 €/mois) obtient **moins** que le F2P très actif dans l'outil, et environ +5 % par rapport à un F2P réel. Payer ne se sent pas.
3. La collection de héros est trop petite pour ce débit : **5 Légendaires permanents** + les limités. Les familiers, eux, restent rares (13 Légendaires familiers en 6 mois chez l'occasionnel) : c'est la seule partie du gacha qui garde de l'enjeu.
4. Le joueur ne rencontre **jamais** la pity : il ne ressent ni frustration ni excitation, seulement une avalanche.

**Risques de réputation auprès de la communauté gacha :**
- « Gacha sans valeur » au bout de 2 à 3 mois (tout le monde a tout) : départs de la fin de jeu et aucune vente.
- Si on corrige brutalement après le lancement : « nerf des revenus », la pire crise possible pour un gacha. **Il faut corriger avant le lancement.**
- Triche par édition de la sauvegarde et classements truqués (B-2).
- À vérifier avant toute sortie : réglementation des « loot boxes » (Belgique, Pays-Bas, mentions d'âge, affichage des taux en magasin d'applications).

### E-3. Valeur des achats [SIMULÉ + calcul]
Rendement en invocations par euro (invocation = 150 gemmes ; ×10 = 1 350) :

| Offre | Prix | Invocations | Par euro | Équivaut à… (F2P occasionnel réel, ≈ 30 invocations/jour) |
|---|---|---|---|---|
| Gemmes Mini | 0,99 € | 2 (1re fois 4) | ≈ 2 | 2 h de jeu gratuit |
| Gemmes Premium | 99,99 € | ≈ 155 | ≈ 1,6 | 5 jours |
| Pass mensuel | 9,99 € | ≈ 41 | ≈ 4,1 | 1,5 jour |
| Pass premium | 19,99 € | ≈ 82 | ≈ 4,1 | 3 jours |
| Bénédiction quotidienne | 4,99 € | ≈ 15 | ≈ 3 | 12 heures |

Les prix sont raisonnables **par rapport au marché**. Ce qui ne va pas, c'est le revenu gratuit à côté.

### E-4. Propositions chiffrées (à simuler avant d'appliquer, rien n'a été changé)
Cible proposée, alignée sur le document du producteur (`MONTHLY_TARGETS`) : **F2P très actif ≈ 450 à 500 invocations de héros par mois, F2P régulier ≈ 300, occasionnel ≈ 150**, soit un nouveau Légendaire toutes les 1 à 2 semaines pour un régulier.

1. **Expéditions : plus de gemmes qui grandissent avec la puissance.** Gemmes fixes par mission (Exploration 4 h : 10 ; Grande expédition 12 h : 30), sans multiplicateur `p` et sans le +100 de « l'ancien ticket ». La puissance augmente l'or, les éclats et les fragments, pas la monnaie premium. Effet attendu : −40 % des gemmes environ, et la boucle « plus j'invoque, plus je gagne » disparaît. **Ce point seul ne suffit pas** : pour atteindre la cible, il faut diviser le revenu gratuit total par 4 à 6.
2. **Piste du mois et donjons** : vérifier les paliers en gemmes (12 % et 6 % des gemmes mesurées) une fois le point 1 fait.
3. **Remboursement des doublons** : 100 gemmes par Légendaire en trop, c'est correct ; à garder.
4. **Élargir la collection** avant le lancement (au moins 8 à 10 Légendaires permanents) ou ralentir le rythme des limités.
5. **Corriger l'outil d'économie** (B-9, B-10) : lire les gemmes du vrai moteur (`sim-butin.mjs`), pas une constante.
6. **Procédure :** relancer `scripts/sim-audit.mjs` (3 profils × 3 graines × 180 jours, `SPEND=1 GEMTRACE=1`) avant et après, puis seulement ensuite toucher aux prix de la boutique.

---

## F. Interface PC et mobile

### Mesures [TESTÉ]
| Mesure | 1366×768 | 1920×1080 | 390×844 | 360×640 |
|---|---|---|---|---|
| Menus ouverts sans erreur | 23/24 | 23/24 | 23/24 | 23/24 |
| Temps d'ouverture d'un menu | 1,4 à 2,4 s | 1,5 à 3,5 s | 1,5 à 2,8 s | 1,4 à 3,6 s |
| Images/s en combat (fin de partie) | 58 | 56 | 59 | — |
| Images/s, processeur ralenti ×4 | — | — | **14** (fin de partie), 27 (début) | — |
| Mémoire JS | 146 Mo | 125 Mo | 127 Mo | 158 Mo |

(« Objectifs » ne s'ouvre pas par l'onglet direct dans mes scripts : il passe sans doute par un autre chemin ; non compté comme bug. Le temps d'ouverture inclut une attente fixe de ~1,2 s de mes scripts : la vraie latence est d'environ 0,2 à 2,4 s ; l'Arène est la plus lente.)

### Points positifs
- Plus aucun bouton doré par-dessus le contenu sur PC 1366 dans Boss et Collections (captures 07, 08).
- Aucun texte coupé, aucun bouton hors écran, aucun texte sous 10 px détecté sur les 96 écrans.
- PC : vraie mise en page à deux zones (scène + panneau), pas une simple version téléphone agrandie.

### Problèmes et propositions
1. **Téléphone, écran de combat de départ :** 40 % de ciel vide en haut (capture 01). La maquette 10.7 (`05-telephone-ecran-de-jeu.png`) utilisait cette zone pour les activités : y revenir.
2. **Fenêtres de récompense** (B-7) : remplacer par une pile de toasts ; fenêtre seulement pour l'exceptionnel.
3. **Fiche d'objet plein écran** sur téléphone (capture 13) : en faire un panneau à mi-hauteur qui laisse voir la scène, avec la comparaison « actuel → nouveau » en tête.
4. **Pastilles** : sur l'écran Héros, 4 portraits ont chacun un « ! » rouge (capture 06) ; « +152 » et la flèche sur l'icône Héros (B-12). Règle : une pastille = une action possible tout de suite, jamais sur l'icône.
5. **Bouton ✕ et « ? »** qui débordent du cadre du titre en 360×640 et 390×844 (captures 05, 06).
6. **Nombres** : 10⁹³ (C-2).
7. **Nom d'onglet** : « Héros » ouvre un écran titré « Équipement » (capture 06).
8. **Téléphone d'entrée de gamme** : 14 images/s en fin de partie avec le processeur ÷4. Mesure pessimiste (pas de GPU), mais à vérifier sur un vrai Android à 150 € : limiter les particules et le nombre d'unités animées en mode « économie ».
9. **Non testé :** une main sur téléphone, gestes, clavier sur PC, fenêtre redimensionnée en direct, plein écran de l'exe.

---

## G. Classement des améliorations

### P0 : indispensable avant une sortie publique
1. **Reconstruire le revenu en gemmes** (B-1, E-4), avec simulation avant/après.
2. **Autorité serveur** sur gemmes, tickets, invocations, achats et classements (B-2).
3. **Paiements** branchés, reçus vérifiés côté serveur, restauration et remboursements (B-3).
4. **Courbe de difficulté** : 2e cycle de mondes trop facile (B-14).
5. **Murs de monde** : ne jamais imposer une Renaissance « pas rentable » ; annoncer le mur 10 étapes avant ; proposer la voie Bastion clairement (B-4).
6. **Premier mur à 40 min** : conseil concret après 2 défaites, plus de « Retenter » en boucle (B-5).
7. **Collection de héros** élargie ou rythme des limités ralenti (E-4 point 4).
8. **Conformité gacha** : taux en magasin d'applications, pays à réglementation spéciale, âge.

### P1 : améliore fortement l'expérience
1. Fenêtres de récompense en toasts (B-7).
2. Conseil d'équipement cohérent avec la fiche (B-6).
3. Moins de systèmes visibles au début : déblocages étalés sur 3 jours, onglets regroupés, forge simplifiée (C-3).
4. Une mécanique propre à chaque compagnon (C-4).
5. Missions journalières qui demandent une action de session (C-7).
6. Nombres lisibles et gains en % partout (C-2).
7. Téléphone : zone haute utile, fiche d'objet à mi-hauteur, pastilles hors des icônes (F).
8. Performances sur téléphone d'entrée de gamme (B-8).
9. Musique et bruitages : au minimum des sons composés pour l'invocation Légendaire, les ultimes et les boss (aujourd'hui tout est synthétisé par le code ; non écouté).

### P2 : secondaire ou contenu futur
1. Affinité et petites scènes avec les compagnons (plan de rétention, décision 3).
2. Saisons de 3 mois avec piste gratuite et payante.
3. Objectif long affiché sur l'écran principal (« Prochain monde », « Prochaine Renaissance »).
4. Corrections d'outils (B-9, B-10), « Clés 4/1 » (B-11), horloge (B-13).
5. Notifications téléphone (déjà prévues).

---

## H. Plan d'action par lots

| Lot | Contenu | Complexité | Dépend de |
|---|---|---|---|
| **L1 · Outils de mesure** | Outil d'économie branché sur le vrai moteur (B-9, B-10) ; 3 profils × 3 graines × 180 j en une commande ; rapport des sources de gemmes | Faible | — |
| **L2 · Économie** | Expéditions sans gemmes proportionnelles, revue piste/donjons, cible 150/300/500 invocations par mois ; puis prix boutique revus | Moyenne | L1 |
| **L3 · Progression** | Murs de monde, Renaissance proposée seulement si rentable, conseil après 2 défaites, objectif de session visible | Moyenne | L1 |
| **L4 · Serveur** | Invocations et monnaies premium calculées ou validées par le serveur (journal signé), classements vérifiés, export/import limité | **Élevée** | L2 |
| **L5 · Paiements** | Google Play Billing / Steam / Stripe, vérification serveur, restauration, remboursements | **Élevée** | L4 |
| **L6 · Lisibilité** | Toasts au lieu de fenêtres, pastilles, nombres, fiche d'objet téléphone, zone haute téléphone, conseil d'équipement | Moyenne | — |
| **L7 · Allègement** | Déblocages étalés, regroupement d'onglets, forge en 3 verbes visibles (le reste dans « Plus ») | Moyenne à élevée | L6 |
| **L8 · Identité des compagnons** | Une mécanique par compagnon, tests d'équipes | Élevée | L2 |
| **L9 · Audio et effets** | Sons composés pour les moments forts, revue des ultimes | Moyenne | — |
| **L10 · Performances** | Mode économie, test sur vrais Android | Moyenne | — |

| **L11 · Équipement** (§ J) | Effets d'arme Mythique et plus (bug J-a), 15 à 20 effets majeurs, compromis boss/avancée, fiche d'objet avant → après, Améliorations en % et en temps | Moyenne | L6 |
| **L12 · Voyage de saison** (§ K) | Carnet à 3 gestes + réserve, Piste de saison, Liens des compagnons, bandeau « Ton voyage » | Élevée | L1, L2 |

Ordre conseillé : **L1 → L2 et L3 en parallèle → L6 → L11 → L12 → L4 → L5**, puis L7 à L10.

---

## I. Verdict

**Le jeu est-il amusant actuellement ?** Oui, **pendant 30 à 40 minutes** : c'est rapide, guidé, généreux, joli. Ensuite il devient confus (trop de fenêtres et de systèmes) et frustrant (boss en boucle).

**Donnerait-il envie de revenir demain ?** Plutôt oui : le retour est récompensé (écran « Bon retour », expéditions, missions faites). Mais la récompense est surtout une pile de choses à récupérer, pas un objectif.

**Peut-il retenir un joueur plusieurs mois ?** **Non, dans l'état.** En 2 à 3 mois, tous les Légendaires sont au maximum (B-1), la progression sur la carte ralentit fortement (C-1), et des murs imposent des Renaissances non rentables (B-4). Les familiers et les événements tiennent un peu plus longtemps.

**Trois plus gros points forts**
1. **Contenu et profondeur** : 12 mondes, donjons, Tour, Arène, Titans, Bastion, événements de 14 jours, fêtes du mois ; plus que la plupart des concurrents.
2. **Gacha honnête dans ses règles** : taux affichés, pity claire, 50/50 garanti, liste de souhaits, familiers séparés, aucun faux compte à rebours.
3. **Solidité technique et visuelle** : 1 417 tests verts, 0 erreur JavaScript, sauvegarde robuste, pixel art cohérent, PC à 56-58 images/s.

**Cinq plus gros défauts**
1. **Économie de gemmes hors de contrôle** (≈ 33 invocations par jour pour un joueur occasionnel, ≈ 39 pour un régulier).
2. **Aucune sécurité serveur** sur les monnaies, invocations et classements.
3. **Paiements absents** : pas de modèle économique opérationnel.
4. **Surcharge** : 24 onglets, ~270 actions, une fenêtre toutes les 25 s au début.
5. **Progression qui casse** : mur à 40 min sans aide, ralentissement fort après 2 semaines, Renaissances forcées, puis 2e cycle de mondes traversé en 3 semaines.

**À améliorer absolument avant de le montrer au public :** les points P0 1 à 6. Le reste peut suivre après une bêta fermée.

---

## J. Équipement, plaisir de jeu et menus (ajout du 10 décembre, à la demande)

Méthode : relecture du code (`src/data/items.js`, `weapon-fx.js`, `major-effects.js`, `src/core/forge.js`, `loot.js`, `src/ui/equip-fx.js`) et des 150 captures des menus (PC 1366 et 1920, téléphone 390 et 360). **Rien n'a été joué en plus** pour cette section.

### J-1. Ce qui marche déjà
- **Le volume est là** : 60 bases d'objets, 7 raretés, 8 affixes, 19 objets signature, 11 panoplies, 4 effets majeurs, une Forge complète.
- **Le geste d'équiper est animé** (`ui/equip-fx.js` : l'objet vole vers la case) et les flèches vertes sont lisibles.
- **Les menus du cœur du jeu sont bien illustrés** : Invocation, Donjons, Forge, Boss, Compagnons (portraits animés), Collections. Ils sont au niveau des jeux du genre.

### J-2. Ce qui manque au plaisir de l'équipement

| # | Constat | Preuve | Proposition |
|---|---|---|---|
| J-a | 🟠 **Bug : les armes Mythiques, Astrales et Ascendantes ont l'effet visuel d'une arme Commune.** `WEAPON_FX` n'a que 4 clés (common, rare, epic, legendary) et `weaponFx()` retombe sur `common`. Le joueur obtient sa plus belle arme et elle brille moins qu'une Rare. | [CODE] `src/data/weapon-fx.js:15` | Ajouter 3 effets (traînée, éclat au coup critique, aura), en montant d'un cran à chaque rareté. |
| J-b | 🟠 **Les objets ne changent presque jamais la façon de jouer.** Sur 60 bases, seuls 4 effets majeurs (`MAJOR_EFFECTS`) et les 19 objets signature modifient le comportement ; le reste, ce sont des pourcentages. | [CODE] `major-effects.js` | Porter les effets majeurs à 15 à 20 (ex. « chaque 5e coup frappe deux fois », « le premier coup sur un boss est critique », « +1 cible pour l'ultime »), un seul par objet, toujours écrit en une phrase. |
| J-c | 🟠 **« Équiper le meilleur » décide à la place du joueur.** Comme tout se résume à la Puissance, il n'y a jamais de choix. | [TESTÉ] parcours A, l'Assistant alterne collier/bague (B-6) | Créer 2 ou 3 vrais compromis : affixes « Boss » contre « Monstres » déjà présents (`damageVsBossPct`, `damageVsNormalPct`) ; le bouton propose « Meilleur pour les boss » / « Meilleur pour avancer ». |
| J-d | 🟡 **Casque et armure n'ont que 4 bases chacun** (armes : 20, bijoux : 8 par place). Le joueur revoit les mêmes dessins tout le temps. | [CODE] `ITEM_BASES` | +4 bases par place (dessins à faire), en commençant par les raretés Légendaire et plus. |
| J-e | 🟡 **Le moment « Légendaire » est faible.** Un Légendaire tombe comme un Commun : un toast, puis le sac. | [TESTÉ] captures 02 et 06 | Arrêt de 0,6 s, rayon de lumière sur le coffre, son dédié (déjà prévu au lot L9), puis la fiche s'ouvre sur l'objet. Une seule fois par rareté et par jour pour ne pas lasser. |
| J-f | 🟡 **La Forge empile les actions** : 4 modes visibles (Recycler, Renforcer, Fusionner, Fabriquer), plus reforger, relance ciblée, changer de type, choix d'héritage et mises de fusion. Un joueur de 2 heures n'en utilise que 2. | [CODE] `src/core/forge.js`, `src/ui/panels/forge.js:291` | 3 modes visibles (Renforcer, Fusionner, Recycler), Fabriquer et les relances dans « Plus », débloqués au fil du jeu (lot L7). |
| J-g | 🟡 **Les Améliorations de fin de jeu ne disent plus rien.** « Dégâts niv. 4 200 : +0,01 % » pour 8,5 × 10²²³ or. | [TESTÉ] partie de fin `tests/fixtures/endgame.json` | Afficher le gain réel : « +4 % de dégâts, boss actuel battu en 41 s au lieu de 43 s ». Regrouper les achats en « +10 niveaux » par défaut. |
| J-h | 🟡 **Les gestes actifs existent mais restent discrets.** Le jeu a déjà Parer (`guard-btn`, touche D), Point faible et Ultime à la main (`src/ui/ui.js:1239-1241`, `2618`), mais ils n'apparaissent que par moments. **Je n'ai pas mesuré leur fréquence** pendant les parties neuves. | [CODE] | Mesurer combien de fois ils apparaissent par combat de boss ; s'ils sont rares, les proposer à chaque boss, avec +10 à 15 % d'efficacité si bien utilisés. L'idle reste gagnant sans eux. |

### J-3. Maquettes (texte, à dessiner)

**Fiche d'objet, téléphone (mi-hauteur au lieu de plein écran, capture 13) :**
```
┌───────────────────────────────────────┐
│ [héros portant l'objet, animé]  ÉPÉE  │
│                                 Mythique ★★★  +6 │
│  Puissance      12 400 → 13 950  ▲ +12 %          │
│  Dégâts         +38 %  → +45 %   ▲                │
│  Critique        8 %   →  6 %    ▼  (en rouge)    │
│  Effet majeur : Lame élémentaire (nouveau)         │
│  Fusion : 3/5 Mythiques → Astrale                  │
│ [ Équiper ]  [ Renforcer ]  [ ⋯ ]                  │
└───────────────────────────────────────┘
   le combat reste visible au-dessus
```
- Avant → après en % pour chaque ligne qui change, rouge si ça baisse.
- Aperçu du héros qui porte l'objet (le dessin existe déjà dans l'écran Héros).
- 3 boutons au plus ; le reste dans « ⋯ ».

**Améliorations (PC et téléphone) :**
```
┌ Améliorations ─────────── [×1] [×10] [Max] ┐
│ ⚔ Dégâts        niv. 4 210   +4 % dégâts    │
│   Boss actuel : 43 s → 41 s   [ 2,1 e223 ]  │
│ ❤ Vitalité      niv. 3 980   +5 % PV        │
│   Survie au boss : 18 s → 19 s [ 1,4 e221 ] │
│ ★ Prochain palier dans 6 niveaux : ×1,35    │
└─────────────────────────────────────────────┘
```
- Gain en % et en temps contre le boss, jamais seulement « +0,01 % ».
- Le palier ×1,35 (tous les 10 niveaux) et ×1,75 (tous les 25) devient la cible visible.

### J-4. Menus : assez illustrés et animés ?
- **Illustrés : oui, presque tous** (24 onglets capturés, `toutes-captures-brutes.zip`, dossiers `menus-*`). Les plus pauvres : **Statistiques** (grille de chiffres), **Classement** et **Guilde** (podium « exemple » sans vrai contenu tant que le serveur n'est pas branché), **Tour** (un portrait, beaucoup de vide), **Expéditions** sur PC (liste). [TESTÉ] captures.
- **Animés : peu.** Les portraits de compagnons bougent, la Roue tourne, l'Invocation a sa séquence. Les autres menus apparaissent d'un bloc, les barres de progrès ne se remplissent pas, les récompenses n'« arrivent » pas dans la barre de monnaie.
- **Suffisants : trop nombreux.** 24 onglets, c'est le problème, pas le manque. **Je ne propose aucun nouveau menu.** Je propose d'enrichir les 5 menus que le joueur ouvre chaque jour (Carnet du jour, Héros, Invocation, Donjons, Boss) :
  1. une image d'en-tête pour le Carnet et le Héros (dessins à faire) ;
  2. barres qui se remplissent (0,4 s) et récompenses qui volent vers la monnaie (même code que `equip-fx.js`) ;
  3. tampons qui tombent avec un petit choc sur le Carnet (le tampon existe, il n'est pas animé) ;
  4. sur téléphone, transitions latérales entre onglets plutôt que remplacement sec.
- Les menus pauvres peuvent rester sobres, mais doivent passer sous un regroupement (« Profil » : Statistiques, Classement, Apparences ; « Communauté » : Guilde, Classement), lot L7.

---

## K. Système long terme : donner envie de revenir chaque jour pendant des mois (ajout du 10 décembre, à la demande)

**Nature : conception, rien n'est codé ni joué.** Les chiffres sont des cibles à vérifier par simulation (lot L1) avant d'être appliqués, comme demandé (« ne rééquilibre pas l'économie avant d'avoir présenté les simulations »).

### K-1. Diagnostic : le jeu n'a pas trop peu de raisons de revenir, il en a trop qui se ressemblent
Systèmes quotidiens ou récurrents déjà dans le code [CODE] : Carnet du jour (`daybook.js`), Roue du jour (`wheel.js`), Tâches du Héraut (12 tâches, `chronicles.js`), Chroniques, missions journalières, hebdomadaires et du mois + Piste du mois (`data/missions.js`), Contrats (3), Objectifs de session (`session-goals.js`), Prime du jour (`bounty.js`), Prime du Héraut (`herald-bounty.js`), Rencontres de route (`road.js`), Titan du jour, Tour, Chasse rapide, Expéditions, Bastion, Fête du mois (`fest.js`, 4 mois écrits jusqu'en avril 2027), 7 premiers jours (`first-week.js`). **Soit environ 17 boucles.**

Les trois vrais problèmes :
1. **Toutes paient la même chose** (gemmes, clés, éclats). Après quelques semaines, une récompense de plus ne veut plus rien dire (B-1 : tout est au maximum en 2 à 3 mois).
2. **Rien ne se voit à long terme.** Aucun écran ne dit « dans 3 semaines, tu auras ceci ». Les objectifs visibles sont tous à moins d'un jour.
3. **Aucun lien affectif ne grandit.** Les compagnons montent en chiffres, jamais en histoire (C-4).

### K-2. Principes (repris de `Etudes/plan-retention-modes-contenus.md` et du rapport v10.38)
- Une seule routine quotidienne de 10 à 15 min, **jamais une liste de corvées**.
- **Chaque ajout en remplace un autre.** Aucun menu nouveau : tout passe par le Carnet du jour et l'écran principal.
- **Ne jamais punir l'absence** : pas de série qui retombe à zéro, rattrapage automatique.
- Les récompenses de long terme sont **rares, nommées et visibles** (un compagnon, une scène, une tenue, un titre), pas des gemmes en vrac.
- Rien qui se vende comme puissance exclusive.

### K-3. Le système : « Le Voyage de saison »
Une saison = **3 fêtes du mois** (13 semaines). Exemple : saison « Hiver » = janvier, février, mars 2027, avec les mois déjà écrits dans `data/seasons/`. Elle a 4 parties, qui réutilisent l'existant.

**1. Une seule routine : le Carnet du jour devient le cœur (remplace la Roue en fenêtre, les missions journalières et les 12 tâches du Héraut à l'écran).**
- Chaque jour, le Carnet propose **3 gestes** tirés parmi les activités existantes (donjon, Tour, Titan, expédition, Chasse rapide, Prime du jour, Roue, boss de la fête). Durée visée : 8 à 12 min.
- Les 3 gestes faits = **1 Étoile de voyage** + le coffre du jour (existant, `DAYBOOK_CHEST`).
- **Réserve** : un jour manqué met 1 Étoile en réserve (7 au plus). Au retour, chaque Carnet fini en donne 2 tant que la réserve n'est pas vide. Un joueur absent 3 jours rattrape en 3 jours, sans rien perdre.
- Les missions journalières et le Héraut continuent de compter en fond, mais ne s'affichent plus comme listes séparées (justification de ce retrait : 24 onglets, B-7).

**2. La Piste de saison (remplace la Piste du mois, qui donne aujourd'hui ≈ 10 000 gemmes par mois, cause partielle de B-1).**
- 50 paliers, 1 palier = 2 Étoiles. Étoiles disponibles : 91 jours + 3 par semaine (défi de la semaine : le boss de la fête ou le Titan) = **≈ 130**. Il en faut **100** : un joueur régulier (5 à 6 jours sur 7) finit vers la semaine 11 ; un occasionnel (3 jours sur 7, avec la réserve) atteint ≈ 70 %.
- Récompenses gratuites (proposition, **à simuler**) : 60 tickets limités, 40 permanents, 20 de familier sur la saison (≈ 40 invocations par mois, soit ≈ 13 % de la cible du joueur régulier de 300/mois du § E-4) ; une **tenue du chevalier** aux paliers 25 et 50 (les skins existent, `cosmetics.js`) ; un titre et un cadre ; au palier 50, **un sélecteur de héros Légendaire permanent** (le joueur choisit lequel).
- Piste payante : **seulement après le lot L5 (paiements)**. Uniquement tenues, cadres, effets d'invocation et un peu plus de tickets ; aucune puissance exclusive.

**3. Les Liens des compagnons (le lien affectif qui manque).**
- Chaque jour, le joueur choisit **un compagnon de veillée** dans le Carnet (1 geste de 30 s : une phrase du compagnon, un cadeau proposé). Le Lien de ce compagnon gagne 1 niveau par jour, 10 niveaux.
- Niveaux 2, 4, 6, 8, 10 : **une courte scène** (5 à 8 lignes de texte, portrait en pose, écrite par compagnon), un petit bonus (+2 % au plus, total +10 %), au niveau 10 un portrait alternatif ou un effet d'ultime.
- Un compagnon demande 10 jours ; avec plus de 20 compagnons et familiers, **c'est plus de 6 mois de scènes**. C'est ce qui reste quand les chiffres ne disent plus rien.
- Réutilise le mot et le code d'« affinité » existant (`companions.js:145`) plutôt qu'un nouveau système ; les scènes sont du texte dans `data/`, traduit en anglais et en coréen.

**4. Le bandeau « Ton voyage » sur l'écran principal (remplace la ligne d'objectif de session actuelle).**
```
┌ Ton voyage ─────────────────────────────────────────────┐
│ ★ Saison Hiver  palier 23/50  ▓▓▓▓▓▓▓░░░  tenue au 25   │
│ ♥ Lien avec Hivria 6/10 : nouvelle scène demain          │
│ ⚑ Prochain grand objectif : porte du monde 7 (2 Renaiss.) │
└──────────────────────────────────────────────────────────┘
```
Une ligne à la fois sur téléphone (elles tournent), les trois sur PC. Toujours un objectif de plus d'une semaine visible.

**Retour après une absence.** Après 3 jours ou plus : écran « Bon retour, voyageur » (existe déjà pour le hors-ligne) avec la réserve d'Étoiles, un coffre qui grandit avec l'absence (7 jours au plus) et une phrase du compagnon de veillée. Jamais de reproche, jamais de perte.

**Notifications** (`notify-plan.js`, 2 par jour au plus, existant) : ajouter « Ta veillée avec Hivria t'attend » et « Palier 25 : ta tenue est prête », en remplacement des moins utiles.

### K-4. Une journée type visée (10 à 15 min)
| Moment | Durée | Ce que voit le joueur |
|---|---|---|
| Ouverture | 30 s | Bon retour, hors-ligne, coffre du Bastion |
| Veillée | 30 s | Une phrase du compagnon, +1 Lien, parfois une scène |
| 3 gestes du Carnet | 8 à 12 min | Donjon, boss de la fête, Roue… ; tampons animés |
| Fin | 30 s | +1 Étoile qui vole vers la Piste, palier éventuel, bandeau « demain : … » |
Le reste du jeu (avancer sur la carte, Tour, Arène) reste libre, pour qui veut jouer plus.

### K-5. Ce qu'il faut mesurer
- `src/core/metrics.js` existe : ajouter le nombre de jours avec Carnet fini, la durée de session, les jours d'absence et le palier de saison.
- Cibles de bêta : J1 ≥ 40 %, J7 ≥ 18 %, J30 ≥ 7 % ; 70 % des sessions entre 8 et 20 min.
- Simulation avant application (L1) : la Piste de saison + le Carnet doivent rester dans les cibles du § E-4 (≈ 150 / 300 / 500 invocations par mois selon le profil). **Point d'attention : ce système ne marche que si l'inflation de gemmes (B-1) est corrigée d'abord**, sinon ses récompenses n'ont aucune valeur.

### K-6. Ce que ce système remplace (rien n'est supprimé sans raison)
| Existant | Devient | Raison |
|---|---|---|
| Piste du mois (10 000 gemmes/mois) | Piste de saison | B-1, et récompenses nommées au lieu de gemmes |
| Missions journalières et 12 tâches du Héraut à l'écran | Comptent en fond, affichées dans les 3 gestes | Surcharge (24 onglets, B-7) |
| Roue du jour en fenêtre à l'ouverture | Un des gestes possibles du Carnet | Une fenêtre de moins au démarrage |
| Ligne d'objectif de session | Bandeau « Ton voyage » | Objectif long visible |
| Affinité des compagnons (chiffre) | Lien (scènes + chiffre) | Attachement aux personnages |

---

## 10. Notes par catégorie

| Catégorie | Note | Justification |
|---|---|---|
| Gameplay | **5,5** | Combat automatique lisible, éléments et compétences ; mais peu de décisions qui comptent pendant le combat, et trop de décisions hors combat. |
| Plaisir de progression | **5** | Excellent jusqu'à 40 min ; mur sans aide, puis forte lenteur après 2 semaines ; nombres illisibles. |
| Combats | **6** | Clairs, vagues rapides, boss avec rage ; spectacle correct (non jugé au son). |
| Héros | **6** | 14 apparences/classes, 24 compétences ; identité visuelle forte, identité de jeu moyenne. |
| Compagnons | **5** | Beaux, mais surtout des pourcentages ; l'élément sauve un peu l'intérêt. |
| Équipements | **5** | 7 emplacements, effets, ensembles, forge riche ; trop de verbes, conseil contradictoire, peu d'envie de comparer quand tout est « équiper le meilleur ». |
| Économie | **2** | Revenu en gemmes 4 à 6 fois la cible, auto-alimenté ; outil de mesure faux ; 2e cycle de mondes trop facile. |
| Gacha | **4** | Règles exemplaires (8/10 seules) ruinées par le débit et une collection trop petite. |
| Contenu | **7,5** | Très abondant, varié, avec événements. |
| Rétention | **4,5** | Bonnes raisons de revenir à court terme ; plus d'enjeu après 2 à 3 mois. |
| Interface mobile | **6** | Lisible, gros boutons ; ciel vide, fiches plein écran, pastilles sur les icônes, fenêtres en rafale. |
| Interface PC | **6,5** | Vraie mise en page PC, défauts v10.40 corrigés ; bas d'écran peu utilisé pendant le combat. |
| Direction artistique | **7** | Pixel art cohérent et soigné ; audio 100 % synthétique non évalué à l'oreille. |
| Performance | **6** | PC très bien ; téléphone faible émulé à 14 images/s ; 125-160 Mo de mémoire JS. |
| Accessibilité nouveaux joueurs | **6** | Tutoriel guidé excellent les 20 premières minutes, puis surcharge. |
| **Global (sortie publique)** | **4,5** | Pas une moyenne : économie (B-1), sécurité (B-2) et paiements (B-3) empêchent à eux seuls une sortie d'un gacha. Le jeu lui-même vaut environ 6,5. |

---

## Annexe : relancer les mesures
- Tests : `node --test $(grep -LE "playwright|chromium|startServer|lib-1013|fetch\(" tests/*.test.js)`
- Parties neuves : `node scripts/beginner.mjs 390x844 12 4` (et `1366x768`)
- Menus : `node scripts/menus.mjs 1366x768,1920x1080` · cas limites : `node scripts/edge.mjs` · performances : `node scripts/perf.mjs`
- Économie : `SPEND=1 GEMTRACE=1 node scripts/sim-audit.mjs --days 180 --hours 2 --per 1 --session 10 --seed 1` puis `python3 scripts/eco-summary.py <sortie>`
- Les scripts supposent le dépôt dans `/home/user/erwannl/idleproject` : changer ce chemin en tête de `common.mjs` et `sim-audit.mjs`.

# BILAN v10.45.0 : plaisir de jeu, priorités P1 (prompt 3 de l'audit mobile et performance v10.43)

Branche `v10.45-plaisir`, partie de `v10.43-menus-fluides` (PR #17, pas encore fusionnée). Le prompt 2 (`v10.44-menus-instantanes`)
avance en parallèle dans une autre branche : **ordre de fusion v10.43 → v10.44 → v10.45**. Des conflits sont attendus sur la
version (`package.json`, `src/version.js`, `docs/RELEASE_NOTES.md`) et peut-être `src/ui/ui.js` ; ils seront réglés au rebase.

Tout a été vérifié avec le vrai moteur (Node) et dans Chrome sans écran (Playwright). **Aucun vrai téléphone, aucun jeu en temps
réel pendant des jours.** Étiquettes : **[SCRIPT]** joué par un robot dans Chrome, **[MOTEUR]** vrai moteur sans affichage,
**[SIMULÉ]** `tools/sim-audit.mjs` sur 60 jours, **[AVIS]** jugement.

## 1. Mur des 40 minutes (P1 n° 5)

La v10.42 donnait déjà un conseil après 2 défaites (« Monte Dégâts de 5 niveaux : +18 % »). Il ne disait ni combien il manquait,
ni le prix, et ne connaissait que Dégâts ou farmer.

Ce qui change (`src/core/boss-tip.js`) :
- **L'écart est chiffré** à partir du combat perdu : le moteur note maintenant la vie qu'il restait au boss d'étape
  (`bossRetry.left`, `src/core/combat.js`, relu par `sanitizeState`). Il fallait environ 1 / (1 − vie restante) fois plus de dégâts,
  plus la marge de 15 % du « Retenter » automatique ; ce que le héros a gagné depuis la défaite réduit l'écart.
- **Un seul conseil, le plus rentable** : d'abord un objet du Sac qui suffit (gratuit, même verdict que la fiche d'objet), sinon le
  nombre de niveaux de Dégâts qui suffit et son prix, sinon ce que l'or permet « …, puis farme l'étape 2-19 », sinon farmer.
  Exemple réel : « Il te manque environ ×2,6 de dégâts : monte Dégâts de 7 niveaux (+162 %, 101 or) ».
- **Un bouton qui y mène** : sur la Carte (PC et téléphone ; sur téléphone il prend le pied doré : « +7 Dégâts »), et le Sceau
  achète les niveaux ou équipe l'objet.
- **Dégâts, pas PV** [MOTEUR] : une première version choisissait parfois des Points de vie (même « puissance », moins cher). Le moteur
  a montré qu'au boss 2-15, +194 % de puissance en PV ne change rien (0 victoire sur 3), alors que des dégâts le font tomber.
  Le conseil compte donc en dégâts/s.

Vérification :
| Mesure | Résultat |
|---|---|
| [MOTEUR] 20 parties neuves, joueur prudent (1 achat par minute), jusqu'au premier mur (`tools/audit-v1045/mur.mjs 20 90`) | 12 murs trouvés (boss 1-15, 1-20, 2-15) ; **boss battu en suivant le conseil : 36/36** ; en retentant sans rien changer : 21/36 |
| [SCRIPT] partie neuve 390 × 844, 14 min réelles (4 min ×1 puis ×5) | conseils chiffrés affichés (2-9 : « farme » puis « monte Dégâts de 4 niveaux… ») ; record 2-20 franchi (étape 60 en fin de partie, 40 avant) |
| [SCRIPT] partie neuve 1366 × 768, même protocole | conseils à 1-20 et 2-15 ; étape 70 en fin de partie (60 avant) |

Réserve : les parties [SCRIPT] avant/après n'ont pas le même hasard ; l'écart d'étape n'est pas une preuve, la mesure [MOTEUR] l'est.

## 2. Fenêtres « Super ! » (P1 n° 6)

Déjà traité en v10.42 (toasts en coin, fenêtre seulement pour un nouveau monde, un Légendaire, un nouveau héros, un palier).
Remesuré [SCRIPT] sur les 20 premières minutes de jeu : **1 à 2 fenêtres** (avant v10.42 : 27 en 12 min), toasts regroupés à côté.
Ajout : la fenêtre « Défaite » du mentor ne s'ouvre plus qu'**à la 1re défaite contre un boss** ; ensuite le conseil chiffré prend le
relais. Sur toute la partie : 3 « Défaite » avant → 1 après (390 × 844), 2 → 1 (1366 × 768).

| Fenêtres, 20 premières min de jeu | Avant | Après |
|---|---|---|
| 390 × 844 | 2 (1 récompenses, 1 Défaite) | 1 (récompenses, nouveau monde) |
| 1366 × 768 | 2 | 2 (dont la 1re Défaite) |

Les pastilles (« moins de pastilles ») n'ont pas été touchées : reste à faire.

## 3. Renaissance (P1 n° 7) : simulée, arrêt, puis ton choix

Simulations [SIMULÉ] et tableau complet : `docs/mesures/v10.45/renaissance-simulations.md` (bilans précédents : `docs/bilans/BILAN-v10.43.0.md`, `docs/bilans/BILAN-v10.44.0.md`). Résultat : la Renaissance imposée à la
porte du monde 7 (×1,27) **fait progresser plus vite** que de la retirer (sans elle : étape plus basse au jour 60, plateaux de 11 à
14 jours au lieu de 6 à 8). C'était le **verdict** « pas rentable » qui trompait : il attendait 8 h de jeu sans record, ce qu'un joueur
de 10 min par jour n'atteint jamais ; et devant la porte, le bouton disait « avance encore ».

**Ton choix : garder les portes, corriger le verdict.** Fait :
- `rebirthWorth` : devant une porte de monde qui demande une Renaissance, ×1,25 ou plus suffit (`atWorldGate`, `src/core/rebirth.js`).
  Ailleurs, rien ne change (8 h puis 4 h sans record).
- Carte (PC et téléphone) : « Le monde 7 demande une Renaissance (ou Bastion niveau 60) · dans 6 étapes » + « Voir la Renaissance »,
  dès 10 étapes avant la porte (`gateAhead`, `src/core/seals.js`).
- Améliorations : « Renaître ouvre le monde 7 : +27 % de dégâts, PV et or pour toujours », bouton actif.
- **Aucun chiffre changé** (seuils des portes, multiplicateurs, attente hors porte). Simulation de contrôle après le changement :
  progression identique (étape 155 / 148 au jour 60 pour l'occasionnel), Renaissance du monde 7 maintenant notée « rentable ».

Outils de simulation ajoutés (ne changent rien au jeu) : `GATE_RULE=worth`, `STUCK_MIN=<min>` dans `tools/sim-audit.mjs`.

## 4. Nombres lisibles (P1 n° 9)

Au-delà de 10¹² (`isBigNumber`, `deltaPctText` dans `src/core/format.js`), affichage seulement :
- **Fiche d'objet** (téléphone et PC) : le % est le gros chiffre (« ▲ +0,06 % »), « 1,8×10⁹³ » 1,8×10⁹³ » passe en petit dessous.
- **Améliorations** : « +0,02 % dégâts » en vert, « 5,3×10¹⁰² › 5,3×10¹⁰² » en petit ; « Puissance +2,1×10⁸⁹ » devient « Puissance +0,01 % ».
- **World Boss** (fin de tentative) : « 72 % de ton record » en gros, le nombre exact dessous ; record battu : le nombre seul (le titre dit déjà « Nouveau record ! »).
Captures avant/après : `docs/captures-v1045/{avant,apres}-*-{fiche-objet,ameliorations}.png`.
Pas fait : coûts en or géants (« 8,5×10²²³ ») et compteur de dégâts en direct du World Boss.

## 5. Les 7 parcours, refaits

Échelle 1 à 5 comme le rapport. « Avant » = rapport v10.43 ; « Après » = cette branche.

| Parcours | Comment | Compréhension | Fluidité | Satisfaction | Progression | Frustrations restantes | Envie de continuer |
|---|---|---|---|---|---|---|---|
| 1. Nouveau joueur | [SCRIPT] 2 parties neuves (390, 1366) + [MOTEUR] 20 parties | 4 puis **3** (avant 2) : le mur dit quoi faire et combien | 4 | 4 | 5 puis **3** (avant 2) | ciel vide sur téléphone (attend ton choix du prompt 1) | Forte 30 min, chute moins nette |
| 2. F2P | [SIMULÉ] 60 j | 3 | — | 4 puis 2 | gacha 5, carte 2 | gemmes trop généreuses (non traité, P0) ; la porte du monde 7 est annoncée et « rentable » | Moyenne |
| 3. Régulier quotidien | [SIMULÉ] + [AVIS] | **3,5** : plus de « pas rentable » contradictoire | 4 | 3 | 2 après 2 semaines | missions qui se font seules | Moyenne |
| 4. Avancé | [SCRIPT] partie de fin (captures) + [AVIS] | **3,5** : gains en % lisibles | 3 → 4 | 3 | 2 | Dégâts/PV seuls comptent, 9 verbes de forge, coûts géants | Faible après 3 mois |
| 5. Menus | non remesuré (prompt 2 en cours ailleurs) | 3 | 2 → 3 | 3 | — | ouverture des menus 0,6 s | Moyenne |
| 6. Téléphone | [SCRIPT] 390 × 844 | 3 | 3 | **3,5** : une fenêtre Défaite par boss | — | ciel vide, écran court | Moyenne |
| 7. PC | [SCRIPT] 1366 × 768 | 4 | 5 | 4 | — | 1024 × 600 serré | Bonne |

## Notes /10 (§ E du rapport)

| Catégorie | Avant | Après | Pourquoi |
|---|---|---|---|
| Responsive mobile | 6,5 | 6,5 | Inchangé ici (le ciel vide attend ton choix du prompt 1). |
| Ergonomie PC | 7 | 7 | Inchangé. |
| Fluidité | 5,5 | 5,5 | Inchangée ici (prompt 2). |
| Performances | 6,5 | 6,5 | Le conseil recalculé est mis en cache (une fois par seconde de jeu au plus). |
| Combat | 6 | 6 | Pas de changement de combat ; chiffres géants plus lisibles dans les menus seulement. |
| Progression | 4,5 | **5,5** | Mur de 40 min avec un conseil chiffré qui marche (36/36 au moteur), porte de monde annoncée et Renaissance qui n'est plus dite « pas rentable ». Lenteur après 2 semaines et 2e cycle trop facile : non traités. |
| Équipements | 5 | **5,5** | Gains en % lisibles en fin de partie ; le conseil du boss propose l'objet du Sac quand il suffit. |
| Héros et compagnons | 5,5 | 5,5 | Inchangé. |
| Gacha | 4 | 4 | Inchangé (débit de gemmes, P0). |
| Contenu | 7,5 | 7,5 | Inchangé. |
| Rétention | 4,5 | **5** | Moins de blocage artificiel (Renaissance comprise), moins d'interruptions. Pas de nouvel objectif à long terme. |
| Plaisir global | 5,5 | **6** | La première heure ne casse plus sans explication ; le reste de la boucle (gemmes, 2e cycle) est inchangé. |

Ces notes sont un **jugement** appuyé sur les mesures ci-dessus, pas une mesure.

## Sauvegardes

- `bossRetry.left` (vie du boss d'étape à la défaite) : relu et borné par `sanitizeState` ; absent d'une vieille partie, le conseil
  retombe sur la marge de 15 %.
- `bossTip` : nouveau type de conseil `equip` (`id`, `name`), plus `ratio`, `cost`, `part`, `farm` ; relus par
  `sanitizeLisibilite1042` (`src/core/migrations-v1042.js`). Un conseil 10.42 reste valide. Testé sur `tests/fixtures/endgame.json` et une partie neuve.
- Pas de montée de `SAVE_VERSION` (comme en 10.42) : une sauvegarde 10.45 relue par une version plus ancienne perd ces champs, rien d'autre.

## Retiré

Rien. La fenêtre « Défaite » du mentor reste (1re défaite contre chaque boss) ; les défaites suivantes passent par le bandeau, le
Sceau et la Carte, qui montrent le conseil chiffré.

## Tests

- Nouveau : `tests/v1045-plaisir.test.js` (conseil chiffré, objet du Sac, bouton, « puis farme », sauvegardes, fenêtre Défaite,
  grands nombres, Renaissance devant la porte, annonce de la porte, anglais et coréen).
- Mis à jour sans rien retirer : `tests/v1042-audit-toasts.test.js` (nouveau texte du conseil), `tests/v1043-cadrage.test.js`
  (vérifie la version courante au lieu de figer 10.43.0).
- Suite complète : voir la PR (2 passes, comme demandé).

## Ce que je n'ai pas pu vérifier

- Aucun vrai téléphone, aucun Electron ; aucune session réelle de plusieurs jours.
- Les parties [SCRIPT] avant/après n'ont pas le même hasard : leurs écarts d'étape sont indicatifs.
- Les portes des mondes 9 et 11 ne sont pas atteintes en 60 jours simulés par l'occasionnel ; leur annonce et le verdict y suivent
  la même règle (testée), sans partie simulée jusque-là.
- `ascendrya.com` est bloqué dans ce conteneur : les tests qui l'appellent peuvent échouer pour cette seule raison.

## Outils

`tools/audit-v1045/` : `mur.mjs` (le conseil fait-il passer ? moteur), `debut.mjs` (partie neuve par script, fenêtres et conseils),
`nombres.mjs`, `porte.mjs`, `conseil.mjs` (captures). Mesures : `docs/mesures/v10.45/`. Captures : `docs/captures-v1045/`.

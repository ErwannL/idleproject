# Plan v10.23 : corrections 10.22 et système d'événements mensuel unifié

Prompt : `PROMPT-v10.23.0.md` (images 01 à 09, `correctifs-testes.diff`). Base : v10.22.0 (`c36afc02`).
Règles : PC et téléphone séparés sauf « les deux » ; ne rien simuler (dessin manquant = silhouette ou case « Dessin à faire ») ;
d'abord vérifier l'audit dans le code, puis ce plan, puis le code, étape par étape, avec des tests.

Ce document sert de contrat aux lots C, D et E : fichiers propriétaires, points d'entrée (API, ids, actions UI, types de
`trackMissions`), dépendances et conflits. **Fait dans ce lot de fondations : A1-A5 (A5 en partie) et B1-B7.**

---

## 1. Vérification de l'audit, point par point

Légende : ✅ vrai (constaté dans le code), ❌ faux, ◐ en partie.

### A. Corrections de la 10.22

| Point | Audit | Constat dans le code (v10.22) | Fichiers | Fait |
| --- | --- | --- | --- | --- |
| A1 Invocation (les deux) | ✅ | `mPay()` (`src/ui/panels/summon.js`) rendait `.m-sum-row.main` sans `data-nodock` : `ui/gold-dock.js` épinglait la rangée dorée des tickets en bas (vide au milieu sur PC, « Taux » caché sur téléphone). `phoneView()` mettait les tickets avant les gemmes. | `src/ui/panels/summon.js` | ✅ diff fourni appliqué tel quel |
| A2 Festival PC | ✅ | `case 'fest-hub-open'` (`src/ui/ui.js`) ne fermait le panneau que sur `m-phone` : sur PC (`#app.page-ui`) le panneau (z 50) couvrait l'écran de la fête (z 9). | `src/ui/ui.js` | ✅ diff fourni appliqué |
| A3 Compagnons PC | ✅ | 1920×1080 : `.dc-grid` 655/233 px et `.dc-sheet` 643/601 (défilement interne) ; 1366×768 : 645/242 et 644/510. Cause : 18 cartes (dont 9 « ??? » verrouillées) en 3 rangées, bandeau haut de 150-200 px, fiche trop haute. | `src/ui/panels/companions-desk.js`, `src/ui/pc1023.css` | ✅ 0 défilement aux deux tailles |
| A4 Téléphone, « Invocation » | ✅ | 390×844 : libellé 54 px pour 51 px de place (« nvocation »), 360 px : 54/46. | `src/ui/telephone1023.css` | ✅ 48/48 à 360, 390, 412 |
| A5 Défilements PC | ◐ | Mesuré (partie de fin) : Compétences 1366 (fiche 511/471, « Améliorer » coupé) ; Talents 906/614 ; Bastion 1133/614 ; Carte 1165/614 ; Donjons 1130/614 ; Arène 1430/614 ; Événement 1634/614. Ce sont des pages longues par nature (« le cadre défile, jamais la page », v10.20). | `src/ui/pc1023.css` | ◐ Compétences 1366 : fiche sans défilement. Le reste : non fait (voir § 5) |

### B. Un seul moteur d'événements

| Point | Audit | Constat | Fichiers | Fait |
| --- | --- | --- | --- | --- |
| Trois moteurs (image 04) | ✅ | `core/ancients.js` + `core/lights.js` (9.2.9, cycle de 28 j depuis le 02/11/2026), `core/fest.js` (Fêtes 10.14), `core/aurora-fest.js` (Festival 10.22, branché comme feuille spéciale des Fêtes). | — | — |
| B1 `firstMonth` | ✅ | Valait `'2027-02'`. | `src/data/fest.js` | ✅ `'2027-01'` ; `rotationStart: '2027-02'` garde les unités/Titans de février-juillet 2027 |
| B2 Fin du 9.2.9 | ✅ | `calendarEvent()` tournait jusqu'au 1er février 2027 (chevauchait le Festival). | `src/core/ancients.js`, `src/data/economy.js` (`EVENTS.end`) | ✅ `null` pendant `auroraOpen` et dès le 28/12 ; idem pour un élément live « ancients »/« lights » |
| B3 Migration | ✅ | Les écus (`rec.coins` des `ancients-N`) et Lueurs (`gagnées − lights.spent` des `lights-N`) restaient bloqués. | `src/core/migrations-v1023.js`, `src/core/lights.js` (`lightsEarned`), `src/main.js` | ✅ éclats au taux `leftoverShards`, message unique |
| B4 Sauvegardes | ✅ | — | `tests/v1023-events.test.js` | ✅ pas de montée de `SAVE_VERSION`, idempotent sans drapeau |
| B5 Festival | ✅ | Le Festival (14 → 27/12) ferme le 28 à 0 h (`pauseDays: 0`). | inchangé | ✅ 28 → 31/12 : jours d'échange (`festCycleAt` : `exchange`, annonce janvier) |
| B6 Cycle | ✅ | 10.14 : grand 1-14 + 2 j d'échange, petite 17 → fin-2 + 2 j. | `src/data/fest.js`, `src/core/fest.js` | ✅ 1-14 grand, 15-28 secondaire, 29-fin échange (février : aucun) |
| B7 Serveur, tests, doc | ✅ | `legacyCalendar` programmait 3 cycles 9.2.9. | `server/live.mjs`, tests, `docs/evenements-v1014.md` | ✅ rien du 9.2.9 après le 14/12/2026 ; Festival + janvier programmés |
| Configuration d'un mois | ❌ (n'existait pas) | — | `src/data/seasons/` | ✅ schéma, 4 mois, test |

### C. Grand événement (jours 1 à 14)

| Point | Audit | Constat | Fichiers concernés |
| --- | --- | --- | --- |
| C1 Expédition | ◐ | La Carte existe (`FEST_RULES.map` : 3 × 10, `festFight` résolu d'un coup, fragment étape 30, World Boss étape 10). **Pas** d'étoiles, de coffres d'étoiles, ni de boutons Reliques / Effets / Infos. | `src/core/fest.js` (festFight), `src/ui/fest-tabs.js` |
| C2 World Boss | ◐ | `startFestBoss` / `finishFestBoss` : 3 essais par jour, mais **PV remis à neuf chaque jour** (`rec.boss.hp` par jour) ; pas de paliers de contribution 10 M → 2 Md ; `EVENT_BOSSES` **n'existe pas** ; classement serveur `/api/worldboss/report` mode `event` existe (v10.22). Aucun dessin dans `assets/world-boss/` pour les 4 ids. | `src/data/grand-bosses.js`, `src/core/fest.js`, `src/core/world-boss.js`, `src/ui/world-boss.js` |
| C3 Survie | ❌ | N'existe pas. Modèle : la Brèche (`riftFight` : combat résolu palier par palier, 1 bénédiction sur 3). | nouveau `src/core/event-survival.js` |
| C4 Défis | ❌ | N'existe pas ; modificateurs réutilisables : `CHALLENGE_MODIFIERS` (`src/core/challenge.js`). | nouveau |
| C5 Reliques | ❌ | N'existe pas (reportées depuis la 9.2.8). | nouveau |
| C6 Personnages | ❌ | Aucun des 8 ids (bram, hivria, kael, seraphine, moussette, lysandre, orin, nyx). Modèle : `src/data/festival-units.js` (Ysolde, Nouki : `bannerOnly`, sprites recolorés en attendant les dessins). Règles de bannière actuelles : `core/gacha.js`, `data/banners.js`. | nouveau `src/data/event-units.js` |
| C7 Missions | ◐ | `FEST_MISSIONS` (du jour + de la fête), « Tout récupérer » (`claimFestAll`), boutons « Y aller » (`tab`). Pas d'onglets Boss / Défis / Semaine 2, ni des 6 nouveaux types. `trackMissions` (`core/missions.js`) appelle `festTrack`. | `src/data/fest.js`, `src/core/fest.js`, `src/core/missions.js` |

### D. Événement secondaire (jours 15 à 28)

| Mode | Audit | Constat |
| --- | --- | --- |
| Faille dimensionnelle | ✅ existe | La Brèche (`riftStatus`…) mais **réservée au grand** (`grandLike`). À ouvrir au secondaire quand `secondaryMode === 'rift'`. |
| Tour des Épreuves | ◐ | `core/tower.js` (Tour de l'Éternité, enregistrement `state.tower`, semaine) : à reprendre dans un enregistrement à part (`rec.fest.tower`). |
| Escouade | ❌ | À créer. |
| Chasse aux reliques | ❌ | À créer. |

**Décision : l'Escouade et la Chasse aux reliques attendent la version suivante (10.24).** Raisons : deux modes neufs
(règles, équilibrage, écrans PC + téléphone, dessins) en plus des 6 chantiers du grand événement ; leurs mois (mars, avril
2027) laissent le temps. En attendant, `SECONDARY_MODES.squad/relic_hunt.ready = false` : le secondaire de ces mois reste la
petite fête de la 10.14 (sentier, héros et familier gratuits), sous son nom, sans rien simuler.

### E. Interface

| Point | Audit |
| --- | --- |
| Écran Événements (En cours / À venir / Calendrier) | ❌ n'existe pas ; aujourd'hui : onglet Combat › Événement (`ui/panels/event.js`, `festPage`) + écran de la fête (`ui/fest-hub.js`, `ui/fest-tabs.js`). |
| Page du grand événement | ◐ écran plein cadre de la fête (10.14) et page du Festival (`ui/aurora-hub.js`, PC plein écran) : modèles à reprendre. |
| Barre du bas « Événements » (image 05) | ❌ l'image montre 6 boutons sans « Plus » : **question ouverte** (voir § 4), à ne pas trancher sans le producteur. |

### F. Vérifications

Tests de dates demandés (31/12, 01/01, 14/01, 15/01, 28/01, 29/01, 01/02, 15/02, 28/02, 01/03) et migration : faits
(`tests/v1023-events.test.js`). Schéma des mois : fait. Missions, Survie, PV cumulés du boss : lots C-5, C-3, C-2.

---

## 2. Ce que les fondations (A, B) livrent aux lots C, D, E

### Calendrier (`src/data/fest.js`)

- `FEST_RULES.firstMonth = '2027-01'`, `FEST_RULES.rotationStart = '2027-02'`, `FEST_RULES.cycle = { grandEnd: 15, secondaryEnd: 29 }`,
  `FEST_RULES.pauseDays = 0` (repli live ; chaque feuille porte son `pauseDays`).
- `festMonth(i)` (i = 0 → janvier 2027) → `{ index, month, season, grand, light }` :
  - `grand` : `id 'fest-AAAA-MM-g'`, `kind 'grand'`, `boss`, `featured`, **`freeHero`** (id ou `null` tant qu'il n'existe pas),
    `missions?`, `shop?` (du fichier de saison), `start` (1er à 0 h), `playEnd = end` (15 à 0 h), `pauseDays: 0`.
  - `light` (secondaire) : `id 'fest-AAAA-MM-l'`, `kind 'light'`, **`secondaryMode`**, **`secondaryReady`**, `hero`, `pet`,
    `start` (15), `playEnd` (29, ou fin du mois), `end` (1er du mois suivant), `pauseDays` (0 à 3).
- **`festCycleAt(t)`** → `{ phase: 'aurora' | 'grand' | 'secondary' | 'exchange', month, day, sheet, next: { month, start, title, boss, featured, freeHero } }`
  ou `null` (avant le 14/12/2026). C'est l'API de l'écran Événements (E) : onglets En cours / À venir / Calendrier.
- `currentFest(t)` (core/fest.js) : inchangé dans sa forme ; `phase 'pause'` = échange (boutique seule).
- **Une seule monnaie pour le mois** : le 15 à 0 h, `settleFests` reporte la monnaie restante du grand vers le secondaire
  (`fest-AAAA-MM-l`) si les deux portent la même monnaie (c'est le cas quand le fichier de saison donne `currency`) ;
  sinon éclats. Le report ne fait pas avancer le sentier (`fest.earned`). Champ `rec.fest.carried` (non sauvegardé : info).

### Configuration d'un mois (`src/data/seasons/`)

- `src/data/seasons/AAAA-MM.js` (2027-01 à 2027-04 livrés), `src/data/seasons/index.js` : `SEASONS`, `seasonOf(month)`,
  `seasonProblems(cfg)` (schéma), `SECONDARY_MODES` (`ready`), `SECONDARY_ORDER`, `MISSION_TYPES_OK`,
  **`SEASON_PENDING_IDS`** et `seasonIdReady(id)`.
- **Ids « à créer en C »** (listés dans `SEASON_PENDING_IDS` ; le jeu les ignore et retombe sur la rotation) :
  - boss (lot C-2) : `frost_colossus`, `ash_king`, `sylvan_abomination`, `void_archon` ;
  - unités (lot C-4) : `bram`, `hivria`, `kael`, `seraphine`, `moussette`, `lysandre`, `orin`, `nyx`.
  - Le lot qui crée un id **le retire de la liste** ; `tests/v1023-events.test.js` vérifie alors qu'il existe (boss dans
    `GRAND_BOSSES`/`GIANTS`/`EVENT_BOSSES` ; unité dans `UNITS`, Légendaire + `LIVE_FEATURED_UNITS` pour `featured`, Épique
    pour `freeHero`) — et, tant qu'il est listé, qu'il n'existe **pas**.
- Modes secondaires : le lot D passe `SECONDARY_MODES.<mode>.ready = true` quand son mode est jouable ; le titre du secondaire
  (`titles.secondary`) ne s'affiche qu'à partir de là.
- Titres et monnaies de février à avril : **propositions à valider** (le prompt ne les donne pas) : « Le Règne des Cendres »
  / Cœurs de braise, « La Forêt corrompue » / Bourgeons, « L'Éclipse du Néant » / Étoiles noires. Janvier : « La Nuit du Grand
  Gel » / Flocons (image 05). Traductions anglaises et coréennes ajoutées (`src/i18n/en-1014.js`, `ko-1014.js`).

### Ancien moteur

- `EVENTS.end = '2026-12-28'` ; `legacyEndMs()`, `legacyOver(now)` (`core/ancients.js`) ; `calendarEvent()` et
  `currentEvent()` → `null` pendant le Festival et dès le 28/12/2026.
- `core/migrations-v1023.js` : `legacyLeftovers(state)`, `settleLegacyEvents(state, now)`, `legacyMessage(r)` ; appelé par
  `main.js` au démarrage puis chaque minute (message seulement s'il restait quelque chose).
- Les modules `ancients.js` / `lights.js` / leurs écrans restent dans le code (inertes après le 28/12/2026) : les retirer est
  un nettoyage pour plus tard (risque : sauvegardes et tests 9.2.9 qui les lisent encore).

---

## 3. Découpage en lots parallélisables (C, D, E)

Principe : chaque lot **possède** ses fichiers (lui seul les crée ou les modifie). Les fichiers partagés n'acceptent que des
**ajouts dans un bloc marqué** `// v10.23 lot X` (une ligne d'import + un appel), pour que les fusions restent triviales.
Fichiers partagés : `src/core/fest.js`, `src/data/fest.js`, `src/main.js`, `src/ui/ui.js`, `index.html`, `src/core/missions.js`,
`src/core/wallet.js` (rien à y faire a priori), `src/i18n/en.js` / `ko.js` (enregistrement des nouveaux fichiers de traduction).

Enregistrement des données : tout ce qui est propre au mois va dans l'enregistrement de la feuille
(`state.economy.events['fest-AAAA-MM-g' | '-l'].fest.<clé du lot>`), **une clé par lot**, nettoyée par une fonction
`sanitize<Lot>(raw)` exportée par un fichier `src/data/…` du lot et appelée depuis `sanitizeFestRecord` (data/fest.js) par une
ligne dans le bloc du lot. Rien n'est gardé d'un mois à l'autre (C5 : reliques temporaires).

Ordre conseillé : **C-4 (données des unités) et C-2 (données des boss) d'abord** (une demi-journée : ils débloquent les ids),
puis C-1, C-2 (moteur), C-3, D-1 en parallèle, puis C-5 (missions, qui branche les compteurs), enfin E (qui affiche).
E peut commencer en parallèle sur l'écran Événements (qui ne dépend que de `festCycleAt`).

### Lot C-1 : Expédition (C1), Défis (C4), Reliques temporaires (C5)

- **Propriétaire** : `src/core/event-expedition.js` (nouveau), `src/core/event-relics.js` (nouveau),
  `src/core/event-challenges.js` (nouveau), `src/data/event-relics.js` (nouveau : 6 reliques par mois, niveaux 1-3, prix en
  monnaie du mois), `src/ui/event-expedition.js` (nouveau, vue de la Carte avec étoiles et boutons latéraux), tests
  `tests/v1023-expedition.test.js`.
- **Clé d'enregistrement** : `rec.fest.exp = { stars: { [étape]: 1..3 }, chests: [10, 20, 30 récupérés], relics: { owned: { id: niveau }, equipped: [id ×3] }, challenges: { done: [id], best: {} } }`.
- **Étoiles** : `festFight` (core/fest.js) garde sa forme ; C-1 ajoute dans son bloc l'appel `expeditionStars(state, f, n, dealt, hp)`
  qui note 1 à 3 étoiles selon le temps restant (temps nécessaire = PV / dégâts par seconde sur `FEST_RULES.map.fightSeconds` :
  ≤ 1/3 → 3 étoiles, ≤ 2/3 → 2, sinon 1 ; on garde le meilleur).
- **API exportée** : `expeditionStatus(state, now)` → `{ stars, total (30 max ×3 = 90), chests: [{ at: 10|20|30, ready, claimed }] }` ;
  `claimStarChest(state, at, now)` ; `relicsStatus(state, now)` ; `equipRelic(state, id, slot)` ; `upgradeRelic(state, id)` ;
  **`relicBonus(state, key, now)`** (clés : `bossDamage`, `survivalTries`, `coinGain`, … lues par C-2, C-3, C-5) ;
  `challengeStatus(state, now)` (5 défis, un nouveau tous les 3 jours : jours 1, 4, 7, 10, 13) ; `startEventChallenge(state, id)`.
- **Reliques** : trouvées dans les coffres « ? » de la Carte (étapes à préciser : les 5e de chaque région + coffres d'étoiles),
  3 équipables, améliorées avec la monnaie du mois, **actives seulement pendant le grand événement** (`currentFest().kind === 'grand'`).
- **Défis** : modificateurs repris de `CHALLENGE_MODIFIERS` (`core/challenge.js`, lecture seule) ; conditions « Mages seulement »,
  « Sans soigneur », « 60 s », « Contre le boss gelé ».
- **trackMissions** émis : `expedition_stages` (+1 par étape gagnée la 1re fois), `expedition_stars` (+gain d'étoiles, jamais
  deux fois la même étoile), `relics_found` (+1 par relique neuve), `challenge_clears` (+1 par défi réussi la 1re fois).
- **Actions UI** (ui.js, bloc C-1) : `fest-exp-chest` (value = 10|20|30), `fest-exp-side` (value = `relics` | `effects` | `infos`),
  `fest-relic-equip` (value = `id|slot`), `fest-relic-up` (value = id), `fest-challenge` (value = id).
- **Dépend de** : C-4 (`grantFreeHeroCopy` aux étapes 10, 20, 30). **Fournit à** C-2, C-3 (`relicBonus`), C-5 (types), E.

### Lot C-2 : World Boss du mois (C2)

- **Propriétaire** : `src/data/grand-bosses.js` (**section `EVENT_BOSSES` seulement**, ajoutée en fin de fichier),
  `src/core/event-boss.js` (nouveau), `assets/world-boss/<id>/` (dossiers vides + `README` « dessins à faire » si besoin),
  `tests/v1023-boss.test.js`. Retire les 4 boss de `SEASON_PENDING_IDS.boss`.
- **Données** : `EVENT_BOSSES = [{ id, name, element, color, art: { scale: 1.8..2.0 }, colossal?, attacks: [3], phases: { 66: …, 33: … }, hp }]` :
  `frost_colossus` (Eau, ×1,8 : Coup de poing glaciaire, Pluie de stalactites, Mur de givre ; 66 % Coulée glaciaire, 33 % Cœur exposé),
  `ash_king` (Feu, ×1,9 : Souffle de braises, Sceptre-météore, Appel des cendres ; 66 % Trône en fusion, 33 % Couronne embrasée),
  `sylvan_abomination` (Plante, ×1,8 : Fouet de ronces, Nuage de spores, Racines ; 66 % Floraison, 33 % Trois gueules),
  `void_archon` (Ombre, ×2,0, `colossal: true` : Regard du vide, Masques en orbite, Faille ; 66 % Éclipse, 33 % Effondrement).
  Ordre : janvier Givre, février Cendres, mars Sylvestre, avril Néant ; ensuite version +1 (1 palier de plus, ×1,5 PV) :
  C-2 étend `festBoss` (data/fest.js, bloc C-2) pour la rotation automatique à partir de mai 2027.
- **PV cumulés sur 14 jours** : `rec.fest.boss14 = { hpMax, dealt, tiers: [] , day, used }` ; chaque essai retire ses dégâts ; la
  phase suit les PV restants. 3 essais par jour (`relicBonus` peut en ajouter si C-1 le prévoit). Paliers de contribution :
  10 M, 50 M, 200 M, 1 Md, 2 Md (à ajuster selon le record : multiplier par `killGoldAt`/record comme les autres paliers).
- **API** : `eventBossStatus(state, now)` → `{ boss, hpMax, hpLeft, phase (1..3), triesLeft, tiers: [{ at, ready, claimed, give }] }`,
  `startEventBoss(state, hpOf, now)`, `finishEventBoss(state, setup, result, now)`, `claimBossTier(state, at)`.
  `startFestBoss` / `finishFestBoss` (core/fest.js) délèguent à C-2 quand `EVENT_BOSSES` contient `f.boss` (bloc C-2).
- **trackMissions** : `boss_damage` (montant = dégâts de l'essai, une fois par essai).
- **Actions UI** : `fest-boss14` (ouvrir), `fest-boss14-fight`, `fest-boss14-tier` (value = palier), `fest-boss14-rank`.
- **Dessins** : `assets/world-boss/<id>/` (idle, attack, death, transform) ; tant qu'ils manquent : **silhouette** (comme
  `READY_GIANTS`).

### Lot C-3 : Survie des Compagnons (C3)

- **Propriétaire** : `src/core/event-survival.js`, `src/data/event-survival.js`, `src/ui/event-survival.js`, `tests/v1023-survival.test.js`.
- **Clé** : `rec.fest.survival = { day, tries, best, run: { unit, wave, hp, upgrades: [], offer: [] | null, seed } | null, claimed: [10..70] }`.
- **Règles** : 1 compagnon choisi, vagues de plus en plus fortes, résolues vague par vague (modèle `riftFight`) ; entre deux vagues,
  1 amélioration sur 3 ; 3 essais par jour (+`relicBonus('survivalTries')`) ; score = meilleure vague ; récompenses aux vagues 10,
  20, 30, 40, 50, 60, 70 ; compagnons du mois (`grand.featured`, `grand.freeHero`) comptent double.
- **API** : `survivalStatus`, `startSurvival(state, unitId, now)`, `survivalFight(state, power, now)`, `survivalPick(state, id, now)`,
  `survivalQuit`, `claimSurvivalWave(state, wave)`.
- **trackMissions** : `survival_wave` (+1 seulement quand le record monte d'une vague : jamais compté deux fois).
- **Actions UI** : `fest-survival` (ouvrir / `start|<unitId>` / `fight` / `pick|<id>` / `quit` / `claim|<wave>`).

### Lot C-4 : Personnages du mois (C6)

- **Propriétaire** : `src/data/event-units.js` (nouveau, modèle `festival-units.js`), `src/core/event-heroes.js` (nouveau),
  ajouts marqués dans `src/data/banners.js` (UNITS), `src/data/synergies.js` (rôles), `src/core/elements.js`, `src/data/bonds.js`,
  `src/data/auras.js`, `src/data/ally-style.js`, `src/data/live-catalog.js` (`LIVE_FEATURED_UNITS` : les 4 Légendaires),
  `src/i18n/en-1023-units.js`, `ko-1023-units.js`, révélation soignée de l'invocation (`src/ui/summon-fx.js`, bloc C-4).
  Retire les 8 ids de `SEASON_PENDING_IDS.unit`.
- **Unités** : Bram (Épique, Eau, Gardien), Hivria (Légendaire, Eau, Mage), Kael (Épique, Feu, Guerrier), Séraphine (Légendaire,
  Feu, Berserker), Moussette (Épique, Plante, Soigneuse), Lysandre (Légendaire, Plante, Archer), Orin (Épique, Lumière, Soutien),
  Nyx (Légendaire, Ombre, Assassin). Compétences : image 07. Règle des rôles de bannière gardée (Archer, Assassin, Mage,
  Berserker). Équilibrage : le gratuit est utile ; aucun ne tue un boss d'un coup (test comme `v1022-boss`).
- **Gratuit** : étape 10 de l'Expédition = l'unité, +1 copie aux étapes 20 et 30, +1 copie en boutique.
  **API** : `freeHeroProgress(state, now)` → `{ id, steps: [{ at: 10|20|30|'shop', got }] }`, `grantFreeHeroCopy(state, f, key)`
  (appelée par C-1 et par la boutique), idempotente par `key`.
- **Bannière** : règles actuelles (pitié, 50/50, garantie gardée, jalons) ; la vedette vient de `festMonth().grand.featured`.
- **Dessins** : 8 portraits + 8 sprites à faire ; d'ici là : sprite existant **recoloré** (comme Ysolde/Nouki) ou silhouette,
  jamais présenté comme un dessin fini (la case « Portrait à faire » de l'image 07 reste vraie).

### Lot C-5 : Missions et récompenses (C7) — intégrateur

- **Propriétaire** : `FEST_MISSIONS`, `FEST_MISSION_TYPES`, `FEST_SHOPS` dans `src/data/fest.js` (bloc C-5), les fonctions
  missions de `src/core/fest.js` (`festMissions`, `festTrack`, `claimFestMission`, `claimFestAll`), `tests/v1023-missions.test.js`.
- **5 onglets** : Jour, Événement, Boss, Défis, Semaine 2 (Semaine 2 = missions du secondaire, jours 15-28).
  `festMissions(state, now)` → `{ daily, event, boss, challenges, week2 }` (chaque mission : `{ id, label, p, n, ready, done, go: { action, value } }`).
- **Nouveaux types** (déjà acceptés par `MISSION_TYPES_OK`) : `expedition_stages`, `expedition_stars`, `boss_damage`,
  `survival_wave`, `challenge_clears`, `relics_found`. **Rien n'est compté deux fois** : chaque lot émet au moment où la valeur
  change (voir chaque lot) ; C-5 ne recompte pas.
- **Récompenses** : gemmes, tickets, or, grimoires, pierres d'ascension, éclats, fragment Légendaire universel (**1 par mois au
  plus** : partager le drapeau `rec.fragment` du grand). Pas d'« essences », pas de nouvelle monnaie.
- **Missions et boutique du fichier de saison** (`grand.missions`, `grand.shop`) : prioritaires sur les listes par défaut.
- **Actions UI** : `fest-missions-tab` (value = `daily|event|boss|challenges|week2`), `fest-mission` (id), `fest-mission-all`,
  `fest-go` (value = action cible des boutons « Aller »).

### Lot D-1 : Faille et Tour des Épreuves (secondaire)

- **Propriétaire** : `src/core/event-tower.js` (nouveau, enregistrement `rec.fest.tower`, 20 étages, une règle par étage, reprise
  de `core/tower.js` **en lecture seule**), bloc D-1 dans `src/core/fest.js` (ouvrir la Brèche au secondaire quand
  `secondaryMode === 'rift'`), `SECONDARY_MODES.rift/tower.ready = true` dans `src/data/seasons/index.js`, missions « Semaine 2 »
  et boutique 2 (`FEST_SHOPS.light`, en accord avec C-5), `src/ui/event-tower.js`, `tests/v1023-secondary.test.js`.
- **API** : `secondaryStatus(state, now)` → `{ mode, ready, … }`, `towerStatus`, `startTower`, `towerFight`, récompense tous les 5
  étages, classement de la quinzaine (serveur : à brancher plus tard, comme le World Boss).
- **Actions UI** : `fest-secondary` (ouvrir), `fest-tower` (`start` / `fight` / `claim|<étage>`), la Faille garde les actions
  `fest-rift-*` existantes.

### Lot D-2 : Escouade et Chasse aux reliques — **reporté en 10.24**

Fichiers réservés : `src/core/event-squad.js`, `src/core/event-relic-hunt.js`. Ne rien créer en 10.23.

### Lot E : interface (téléphone d'abord, puis PC)

- **Propriétaire** : `src/ui/events-screen.js` (nouveau : écran Événements, onglets En cours / À venir / Calendrier),
  `src/ui/event-page.js` (nouveau : page du grand événement), `src/ui/events1023.css` (nouveau, règles préfixées
  `#app.m-phone` / `#app:not(.m-phone)` comme `pc-guard`), modifications de `src/ui/panels/event.js`, `src/ui/fest-hub.js`,
  `src/ui/fest-tabs.js`, `src/ui/hud-quests.js` ; captures `tools/capture-1023-events.mjs`.
- **Lit** : `festCycleAt`, `currentFest`, `festMonth`, et les `…Status` des lots C/D ; une tuile dont l'API n'existe pas encore
  n'est **pas** affichée (ou affichée verrouillée « Bientôt »), jamais simulée.
- **Écran Événements** : carte du grand événement + minuteur ; carte du secondaire verrouillée avant le 15 (« Débute dans … ») ;
  personnages du mois (`grand.featured`, `grand.freeHero`, case « Portrait à faire » tant qu'il manque).
- **Page du grand événement** : bannière du boss (silhouette si pas de dessin), les deux personnages (« Héros gratuit »,
  « Invocation limitée »), 4 tuiles (Expédition, World Boss, Survie, Défis), 3 boutons (Missions, Récompenses, Boutique), barre
  du héros gratuit (`freeHeroProgress`), accès direct à la bannière (action existante `open-tab summon`). PC : même page en
  plein écran comme le Festival (`aurora-hub.js`, sans barre de défilement). Un seul bouton doré par écran ; pastilles rouges
  seulement s'il y a quelque chose à récupérer.
- **Actions UI** : `events-open` (value = `now|next|calendar`), `event-page-open`, réutilise `fest-hub-open` (A2 corrigé).

---

## 4. Conflits et risques

| Conflit / risque | Où | Parade |
| --- | --- | --- |
| Plusieurs lots modifient `core/fest.js`, `data/fest.js`, `main.js`, `ui.js` | partagés | blocs marqués `// v10.23 lot X`, un import + un appel par lot ; C-5 seul touche aux missions |
| `festFight` : étoiles (C-1), héros gratuit (C-4), relique `bossDamage` (C-2) | core/fest.js | C-1 seul modifie `festFight` ; C-4 et C-2 exposent des fonctions appelées par C-1 / C-2 |
| Le boss d'un mois change quand son id sort de `SEASON_PENDING_IDS` | data/fest.js, server/live.mjs | un mois déjà commencé garde son enregistrement (`fest-AAAA-MM-g`) ; ne retirer un id qu'avec ses données complètes ; les PV cumulés (C-2) ne démarrent qu'avec le boss du mois |
| Vedette du mois : la bannière programmée côté serveur (`festLiveItems`) suit `festMonth` au moment de l'import | server/live.mjs | réimporter le calendrier depuis l'admin après C-4 (ou laisser l'admin corriger) ; le client sans serveur suit tout seul |
| Grand événement fini le 15 : monnaie reportée au secondaire seulement si même monnaie | core/fest.js | les fichiers de saison donnent toujours `currency` |
| Libellés anglais/coréens des textes d'aide refaits en B (`fest-hub.js` « ? ») | i18n | E les remplace ; ils passent par la traduction automatique en attendant |
| `pauseDays` des fêtes programmées en 10.14 sur un serveur (dates 17 → fin−2) | live | `currentFest` recalcule depuis `end − pauseDays` quand les dates live diffèrent de la feuille : un ancien élément live garde ses dates ; réimporter le calendrier |
| Barre du bas « Événements » (image 05, sans « Plus ») | nav.js | **question au producteur** ; par défaut E garde la barre et ouvre l'écran Événements depuis Combat › Événement et la colonne d'événements |
| Téléphone / PC séparés | CSS | nouvelles feuilles préfixées, ajoutées à `tests/pc-guard.test.js` ou à un test dédié (comme `tests/v1023-a.test.js`) |
| Ancien moteur encore dans le code | ancients.js, lights.js, ui/panels/event.js | inerte après le 28/12/2026 ; suppression = version ultérieure |

---

## 5. Ce qui reste de A5 (barres de défilement PC)

Fait : Compétences 1366×768 (la fiche tient : l'aperçu en combat se cache sous 800 px de haut). Mesures restantes (partie de
fin, cadre / visible) : Compétences grille 324/164 (1366) et 477/443 (1920) ; Talents 906/614 ; Bastion carte 1133/614 ;
Carte 1165/614 ; Donjons 1130/614 ; Arène 1430/614 ; Événement 1634/614 (ancien écran 9.2.9 : sera remplacé par E).
Ces pages sont longues par nature ; les réduire demande de revoir leur mise en page une à une (pas de régression téléphone :
`#app:not(.m-phone)` seulement). À reprendre page par page si le producteur le veut.

---

## 6. Dessins nécessaires (aucun n'existe ; rien n'est simulé)

| Dessin | Pour | En attendant |
| --- | --- | --- |
| `assets/world-boss/frost_colossus/` idle, attack, death, transform | C-2 | silhouette |
| `assets/world-boss/ash_king/` (idem) | C-2 | silhouette |
| `assets/world-boss/sylvan_abomination/` (idem) | C-2 | silhouette |
| `assets/world-boss/void_archon/` (idem, recadré tête et ailes) | C-2 | silhouette |
| Portraits + sprites : Bram, Hivria, Kael, Séraphine, Moussette, Lysandre, Orin, Nyx (16) | C-4 | sprite recoloré ou « Portrait à faire » |
| Bannières des grands événements (janvier à avril, 4) | E | décor du monde + case « Dessin à faire » |
| Icônes de monnaie : Flocon, Étoile noire (février et mars ont déjà leur pièce 10.14) | B/E | pièce générique |
| Icônes des 6 reliques du mois (24 pour 4 mois, ou 6 réutilisées) | C-1 | icônes existantes du jeu (`icon_*`), jamais un faux dessin |
| Coffres d'étoiles, étoiles | C-1 | `icon_chest`, `icon_star` existent |
| Décors du secondaire (Faille : existe ; Tour : décor neige existant) | D-1 | décors du jeu |

---

## 7. Fait dans ce lot (fondations) et chiffres

Voir le rapport de commit. Résumé : A1, A2, A3, A4 faits et vérifiés (captures, `tools/check-1023-a.mjs`) ; A5 en partie
(Compétences 1366) ; B1 à B7 et la configuration des mois faits, testés (`tests/v1023-events.test.js`,
`tests/v1023-a.test.js`, tests 10.14/10.15/9.3/9.8 mis à jour aux nouvelles dates).

# PROMPT v10.24.3 · Les événements dès maintenant : avant-première de décembre, onglet Événement direct, calendrier de test

Images : `prompts/v10.24.3-images/` (01 à 07). Base : `main` en **10.24.2**.
Code déjà écrit et testé : branche `fix/v10.24.3-evenement-defilement` (2 commits), et `v10.24.3.patch` dans le zip (`git am v10.24.3.patch`).

## Ce que dit le joueur
> « Pour les événements j'ai que l'expédition et pas le reste des modes avec boutique etc. »
> « Faudrait arriver directement sur la page 3 avec tous les modes et contenus. »
> « En gros on avance le calendrier pour qu'on puisse tout tester. »

## Constat (test de la 10.24.2 le 30/11/2026, PC 1920 et 1366, téléphone 412×915)
1. **Bug téléphone (image 01).** La page de l'Expédition des Anciens ne défilait pas. Le World Boss et la Boutique des écus existaient, mais restaient sous le bouton « Enchaîner », hors d'atteinte.
   - Cause : dans `src/ui/telephone1020.css`, la règle `… > .m-frame:is(.mt-comp:has(> .mt-scroll), .cb-frame:has(> .ev-scroll)) > * { flex: none }` est plus forte que `… > .m-frame > :is(.mt-scroll, .ev-scroll) { flex: 1 1 auto }`. La zone prend donc toute sa hauteur et le cadre la coupe.
   - Même bug dans **Compagnons** sur téléphone : on ne voyait que les 2 premières rangées.
2. **Boutique des écus** : les grimoires, les pierres et les essences n'avaient pas d'icône, seulement un chiffre. `give()` de `panels/event.js` ne connaissait que les monnaies du portefeuille.
3. **Les autres modes ne sont pas cassés, ils sont programmés plus tard.** L'ancienne Expédition dure jusqu'au 13/12, le Festival des Aurores va du 14 au 27/12, et les fêtes du mois commencent en janvier 2027. Le joueur veut **tout voir et tout tester tout de suite**.

## Ce que fait la 10.24.3 (déjà codé, à relire, fusionner et publier)

### 1. Défilement (images 01 → 02)
- `telephone1020.css` : la zone qui défile prend la forme `.m-frame:is(.mt-comp, .cb-frame) > :is(.mt-scroll, .ev-scroll)`, ce qui lui donne au moins la même force que `> * { flex: none }`.
- `panels/event.js` : `give()` passe par `festGive()`, qui sait afficher toutes les icônes.
- Test : `tests/v1024-defilement.test.js` compare la force des deux sélecteurs.

### 2. Avant-première de décembre (images 03 et 04)
- **Du 30/11 au 13/12, « La Nuit du Grand Gel » (la page de janvier) remplace l'Expédition des Anciens.**
  - Contenu : Bram gratuit, Hivria en vedette, Narvalorn en World Boss, ainsi que l'Expédition, la Survie, les Défis, les Missions et la Boutique Flocons.
  - Ensuite, le Festival des Aurores du 14 au 27/12 ne change pas.
- `data/fest.js` :
  - ajouts : `PREVIEW_ID = '2026-12-p'`, `previewOpen(t)`, `previewSheet()` (copie de la feuille de janvier, du 30/11 au 14/12 à 0 h) ;
  - `festAt`, `festCycleAt`, `festSheet` et `FEST_SHEET_IDS` connaissent l'avant-première ;
  - `festLiveItems` la programme côté serveur.
- **Progression à part** (`fest-2026-12-p`) : janvier repart de zéro. Ce qui reste de Flocons à la fin devient des éclats (`settleFests`).
- `core/fest.js` `currentFest` : si le serveur a encore l'Expédition au programme (anciennes lignes de la base), le jeu montre quand même l'avant-première. Si le serveur programme lui-même une fête, c'est elle qui passe.
- `core/ancients.js` `legacyOver` : l'ancien calendrier se tait pendant l'avant-première. `server/live.mjs` `legacyCalendar` s'arrête au 30/11. Les écus restants sont convertis en éclats dès le 30/11 (migration 10.23 existante).
- `core/gacha.js` : Hivria est en vedette de la bannière limitée pendant l'avant-première.

### 3. Onglet Événement direct (image 03)
- `ui.openTab('event')` ouvre directement la page du grand événement (`openEventPage(ui, { direct: true })`) pendant un grand événement. La croix ramène au jeu, et non à la liste.
- **Échap** ferme aussi l'écran Événements (`shortcuts.js`). Avant, il ne le fermait pas.
- `openTab('event', { eventDoors: true })` garde l'ancienne page d'entrée, pour les outils de contrôle (`tools/lib-1013.mjs`).

### 4. Calendrier de test, version dev seulement (image 06)
Codes secrets dans Options :

| Code | Effet |
|---|---|
| `AVANTPREMIERE` | 01/12/2026 |
| `FESTIVAL` / `FESTIVAL2` | 15/12 (semaine 1) / 22/12 (semaine 2) |
| `JANVIER` | 02/01/2027, grand événement |
| `QUINZAINE` | 16/01, événement secondaire |
| `ECHANGE` | 29/01, échange de fin de mois |
| `FEVRIER` / `MARS` / `AVRIL` | le 2 du mois, grand événement |
| `JOUR` ×n / `SEMAINE` ×n | avance d'un jour ou d'une semaine |
| `AUJOURDHUI` | retour à la vraie date |

- `live.js` : `setTestShift(ms)` décale **seulement** `liveNow()`, c'est-à-dire l'heure des événements.
- Le décalage est gardé dans `state.cheats.dayShift`. `sanitizeCheats` l'efface dans la version publique.
- Options affiche la date de test en cours.

### 5. Tests
1 216 passent, 2 sont ignorés, aucun échec. Les tests du calendrier ont été mis à jour pour la nouvelle fin de l'ancien cycle (29/11) :
- `v1014-fest`, `v1022-fete`, `v1023-events`, `v930-live` (T0 au 15/11), `v913-heros` (date fixe) ;
- nouveau : `tests/v1024-avant-premiere.test.js`.

## Règles
- Ne toucher ni aux dates de janvier à avril, ni aux rotations, ni à l'économie.
- PC et téléphone : vérifier les deux. Un seul bouton doré par écran.
- `npm test` au vert. Captures dans `docs/screenshots/v10.24.3/` (PC 1920×1080 et 1366×768, téléphone 390×844).

## À faire en plus dans cette version
1. **Dessins du Festival des Aurores (image 05).** 9 fichiers sont introuvables (404), donc le Festival montre des vignettes de repli et Aurorax en silhouette noire :
   - `assets/ui/art1022/aurora_ysolde.png`, `aurora_aurorax.png` ;
   - `aurora_tile_map.png`, `aurora_tile_boss.png`, `aurora_tile_rift.png`, `aurora_tile_fishing.png`, `aurora_tile_story.png`, `aurora_tile_missions.png`, `aurora_tile_shop.png`.

   Les produire avec PixelLab, comme d'habitude (`tools/art/pl939_api.py`, clé `PIXELLAB_API_KEY`), dans le style des tuiles de janvier. Si la clé manque, **s'arrêter et le dire**, sans faire de faux dessin. Le Festival commence le 14/12 : c'est la priorité.
2. **Compagnons, PC 1366×768 (image 07)** : la rangée des 21 cadenas « À découvrir » dépasse du cadre. La faire passer à la ligne ou la réduire à « +21 ».

## Vérifications
- Le 30/11 (vraie date), sur téléphone : l'onglet Événement ouvre « La Nuit du Grand Gel ». Les 6 tuiles s'ouvrent, et la croix et Échap ramènent au jeu.
- En version dev, avec chaque code du tableau, l'onglet Événement montre la bonne phase sans erreur dans la console.
- En version publique, les codes ne font rien.
- Version **10.24.3** et changelog en français (déjà rédigé dans `docs/RELEASE_NOTES.md`).

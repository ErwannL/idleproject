# BILAN v10.48.1 : corrections de l'audit global v10.47 — lots 3 et 4 B (progression et économie)

Branche `v10.48-lot3-4b`, partie de `main` après le lot 4 A (`81d2231`, PR #23). Source : `PROMPT-CORRECTIONS-v10.48.md`.
Bilan du lot 1 : `docs/bilans/BILAN-v10.48.0.md`. Simulations du lot 4 A (variantes V1 à V4) : `docs/mesures/v10.48/comparaison.md`.

Étiquettes : **[JEU]** vrai jeu dans Chrome sans écran (Playwright, émulation : ce n'est **pas** un vrai téléphone) ;
**[TEST]** test du dépôt ; **[SIM]** `tools/sim-audit.mjs` ; **[CODE]** seulement lu dans le code.
Aucun vrai téléphone, aucun exe Windows, aucun APK.

## Ce qui change

| N° | Défaut du rapport | Correction | Preuve |
|---|---|---|---|
| 1 (lot 4 B) | Gemmes trop généreuses (≈ 800 à 2 300 invocations de héros par mois, cible 150 à 500) | Économie **V4**, choisie par simulation au lot 4 A : expéditions 3 gemmes/h fixes ; doublons de héros au-delà de 6 exemplaires ÷ 2 (5 / 15 / 50 gemmes) ; tickets de héros de connexion, missions et boss × 0,3 ; gemmes des missions, bonus, piste du mois, calendrier et succès ÷ 4 ; gemmes du combat × 250 / record au-delà de l'étape 250 (jamais sous 25 %) ; **bonus de début** 13 gemmes par minute de combat pendant les 60 premiers jours, affiché dans Objectifs (FR, EN, KO). Réglages dans `src/data/economy.js` (`GEM_RULES`), calcul dans `src/core/gem-rules.js` | [SIM] tableaux ci-dessous ; [TEST] `v1048-lot4b` (règles, sauvegarde v10.47 chargée sans perte) |
| 6 et 7 (lot 3) | Mur des mondes 8 à 10 (étapes 180 à 195) : 24 à 52 jours sans record ; au 2e cycle, ennemis ~18 fois moins robustes (20 à 40 étapes par jour) | Cause lue au moteur (`core/combat.js`) : au 2e cycle, le surcroît de PV de la campagne (× 30) retombait à × 1 et le rythme × 1,1 par niveau s'arrêtait. `balance.pace.soft` : plus de × 1,1 par niveau des niveaux 150 à 210 ; `campaign.keepAfterCycle` : le 2e cycle garde le surcroît atteint. **Seulement pour les parties neuves ou pas encore au 2e cycle** (`state.curve = 1048`) : une partie déjà au 2e cycle garde sa courbe, sans mur soudain | [SIM] tableau des périodes sans record ; [TEST] migration des sauvegardes |
| 8 (lot 3) | Paliers des Améliorations illisibles (« ×1,35 niv. 4210 », « 5×10¹⁰² › 5×10¹⁰² ») | « +35 % dans 7 niv. » ; infobulle « Prochain palier dans 7 niveaux : +35 % » ; grands nombres : seul le gain en % reste, la valeur exacte passe dans l'infobulle. Palier visible sur toutes les lignes concernées (PC, lignes « peu utile ») | [JEU] `docs/screenshots/v10.48/ameliorations/` (390×844 et 1366×768, avant = v10.47.0) |

Format de sauvegarde : deux champs ajoutés (`curve` et le compteur du bonus de début `startBonus`), posés à la lecture ; une sauvegarde
v10.47 se charge sans perte [TEST] `v1048-lot4b` (bonus) et `v1048-lot3` (courbe : 1er cycle → v10.48, 2e cycle → garde la sienne). Rien de supprimé. Prix de la boutique inchangés.

## Simulation de contrôle [SIM]

`node tools/sim-audit.mjs --profiles occasionnel,regulier,tres-actif --seeds 1,2,3 --days 180 --fast --out docs/mesures/v10.48/v10.48-final`
sur le jeu de la branche, sans aucune variable de réglage. Tableaux complets : `docs/mesures/v10.48/comparaison-final.md`.

| Profil (cible d'invocations de héros par mois) | v10.47 : M1 · M2-3 · M4-6 | V4 simulée (lot 4 A) | **v10.48.1** | Record J180 v10.47 → v10.48.1 |
|---|---|---|---|---|
| Occasionnel 1 × 10 min/j (150 à 200) | 784 · 889 · 986 | 197 · 168 · 174 | **216 · 185 · 196** | 188 → 321 |
| Régulier 2 × 20 min/j (300) | 868 · 1 041 · 1 184 | 312 · 290 · 294 | **342 · 291 · 295** | 447 → 562 |
| Très actif 4 × 20 min/j (500) | 1 350 · 1 716 · 2 281 | 549 · 587 · 698 | **559 · 560 · 717** | 790 → 763 |

Les cibles sont tenues à ± 15 % sauf le très actif des mois 4 à 6 (717, + 43 %) : son record dépasse l'étape 600 et le
plancher de 25 % sur les gemmes du combat joue. Le premier mois de l'occasionnel (216) dépasse un peu 200 à cause du bonus de début.

Plus longue période sans record avant J180 (cible : 14 jours au plus) :

| Profil | v10.47 (3 graines) | v10.48.1 (3 graines) |
|---|---|---|
| Occasionnel | 52 · 32 · 51 j (étapes 180 à 190) | 10 · 13 · **16** j (étapes 140 à 160) |
| Régulier | 24 · 29 · 28 j (étape 195) | 13 · **17** · **21** j (étapes 500, 555, 305) |
| Très actif | 19 · 14 · 16 j (étapes 190 à 655) | 14 · **18** · **19** j (étape 655) |

Le mur des mondes 8 à 10 a disparu pour les 9 parties. **La cible de 14 jours n'est pas tenue partout** : 5 parties sur 9
la dépassent, plus tard, dans les cycles suivants (étapes 305, 555 et 655). Le mur de l'étape 655 existait déjà en v10.47.

## Tests

- [TEST] Suite complète (1 808 tests, Chrome sans écran, 4 cœurs, avec les lots 2 et 5 fusionnés en local) : 1 802 réussis,
  4 échecs : `missions` × 2 et `v913-heros` (attendaient les anciennes gemmes : mis à jour aux valeurs du lot 4 B,
  22/22 réussis seuls) ; `v1033-fin-boutique` 1920×1080 (instable sous charge, connu, réussi seul).
- [TEST] Économie et invocations : 186/186 ; `v1048-lot4b` 4/4 ; `v1048-lot3` 4/4 (nouveau).

## Reste à faire

- Périodes sans record de 16 à 21 jours aux étapes 305, 555 et 655 (cycles 2 à 4) : adoucir ces zones comme les mondes 8 à 10,
  puis resimuler. Pas fait ici : chaque essai coûte environ 1 h 15 de simulation.
- Très actif, mois 4 à 6 : 717 invocations par mois pour une cible de 500. Baisser le plancher du combat (essai V4b, 10 %)
  a été abandonné faute de temps de simulation ; à reprendre si tu veux tenir la cible.
- Lot 2 (performance téléphone) et lot 5 (serveur, paiements) : PR séparées, à suivre.

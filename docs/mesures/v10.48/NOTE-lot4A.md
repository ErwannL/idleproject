# v10.48 — Lot 4 étape A : lecture des simulations (rien n'est appliqué au jeu)

Tout ce qui suit est **simulé** (`tools/sim-audit.mjs`, 180 jours, graines 1, 2, 3, mode `--fast`), pas joué.
Tableaux complets : `comparaison.md`. Données brutes : `<variante>.json` et `<variante>-runs/`.
Les valeurs par défaut du jeu ne changent pas : les réglages passent par des variables d'environnement du simulateur.

## Variantes simulées

| Variante | Réglages (variables du simulateur) |
|---|---|
| Référence | v10.47.0 telle quelle |
| V1 | Expéditions : 3 gemmes/h fixes (sans puissance, ticket ni affinité) ; remboursement des doublons ÷ 2 |
| V2 | V1 + tickets de connexion, missions et boss × 0,3 ; gemmes fixes des missions/succès × 0,25 ; autres gains de gemmes du jeu × 0,9 |
| V3 | V2 sans aucun remboursement en gemmes des copies au-delà de 6 |
| Petit dépensier | Régulier + V2 + Pass mensuel et Bénédiction (≈ 15 €/mois) |
| Gros dépensier | Très actif + V2 + tous les achats permis par les limites mensuelles (≈ 470 €/mois) |

Commande type : `EXP_GEMS_POWER=0 EXP_GEMS_TICKET=0 EXP_GEMS_AFFINITY=0 DUP_REFUND=0.5 LOGIN_TICKETS=0.3 MISSION_TICKETS=0.3 BOSS_TICKETS=0.3 GEM_FLAT=0.25 GEM_PLAY=0.9 node tools/sim-audit.mjs --profiles occasionnel,regulier,tres-actif --seeds 1,2,3 --days 180 --fast --out docs/mesures/v10.48/v2`

## Invocations de héros par mois (moyenne des 3 graines)

| Profil (cible) | Référence | V1 | V2 | V3 |
|---|---|---|---|---|
| Occasionnel (150–200) | 784 · 889 · 986 | 474 · 463 · 481 | **170 · 155 · 171** | 170 · 139 · 160 |
| Régulier (300) | 868 · 1 041 · 1 184 | 533 · 584 · 629 | 184 · 221 · **321** | 180 · 210 · 317 |
| Très actif (500) | 1 350 · 1 716 · 2 281 | 663 · 803 · 1 349 | **300** · 464 · 909 | 292 · 414 · 858 |

(mois 1 · moyenne des mois 2-3 · moyenne des mois 4-6)

## Ce que ça montre

1. **V1 ne suffit pas** : elle divise les invocations par 1,7 à 2, mais reste 2 à 3 fois au-dessus des cibles.
2. **V2 tient la cible de l'occasionnel** (≈ 170/mois, stable sur 6 mois) et amène le régulier à la cible à partir du mois 4.
3. **Les trois cibles ne peuvent pas être tenues ensemble par de simples multiplicateurs.** Au mois 1, le régulier gagne
   presque autant que l'occasionnel (184 contre 170) : les revenus du début (connexion, missions, piste du mois) sont fixes et ne
   grandissent pas avec le temps de jeu. Ensuite, le très actif s'envole (909/mois aux mois 4-6) parce que les gemmes de
   **combat (boss, événements) grandissent avec le record d'étape** : 51 % de ses gemmes en V2, 66 % en V3.
   Pour viser 175 / 300 / 500 il faudra toucher la **forme** des revenus (gemmes de boss plafonnées ou dégressives, une source
   qui récompense le temps de jeu au début), pas seulement leur taille. À simuler en V4 si tu le veux.
4. **Collection** : les 15 héros non légendaires sont au maximum dès le mois 1 dans **toutes** les variantes (14 à 15,7 sur 20) ;
   seuls les 5 légendaires étalent la progression. Très actif, collection complète : référence ≈ mois 3 (19,7 au J90),
   V2 ≈ mois 6 (19,3 au J180, 15,3 au J90). V2 tombe donc dans la fourchette « 4 à 6 mois, jamais en 1 ».
5. **Record d'étape** : V2 coûte peu en progression (occasionnel J180 : 184 contre 188 ; très actif : 772 contre 790).
   Le régulier perd plus (342 contre 447 au J180, avec beaucoup d'écart entre graines).
6. **V3 change peu** : en V2 le remboursement des doublons ne pèse déjà que quelques pour cent. Le simulateur ne modélise pas
   d'éveil ni de cosmétique pour les copies au-delà de 6 : la puissance gagnée par un éveil n'est **pas** simulée.
7. **Petit dépensier (15 €/mois) en V2** : +27 % d'invocations par rapport au régulier gratuit (2 014 contre 1 589 au J180),
   record 545 contre 342. L'achat se sent sans écraser le jeu gratuit.
8. **Gros dépensier (≈ 470 €/mois) en V2** : 2 fois les invocations du très actif gratuit (7 871 contre 3 954 au J180),
   tous les familiers au maximum (15), collection de héros presque complète dès le mois 3 (18,7 au J90) au lieu du mois 6.
   Le record d'étape ne gagne que 8 % (831 contre 772) : l'argent achète surtout du **temps de collection** (≈ 3 mois d'avance),
   pas une puissance hors d'atteinte. Les achats font 24 % de ses gemmes, le combat 43 %.

## Ce que je te propose de valider

- Base **V2** (seule variante proche des cibles, coût faible sur la progression).
- Avant de l'appliquer, une **V4** simulée : V2 + gemmes de boss/événements dégressives avec le record (pour ramener le très
  actif vers 500/mois aux mois 4-6) + un petit bonus de début lié au temps de jeu (pour écarter le régulier de l'occasionnel au mois 1).
- V3 (copies au-delà de 6 sans gemmes) seulement si un éveil ou un cosmétique les remplace ; sinon garder le remboursement ÷ 2.

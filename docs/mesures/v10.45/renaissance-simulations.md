# v10.45 · Renaissance aux mondes 7, 9 et 11 : simulations (étape 3 du prompt 3)

Outil : `node tools/sim-audit.mjs --profiles occasionnel,regulier --seeds 1,2 --days 60 --fast` (vrai moteur, branche v10.45-plaisir).
Occasionnel = 1 × 10 min/jour, régulier = 2 × 20 min/jour, 2 graines chacun. Le joueur simulé suit le Sceau (il renaît quand le jeu le lui dit, ou quand une porte de monde le bloque). Aucun chiffre du jeu n'a été changé : les variantes sont des réglages de la simulation seulement.

Sur 60 jours, seule la porte du **monde 7 (étape 120)** est atteinte. Celle du monde 9 arrive vers le jour 60 pour le régulier, plus tard pour l'occasionnel ; celle du monde 11 n'est jamais atteinte.

| Variante | Profil | Étape J30 | Étape J60 | Plus long plateau sans record | Renaissances en 60 j (dont « pas rentable ») |
|---|---|---|---|---|---|
| **Actuel** (porte au monde 7 : 1 Renaissance ou Bastion 60) | occasionnel | 131–135 | 148–155 | 7–8 j | 1 (1) |
| | régulier | 140 | 158–160 | 6–7 j | 3–4 (1) |
| **Porte seulement si rentable** (règle « ne plus l'imposer ») | occasionnel | 132–139 | 149–152 | 11 j | 0 |
| | régulier | 140 | 154–155 | 8–14 j | 2 (0) |
| **Sans aucune porte** | occasionnel | 132–139 | 149–152 | 11 j | 0 |
| **Portes adoucies** (1 / 1 / 2 Renaissances) | les deux | identique à l'actuel sur 60 j (la différence n'arrive qu'aux mondes 9 et 11) | | | |
| **« Rentable » après 1 h sans record** (au lieu de 8 h puis 4 h) | occasionnel | 131–135 | 149–152 | 9 j | 2–3 (1) |
| | régulier | 146–148 | **189** | 3 j | 11–12 (0) |

## Ce que ça montre

1. **La Renaissance imposée à l'étape 120 n'est pas un piège.** Elle multiplie la puissance par ×1,27 (le seuil « rentable » du jeu est ×1,25). La retirer fait **moins bien** : étape plus basse au jour 60 et plateaux plus longs (11 à 14 jours au lieu de 6 à 8).
2. **C'est le verdict du jeu qui est faux.** Il dit « pas rentable » parce qu'il attend aussi 8 h de jeu sans record. Un joueur de 10 min par jour n'y arrive jamais. Pire, devant la porte, le bouton de l'écran Améliorations dit « Rentable un peu plus loin : avance encore » alors que le joueur ne peut plus avancer.
3. Raccourcir l'attente à 1 h change l'équilibre : 11 à 12 Renaissances en 60 jours pour le régulier, étape 189 au lieu de 160. Cela va contre le choix de la v10.37 (« la Renaissance devient rare »).

## Proposition (recommandée)

Garder les portes et leurs seuils, et changer **la règle d'affichage du verdict** :
- devant une porte de monde, si la Renaissance donne au moins ×1,25, le jeu la dit **rentable** : bouton actif, texte « Renaître ouvre le monde 7 (×1,27) » au lieu de « pas rentable » ou « avance encore » ;
- annoncer la porte 10 étapes avant (étape 110) : « Le monde 7 demande une Renaissance (ou Bastion 60) ».

Aucune probabilité, récompense ni multiplicateur ne change. La progression simulée est la même qu'aujourd'hui (le joueur simulé renaissait déjà à la porte) ; seul ce que le joueur lit change.

## Décision (11 décembre 2026)

Erwann a choisi la proposition recommandée : **garder les portes, corriger le verdict**. Simulation de contrôle après le changement
(`--out final`) : progression identique à l'actuel (occasionnel : étape 155 / 148 au jour 60), et la Renaissance du monde 7 est
maintenant notée « rentable ».

# v10.38.0 : bilan des nouveaux cadres de menus

Prompt : `prompts/PROMPT-v10.38.0-cadres-menus.md` (maquettes dans `prompts/v10.38.0-cadres/`).
Étape 1, le correctif téléphone v10.37.1, est appliqué tel quel (son bilan et ses captures sont dans `prompts/v10.37.1-tel/`).

Captures dans ce dossier (partie de fin de jeu, Chrome) : `node tools/capture-1038-cadres.mjs` (écran Équipement, fiche objet, fiche après 5 × « Améliorer ») en 390 × 844, 347 × 768 (le téléphone du joueur) et 1366 × 768.
Autres menus : `node tools/capture-1038-menus.mjs` (Améliorations, Compétences, Talents, Forge, Compagnons, Bastion, Boutique, Invocation, Donjons).

## Ce qui a été fait
- `src/ui/v1038-cadres.css` (nouvelle), chargée juste avant `v1037-tel-onglets.css`, qui est juste avant `tel1029-lisible.css` (la dernière). Elle contient :
  - les jetons de couleur, puis les briques `.v38-relief`, `.v38-detoure`, `.v38-plaque` et `.v38-fermer` ;
  - la police des titres **Lilita One**, en local (`assets/fonts/`, licence OFL jointe), pour que le jeu marche hors ligne. Le texte courant garde la police actuelle.
- **Téléphone, partout** :
  - onglets du haut bleus en relief, l'actif jaune et plus haut (66 px contre 58) ;
  - ✕ rouge posé sur le coin du panneau : il quitte la rangée d'onglets, qui prend toute la largeur ;
  - barre du bas bleu nuit, l'onglet actif est une tuile jaune qui monte de 10 px ;
  - plaques de titre jaunes avec texte détouré, boutons dorés en relief.
- **Téléphone, écran Équipement** :
  - panneau bleu épais, surface crème, plaque posée à cheval sur le bord haut ;
  - sous-onglets : l'actif bleu, les autres beige ;
  - monnaies dans des pastilles sombres, l'icône qui déborde à gauche ;
  - carte du héros claire ;
  - cases d'équipement : carrés de rareté en relief, « +6 » détouré ;
  - bandeau vert pâle pour « objet meilleur » ;
  - Sac / Réserve dans le même style que les sous-onglets ;
  - étiquettes d'écart de puissance sous les cases du sac ;
  - bouton principal vert.
- **Téléphone, fiche « Détails de l'équipement »** :
  - la fiche passe au-dessus de la scène, qui est assombrie derrière ;
  - carte de l'objet teintée de sa rareté ;
  - **seule la zone des stats défile** ; le bloc « atelier » (onglets, +N ▶ +N+1, stat avant ▶ après, coûts, bouton vert) a une hauteur fixe, en dehors de la zone qui défile ;
  - coûts : la grille en deux colonnes de la v10.37.1, en cartes claires : icône en haut, montant requis en gros, « tu as … » en petit dessous ;
  - le seul balisage ajouté est dans `mCost` (`mobile-kit.js`) : le montant possédé et le montant requis sont maintenant dans deux `span`, et le texte lu reste « possédé/requis ».
- **PC** : onglets du haut en relief (actif jaune), plaque de titre jaune détourée, ✕ rouge, boutons « ? » bleus, boutons dorés en relief. La mise en page ne change pas.

## Vérifications
| Contrôle | 390 × 844 | 347 × 768 | 1366 × 768 |
|---|---|---|---|
| Les 5 onglets du haut lisibles en entier, la plaque ne cache aucun onglet | ✅ | ✅ | ✅ |
| Fiche ouverte, descendue tout en bas, 5 s d'attente : elle ne remonte pas | ✅ (rien à faire défiler pour cette arme) | ✅ (16 → 16) | — (fiche PC sans défilement) |
| 5 × « Améliorer » : la fiche ne clignote pas, le bouton ne bouge pas | ✅ | ✅ (bouton à 399 px avant et après) | ✅ |
| Coûts non coupés (« 323,6 Qi ») | ✅ | ✅ | ✅ |
| Icônes nettes (`pixelated`), entières (`contain`, jamais `cover`) | ✅ | ✅ | ✅ |
| « +6 » écrit une seule fois (texte CSS) | ✅ | ✅ | ✅ |
| Étiquettes du sac qui ne chevauchent pas la ligne suivante (16 px entre les rangées) | ✅ | ✅ | — |
| Erreurs JavaScript | 0 | 0 | 0 |

- **Sprites à refaire (point 4.1)** : **aucun**. Les 44 images de l'écran Équipement, de la fiche, des onglets et de la barre du bas ont un fond transparent (les quatre coins ont un alpha de 0) : 6 fichiers `assets/ui/art106/*.png` et 38 icônes générées.
- La flèche dorée de conseil reste bien placée : la tuile active de la barre du bas monte par son fond (`::before`), pas par la boîte du bouton (`tests/v1034-fleche.test.js` passe).
- Test : `tests/v1038-cadres.test.js` (7 tests) :
  - ordre des feuilles ;
  - aucune animation ;
  - taille du texte des onglets du haut non touchée ;
  - ✕ hors de la rangée d'onglets ;
  - zone qui défile et bloc fixe ;
  - `pixelated`, `contain` et aucun `cover` ;
  - `overflow: visible` sur l'onglet actif et la barre du bas ;
  - polices en local.

## Limites
- **Panneau crème** : seulement l'écran Équipement et la fiche objet du téléphone. Dans les autres menus, l'intérieur reste sombre ; ils ont déjà les onglets, la plaque, le ✕, les boutons et la barre du bas du nouveau style. Les passer en crème demande de reprendre leurs couleurs de texte une par une (ils sont écrits pour un fond sombre).
- **PC** : pas de panneau crème non plus (même raison). L'habillage se limite aux onglets, à la plaque, au ✕ et aux boutons.
- **Fiche objet à 347 × 768** : la zone des stats qui défile ne fait qu'environ 60 px, parce que le bloc « atelier » fixe prend la place. Tout reste lisible en faisant défiler cette zone.

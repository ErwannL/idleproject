# Tester la fluidité sur ton téléphone (2 minutes)

Le jeu a un petit compteur caché qui mesure si l'image est fluide.
Il ne coûte rien quand il est éteint. Il faut juste l'allumer, faire le tour de 6 écrans, puis copier le rapport.

## 1. Allumer le compteur

Au choix :

- **Sur le site** : ouvre le jeu dans le navigateur du téléphone et ajoute `?perf=1` à la fin de l'adresse.
  Exemple : `…/play/` devient `…/play/?perf=1`. Puis recharge la page.
- **Dans le jeu (site ou appli)** : ouvre **Options**, puis tape **5 fois vite** sur le numéro de version
  (dans la partie « Version »).

Un petit cadre noir apparaît. Il se range tout seul dans une place vide (sans bouton ni texte), et change de place quand tu changes d'écran :

```
58 img/s          ≡
pire 10 s 34 ms
>50 ms : 0
Combat
```
S'il y a peu de place, il n'affiche que « 58 img/s ≡ », ou seulement « ≡ ».

- **img/s** : images par seconde (60 = parfait, moins de 30 = ça saccade).
- **pire 10 s** : la plus longue image des 10 dernières secondes (en rouge si plus de 50 ms).
- **>50 ms** : nombre d'images trop lentes (petits à-coups) sur 10 s.
- Le nom de l'écran ouvert.

Le cadre laisse passer les tapes, sauf son bouton **≡** (menu : chiffres complets, Copier le rapport, Déplacer, Fermer le compteur).
S'il gêne quand même, **≡ → Déplacer** l'envoie dans une autre place vide.

## 2. Visiter les 6 écrans, 20 secondes chacun

Reste environ **20 secondes** sur chaque écran sans rien faire de spécial (tu peux faire défiler un peu) :

1. **Combat** (l'écran principal, aucun menu ouvert)
2. **Équipement** (barre du bas : Héros → Équipement)
3. **Améliorations** (Héros → Améliorations)
4. **Compagnons** (Équipe → Compagnons)
5. **Bastion** (Équipe → Bastion)
6. **Événement** (la page des événements)

Le compteur range les chiffres par écran tout seul.

## 3. Me renvoyer le rapport

Tape **≡ → Copier le rapport** (le bouton affiche « Copié ✓ »), puis colle le texte dans un message.
Si la copie ne marche pas, une fenêtre montre le texte : sélectionne-le et copie-le à la main.

Le rapport ressemble à ça :

```
Ascendrya (numéro de version du jeu) — rapport perf
Modèle : SM-A536B (Android)
Écran : 412x915
Densité : 2.63
Combat : 58 img/s, pire 40 ms, >50 ms : 0, 21 s
Équipement : 55 img/s, pire 70 ms, >50 ms : 2, 20 s
Améliorations : …
Compagnons : …
Bastion : …
Événement : …
```

Ajoute juste à la main si possible : **le nom du téléphone** (si « Modèle » dit « iPhone » ou « K »), et si tu as **senti** des saccades quelque part.

Pour éteindre : **≡ → Fermer le compteur** (ou recharge la page sans `?perf=1`).

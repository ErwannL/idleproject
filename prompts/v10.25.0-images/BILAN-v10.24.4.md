# Bilan du test complet v10.24.4 (30/11/2026)

Testé : tous les onglets et sous-onglets, sur PC 2250×1360, 1920×1080, 1366×768 et sur téléphone 390×844, avec une partie de fin de jeu chargée (20 compagnons, 56 objets dans le sac). Images dans `images/`.

Légende : 🟢 = bon, 🔴 = à corriger.

## 1. Ce que tu as signalé

| | Problème | Cause trouvée | État |
|---|---|---|---|
| 🔴 | En ouvrant un menu, les persos se décalent et sortent de la petite vignette | La vignette en haut à gauche découpe toujours la scène à 40 % de sa largeur. Quand un menu s'ouvre, la scène change de largeur (768 → 320 px logiques), donc le héros et les monstres sortent du cadre. À la fermeture ils glissent pendant 1 s. | 🟢 Corrigé et testé : la vignette suit le héros (image 01) |
| 🔴 | Événement : « Enchaîner » et pas le menu avec tous les modes comme sur mobile | Sur la v10.24.4 à la date du jour, le PC affiche bien la nouvelle page « La Nuit du Grand Gel » avec les 6 modes (image 05). Ta capture montre l'ancienne page « Expédition des Anciens » : ton appli PC n'est probablement pas à jour. L'ancienne page existe encore dans le code et garde « Enchaîner ». | 🟢 « Enchaîner » retiré de l'ancienne page PC. À faire : mettre à jour l'appli PC, et faire pointer l'ancienne page vers la nouvelle |
| 🔴 | Bastion → Recherches : pas de retour vers les constructions | La page Recherches perdait les onglets du Bastion ; le seul retour était un petit bouton « ‹ Carte du Bastion » peu visible | 🟢 Corrigé et testé : les 3 onglets **Constructions / Recherches / Ouvriers** restent visibles partout (image 04) |
| 🔴 | Compagnons : 3e rangée écrasée | Le gabarit PC prévoyait 2 rangées + la ligne des cadenas. Au-delà de 14 compagnons, la 3e rangée faisait 46 px de haut | 🟢 Corrigé et testé (image 02) |
| 🔴 | Sac : badges « +4,3 % » qui débordent | Le badge est posé sur le bord haut de la case, sous la case du dessus, et la flèche verte passe par-dessus | 🟢 Corrigé et testé : badge sous la case, plus d'espace entre les rangées, flèche masquée quand il y a un badge (image 03) |

## 2. Tour complet : ce qui reste à corriger

### PC grand écran (2250 et 1920)
- 🔴 **Événement** : le tiers bas de la page est vide (image 05). Agrandir les 6 tuiles ou ajouter le calendrier des 4 semaines en bas.
- 🔴 **Événement** : le ✕ revient à la liste au lieu de fermer. Mettre « ‹ Événements » à gauche et un vrai ✕ qui ferme.
- 🔴 **Améliorations** et **Forge** : moitié basse vide (image 06).
- 🔴 **Classement** et **Guilde** : presque vides, juste « Créer mon compte » (image 06).
- 🔴 **Équipement** : la colonne Détails a un grand vide au milieu ; les boutons du bas « Équipement rapide (1) » passent sur 2 lignes.
- 🔴 **Boutique** : s'ouvre en panneau latéral (pas en page comme Héros) ; les prix ne sont pas alignés d'une carte à l'autre (0,99 € plus haut que 4,99 €) (image 09).
- 🔴 **Donjons** : « Glacier éternel » donne encore des « Essences », supprimées en 9.1.3 (image 09).
- 🔴 **Bastion** : le message « Ton Bastion se met au travail » couvre la carte et la fiche ; la carte défile.

### PC petit écran (1366×768)
- 🔴 **Défis** : « Étages et récompenses » est caché derrière « Monter » (image 07).
- 🔴 **Carte** : la carte des mondes est coupée en bas (image 07).
- 🔴 **Arène** : la formation est coupée (image 07).
- 🔴 **Objectifs** : la section « Ça dort » est coupée.
- 🔴 **Expéditions** : la liste passe sous la barre du bas.
- 🔴 **Plus** (Collections, Boss, Apparences, Classement, Guilde, Statistiques) : s'ouvre en petit panneau à droite alors qu'**Objectifs** est une vraie page (image 08). Tout doit être en page.

### Téléphone
- 🔴 **Bastion** : le bloc « Âge IV · La Couronne » est écrasé dans une colonne de 2 cm, un mot par ligne (image 10).
- 🔴 **Classement** et **Guilde** : vides comme sur PC.
- 🟢 Événement, Héros, Équipement, Compétences, Talents, Forge, Compagnons, Expéditions, Carte, Donjons, Arène, Défis, Objectifs, Collections, Boss, Apparences, Statistiques : propres et lisibles.

### Ce qui est bon partout
- 🟢 Nouvelle page Événement : bannière, Bram et Hivria, 6 tuiles illustrées.
- 🟢 Cadres des héros dans Équipement, Compétences, Talents.
- 🟢 Aucune erreur dans la console, 1216 tests sur 1216 passent avec les correctifs.

## 3. Correctifs déjà testés (dans le prompt)
Fichier `correctifs-testes.diff`, PC seulement, le téléphone n'est pas touché :
1. `src/ui/page.js` : la vignette suit le héros.
2. `src/ui/panels/camp.js` : onglets Constructions / Recherches / Ouvriers sur les 3 vues du Bastion PC.
3. `src/ui/pc1025.css` (nouveau) : Compagnons sur 3 rangées, badges du sac.
4. `src/ui/panels/event.js` : « Enchaîner » retiré de l'ancienne page Événement PC.

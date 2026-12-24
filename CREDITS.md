# Crédits et provenance

D'où vient chaque groupe de fichiers du dépôt, et ce que ses conditions permettent. Conditions relues le 24 décembre 2026.
Le code et le reste du dépôt : tous droits réservés, voir [LICENSE](LICENSE).

## Contributeurs

- **ErwannL** : auteur du jeu et propriétaire du dépôt.
- **Fufusamaoff** : paliers de préinscription, vidéo d'accueil, passes téléphone, Fêtes du mois, refonte de l'écran de
  combat (PR 6, 8, 9, 10, 13 et 14, version 10.47).

Une grande partie du code et des images scriptées est écrite avec l'assistant IA Claude, à leur demande.

## Images

| Fichiers | Provenance |
|---|---|
| `assets/ui/art98`, `art101`, `art102`, `art1014`, `art1022`, `art1024`, `art1031`, `art104`, `art106`, `art108`, `art109`, `skills98`, `shop`, `vfx`, `wheel` | **PixelLab** (IA), scripts `tools/art/pl*.py` et `pixellab*.py` ; quelques icônes redessinées par script (`gems_1048.py`) |
| `assets/sprites`, `assets/world-boss`, `assets/hd/px` | **PixelLab** (IA), puis découpe, recoloration et animation par nos scripts ; les premiers sprites sont dessinés par script (`tools/art/build.py`) |
| `assets/hd/*.png` | Dessinés par script Python (`tools/art/hd_*.py`), sans générateur d'images |
| `assets/bg`, `assets/ui/themes`, `assets/ui/frames`, `assets/ui/art103`, `assets/ui/worldmap.png` | Dessinés par script Python (`tools/art/scenery*.py`, `ocean_build.py`, `ui_themes.py`, `ui_frames.py`, `bastion103.py`, `worldmap.py`), sans générateur d'images |
| `assets/hd/real-src` (5 portraits réalistes : Grombar, Lilith, Auriel, Lumibelle, Sigrún) et leurs dérivés (`site/assets/real`, `docs/promo/vedette-*`) | **Canva**, générateur d'images IA ; liens des originaux et prompts dans [docs/promo/prompts-illustrations.md](docs/promo/prompts-illustrations.md). Fond retiré avec rembg |
| `site/assets` (reste), `docs/promo`, `docs/screenshots`, autres captures de `docs/` et `_prompt-*` | Images, montages et captures du jeu tirés des groupes ci-dessus |
| `docs/prompt-v10.13*/images/joueur/j01-maquette-chatgpt-fiche.jpg` | Maquette de mise en page faite avec **ChatGPT** ; document de travail, absente du jeu |

Conditions des services :

- **PixelLab** ([conditions](https://www.pixellab.ai/termsofservice), version du 30 octobre 2026) : l'utilisateur garde la
  propriété de ses créations et peut les utiliser, les modifier et les distribuer, y compris commercialement. Interdit :
  s'en servir pour entraîner un autre modèle.
- **Canva** ([conditions des produits IA](https://www.canva.com/policies/ai-product-terms/), version du 30 novembre 2026) :
  l'utilisateur possède ses images et peut les utiliser à toute fin légale, commerciale comprise. Interdit : les présenter
  comme faites par un humain, ou s'en servir pour entraîner un modèle. Un autre utilisateur peut obtenir une image proche.

La protection par le droit d'auteur des images générées par IA varie selon les pays.

## Sons

Aucun fichier audio tiers : la musique et les effets du jeu sont synthétisés par le code (`src/audio/`), et la musique de la
bande-annonce par `tools/trailer-awaken-music.py`.

## Polices

| Police | Licence | Où |
|---|---|---|
| Lilita One, Juan Montoreano | SIL Open Font License 1.1 ([texte](assets/fonts/LilitaOne-OFL.txt)) | `assets/fonts/`, livrée avec le jeu |
| Press Start 2P, CodeMan38 | SIL Open Font License 1.1 | site, chargée depuis Google Fonts |
| Nunito, The Nunito Project Authors | SIL Open Font License 1.1 | page Classement, chargée depuis Google Fonts |

## Logiciels

- **Electron** (MIT) et **Chromium** (licences dans `LICENSES.chromium.html`, livré avec l'application) : version de bureau.
- **Capacitor** (MIT) : version Android.
- Le serveur n'utilise aucune dépendance en dehors de Node.js.

# Vignettes carrées des cartes Compagnons / Familiers : buste cadré sur la tête (personnages), corps entier centré (familiers).
# v10.40 (détourage des icônes). Entrée : assets/hd/px/thumb/<id>.webp · Sortie : assets/hd/px/card/<id>.webp (carré, taille
# d'origine, sans lissage). Seulement les compagnons (ally_), familiers (pet_) et héros (hero_).
# Usage : python3 tools/art/make_card_icons.py assets/hd/px/thumb assets/hd/px/card
import sys, os, glob, numpy as np
from PIL import Image
src_dir, dst_dir = sys.argv[1], sys.argv[2]
os.makedirs(dst_dir, exist_ok=True)
for f in sorted(glob.glob(os.path.join(src_dir, '*.webp'))):
    id_ = os.path.basename(f)[:-5]
    if not id_.startswith(('ally_', 'pet_', 'hero_')): continue
    a = np.array(Image.open(f).convert('RGBA')); al = a[..., 3] > 0
    ys, xs = np.nonzero(al); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); bw, bh = x1 - x0 + 1, y1 - y0 + 1
    if id_.startswith('pet_'):
        side = int(round(max(bw, bh) * 1.04)); cx, cy = (x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2
        left, top = int(round(cx - side / 2)), int(round(cy - side / 2))
    else:
        # tête : colonnes opaques du haut du dessin (30 %), centre pondéré
        band = al[y0:y0 + max(4, int(bh * 0.30))]
        cols = band.sum(0); hx = (cols * np.arange(len(cols))).sum() / max(cols.sum(), 1)
        # visage : pixels couleur peau dans le haut du dessin (plus sûr que la silhouette, qu'une arme ou des ailes décalent)
        r, g, b = (a[..., i].astype(int) for i in range(3))
        skin = al & (r > 150) & (r > g + 12) & (g > b + 5) & (r - b > 40) & (r - b < 150)
        skin[:y0] = False; skin[y0 + int(bh * 0.45):] = False
        sy, sx = np.nonzero(skin)
        if len(sx) > 25:
            hx = float(np.median(sx))
        side = int(round(min(max(bh * 0.66, bw * 0.55), bh)))
        top = int(round(y0 - side * 0.05)); left = int(round(hx - side / 2))
    out = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    out.paste(Image.fromarray(a), (-left, -top))
    out.save(os.path.join(dst_dir, id_ + '.webp'), lossless=True)

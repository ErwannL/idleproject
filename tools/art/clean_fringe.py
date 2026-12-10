# v10.40 (détourage des icônes) : nettoie un détourage raté (points isolés, frange grise du fond) et remet le contour sombre.
# Usage : python3 tools/art/clean_fringe.py entree.webp sortie.webp
# Nettoie un détourage : points isolés et frange grise (reste du fond) sur le bord.
import sys, numpy as np
from PIL import Image
from scipy import ndimage
def clean(a, passes=2, speck=3):
    a = a.copy(); al = a[..., 3] > 0
    lab, n = ndimage.label(al, structure=np.ones((3, 3)))
    if n:
        sz = ndimage.sum(al, lab, range(1, n + 1))
        for i, s in enumerate(sz, 1):
            if s <= speck: al[lab == i] = False
    rgb = a[..., :3].astype(int); lum = rgb.mean(-1); sat = rgb.max(-1) - rgb.min(-1)
    grey = (sat < 28) & (lum > 95) & (lum < 215)
    for _ in range(passes):
        pad = np.pad(al, 1)
        nt = (~pad[:-2, 1:-1]).astype(int) + (~pad[2:, 1:-1]) + (~pad[1:-1, :-2]) + (~pad[1:-1, 2:])
        rm = al & grey & (nt >= 2)
        al &= ~rm
    a[..., 3] = np.where(al, 255, 0)
    return a
def outline(a, dark=(26, 16, 20)):
    """Ajoute un contour sombre d'1 px là où le bord du dessin est clair (comme les autres compagnons)."""
    a = a.copy(); al = a[..., 3] > 0
    rgb = a[..., :3].astype(int); light = al & (rgb.mean(-1) > 70)
    pad = np.pad(light, 1)
    near = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    add = (~al) & near
    a[add, :3] = dark; a[add, 3] = 255
    return a

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    im = Image.open(src).convert('RGBA'); a = outline(clean(np.array(im)))
    Image.fromarray(a).save(dst, lossless=True) if dst.endswith('.webp') else Image.fromarray(a).save(dst)

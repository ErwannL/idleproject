"""v10.26.0 : retire les petits amas de pixels détachés collés au bord gauche des images de repos et de marche de Bram
et Hivria (poussières de génération PixelLab). Seuls les amas de moins de 16 pixels qui touchent les 3 premières colonnes
et ne tiennent pas au corps sont effacés ; attaque et compétence (flocons, éclats) ne sont pas touchées.
  python3 -I tools/art/clean_left_specks_1026.py   (sur pixellab1026/<id>/anim_* et pixellab/anim_allies/ally_<id>_*)
"""
import glob, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))


def clean(path):
    im = Image.open(path).convert('RGBA'); px = im.load(); W, H = im.size; seen = set(); n = 0
    for y in range(H):
        for x in range(W):
            if (x, y) in seen or px[x, y][3] < 128: continue
            comp, st = [], [(x, y)]; seen.add((x, y))
            while st:
                cx, cy = st.pop(); comp.append((cx, cy))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        q = (cx + dx, cy + dy)
                        if 0 <= q[0] < W and 0 <= q[1] < H and q not in seen and px[q][3] >= 128: seen.add(q); st.append(q)
            if len(comp) < 16 and min(c[0] for c in comp) <= 2:
                for c in comp: px[c] = (0, 0, 0, 0)
                n += len(comp)
    if n: im.save(path)
    return n


tot = 0
for cid in ('bram', 'hivria'):
    for a in ('idle', 'walk'):
        for p in glob.glob(os.path.join(HERE, 'pixellab1026', cid, f'anim_{a}', '*.png')) + glob.glob(os.path.join(HERE, 'pixellab', 'anim_allies', f'ally_{cid}_{a}', 'f*.png')):
            tot += clean(p)
print(tot, 'pixels retirés')

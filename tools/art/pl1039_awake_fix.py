#!/usr/bin/env python3
"""v10.39 : éveils de Kael, Séraphine, Moussette, Lysandre, Orin et Nyx.
Pour chaque assets/hd/px/awake/ally_<id>.webp : recadre sur le contenu (bande vide du haut retirée), ajoute le liseré de
l'élément qui SUIT la silhouette (recette awaken() de pl10_fiches.py : bande pleine alpha 200 sur 3 pixels d'art, frange
en damier alpha 110 sur 2 pixels d'art de plus), le tout aligné sur la grille de pixels de l'image (6 px), puis remet une
marge de 30 px. Idempotent : la source d'origine est gardée dans tools/art/pixellab1039/awake_src/ à la première exécution.
Usage : python3 tools/art/pl1039_awake_fix.py"""
import os, random
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DIR = os.path.join(ROOT, 'assets/hd/px/awake')
SRC = os.path.join(ROOT, 'tools/art/pixellab1039/awake_src')
EL_RGB = {'red': (255, 110, 40), 'blue': (70, 180, 255), 'green': (110, 230, 110), 'light': (255, 226, 120), 'dark': (180, 100, 255)}
HEROES = {'kael': 'red', 'seraphine': 'red', 'moussette': 'green', 'lysandre': 'green', 'orin': 'light', 'nyx': 'dark'}
PX = 6        # taille d'un pixel d'art de ces images
MARGIN = 30   # marge finale autour du liseré
BAND, FRINGE = 3, 2  # épaisseurs en pixels d'art (MaxFilter 7 puis 5 d'awaken())


def dilate(m, r):
    out = m.copy()
    for _ in range(r):
        p = np.pad(out, 1)
        out = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
    return out


def grid_offset(a):
    """Décalage (x, y) de la grille de 6 px : celui où les blocs sont le plus uniformes."""
    best = None
    for oy in range(PX):
        for ox in range(PX):
            sub = a[oy:, ox:]
            h, w = sub.shape[0] // PX * PX, sub.shape[1] // PX * PX
            b = sub[:h, :w].reshape(h // PX, PX, w // PX, PX)
            score = int((b.max(axis=(1, 3)) != b.min(axis=(1, 3))).sum())
            if best is None or score < best[0]: best = (score, ox, oy)
    return best[1], best[2]


def fix(cid, el, seed=7):
    os.makedirs(SRC, exist_ok=True)
    src = os.path.join(SRC, f'ally_{cid}.webp')
    cur = os.path.join(DIR, f'ally_{cid}.webp')
    if not os.path.exists(src): Image.open(cur).save(src, lossless=True)
    arr = np.array(Image.open(src).convert('RGBA'))
    ox, oy = grid_offset(arr[:, :, 3])
    ys, xs = np.where(arr[:, :, 3] > 0)
    x0 = ox + (xs.min() - ox) // PX * PX; y0 = oy + (ys.min() - oy) // PX * PX
    x1 = ox + ((xs.max() - ox) // PX + 1) * PX; y1 = oy + ((ys.max() - oy) // PX + 1) * PX
    arr = arr[max(y0, 0):y1, max(x0, 0):x1]
    gh, gw = arr.shape[0] // PX, arr.shape[1] // PX
    arr = np.ascontiguousarray(arr[:gh * PX, :gw * PX])
    cell = arr.reshape(gh, PX, gw, PX, 4)[:, PX // 2, :, PX // 2, :]
    solid = cell[:, :, 3] >= 128
    pad = BAND + FRINGE
    solidp = np.pad(solid, pad)
    ring = dilate(solidp, BAND)
    outer = dilate(ring, FRINGE)
    rnd = random.Random(seed)
    col = EL_RGB[el]
    H, W = solidp.shape
    liser = np.zeros((H, W, 4), dtype=np.uint8)
    for y in range(H):
        for x in range(W):
            if outer[y, x] and not solidp[y, x]:
                inner = ring[y, x]
                if inner or rnd.random() < 0.35: liser[y, x] = col + (200 if inner else 110,)
    big = Image.fromarray(np.kron(liser, np.ones((PX, PX, 1), dtype=np.uint8)), 'RGBA')
    m = MARGIN
    canvas = Image.new('RGBA', (big.width + 2 * m, big.height + 2 * m), (0, 0, 0, 0))
    canvas.alpha_composite(big, (m, m))
    canvas.alpha_composite(Image.fromarray(arr, 'RGBA'), (m + pad * PX, m + pad * PX))
    canvas.save(cur, lossless=True, quality=100, method=6)


def sheet():
    cols = len(HEROES); cw, ch = 330, 440
    W = Image.new('RGBA', (cols * cw, 2 * ch + 30), (58, 62, 78, 255))
    d = ImageDraw.Draw(W)
    for i, cid in enumerate(HEROES):
        for r, p in enumerate((os.path.join(SRC, f'ally_{cid}.webp'), os.path.join(DIR, f'ally_{cid}.webp'))):
            im = Image.open(p).convert('RGBA'); im.thumbnail((cw - 10, ch - 10), Image.NEAREST)
            W.alpha_composite(im, (i * cw + (cw - im.width) // 2, 30 + r * ch + (ch - im.height) // 2))
        d.text((i * cw + 8, 8), f'{cid}  avant (haut) / apres (bas)', fill=(255, 255, 255, 255))
    W.convert('RGB').save(os.path.join(ROOT, 'tools/art/preview_1039_awake.png'))


if __name__ == '__main__':
    for cid, el in HEROES.items():
        fix(cid, el); print('ok', cid)
    sheet(); print('planche : tools/art/preview_1039_awake.png')

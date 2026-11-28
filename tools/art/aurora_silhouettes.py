#!/usr/bin/env python3
# v10.22 (3.3) : SILHOUETTES PROVISOIRES des 4 world boss du Festival des Aurores (Grimgel, Brasko, Glacéris, Aurorax).
# Les vrais dessins (PixelLab) ne sont pas encore faits : chaque boss a ici une silhouette sombre, de SA forme
# (mammouth-forteresse, ogre à la hotte, kraken sortant de la glace, tête et aile de dragon), à la bonne taille,
# avec un liseré de la couleur de son élément et des yeux qui luisent.
# Sortie : assets/world-boss/<id>/<id>_<anim>.png — une rangée de `n` images de 128 px (idle 8, attack 9, hurt 6).
# Les vraies planches remplaceront ces fichiers (mêmes noms ; data/grand-bosses.js, AURORA_BOSSES : `frame`, `box`).
#   python3 tools/art/aurora_silhouettes.py      (affiche la silhouette mesurée de chaque boss : box x, y, l, h)
import math
import os
from PIL import Image, ImageDraw

F = 128
G = 122  # ligne du sol (art.foot)
ANIMS = {'idle': 8, 'attack': 9, 'hurt': 6}
BODY = (22, 24, 38, 255)
BODY2 = (30, 33, 52, 255)


def poly(d, pts, fill):
    d.polygon([(round(x), round(y)) for x, y in pts], fill=fill)


def ell(d, cx, cy, rx, ry, fill):
    d.ellipse([round(cx - rx), round(cy - ry), round(cx + rx), round(cy + ry)], fill=fill)


def thick_curve(d, pts, w0, w1, fill):
    n = len(pts)
    for i in range(n - 1):
        k = i / max(1, n - 2)
        w = w0 + (w1 - w0) * k
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        d.line([(round(x0), round(y0)), (round(x1), round(y1))], fill=fill, width=max(1, round(w)))
        ell(d, x1, y1, w / 2, w / 2, fill)


def pose(anim, i):
    """dx, dy, lean (vers la gauche, en px), wave (0..1) pour l'image i."""
    n = ANIMS[anim]
    u = i / n
    if anim == 'idle':
        return 0, round(math.sin(u * math.tau) * 1.2), 0, u
    if anim == 'attack':
        lean = [0, -2, -3, 2, 7, 10, 7, 3, 0][i]
        return 0, 0, lean, u
    lean = [0, -6, -8, -6, -3, -1][i]
    return 0, 0, lean, u


# ---------- Grimgel : mammouth-forteresse ----------
def grimgel(d, anim, i, rim, eye):
    dx, dy, lean, w = pose(anim, i)
    L = lean
    # pattes
    for x in (44, 60, 86, 102):
        poly(d, [(x - 7 - L * 0.2, 92 + dy), (x + 7 - L * 0.2, 92 + dy), (x + 6, G), (x - 6, G)], BODY)
    # corps (laineux) et bosse
    ell(d, 74 - L * 0.5, 80 + dy, 44, 26, BODY)
    for k in range(9):
        ell(d, 36 + k * 9 - L * 0.5, 100 + dy + (k % 2) * 2, 6, 6, BODY)
    # tête et trompe
    ell(d, 34 - L, 66 + dy, 19, 18, BODY)
    thick_curve(d, [(24 - L, 72 + dy), (18 - L, 86 + dy), (16 - L * 1.3, 100 + dy), (22 - L * 1.4, 110 + dy + w * 2)], 10, 5, BODY)
    # oreille
    ell(d, 46 - L, 62 + dy, 8, 11, BODY2)
    # défenses (pâles)
    tusk = (196, 206, 222, 255)
    thick_curve(d, [(28 - L, 80 + dy), (18 - L * 1.2, 92 + dy), (8 - L * 1.4, 92 + dy), (4 - L * 1.5, 84 + dy)], 5, 2, tusk)
    # forteresse en ruine sur le dos (créneaux, tour, fenêtres éclairées)
    by = 56 + dy
    poly(d, [(50 - L * 0.4, by), (108 - L * 0.4, by), (108 - L * 0.4, by - 20), (50 - L * 0.4, by - 20)], BODY2)
    for k in range(7):
        x = 50 + k * 9 - L * 0.4
        d.rectangle([round(x), round(by - 26), round(x + 5), round(by - 20)], fill=BODY2)
    tx = 92 - L * 0.4
    d.rectangle([round(tx), round(by - 44), round(tx + 14), round(by - 20)], fill=BODY2)
    for k in range(3):
        d.rectangle([round(tx + k * 5), round(by - 49), round(tx + k * 5 + 3), round(by - 44)], fill=BODY2)
    d.rectangle([round(tx - 6), round(by - 30), round(tx - 2), round(by - 24)], fill=BODY2)  # mur effondré
    for wx, wy in ((60, by - 13), (76, by - 13), (97, by - 36), (97, by - 26)):
        d.rectangle([round(wx - L * 0.4), round(wy), round(wx - L * 0.4 + 2), round(wy + 3)], fill=(255, 170, 70, 255))
    # archers gobelins (petites têtes pointues aux créneaux)
    for ax in (55, 73, 86):
        poly(d, [(ax - L * 0.4, by - 26), (ax + 2 - L * 0.4, by - 31), (ax + 4 - L * 0.4, by - 26)], BODY)
    # œil
    d.rectangle([round(26 - L), round(62 + dy), round(28 - L), round(63 + dy)], fill=eye)


# ---------- Brasko : ogre aux lanternes, hotte de cadeaux ----------
def brasko(d, anim, i, rim, eye):
    dx, dy, lean, w = pose(anim, i)
    L = lean
    # jambes courtes
    for x in (52, 78):
        d.rectangle([round(x - 8), 96 + dy, round(x + 8), G], fill=BODY)
        ell(d, x - 3, G - 2, 11, 4, BODY)
    # hotte (derrière)
    poly(d, [(72 - L * 0.3, 26 + dy), (118 - L * 0.3, 30 + dy), (114 - L * 0.3, 92 + dy), (78 - L * 0.3, 90 + dy)], BODY2)
    for gx, gy, s in ((80, 18, 10), (96, 14, 12), (108, 22, 8)):  # cadeaux qui dépassent
        d.rectangle([round(gx - L * 0.3), round(gy + dy), round(gx + s - L * 0.3), round(gy + s + dy)], fill=BODY2)
        d.line([(round(gx + s / 2 - L * 0.3), round(gy + dy - 3)), (round(gx + s / 2 - L * 0.3), round(gy + s + dy))], fill=(150, 40, 50, 255), width=2)
    # corps (gros ventre) et épaules voûtées
    ell(d, 62 - L * 0.6, 78 + dy, 30, 26, BODY)
    ell(d, 54 - L * 0.8, 52 + dy, 24, 16, BODY)
    # tête basse, mâchoire en avant, petites cornes
    ell(d, 36 - L, 46 + dy, 13, 12, BODY)
    poly(d, [(24 - L, 50 + dy), (40 - L, 50 + dy), (38 - L, 60 + dy), (24 - L, 58 + dy)], BODY)
    poly(d, [(30 - L, 36 + dy), (27 - L, 27 + dy), (34 - L, 35 + dy)], BODY)
    poly(d, [(40 - L, 36 + dy), (43 - L, 27 + dy), (44 - L, 37 + dy)], BODY)
    d.point([(round(26 - L), round(55 + dy)), (round(30 - L), round(55 + dy))], fill=(230, 220, 200, 255))  # crocs
    # bras : celui de devant pend jusqu'au sol, une lanterne au poing
    reach = 8 if anim != 'attack' else 8 + max(0, L)
    thick_curve(d, [(46 - L * 0.8, 56 + dy), (32 - L, 74 + dy), (22 - reach, 92 + dy)], 11, 9, BODY)
    lx, ly = 20 - reach, 100 + dy + round(math.sin(w * math.tau) * 2)
    d.line([(lx, ly - 8), (lx, ly - 3)], fill=BODY, width=2)
    d.rectangle([lx - 4, ly - 3, lx + 4, ly + 6], fill=(255, 160, 60, 255))
    d.rectangle([lx - 2, ly - 1, lx + 2, ly + 4], fill=(255, 230, 150, 255))
    # guirlande de lanternes en travers du ventre
    for k in range(5):
        gx = 40 + k * 10 - L * 0.6
        gy = 70 + dy + round(math.sin(k * 0.9) * 3)
        d.rectangle([round(gx - 2), round(gy), round(gx + 2), round(gy + 4)], fill=(255, 150, 60, 255))
    # yeux
    for ex in (30, 36):
        d.rectangle([round(ex - L), round(43 + dy), round(ex - L + 1), round(44 + dy)], fill=eye)


# ---------- Glacéris : kraken des glaces (6 tentacules, un œil immense) ----------
def glaceris(d, anim, i, rim, eye):
    dx, dy, lean, w = pose(anim, i)
    L = lean
    ph = w * math.tau
    # glace brisée au sol
    for x0, x1, h in ((2, 30, 6), (34, 58, 9), (96, 126, 7), (62, 92, 5)):
        poly(d, [(x0, G), (x1, G), (x1 - 3, G - h), (x0 + 4, G - h - 2)], (40, 52, 74, 255))
    # manteau (tête) qui sort de la glace
    ell(d, 76 - L * 0.5, 62 + dy, 25, 36, BODY)
    poly(d, [(56 - L * 0.5, 80 + dy), (96 - L * 0.5, 80 + dy), (100, G - 4), (52, G - 4)], BODY)
    # 6 tentacules (trois de chaque côté) qui ondulent
    bases = [(54, 108), (60, 112), (68, 114), (86, 114), (94, 112), (100, 108)]
    tips = [(10, 40), (24, 66), (36, 92), (114, 92), (122, 62), (106, 30)]
    for k, ((bx, by), (tx, ty)) in enumerate(zip(bases, tips)):
        pts = []
        reach = L * (1.6 if k < 3 else 0.4)
        for s in range(9):
            u = s / 8
            x = bx + (tx - reach - bx) * u + math.sin(ph + k * 1.3 + u * 3) * 6 * u
            y = by + (ty - by) * u - math.sin(u * math.pi) * 12
            pts.append((x, y + dy * u))
        thick_curve(d, pts, 9, 2, BODY if k % 2 == 0 else BODY2)
        # ventouses
        for s in (3, 5):
            px, py = pts[s]
            d.point([(round(px), round(py + 2))], fill=(70, 90, 130, 255))
    # œil fermé (une fente pâle : il s'ouvre à 60 %, dessiné en code)
    d.line([(round(64 - L * 0.5), round(62 + dy)), (round(76 - L * 0.5), round(62 + dy))], fill=eye, width=2)


# ---------- Aurorax : dragon des Aurores (on ne voit que sa tête et une aile) ----------
def aurorax(d, anim, i, rim, eye):
    dx, dy, lean, w = pose(anim, i)
    L = lean
    flap = math.sin(w * math.tau) * 4
    # aile immense (membrane et doigts), en haut : elle sort du cadre
    sh = (96 - L * 0.3, 70 + dy)
    fingers = [(18, -4 - flap), (52, -8 - flap), (86, -6 - flap), (124, 4 - flap)]
    poly(d, [sh, (fingers[0][0], fingers[0][1] + 34), fingers[0], fingers[1], fingers[2], fingers[3], (126, 48 + dy)], BODY2)
    for fx, fy in fingers:
        d.line([(round(sh[0]), round(sh[1])), (round(fx), round(fy))], fill=BODY, width=3)
    # festons du bord de l'aile
    for k in range(4):
        cx = 22 + k * 15
        ell(d, cx, 38 - flap + k * 2, 8, 5, (0, 0, 0, 0))
    # cou qui monte du bas, à droite
    neck = [(118, G), (112, 104 + dy), (98, 88 + dy), (78, 76 + dy), (58 - L * 0.6, 70 + dy), (42 - L, 68 + dy)]
    thick_curve(d, neck, 30, 18, BODY)
    # tête : museau allongé vers la gauche, mâchoire, cornes de cristal
    hx, hy = 36 - L, 66 + dy
    poly(d, [(hx + 14, hy - 12), (hx - 12, hy - 8), (hx - 28, hy - 2), (hx - 30, hy + 3), (hx - 10, hy + 6), (hx + 14, hy + 8)], BODY)
    jaw = 3 if anim == 'attack' and i in (4, 5, 6) else 0
    poly(d, [(hx + 10, hy + 6), (hx - 24, hy + 6 + jaw), (hx - 22, hy + 10 + jaw), (hx + 8, hy + 14)], BODY2)
    crystal = (120, 230, 210, 255)
    for cx, cy, l in ((hx + 6, hy - 12, 16), (hx + 14, hy - 10, 20), (hx + 22, hy - 4, 14)):
        poly(d, [(cx - 3, cy + 2), (cx + 3, cy + 2), (cx + 7, cy - l)], crystal)
    # épines de cristal le long du cou
    for k in range(5):
        px, py = neck[k + 1]
        poly(d, [(px - 3, py - 12), (px + 3, py - 12), (px + 1, py - 20)], crystal)
    # œil
    d.rectangle([round(hx - 4), round(hy - 5), round(hx - 1), round(hy - 3)], fill=eye)


BOSSES = {
    'grimgel': (grimgel, (120, 190, 255, 255), (150, 230, 255, 255)),
    'brasko': (brasko, (255, 150, 70, 255), (255, 210, 90, 255)),
    'glaceris': (glaceris, (90, 170, 255, 255), (190, 240, 255, 255)),
    'aurorax': (aurorax, (140, 255, 210, 255), (230, 255, 250, 255)),
}


def rim_light(im, color):
    """Liseré d'un pixel de la couleur de l'élément sur le bord haut-gauche de la silhouette."""
    px = im.load()
    w, h = im.size
    out = im.copy()
    po = out.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3] and px[x, y][:3] in (BODY[:3], BODY2[:3]):
                if (x == 0 or px[x - 1, y][3] == 0) or (y == 0 or px[x, y - 1][3] == 0):
                    po[x, y] = (color[0] // 2 + 20, color[1] // 2 + 20, color[2] // 2 + 20, 255)
    return out


def frame(fn, anim, i, rim, eye):
    im = Image.new('RGBA', (F, F), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    fn(d, anim, i, rim, eye)
    im = rim_light(im, rim)
    if anim == 'hurt' and i in (1, 2):  # éclat du coup reçu
        px = im.load()
        for y in range(F):
            for x in range(F):
                r, g, b, a = px[x, y]
                if a:
                    px[x, y] = (min(255, r + 60), min(255, g + 60), min(255, b + 70), a)
    return im


def main():
    root = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'world-boss')
    for bid, (fn, rim, eye) in BOSSES.items():
        out = os.path.join(root, bid)
        os.makedirs(out, exist_ok=True)
        for anim, n in ANIMS.items():
            sheet = Image.new('RGBA', (F * n, F), (0, 0, 0, 0))
            for i in range(n):
                sheet.paste(frame(fn, anim, i, rim, eye), (i * F, 0))
            sheet.save(os.path.join(out, f'{bid}_{anim}.png'), optimize=True)
        bb = frame(fn, 'idle', 0, rim, eye).getbbox()
        print(bid, 'box', [bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]])


if __name__ == '__main__':
    main()

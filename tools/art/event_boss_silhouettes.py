#!/usr/bin/env python3
# v10.23 lot C-2 : SILHOUETTES PROVISOIRES des 4 World Boss du mois (Colosse de Givre, Roi des Cendres, Abomination
# Sylvestre, Archonte du Néant ; image 06 du prompt 10.23). Ce ne sont PAS les dessins : une forme sombre de chaque
# boss, à sa taille, liseré de la couleur de son élément, yeux qui luisent. Les vrais dessins (PixelLab) se posent dans
# assets/world-boss/<id>/ (idle, attack, death, transform) ; on passe alors `drawn: true` dans data/grand-bosses.js
# (EVENT_BOSSES) et le jeu lit ce dossier à la place de silhouette/.
# Sortie : assets/world-boss/<id>/silhouette/<id>_<anim>.png — une rangée de `n` images de 128 px (idle 8, attack 9, hurt 6).
#   python3 tools/art/event_boss_silhouettes.py      (affiche la silhouette mesurée de chaque boss : box x, y, l, h)
import math
import os
import sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from aurora_silhouettes import ANIMS, BODY, BODY2, F, G, ell, frame, poly, pose, thick_curve  # noqa: E402


# ---------- Colosse de Givre : golem de glace à quatre pattes, cœur de rune bleu ----------
def frost_colossus(d, anim, i, rim, eye):
    _, dy, L, w = pose(anim, i)
    for x in (30, 50, 86, 106):  # quatre pattes massives (blocs)
        d.rectangle([round(x - 9 - L * 0.2), round(84 + dy), round(x + 9 - L * 0.2), G], fill=BODY)
        d.rectangle([round(x - 11), G - 6, round(x + 11), G], fill=BODY2)
    for k, (bx, by, bw, bh) in enumerate(((22, 52, 40, 34), (56, 44, 44, 40), (92, 52, 30, 32))):  # dos en blocs de glacier
        d.rectangle([round(bx - L * 0.5), round(by + dy), round(bx + bw - L * 0.5), round(by + bh + dy)], fill=BODY if k % 2 == 0 else BODY2)
    for k in range(5):  # pics de glace sur le dos
        x = 34 + k * 16 - L * 0.5
        poly(d, [(x - 5, 46 + dy), (x + 5, 46 + dy), (x + 1, 30 + dy - (k % 2) * 6)], BODY2)
    # tête basse en avant
    d.rectangle([round(6 - L), round(58 + dy), round(30 - L), round(80 + dy)], fill=BODY)
    # cœur de rune au centre du torse (il pulse)
    r = 5 + round(math.sin(w * math.tau) * 1.5)
    ell(d, 72 - L * 0.5, 70 + dy, r, r, (90, 170, 255, 255))
    ell(d, 72 - L * 0.5, 70 + dy, 2, 2, (220, 245, 255, 255))
    d.rectangle([round(11 - L), round(64 + dy), round(14 - L), round(66 + dy)], fill=eye)
    d.rectangle([round(19 - L), round(64 + dy), round(22 - L), round(66 + dy)], fill=eye)


# ---------- Roi des Cendres : dragon-roi debout sur un trône de lave, couronne, cape de cendres ----------
def ash_king(d, anim, i, rim, eye):
    _, dy, L, w = pose(anim, i)
    # trône de lave derrière lui
    poly(d, [(66, G), (122, G), (122, 30), (112, 20), (102, 30), (96, 22), (88, 34), (80, 34), (76, G)], BODY2)
    for k in range(3):
        d.line([(84 + k * 12, 40), (88 + k * 12, G - 4)], fill=(200, 70, 30, 255), width=2)
    # ailes déchirées (cape)
    poly(d, [(70 - L * 0.4, 40 + dy), (120, 14 + dy), (116, 40 + dy), (124, 62 + dy), (110, 64 + dy), (114, 88 + dy), (80 - L * 0.4, 80 + dy)], BODY)
    # jambes et queue
    for x in (52, 70):
        thick_curve(d, [(x - L * 0.3, 84 + dy), (x - 4, 104 + dy), (x - 2, G)], 12, 9, BODY)
    thick_curve(d, [(74, 100 + dy), (96, 112), (118, G - 2)], 10, 3, BODY)
    # corps dressé, cou et tête de dragon
    ell(d, 60 - L * 0.6, 70 + dy, 18, 24, BODY)
    thick_curve(d, [(58 - L * 0.7, 50 + dy), (50 - L, 38 + dy), (42 - L, 32 + dy)], 14, 11, BODY)
    hx, hy = 36 - L, 30 + dy
    poly(d, [(hx + 10, hy - 8), (hx - 8, hy - 6), (hx - 22, hy), (hx - 20, hy + 5), (hx + 10, hy + 8)], BODY)
    # couronne de fer rougi
    for k in range(4):
        cx = hx - 2 + k * 5
        poly(d, [(cx - 2, hy - 7), (cx + 2, hy - 7), (cx, hy - 14 - (k % 2) * 3)], (200, 70, 40, 255))
    # bras levé, sceptre
    arm = 6 if anim == 'attack' and i in (3, 4, 5) else 0
    thick_curve(d, [(52 - L * 0.6, 60 + dy), (34 - L, 70 + dy - arm), (24 - L * 1.2, 62 + dy - arm * 2)], 8, 6, BODY)
    sx, sy = 24 - L * 1.2, 62 + dy - arm * 2
    d.line([(round(sx), round(sy + 16)), (round(sx), round(sy - 20))], fill=BODY2, width=3)
    ell(d, sx, sy - 22, 4, 4, (255, 120, 40, 255))
    d.rectangle([round(hx - 6), round(hy - 3), round(hx - 3), round(hy - 1)], fill=eye)


# ---------- Abomination Sylvestre : masse de racines pourries, trois gueules, lanternes de spores, cerfs morts ----------
def sylvan_abomination(d, anim, i, rim, eye):
    _, dy, L, w = pose(anim, i)
    ph = w * math.tau
    # racines au sol
    for k, (bx, tx) in enumerate(((40, 6), (56, 24), (80, 104), (96, 124), (64, 58))):
        thick_curve(d, [(bx, 96 + dy), ((bx + tx) / 2, 110), (tx, G)], 8, 3, BODY if k % 2 else BODY2)
    # masse principale
    ell(d, 66 - L * 0.5, 72 + dy, 40, 32, BODY)
    ell(d, 60 - L * 0.6, 44 + dy, 28, 20, BODY2)
    # bois de cerf morts dans les branches
    for sx in (44, 78):
        thick_curve(d, [(sx - L * 0.5, 30 + dy), (sx - 4 - L * 0.5, 16 + dy), (sx - 12, 8 + dy)], 4, 2, BODY2)
        thick_curve(d, [(sx - 4 - L * 0.5, 18 + dy), (sx + 6, 10 + dy)], 3, 2, BODY2)
    # champignons
    for mx, my in ((28, 60), (100, 56), (90, 88)):
        ell(d, mx - L * 0.5, my + dy, 7, 4, BODY2)
    # trois gueules (ouvertes plus grand pendant l'attaque)
    big = 2 if anim == 'attack' and i in (4, 5, 6) else 0
    for gx, gy in ((34, 70), (56, 84), (78, 66)):
        ell(d, gx - L * 0.6, gy + dy, 7, 4 + big, (60, 20, 30, 255))
        for t in range(3):
            d.point([(round(gx - 4 + t * 4 - L * 0.6), round(gy + dy - 3 - big))], fill=(220, 210, 170, 255))
    # lanternes de spores qui pendent
    for k, lx in enumerate((24, 60, 104)):
        ly = 100 + dy + round(math.sin(ph + k) * 2)
        d.line([(lx, ly - 10), (lx, ly - 3)], fill=BODY2, width=1)
        ell(d, lx, ly, 3, 4, (170, 230, 90, 255))
    for ex in (50, 58):
        d.rectangle([round(ex - L * 0.6), round(42 + dy), round(ex + 2 - L * 0.6), round(43 + dy)], fill=eye)


# ---------- Archonte du Néant : entité flottante, six ailes d'étoiles, masques de porcelaine en orbite (colosse) ----------
def void_archon(d, anim, i, rim, eye):
    _, dy, L, w = pose(anim, i)
    ph = w * math.tau
    fy = 8 + round(math.sin(ph) * 2)  # il flotte (jamais posé au sol)
    cx, cy = 64 - L * 0.4, 50 + dy - fy + 8
    # six ailes (trois de chaque côté), elles sortent du cadre
    for side in (-1, 1):
        for k in range(3):
            a = (-0.9 + k * 0.55) * side
            tip = (cx + side * 62, cy - 40 + k * 34)
            poly(d, [(cx + side * 8, cy - 4 + k * 6), tip, (cx + side * 40, cy - 14 + k * 30 + 10)], BODY2 if k % 2 else BODY)
            for s in range(3):  # étoiles dans les ailes
                px = cx + side * (20 + s * 12)
                py = cy - 16 + k * 26 + s * 4
                d.point([(round(px), round(py))], fill=(210, 180, 255, 255))
    # corps de vide (fuseau)
    poly(d, [(cx, cy - 26), (cx + 14, cy), (cx + 6, cy + 46), (cx, cy + 58), (cx - 6, cy + 46), (cx - 14, cy)], BODY)
    # tête-masque
    ell(d, cx, cy - 28, 12, 14, (40, 36, 60, 255))
    d.line([(round(cx + 2), round(cy - 40)), (round(cx - 3), round(cy - 22))], fill=BODY, width=1)  # fêlure
    # masques fêlés en orbite
    for k in range(3):
        t = ph + k * math.tau / 3
        mx, my = cx + math.cos(t) * 30, cy + 22 + math.sin(t) * 10
        ell(d, mx, my, 5, 6, (60, 54, 84, 255))
        d.point([(round(mx - 2), round(my - 1)), (round(mx + 2), round(my - 1))], fill=eye)
    for ex in (-5, 4):
        d.rectangle([round(cx + ex), round(cy - 30), round(cx + ex + 2), round(cy - 28)], fill=eye)


BOSSES = {
    'frost_colossus': (frost_colossus, (120, 190, 255, 255), (150, 230, 255, 255)),
    'ash_king': (ash_king, (255, 110, 60, 255), (255, 200, 80, 255)),
    'sylvan_abomination': (sylvan_abomination, (120, 220, 110, 255), (200, 255, 120, 255)),
    'void_archon': (void_archon, (176, 110, 255, 255), (230, 160, 255, 255)),
}


def main():
    root = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'world-boss')
    for bid, (fn, rim, eye) in BOSSES.items():
        out = os.path.join(root, bid, 'silhouette')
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

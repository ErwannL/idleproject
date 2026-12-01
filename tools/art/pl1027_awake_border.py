"""v10.27.0 (partie A, item 2) : liseré lumineux des illustrations éveillées de Bram et Hivria.

Les autres éveils (pl10_fiches.awaken) ont, autour de la silhouette, en pixels francs de 3 px (art ×3) :
  - une bande pleine de 3 pixels d'art (9 px) couleur liseré, alpha 200 (dilatation carrée, MaxFilter(7)) ;
  - une frange de 2 pixels d'art (6 px) en damier aléatoire (35 %), alpha 110 (MaxFilter(5) en plus) ;
  - 18 petites croix (centre blanc, bras couleur liseré) ;
  - puis pad4 (marge 4 %) et ×3.
Bram et Hivria sont des dessins PixelLab plus fins (pixel d'art ≈ 2,4 px et ≈ 4,2 px une fois en 645×855), donc on
ne peut pas reprendre awaken() à l'échelle 1 : le liseré est calculé directement sur une grille de 3 px du canevas
final, ce qui donne exactement les mêmes épaisseurs et les mêmes blocs que les autres à l'écran.
Couleur : doré (EL_RGB['light'] = 255,226,120), comme demandé (« liseré doré »). --blue donne la variante élément Eau.
Source : les dessins PixelLab d'origine (tools/art/pixellab1024/heroes/<id>/awake_v<n>.png), pas l'image déjà agrandie.
Sortie : assets/hd/px/awake/ally_<id>.webp (645×855, marge 33 px) + tools/art/preview_1027_awake.png (avant / après).
Usage : python3 tools/art/pl1027_awake_border.py [--blue]"""
import io, os, random, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
AW = os.path.join(ROOT, 'assets', 'hd', 'px', 'awake')
SRC = {'bram': 'bram/awake_v0.png', 'hivria': 'hivria/awake_v3.png'}  # choix de pl1024_install.PICK
GOLD, BLUE = (255, 226, 120), (70, 180, 255)
W, H, M, G = 645, 855, 33, 3  # canevas, marge, taille d'un bloc du liseré
RING, FRINGE = 3, 2  # en blocs


def build(cid, col, seed=3):
    src = Image.open(os.path.join(HERE, 'pixellab1024', 'heroes', SRC[cid])).convert('RGBA')
    src = src.crop(src.getbbox())
    border = (RING + FRINGE) * G
    s = min((W - 2 * M - 2 * border) / src.width, (H - 2 * M - 2 * border) / src.height)
    big = src.resize((round(src.width * s), round(src.height * s)), Image.NEAREST)
    x0 = (W - big.width) // 2; y0 = H - M - border - big.height
    x0 -= x0 % G; y0 -= y0 % G  # aligné sur la grille de 3 px
    char = Image.new('RGBA', (W, H)); char.alpha_composite(big, (x0, y0))
    a = np.array(char.getchannel('A')) >= 128
    cells = a.reshape(H // G, G, W // G, G).any(axis=(1, 3))  # 215×285 blocs
    # Silhouette extérieure : fermeture (3 blocs) puis trous bouchés, pour que le liseré suive le contour et ne remplisse
    # pas les creux entre les volutes d'aura (les autres héros ont une silhouette compacte, sans creux).
    m0 = Image.fromarray((cells * 255).astype(np.uint8))
    cl = m0.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7))
    fl = cl.copy(); ImageDraw.floodfill(fl, (0, 0), 128)
    body = (np.array(fl) != 128) | cells
    m = Image.fromarray((body * 255).astype(np.uint8))
    ring = np.array(m.filter(ImageFilter.MaxFilter(2 * RING + 1))) > 0
    outer = np.array(m.filter(ImageFilter.MaxFilter(2 * RING + 1)).filter(ImageFilter.MaxFilter(2 * FRINGE + 1))) > 0
    _deep = np.array(m.filter(ImageFilter.MinFilter(3))) > 0  # bord de la silhouette fermée : bande continue
    rnd = random.Random(seed)
    aura = np.zeros((H // G, W // G, 4), np.uint8)
    for y in range(H // G):
        for x in range(W // G):
            if outer[y, x] and not body[y, x]:
                if ring[y, x]: aura[y, x] = col + (200,)
                elif rnd.random() < 0.35: aura[y, x] = col + (110,)
            elif cells[y, x] or (body[y, x] and ring[y, x] and not _deep[y, x]): aura[y, x] = col + (200,)  # sous le personnage : bouche les bords des blocs partiels
    # 18 croix de lumière autour, hors du personnage (comme awaken)
    gy, gx = H // G, W // G
    n = 0
    while n < 18:
        x, y = rnd.randrange(M // G + 1, gx - M // G - 1), rnd.randrange(M // G + 1, gy - M // G - 1)
        if body[y, x] or ring[y, x]: continue
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            aura[y + dy, x + dx] = (255, 255, 255, 255) if (dx, dy) == (0, 0) else col + (255,)
        n += 1
    au = Image.fromarray(aura, 'RGBA').resize((W, H), Image.NEAREST)
    return Image.alpha_composite(au, char)


def head(cid):
    raw = subprocess.run(['git', 'show', f'HEAD:assets/hd/px/awake/ally_{cid}.webp'], cwd=ROOT, capture_output=True).stdout
    return Image.open(io.BytesIO(raw)).convert('RGBA')


def on_bg(im, bg=(59, 40, 58)):
    c = Image.new('RGBA', im.size, bg + (255,)); c.alpha_composite(im); return c


if __name__ == '__main__':
    col = BLUE if '--blue' in sys.argv else GOLD
    out = {cid: build(cid, col) for cid in SRC}
    for cid, im in out.items():
        im.save(os.path.join(AW, f'ally_{cid}.webp'), 'WEBP', lossless=True)
        print(cid, im.size, im.getbbox())
    # planche : avant | après | référence (archange, prêtresse) + zoom ×4 du bord
    refs = [Image.open(os.path.join(AW, f'ally_{r}.webp')).convert('RGBA') for r in ('archangel', 'ice_empress')]
    tiles = [head('bram'), out['bram'], head('hivria'), out['hivria'], *refs]
    labels = ['Bram avant', 'Bram apres', 'Hivria avant', 'Hivria apres', 'Archange (ref.)', 'Imperatrice (ref.)']
    th = 430
    row = [on_bg(t).resize((round(t.width * th / t.height), th), Image.NEAREST) for t in tiles]
    zw = 300
    zooms = [on_bg(out['bram']).crop((20, 330, 95, 405)), on_bg(out['hivria']).crop((20, 380, 95, 455)), on_bg(refs[0]).crop((40, 260, 115, 335))]
    zooms = [z.resize((zw, zw), Image.NEAREST) for z in zooms]
    sw = sum(r.width for r in row) + 10 * (len(row) + 1)
    sheet = Image.new('RGB', (sw, th + zw + 90), (245, 245, 245)); d = ImageDraw.Draw(sheet)
    x = 10
    for r, l in zip(row, labels):
        sheet.paste(r.convert('RGB'), (x, 30)); d.text((x, 10), l, fill=(20, 20, 20)); x += r.width + 10
    x = 10
    for z, l in zip(zooms, ['zoom x4 bord Bram', 'zoom x4 bord Hivria', 'zoom x4 bord Archange']):
        sheet.paste(z.convert('RGB'), (x, th + 70)); d.text((x, th + 50), l, fill=(20, 20, 20)); x += zw + 10
    sheet.save(os.path.join(HERE, 'preview_1027_awake.png'))
    print('planche tools/art/preview_1027_awake.png')

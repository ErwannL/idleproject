"""v10.31 (O) : cartes du Bastion refaites en vrai village — herbe, chemins, rivière et mare, arbres sur le pourtour,
plus de sol beige ni de rideaux. Le gabarit (guide) fixe la place des 12 parcelles (mêmes valeurs que GRID109 dans
src/ui/panels/camp.js, âges 1, 3, 4, 5 ; l'âge 2 a 6 colonnes) ; PixelLab (init_image) le met au style du jeu.

  python3 -I tools/art/pl1031_village.py guide           -> tools/art/pixellab1031/guide_ageN.png
  python3 -I tools/art/pl1031_village.py gen [N…] [seed] -> tools/art/pixellab1031/village_ageN_sSEED.png
  python3 -I tools/art/pl1031_village.py install N=SEED… -> assets/ui/art1031/bastion_village_ageN.png
Clé : PIXELLAB_API_KEY (jamais affichée ni écrite).
"""
import math, os, random, sys, time, urllib.error
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
RAW = os.path.join(HERE, 'pixellab1031')
DST = os.path.join(ROOT, 'assets', 'ui', 'art1031')
W, H = 384, 216
# (herbe, herbe claire, chemin, bord du chemin, eau, eau claire, description)
AGES = {
    1: ((92, 150, 62), (118, 176, 80), (176, 140, 90), (130, 98, 60), (60, 130, 190), (130, 196, 230),
        'a cozy medieval village seen from above: green grass meadow, winding brown dirt paths between building plots, a blue river along the top with a small wooden bridge, a pond in the bottom left corner, round green trees and bushes on the borders, flowers'),
    2: ((84, 140, 70), (110, 166, 88), (160, 156, 148), (110, 106, 100), (64, 120, 176), (136, 190, 226),
        'a medieval stone village seen from above: green grass, grey cobblestone roads between building plots, a blue river along the top with a stone bridge, a pond in the bottom left corner, trees and bushes on the borders'),
    3: ((104, 160, 80), (134, 188, 100), (226, 214, 184), (170, 156, 120), (70, 140, 196), (150, 210, 236),
        'a sunlit garden village seen from above: lush green grass, pale sandy paths between building plots, a blue river along the top with a white stone bridge, a pond in the bottom left corner, flower beds, round trees on the borders'),
    4: ((96, 150, 70), (124, 178, 88), (214, 176, 104), (150, 112, 56), (60, 128, 186), (140, 200, 232),
        'a royal village seen from above: green grass, golden paved roads between building plots, a blue river along the top with a golden stone bridge, a pond in the bottom left corner, trees on the borders, red flower beds'),
    5: ((56, 90, 100), (76, 116, 122), (120, 150, 190), (70, 86, 130), (44, 90, 170), (110, 170, 230),
        'a magical village at twilight seen from above: teal grass, glowing blue stone paths between building plots, a shining river along the top with a crystal bridge, a pond in the bottom left corner, round trees, glowing flowers'),
}
STYLE = ', 16-bit fantasy RPG pixel art, flat top-down view, big flat open grass clearings where the buildings will stand, no buildings, no houses, no people, no walls, no curtains, nothing tall near the center, crisp pixels, no text'
COLS = {1: [.20, .40, .60, .80], 2: [.11, .265, .42, .575, .73, .885], 3: [.195, .40, .60, .80], 4: [.20, .40, .60, .80], 5: [.23, .41, .59, .77]}
ROWS = {1: [.44, .68, .92], 2: [.46, .71], 3: [.43, .67, .91], 4: [.43, .67, .91], 5: [.40, .63, .87]}  # bas des bâtiments


def guide(age):
    grass, grass2, path, edge, water, water2, _ = AGES[age]
    rnd = random.Random(age)
    im = Image.new('RGB', (W, H), grass)
    d = ImageDraw.Draw(im)
    for _ in range(900):  # herbe claire
        x, y = rnd.randrange(W), rnd.randrange(H); d.rectangle([x, y, x + 1, y], fill=grass2)
    cols, rows = COLS[age], ROWS[age]
    # rivière en haut, ondulée, avec un pont au milieu
    top = lambda x: 14 + 5 * math.sin(x / 38.0)
    for x in range(W):
        d.line([x, 0, x, top(x)], fill=water)
        d.line([x, top(x) - 2, x, top(x)], fill=water2)
    bx = int(W * 0.5)
    d.rectangle([bx - 11, 3, bx + 11, 26], fill=edge); d.rectangle([bx - 8, 3, bx + 8, 26], fill=path)
    # mare en bas à gauche
    d.ellipse([-18, H - 44, 50, H + 10], fill=water); d.ellipse([-10, H - 38, 36, H - 6], fill=water2)
    d.ellipse([-4, H - 32, 26, H - 12], fill=water)
    # chemins : colonne centrale + une allée par rangée + sentiers vers chaque parcelle
    mid = W // 2
    def road(x0, y0, x1, y1, w, wob=5.0):
        n = max(8, int(math.hypot(x1 - x0, y1 - y0) / 6))
        ph = rnd.random() * 6
        pts = [(x0 + (x1 - x0) * t / n + wob * math.sin(t * 0.45 + ph) * (abs(y1 - y0) < abs(x1 - x0) and 0 or 1),
                y0 + (y1 - y0) * t / n + wob * math.sin(t * 0.45 + ph) * (abs(y1 - y0) < abs(x1 - x0) and 1 or 0)) for t in range(n + 1)]
        d.line(pts, fill=edge, width=w + 4, joint='curve'); d.line(pts, fill=path, width=w, joint='curve')
        for p in pts:
            r = (w + 4) / 2; d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=edge)
        for p in pts:
            r = w / 2; d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=path)
    ys = [r * H - 12 for r in rows]
    road(mid, 20, mid, H, 16, 3)
    for y in ys:
        road(int(cols[0] * W) - 14, y, int(cols[-1] * W) + 14, y, 12, 1.5)
    for y in ys:
        for c in cols:  # une placette de terre battue sous chaque bâtiment
            cx, cy, rx, ry = int(c * W), y - 2, 26 if age != 2 else 17, 11
            d.ellipse([cx - rx - 2, cy - ry - 2, cx + rx + 2, cy + ry + 2], fill=edge); d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=path)
    # arbres sur le pourtour (disques sombres + clairs) : le rendu PixelLab les redessine
    for (tx, ty) in [(8, 40), (14, 80), (6, 120), (18, 150), (372, 36), (366, 70), (376, 110), (368, 150), (360, 190), (340, 205), (90, 205), (150, 208), (230, 208), (290, 206), (30, 60), (352, 52)]:
        r = rnd.randint(8, 12)
        d.ellipse([tx - r, ty - r, tx + r, ty + r], fill=tuple(max(0, c - 40) for c in grass)); d.ellipse([tx - r + 2, ty - r + 1, tx + r - 3, ty + r - 4], fill=tuple(min(255, c + 8) for c in grass2))
    # pas de gros blocs : de petits cailloux sur les chemins
    for _ in range(160):
        x, y = rnd.randrange(W), rnd.randrange(30, H)
        if im.getpixel((x, y)) == path: d.point((x, y), fill=edge)
    return im


def gen(age, seed):
    from pl939_api import b64, call, images_of, wait
    g = guide(age)
    body = {'description': AGES[age][6] + STYLE, 'image_size': {'width': W, 'height': H}, 'no_background': False, 'seed': seed,
            'outline': 'lineless', 'shading': 'medium shading', 'detail': 'highly detailed',
            'init_image': b64(g), 'init_image_strength': int(os.environ.get('PL_STRENGTH', 200))}
    for essai in range(8):
        try:
            im = images_of(wait(call('POST', '/create-image-pixflux', body)))[0]
            os.makedirs(RAW, exist_ok=True)
            im.save(os.path.join(RAW, f'village_age{age}_s{seed}.png'))
            return f'âge {age} graine {seed} ok'
        except urllib.error.HTTPError as e:
            if e.code != 429 or essai == 7:
                return f'âge {age} ERREUR HTTP {e.code} {e.read()[:200]!r}'
            time.sleep(15 * (essai + 1))
        except Exception as e:  # noqa: BLE001
            return f'âge {age} ERREUR {str(e)[:200]}'


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'guide'
    os.makedirs(RAW, exist_ok=True)
    if cmd == 'guide':
        for a in AGES:
            guide(a).save(os.path.join(RAW, f'guide_age{a}.png'))
    elif cmd == 'gen':
        args = sys.argv[2:]
        seed = int(args[-1]) if args and len(args[-1]) > 2 else 1031
        ages = [int(a) for a in args if len(a) <= 2] or list(AGES)
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(3) as ex:
            for m in ex.map(lambda a: gen(a, seed), ages):
                print(m, flush=True)
    elif cmd == 'install':
        os.makedirs(DST, exist_ok=True)
        for pair in sys.argv[2:]:
            a, s = pair.split('=')
            src = os.path.join(RAW, f'guide_age{a}.png') if s == 'guide' else os.path.join(RAW, f'village_age{a}_s{s}.png')
            im = Image.open(src).convert('RGB')
            im.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB').save(os.path.join(DST, f'bastion_village_age{a}.png'), optimize=True)
            print(f'âge {a} -> assets/ui/art1031/bastion_village_age{a}.png')

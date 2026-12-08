"""v10.39.0 (agent 2, parties A et B) : Bram redessiné au style des 20 compagnons d'origine, éveils de Bram et Hivria.

Style des 20 d'origine : chibi, contour noir, pixels d'art de 12 px dans assets/hd/px/ally_<id>.webp
(= pixel 4 dans la vignette thumb/, pixel 12 dans la grande image, marge 30 px), éveil = awaken() de
tools/art/pl10_fiches.py (aura de l'élément, liseré qui suit la silhouette, croix de lumière), puis marge et ×3.

  python3 -I tools/art/pixellab1039/bram/pl1039_bram.py refs        références de style (Écuyer, Nain, Paladin d'azur)
        ramenées à leur taille d'art (pixel 12 → 1) → ref_<id>.png
  python3 -I tools/art/pixellab1039/bram/pl1039_bram.py gen [graine…] Bram, generate-with-style-v2 (3 références de style)
        → raw/s<graine>_<n>.png (16 images 64×64 par graine) + planche raw/sheet_s<graine>.png
  python3 -I tools/art/pixellab1039/bram/pl1039_bram.py props s5_3 …  copie les 4 propositions retenues → prop_<A..D>.png
        + planche propositions.png
  python3 -I tools/art/pixellab1039/bram/pl1039_bram.py gen_hivria [graine…]  Hivria sur la grille de pixels par PixelLab
        (A : generate-image-v2 avec l'illustration actuelle en référence ; B : generate-with-style-v2) → raw/hiv*.png
  python3 -I tools/art/pixellab1039/bram/pl1039_bram.py hivria       remise sur grille par script (hivria_regrille.png, pour
        comparer) et image d'art retenue (HIV_PICK) → hivria_art.png
  python3 -I tools/art/pixellab1039/bram/pl1039_bram.py install      pose Bram (PICK) et Hivria : ally_<id>.webp, thumb/, awake/
  python3 -I tools/art/pixellab1039/bram/pl1039_bram.py preview      avant / après → preview_1039_bram_hivria.png
Clé : PIXELLAB_API_KEY, jamais affichée. Pillow : réduire, poser, recadrer, agrandir au plus proche voisin seulement.
"""
import json, os, sys
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(os.path.dirname(HERE))  # tools/art
ROOT = os.path.dirname(os.path.dirname(ART))
sys.path.insert(0, ART)
from pl939_api import b64, call, images_of, wait  # noqa: E402

PX = os.path.join(ROOT, 'assets', 'hd', 'px')
RAW = os.path.join(HERE, 'raw')
REFS = ('squire', 'dwarf', 'azure_paladin')
# Proposition retenue : B (raw/s17_4). Les 4 (propositions.png) ont le bon style ; B tient le marteau en diagonale devant lui
# comme le Nain (référence) et comme Bram en combat (sprite inchangé : même pose de garde avant le coup), la tête de glace du
# marteau est bien détachée du casque (D la colle à la corne), la silhouette reste lisible en vignette (C, marteau à
# l'horizontale, est très large et paraît plus petit ; A, marteau dressé, ressemble moins au combattant).
PICK = 'prop_B.png'
HIV_PICK = 'hivA5_1'  # Hivria : generate-image-v2, référence = illustration actuelle (voir gen_hivria)

DESC = ('chibi fantasy RPG hero, full body, standing, three-quarter front view, big head about one third of the height, '
        'thick black outline, limited palette, transparent background, nothing cut off. '
        'Bram, old dwarf warrior: long thick snow-white beard and moustache, stern eyes, steel helmet with two horns made of '
        'blue ice crystal, steel-blue plate armor over brown fur, big white fur cape on the shoulders, '
        'holding a big war hammer whose head is a blocky glowing light-blue ice crystal, sturdy stance')
STYLE = ('same pixel art style as the references: chibi proportions, big head, thick black outline, chunky crisp pixels, '
         'simple cel shading with 2-3 tones per color, vivid colors, no anti-aliasing')


def grid_phase(im, k=12):
    """Décalage (ox, oy) de la grille de pixels d'art dans une grande image (bloc de k px)."""
    px = im.load(); w, h = im.size; best = None
    for ox in range(k):
        for oy in range(k):
            u = t = 0
            for by in range(oy, h - k, k * 3):
                for bx in range(ox, w - k, k * 2):
                    c = px[bx + k // 2, by + k // 2]
                    if c[3] == 0: continue
                    t += 1
                    if px[bx, by] == c and px[bx + k - 1, by + k - 1] == c: u += 1
            r = u / max(t, 1)
            if best is None or r > best[0]: best = (r, ox, oy)
    return best[1], best[2]


def to_art(im, k=12):
    """Grande image (pixel k) → image à la taille d'art (pixel 1) : centre de chaque bloc."""
    ox, oy = grid_phase(im, k); px = im.load()
    W, H = (im.width - ox) // k, (im.height - oy) // k
    out = Image.new('RGBA', (W, H)); op = out.load()
    for y in range(H):
        for x in range(W):
            c = px[ox + x * k + k // 2, oy + y * k + k // 2]
            op[x, y] = c if c[3] >= 128 else (0, 0, 0, 0)
    return out.crop(out.getbbox())


def refs():
    out = []
    for n in REFS:
        a = to_art(Image.open(os.path.join(PX, f'ally_{n}.webp')).convert('RGBA'))
        a.save(os.path.join(HERE, f'ref_{n}.png')); out.append(f'{n} {a.size}')
    print('références :', ', '.join(out))


def load_refs(canvas=64):
    ims = []
    for n in REFS:
        a = Image.open(os.path.join(HERE, f'ref_{n}.png')).convert('RGBA')
        c = Image.new('RGBA', (canvas, canvas)); c.alpha_composite(a, ((canvas - a.width) // 2, canvas - a.height - 2)); ims.append(c)
    return ims


def sheet(ims, labels, k=4, cols=8, bg=(40, 40, 60, 255)):
    cw = max(i.width for i in ims) * k + 8; ch = max(i.height for i in ims) * k + 22
    rows = (len(ims) + cols - 1) // cols
    s = Image.new('RGBA', (cw * cols, ch * rows), bg); d = ImageDraw.Draw(s)
    for n, (im, lb) in enumerate(zip(ims, labels)):
        x, y = (n % cols) * cw, (n // cols) * ch
        s.alpha_composite(im.resize((im.width * k, im.height * k), Image.NEAREST), (x + 4, y + 4))
        d.text((x + 6, y + ch - 16), lb, fill=(255, 230, 150, 255))
    return s


def gen(seeds):
    os.makedirs(RAW, exist_ok=True); st = load_refs()
    for sd in seeds:
        body = {'description': DESC, 'style_description': STYLE, 'seed': sd, 'no_background': True,
                'style_images': [{'image': b64(i), 'width': i.width, 'height': i.height} for i in st]}
        ims = images_of(wait(call('POST', '/generate-with-style-v2', body)))
        for n, im in enumerate(ims): im.save(os.path.join(RAW, f's{sd}_{n}.png'))
        sheet(ims, [f's{sd}_{n}' for n in range(len(ims))]).save(os.path.join(RAW, f'sheet_s{sd}.png'))
        print(f'graine {sd} : {len(ims)} images')


def clean(im):
    """Alpha franc (pixel art) et recadrage sur le personnage."""
    im = im.convert('RGBA'); a = im.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    im.putalpha(a); return im.crop(a.getbbox())


def props(names):
    ims = []
    for L, n in zip('ABCD', names):
        im = clean(Image.open(os.path.join(RAW, f'{n}.png'))); im.save(os.path.join(HERE, f'prop_{L}.png')); ims.append(im)
    json.dump(dict(zip('ABCD', names)), open(os.path.join(HERE, 'propositions.json'), 'w'), indent=1)
    sheet(ims + [Image.open(os.path.join(HERE, f'ref_{r}.png')) for r in REFS],
          [f'{L} ({n})' for L, n in zip('ABCD', names)] + list(REFS), k=6, cols=7).save(os.path.join(HERE, 'propositions.png'))


# ---------------------------------------------------------------- Hivria : remise sur une grille de pixels
def hivria_art(h=62):
    """Illustration actuelle (agrandie avec lissage) ramenée à une image d'art de h px de haut : chaque pixel d'art prend la
    couleur la plus fréquente de son bloc (pas de moyenne : pas de couleur nouvelle), alpha franc, contour noir refermé."""
    from collections import Counter
    im = Image.open(os.path.join(HIV_SRC)).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v >= 128 else 0).getbbox())
    k = im.height / h; W = round(im.width / k); px = im.load()
    out = Image.new('RGBA', (W, h)); op = out.load()
    for y in range(h):
        for x in range(W):
            x0, x1 = int(x * k), max(int(x * k) + 1, int((x + 1) * k)); y0, y1 = int(y * k), max(int(y * k) + 1, int((y + 1) * k))
            cols = [px[i, j] for j in range(y0, min(y1, im.height)) for i in range(x0, min(x1, im.width))]
            opaque = [c for c in cols if c[3] >= 128]
            if len(opaque) * 2 < len(cols): continue
            q = Counter((c[0] >> 3, c[1] >> 3, c[2] >> 3) for c in opaque).most_common(1)[0][0]
            m = [c for c in opaque if (c[0] >> 3, c[1] >> 3, c[2] >> 3) == q]
            op[x, y] = tuple(sum(c[i] for c in m) // len(m) for i in range(3)) + (255,)
    return out


HIV_SRC = os.path.join(HERE, 'hivria_avant.png')


def hivria():
    if not os.path.exists(HIV_SRC):  # l'illustration d'avant (lissée), gardée pour la planche et pour refaire la grille
        Image.open(os.path.join(PX, 'ally_hivria.webp')).save(HIV_SRC)
    a = quantize(hivria_art(), 40); a.save(os.path.join(HERE, 'hivria_regrille.png')); print('hivria remise sur grille', a.size)
    # La remise sur grille perd le visage (yeux en bouillie, pas de contour noir, étincelles détachées) : on retient la
    # version régénérée par PixelLab avec l'illustration actuelle en référence (même pose, coiffure, couronne, bâton).
    p = os.path.join(RAW, f'{HIV_PICK}.png')
    if os.path.exists(p): clean(Image.open(p)).save(os.path.join(HERE, 'hivria_art.png')); print('hivria retenue :', HIV_PICK)


def quantize(im, n):
    """Palette limitée (n couleurs, prises dans l'image), alpha conservé."""
    rgb = Image.new('RGB', im.size, (0, 0, 0)); rgb.paste(im, mask=im.getchannel('A'))
    q = rgb.quantize(n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    q.putalpha(im.getchannel('A')); return q


# ---------------------------------------------------------------- installation (même chaîne que pl10_fiches.install101)
def install_one(key, art):
    """art : image à la taille d'art (pixel 1). native = ×4 (pixel 4, comme les fiches 224×256 des 20 d'origine),
    vignette = native + marge 4 %, grande = vignette ×3 (pixel 12, marge 30), éveil = ×3(marge(awaken(vignette)))."""
    import pl10_fiches as F
    native = art.resize((art.width * 4, art.height * 4), Image.NEAREST)
    im = F.pad4(native)
    x3 = lambda i: i.resize((i.width * 3, i.height * 3), Image.NEAREST)
    x3(im).save(os.path.join(PX, f'{key}.webp'), 'WEBP', lossless=True)
    im.save(os.path.join(PX, 'thumb', f'{key}.webp'), 'WEBP', lossless=True)
    aw = F.pad4(F.awaken(im, 'blue'))
    x3(aw).save(os.path.join(PX, 'awake', f'{key}.webp'), 'WEBP', lossless=True)
    aw.save(os.path.join(HERE, f'{key}_awake_native.png'))
    return f'{key} {im.size} → {x3(im).size}, éveil {x3(aw).size}'


def install():
    print(install_one('ally_bram', clean(Image.open(os.path.join(HERE, PICK)))))
    print(install_one('ally_hivria', clean(Image.open(os.path.join(HERE, 'hivria_art.png')))))


def preview():
    """Avant (git HEAD de v10.38 gardé dans avant/) / après, normal et éveillé, avec l'Écuyer en référence."""
    av = os.path.join(HERE, 'avant'); H = 360
    cells = []
    for key in ('ally_squire', 'ally_bram', 'ally_hivria'):
        for sub in ('', 'awake/'):
            before = os.path.join(av, sub.replace('/', '_') + key + '.webp')
            after = os.path.join(PX, sub, key + '.webp')
            if key != 'ally_squire' and os.path.exists(before): cells.append((f'{key} {sub or "normal "}avant', Image.open(before).convert('RGBA')))
            cells.append((f'{key} {sub or "normal "}{"apres" if key != "ally_squire" else "(reference)"}', Image.open(after).convert('RGBA')))
    W = sum(int(i.width * H / i.height) + 16 for _, i in cells)
    s = Image.new('RGBA', (W, H + 30), (28, 26, 44, 255)); d = ImageDraw.Draw(s); x = 0
    for lb, i in cells:
        k = H / i.height; j = i.resize((int(i.width * k), H), Image.NEAREST if k >= 1 else Image.BOX)
        s.alpha_composite(j, (x + 8, 0)); d.text((x + 8, H + 8), lb, fill=(255, 230, 150, 255)); x += j.width + 16
    s.save(os.path.join(HERE, 'preview_1039_bram_hivria.png'))


# ---------------------------------------------------------------- Hivria régénérée (si la remise sur grille est mauvaise)
HIV_DESC = ('chibi fantasy RPG heroine, full body, standing, three-quarter front view, big head about one third of the height, '
            'thick black outline, limited palette, transparent background, nothing cut off. '
            'Hivria, blizzard sorceress: very long wavy flowing white hair down to her knees, tall crown of cyan ice stalactites, '
            'big cyan eyes, calm face, midnight blue long robe with white frost patterns and white fur trim, '
            'holding a tall silver crystal staff topped with a glowing cyan ice crystal in her left hand')


def gen_hivria(seeds):
    """A : generate-image-v2 64×64, référence = illustration actuelle (même personnage), style = Écuyer (pixel d'art).
    B : generate-with-style-v2, comme Bram (3 références de style), description seule."""
    os.makedirs(RAW, exist_ok=True); st = load_refs()
    if not os.path.exists(HIV_SRC): Image.open(os.path.join(PX, 'ally_hivria.webp')).save(HIV_SRC)
    src = Image.open(HIV_SRC).convert('RGBA'); src = src.crop(src.getbbox()); k = 192 / src.height
    ref = src.resize((round(src.width * k), 192), Image.LANCZOS)
    for sd in seeds:
        body = {'description': HIV_DESC + '. ' + STYLE, 'image_size': {'width': 64, 'height': 64}, 'no_background': True, 'seed': sd,
                'style_image': {'image': b64(st[0]), 'size': {'width': 64, 'height': 64}},
                'reference_images': [{'image': b64(ref), 'size': {'width': ref.width, 'height': ref.height},
                                      'usage_description': 'this exact character: same face, hair, crown, robe, staff and colors'}]}
        ims = images_of(wait(call('POST', '/generate-image-v2', body)))
        for n, im in enumerate(ims): im.save(os.path.join(RAW, f'hivA{sd}_{n}.png'))
        sheet(ims, [f'hivA{sd}_{n}' for n in range(len(ims))]).save(os.path.join(RAW, f'sheet_hivA{sd}.png'))
        body = {'description': HIV_DESC, 'style_description': STYLE, 'seed': sd, 'no_background': True,
                'style_images': [{'image': b64(i), 'width': i.width, 'height': i.height} for i in st]}
        ims = images_of(wait(call('POST', '/generate-with-style-v2', body)))
        for n, im in enumerate(ims): im.save(os.path.join(RAW, f'hivB{sd}_{n}.png'))
        sheet(ims, [f'hivB{sd}_{n}' for n in range(len(ims))]).save(os.path.join(RAW, f'sheet_hivB{sd}.png'))
        print(f'hivria graine {sd} ok')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'gen_hivria': gen_hivria([int(a) for a in sys.argv[2:]] or [5])
    elif cmd == 'refs': refs()
    elif cmd == 'gen': gen([int(a) for a in sys.argv[2:]] or [5])
    elif cmd == 'props': props(sys.argv[2:6])
    elif cmd == 'hivria': hivria()
    elif cmd == 'install': install()
    elif cmd == 'preview': preview()
    else: print(__doc__)

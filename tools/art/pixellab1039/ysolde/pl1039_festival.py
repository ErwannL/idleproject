"""v10.39.0 (partie C) : Ysolde (ally_aurora_blade) et Nouki (ally_snow_hunter), illustrations de compagnon dans le style des
20 compagnons d'origine (chibi, contour noir épais, pixel d'art de 12 px dans assets/hd/px/ally_<id>.webp).

  python3 -I tools/art/pixellab1039/ysolde/pl1039_festival.py refs            références de style réduites à leur taille d'art
  python3 -I tools/art/pixellab1039/ysolde/pl1039_festival.py gen <id> [graine…]   propositions PixelLab → <dossier>/cand_*.png
  python3 -I tools/art/pixellab1039/ysolde/pl1039_festival.py sheet <id>      planche des propositions → <dossier>/cands.png
  python3 -I tools/art/pixellab1039/ysolde/pl1039_festival.py install         pose la proposition choisie (PICK) dans le jeu :
        assets/hd/px/ally_<id>.webp (×12), thumb/ (×4), awake/ (awaken() de tools/art/pl10_fiches.py, ×3),
        et assets/ui/art1022/aurora_ysolde.png (page de l'événement, 256×256 avec une marge)
  python3 -I tools/art/pixellab1039/ysolde/pl1039_festival.py preview         planche avant/après → <dossier>/preview.png

Méthode : PixelLab /generate-with-style-v2, images de style = ally_squire, ally_dwarf, ally_azure_paladin (et la référence
de classe : Lame rose pour Ysolde, Archère elfe pour Nouki) réduites pixel 12 → 1. Pillow sert seulement à réduire,
recadrer, poser et agrandir au plus proche voisin. Éveil : awaken() de pl10_fiches.py (jamais pl1027_awake_border.py).
Clé : PIXELLAB_API_KEY, jamais affichée ni écrite.
"""
import json, os, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(os.path.dirname(HERE))
ROOT = os.path.dirname(os.path.dirname(ART))
sys.path.insert(0, ART)
from pl939_api import b64, call, images_of, wait  # noqa: E402

PX = os.path.join(ROOT, 'assets', 'hd', 'px')
DIRS = {'aurora_blade': HERE, 'snow_hunter': os.path.join(os.path.dirname(HERE), 'nouki')}
SPRITE = {'aurora_blade': 'ally_aurora_blade', 'snow_hunter': 'ally_snow_hunter'}
EL = {'aurora_blade': 'light', 'snow_hunter': 'blue'}
STYLE = ['ally_squire', 'ally_dwarf', 'ally_azure_paladin']
CLASS_REF = {'aurora_blade': 'ally_rose_blade', 'snow_hunter': 'ally_elf_archer'}
DESC = {
    'aurora_blade': ('chibi pixel art fantasy RPG heroine, big head, full body, standing, three-quarter view facing right, '
                     'young woman assassin swordswoman with long straight silver white hair, teal green eyes, '
                     'silver chest armor and silver pauldrons, emerald aurora green cape and green skirt, silver armored boots, '
                     'golden belt, holding a long glowing translucent mint green energy sword, '
                     'thick black outline, limited palette, transparent background, same pixel art style as the style images'),
    'snow_hunter': ('chibi pixel art fantasy RPG heroine, big head, full body, standing, three-quarter view facing right, '
                    'young woman archer snow hunter, short light blue hair, big white fur hood with fur trim, glacier blue tunic and white fur, '
                    'brown leather boots and quiver, holding a wooden bow with icy blue string, '
                    'a small white snow fox sitting at her feet, '
                    'thick black outline, limited palette, transparent background, same pixel art style as the style images'),
}
PICK_FILE = os.path.join(HERE, 'pick.json')


def native(name):
    """Illustration d'origine réduite à sa taille d'art (pixel 12 → 1), en prenant le centre de chaque bloc."""
    im = Image.open(os.path.join(PX, f'{name}.webp')).convert('RGBA')
    bb = im.getchannel('A').getbbox(); im = im.crop(bb)
    w, h = im.width // 12, im.height // 12
    out = Image.new('RGBA', (w, h)); src = im.load(); dst = out.load()
    for y in range(h):
        for x in range(w):
            p = src[x * 12 + 6, y * 12 + 6]
            dst[x, y] = p if p[3] >= 128 else (0, 0, 0, 0)
    return out.crop(out.getbbox())


def square(im, s=64):
    out = Image.new('RGBA', (s, s)); out.alpha_composite(im, ((s - im.width) // 2, s - im.height - 2)); return out


def refs():
    d = os.path.join(HERE, 'refs'); os.makedirs(d, exist_ok=True)
    for n in STYLE + list(CLASS_REF.values()):
        im = native(n); im.save(os.path.join(d, f'{n}.png')); print(n, im.size)


def gen(cid, seeds):
    d = DIRS[cid]; os.makedirs(d, exist_ok=True)
    # La taille de sortie est déduite des images de style (côté le plus grand, carré) : on les pose dans une case 64×64.
    styles = [square(native(n)) for n in STYLE + [CLASS_REF[cid]]]
    for sd in seeds:
        body = {'description': DESC[cid], 'seed': sd, 'no_background': True,
                'style_images': [{'image': b64(i), 'width': i.width, 'height': i.height} for i in styles],
                'style_description': 'chibi pixel art hero, big head about one third of the height, thick black outline, flat limited palette'}
        try:
            ims = images_of(wait(call('POST', '/generate-with-style-v2', body)))
        except Exception as e:  # noqa: BLE001
            print(cid, sd, 'ERREUR', str(e)[:300]); continue
        for n, im in enumerate(ims):
            im.save(os.path.join(d, f'cand_s{sd}_{n}.png'))
        print(cid, sd, len(ims), 'images', ims[0].size if ims else '')


def sheet(cid, k=4):
    d = DIRS[cid]
    files = sorted(f for f in os.listdir(d) if f.startswith('cand_') and f.endswith('.png'))
    ims = [Image.open(os.path.join(d, f)).convert('RGBA') for f in files]
    cw = max(i.width for i in ims) * k + 10; ch = max(i.height for i in ims) * k + 24
    cols = 6; rows = (len(ims) + cols - 1) // cols
    out = Image.new('RGBA', (cols * cw, rows * ch), (60, 64, 80, 255)); dr = ImageDraw.Draw(out)
    for i, (f, im) in enumerate(zip(files, ims)):
        x, y = (i % cols) * cw, (i // cols) * ch
        out.alpha_composite(im.resize((im.width * k, im.height * k), Image.NEAREST), (x + 5, y + 20))
        dr.text((x + 5, y + 4), f[5:-4], fill=(255, 255, 255, 255))
    out.save(os.path.join(d, 'cands.png')); print(os.path.join(d, 'cands.png'), len(ims))


def clean(im):
    """Alpha franc, recadré sur le personnage."""
    im = im.convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v >= 128 else 0); im.putalpha(a)
    return im.crop(a.getbbox())


def margin(im, m):
    out = Image.new('RGBA', (im.width + 2 * m, im.height + 2 * m), (0, 0, 0, 0)); out.alpha_composite(im, (m, m)); return out


def up(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def install():
    from pl10_fiches import awaken
    pick = json.load(open(PICK_FILE))
    for cid, f in pick.items():
        if cid.startswith('_'): continue
        art = clean(Image.open(os.path.join(DIRS[cid], f)))
        art.save(os.path.join(DIRS[cid], 'art.png'))
        key = SPRITE[cid]
        th = margin(up(art, 4), 10)  # vignette : pixel d'art 4, marge 10 (comme thumb/ally_squire.webp)
        th.save(os.path.join(PX, 'thumb', f'{key}.webp'), 'WEBP', lossless=True)
        up(th, 3).save(os.path.join(PX, f'{key}.webp'), 'WEBP', lossless=True)  # pixel 12, marge 30
        aw = awaken(up(art, 4), EL[cid])
        aw = margin(aw.crop(aw.getchannel('A').getbbox()), 10)
        up(aw, 3).save(os.path.join(PX, 'awake', f'{key}.webp'), 'WEBP', lossless=True)
        print(key, 'art', art.size, 'thumb', th.size, 'main', (th.width * 3, th.height * 3), 'awake', (aw.width * 3, aw.height * 3))
        if cid == 'aurora_blade':
            # Page de l'événement : 256×256 comme avant, personnage entier au centre, pixel d'art entier, marge d'au moins 16 px.
            k = max(1, min((256 - 32) // art.width, (256 - 32) // art.height))
            big = up(art, k); ev = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
            ev.alpha_composite(big, ((256 - big.width) // 2, (256 - big.height) // 2))
            ev.save(os.path.join(ROOT, 'assets', 'ui', 'art1022', 'aurora_ysolde.png'))
            print('aurora_ysolde.png', 'pixel', k, 'boîte', ev.getchannel('A').getbbox())


def preview():
    """Avant (recoloration / ancienne image) → après, à côté des 3 références de style."""
    import subprocess
    pairs = []
    tiles = []
    def tile(path, h=300):
        im = Image.open(path).convert('RGBA'); k = h / im.height
        return im.resize((max(1, round(im.width * k)), h), Image.NEAREST)
    for n in STYLE: tiles.append(('reference ' + n[5:], tile(os.path.join(PX, f'{n}.webp'))))
    old = os.path.join(HERE, 'avant')
    for f in sorted(os.listdir(old)) if os.path.isdir(old) else []:
        tiles.append(('avant ' + f[:-4], tile(os.path.join(old, f))))
    for key in SPRITE.values():
        tiles.append(('apres ' + key[5:], tile(os.path.join(PX, f'{key}.webp'))))
        tiles.append(('apres eveil ' + key[5:], tile(os.path.join(PX, 'awake', f'{key}.webp'))))
    tiles.append(('apres page evenement', tile(os.path.join(ROOT, 'assets', 'ui', 'art1022', 'aurora_ysolde.png'))))
    W = sum(t.width + 20 for _, t in tiles) + 20
    out = Image.new('RGBA', (W, 360), (40, 44, 60, 255)); dr = ImageDraw.Draw(out); x = 20
    for lab, t in tiles:
        dr.rectangle((x - 2, 38, x + t.width + 1, 40 + t.height + 1), outline=(90, 96, 120, 255))
        out.alpha_composite(t, (x, 40)); dr.text((x, 14), lab, fill=(255, 255, 255, 255)); x += t.width + 20
    out.save(os.path.join(HERE, 'preview.png')); print(os.path.join(HERE, 'preview.png'))


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'refs': refs()
    elif cmd == 'gen': gen(sys.argv[2], [int(s) for s in sys.argv[3:]] or [3, 11])
    elif cmd == 'sheet': sheet(sys.argv[2])
    elif cmd == 'install': install()
    elif cmd == 'preview': preview()
    else: print(__doc__)

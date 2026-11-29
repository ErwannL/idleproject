"""v10.24.0 lots 4 et 5 : illustrations des menus de l'événement (PixelLab). Liste : PROMPT v10.24.0 § 2.1.

  python3 -I tools/art/pl1024_menus.py balance             générations restantes
  python3 -I tools/art/pl1024_menus.py gen [nom[@graine]…]  génère les images manquantes (ou celles nommées) → tools/art/pixellab1024/menus/<nom>.png
  python3 -I tools/art/pl1024_menus.py install             réduit les teintes, recadre, redimensionne au plus proche voisin → assets/ui/art1024/<mois>/
  python3 -I tools/art/pl1024_menus.py preview             planche de contrôle → tools/art/preview_menus1024.png

Toutes les images sont des sorties de /create-image-pixflux. Pillow ne fait que recadrer et redimensionner (plus proche voisin).
La carte `banner` (960×240) est un recadrage de la même sortie que la bannière `key` (1100×300) : « même scène, recadrée ».
Clé : PIXELLAB_API_KEY, jamais affichée ni écrite.
"""
import os
import sys
import time
import urllib.error
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
RAW = os.path.join(HERE, 'pixellab1024', 'menus')
DST = os.path.join(ROOT, 'assets', 'ui', 'art1024')
STYLE = ('16-bit fantasy pixel art, rich colors, clean 1px dark outline, soft light from top-left, readable at small size, no text, '
         'no letters, no signature')
SCENE = ', full frame edge to edge, no black bars, no border, wide cinematic panorama'
ICON = ', single object centered, transparent background, game icon'
TILE = ', full frame edge to edge, no black bars, small wide illustration, one clear subject in the center'
REGION = ', full frame edge to edge, no black bars, wide side-view landscape strip, sky and details in the upper part, the bottom third is a flat walkable ground, no characters'

# nom: dict(mois, fichier, prompt, gen=(w, h), out=(W, H), transparent, seed)
SPECS = {}


def add(name, month, file, prompt, gen, out, transparent=False, seed=1024, colors=96):
    SPECS[name] = dict(month=month, file=file, prompt=prompt, gen=gen, out=out, transparent=transparent, seed=seed, colors=colors)


BOSSES = {
    '2027-01': ('night polar sea: a colossal white whale bursting up through cracked pack ice, a long spiral crystal narwhal horn glowing cyan, '
                'a frozen iceberg with a tiny snowy village of huts on its back, pale green aurora in a dark blue night sky, '
                'on the left a burly nordic warrior with a frosty beard, white fur cape and a big ice hammer, small, seen from behind, '
                'on the right in the foreground a sorceress in a midnight blue and silver robe with a crown of icicles, long floating white hair '
                'and a crystal staff, small, snowflakes falling', 2101),
    '2027-02': ('a colossal manticore: a giant lion with huge spread burnt bat wings with a mane of roaring flames, a curved black obsidian scorpion tail, burnt torn bat wings, '
                'an almost human face, standing on a volcanic ash plain with lava cracks, falling embers, red and orange sky', 2102),
    '2027-03': ('a colossal praying mantis queen towering over a dark bramble forest, scythe arms made of thorny brambles, wings of dead autumn leaves, '
                'glowing amber eyes, silk cocoons hanging under her belly, green and gold light, petals and fireflies', 2103),
    '2027-04': ('a colossal cosmic centipede coiling across a dark violet void, its armored carapace rings full of stars and nebulas, '
                'a huge head with mandibles glowing purple, only the head and three rings visible, floating rocks, deep space', 2104),
}
COINS = {
    '2027-01': ('a blue crystal snowflake, six branches, icy glow, Flocon', 2111),
    '2027-02': ('a glowing ember coin with a flame manticore mane emblem, red and orange', 2112),
    '2027-03': ('a green thorn leaf coin with a small amber mantis eye, green and gold', 2113),
    '2027-04': ('a dark violet coin with a star filled ring like a coiled centipede, glowing purple stars', 2114),
}
for mo, (p, seed) in BOSSES.items():
    add(f'{mo}_key', mo, 'key.png', p + SCENE, (384, 104), (1100, 300), seed=seed)
    add(f'{mo}_coin', mo, 'currency.png', COINS[mo][0] + ICON, (64, 64), (64, 64), transparent=True, seed=COINS[mo][1])

J = '2027-01'
for i, p in enumerate([
    'a frozen wooden outpost: a log palisade covered in snow, burning braziers with warm orange fire, watchtower, night blue sky',
    'a dense forest of tall snowy fir trees under heavy snow, soft blue light, snowdrifts',
    'an ice sanctuary: tall glowing blue ice crystals and ancient frozen stone ruins and arches, cold cyan light',
], 1):
    add(f'{J}_r{i}', J, f'region{i}.png', p + REGION, (384, 80), (960, 200), seed=2120 + i)
for n, p in {
    'adventure': 'an open old parchment treasure map with frost on the edges, drawn snowy mountains and a red dotted path to an X, close up',
    'boss': 'a giant spiral crystal narwhal horn glowing cyan rising out of dark cracked sea ice, night',
    'survival': 'a small brave fox companion facing three translucent glowing blue crystal ice wolves in a snowy clearing',
    'challenges': 'a sword planted in a block of blue ice, glowing, snowy ground, night',
    'missions': 'a rolled parchment scroll covered in frost and icicles with a blue wax seal, on snow',
    'shop': 'a small merchant stall with a striped awning under falling snow, lanterns, crates and goods',
}.items():
    add(f'{J}_tile_{n}', J, f'tile_{n}.png', p + TILE, (160, 80), (320, 160), seed=2130)
for rid, p in {
    'frost_shard': 'a jagged shard of glowing frost ice crystal',
    'ember_charm': 'a small charm pendant holding a glowing ember',
    'trail_compass': 'an old brass compass with a frosty glass',
    'spare_heart': 'a red crystal heart wrapped in a blue ribbon',
    'trial_seal': 'a round stone seal with a carved star, blue glow',
    'sand_glass': 'a frozen hourglass with icy blue sand',
}.items():
    add(f'{J}_relic_{rid}', J, f'relic_{rid}.png', p + ICON, (64, 64), (64, 64), transparent=True, seed=2140)


def parse(arg):
    name, _, seed = arg.partition('@')
    return name, int(seed) if seed else None


def gen_one(arg):
    from pl939_api import call, images_of, wait
    name, seed = parse(arg)
    sp = SPECS[name]
    w, h = sp['gen']
    body = {'description': sp['prompt'] + ', ' + STYLE, 'image_size': {'width': w, 'height': h}, 'no_background': sp['transparent'],
            'seed': seed if seed is not None else sp['seed'], 'outline': 'single color black outline', 'shading': 'medium shading',
            'detail': 'highly detailed'}
    for essai in range(8):
        try:
            im = images_of(wait(call('POST', '/create-image-pixflux', body)))[0]
            os.makedirs(RAW, exist_ok=True)
            im.save(os.path.join(RAW, f'{name}.png'))
            return f'{name} ok'
        except urllib.error.HTTPError as e:
            if e.code != 429 or essai == 7:
                return f'{name} ERREUR HTTP {e.code} {e.read()[:200]!r}'
            time.sleep(15 * (essai + 1))
        except Exception as e:  # noqa: BLE001
            return f'{name} ERREUR {str(e)[:200]}'


def trim(im):
    px = im.convert('RGB').load()
    dark = lambda y: all(sum(px[x, y]) < 40 for x in range(0, im.width, 4))
    top, bot = 0, im.height
    while top < bot - 8 and dark(top):
        top += 1
    while bot > top + 8 and dark(bot - 1):
        bot -= 1
    return im.crop((0, top, im.width, bot))


def fit(im, size):
    # recadre au centre au bon rapport, puis plus proche voisin
    W, H = size
    r = W / H
    if im.width / im.height > r:
        w = round(im.height * r); x = (im.width - w) // 2
        im = im.crop((x, 0, x + w, im.height))
    else:
        h = round(im.width / r); y = (im.height - h) // 2
        im = im.crop((0, y, im.width, y + h))
    return im.resize(size, Image.NEAREST)


def install():
    n = 0
    for name, sp in SPECS.items():
        src = os.path.join(RAW, f'{name}.png')
        if not os.path.exists(src):
            continue
        im = Image.open(src).convert('RGBA')
        if not sp['transparent']:
            im = trim(im)
        q = im.convert('RGB').quantize(colors=sp['colors'], method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
        q.putalpha(im.getchannel('A'))
        d = os.path.join(DST, sp['month'])
        os.makedirs(d, exist_ok=True)
        fit(q, tuple(sp['out'])).save(os.path.join(d, sp['file']), optimize=True)
        n += 1
        if sp['file'] == 'key.png':  # carte de l'écran Événements : même scène recadrée
            fit(q, (960, 240)).save(os.path.join(d, 'banner.png'), optimize=True)
    print(f'{n} images → assets/ui/art1024')


def preview():
    files = []
    for sp in SPECS.values():
        p = os.path.join(DST, sp['month'], sp['file'])
        if os.path.exists(p):
            files.append(p)
    sheet = Image.new('RGBA', (2240, 1400), (24, 28, 44, 255))
    x = y = 8; rowh = 0
    for p in files:
        im = Image.open(p).convert('RGBA')
        if im.width > 600:
            im = im.resize((im.width // 2, im.height // 2), Image.NEAREST)
        if x + im.width > sheet.width:
            x = 8; y += rowh + 8; rowh = 0
        sheet.paste(im, (x, y), im)
        x += im.width + 8; rowh = max(rowh, im.height)
    sheet.save(os.path.join(HERE, 'preview_menus1024.png'))


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'install'
    if cmd == 'balance':
        from pl939_api import call
        print(call('GET', '/balance'))
    elif cmd == 'gen':
        names = sys.argv[2:] or [n for n in SPECS if not os.path.exists(os.path.join(RAW, f'{n}.png'))]
        with ThreadPoolExecutor(4) as ex:
            for m in ex.map(gen_one, names):
                print(m, flush=True)
    elif cmd == 'install':
        install()
    elif cmd == 'preview':
        preview()

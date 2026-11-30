"""v10.24.3 : dessins du Festival des Aurores (PixelLab, /create-image-pixflux), même recette que les tuiles de janvier
(tools/art/pl1024_menus.py). Liste : PROMPT v10.24.3 « À faire en plus » § 1.

  python3 -I tools/art/pl10243_aurora.py gen [nom[@graine]…]   → tools/art/pixellab10243/<nom>.png
  python3 -I tools/art/pl10243_aurora.py install               → assets/ui/art1022/aurora_<nom>.png
Clé : PIXELLAB_API_KEY, jamais affichée ni écrite. Pillow ne fait que recadrer, réduire les teintes et agrandir (plus proche voisin).
"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pl1024_menus as M  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
RAW = os.path.join(HERE, 'pixellab10243')
DST = os.path.join(ROOT, 'assets', 'ui', 'art1022')
AUR = 'night sky with green and violet aurora borealis'
SPECS = {
    'ysolde': ('full body heroine, a slender elegant female assassin swordswoman standing in a dynamic pose, long flowing white hair, '
               'a light armor of white silver and mint green, a long scarf glowing like an aurora green to violet, a curved crystal blade glowing mint green, '
               'single character centered, transparent background', (128, 128), (256, 256), True, 10243),
    'aurorax': ('a colossal crystal dragon, head and one huge spread wing, the wing membrane is a glowing green and violet aurora borealis, '
                'translucent mint crystal scales, glowing white eyes, single creature centered, transparent background', (192, 128), (384, 256), True, 10244),
}
TILES = {
    'map': 'an old parchment map of snowy northern lands with frost on the edges, drawn pine forests, a frozen lake and a glowing green path to an X, close up',
    'boss': f'a colossal crystal dragon with aurora wings roaring over a snowy citadel, {AUR}',
    'rift': f'a glowing green and violet magic rift portal torn open in the snowy air, ice shards floating around, {AUR}',
    'fishing': f'a small fishing hole cut in a frozen lake with a wooden fishing rod and a little bucket of fish, {AUR}',
    'story': 'an open old storybook on snow, its pages glowing with soft green aurora light, a lantern beside it, night',
    'missions': 'a rolled parchment scroll covered in frost with a mint green wax seal shaped like a star, on snow, faint aurora light',
    'shop': f'a small merchant stall with a striped awning under falling snow, glowing lanterns, crates and goods, {AUR}',
}
for k, p in TILES.items():
    SPECS[f'tile_{k}'] = (p + M.TILE, (160, 80), (320, 160), False, 10250)


def gen_one(arg):
    from pl939_api import call, images_of, wait
    name, _, s = arg.partition('@')
    p, g, _, tr, seed = SPECS[name]
    seed = int(s) if s else seed
    body = {'description': p + ', ' + M.STYLE, 'image_size': {'width': g[0], 'height': g[1]}, 'no_background': tr, 'seed': seed,
            'outline': 'single color black outline', 'shading': 'medium shading', 'detail': 'highly detailed'}
    try:
        im = images_of(wait(call('POST', '/create-image-pixflux', body)))[0]
    except Exception as e:  # noqa: BLE001
        return f'{name} ERREUR {str(e)[:200]}'
    os.makedirs(os.path.join(RAW, 'cand'), exist_ok=True)
    im.save(os.path.join(RAW, 'cand', f'{name}@{seed}.png') if s else os.path.join(RAW, f'{name}.png'))
    return f'{name} ok'


def install():
    os.makedirs(DST, exist_ok=True)
    for name, (_, _, out, tr, _) in SPECS.items():
        src = os.path.join(RAW, f'{name}.png')
        if not os.path.exists(src):
            continue
        im = Image.open(src).convert('RGBA')
        if tr:
            bb = im.getchannel('A').getbbox()
            im = im.crop(bb)
            c = Image.new('RGBA', (max(im.width, round(im.height * out[0] / out[1])), max(im.height, round(im.width * out[1] / out[0]))), (0, 0, 0, 0))
            c.paste(im, ((c.width - im.width) // 2, c.height - im.height))
            im = c
        else:
            im = M.trim(im)
        q = im.convert('RGB').quantize(colors=96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
        q.putalpha(im.getchannel('A'))
        M.fit(q, out).save(os.path.join(DST, f'aurora_{name}.png'), optimize=True)
        print('aurora_' + name)


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'install'
    if cmd == 'gen':
        with ThreadPoolExecutor(4) as ex:
            for r in ex.map(gen_one, sys.argv[2:] or list(SPECS)):
                print(r)
    else:
        install()

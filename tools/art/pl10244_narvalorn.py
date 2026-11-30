"""v10.24.4 : « La Nuit du Grand Gel » — key.png / banner.png / tile_boss.png redessinés pour montrer le VRAI Narvalorn.

  python3 -I tools/art/pl10244_narvalorn.py gen [nom@graine…]   fonds PixelLab sans personnage → tools/art/pixellab10244/cand/<nom>@<graine>.png
  python3 -I tools/art/pl10244_narvalorn.py style [graine…]      essais /generate-with-style-v2 (scène complète, sprite du boss en style)
  python3 -I tools/art/pl10244_narvalorn.py install              compose et installe → assets/ui/art1024/2027-01/
  python3 -I tools/art/pl10244_narvalorn.py preview              avant/après → tools/art/preview_narvalorn10244.png

Méthode retenue : fond /create-image-pixflux SANS boss ni héros, puis collage des vrais sprites
(frost_colossus_idle image 0, ally_bram, ally_hivria) agrandis au plus proche voisin — fidélité garantie au sprite de combat.
Clé : PIXELLAB_API_KEY, jamais affichée ni écrite.
"""
import os, sys, shutil
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pl1024_menus as M  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
RAW = os.path.join(HERE, 'pixellab10244')
CAND = os.path.join(RAW, 'cand')
DST = os.path.join(ROOT, 'assets', 'ui', 'art1024', '2027-01')
BOSS = os.path.join(ROOT, 'assets', 'world-boss', 'frost_colossus', 'frost_colossus_idle.png')
SPR = os.path.join(ROOT, 'assets', 'sprites')

NOCHAR = ', no creatures, no characters, no people, no animals, empty scene'
SPECS = {
    'bg_key': ('night polar sea seen from the shore: dark blue night sky with pale green and cyan aurora borealis, stars, distant icebergs and frozen cliffs '
               'on the horizon, calm dark sea with broken floating pack ice in the middle, snowy ice shore in the foreground on the left and right, snowflakes falling'
               + NOCHAR + M.SCENE, (384, 104)),
    'bg_tile': ('night polar sea: dark blue sky with pale green aurora borealis, distant icebergs, dark water with cracked pack ice, snowflakes'
                + NOCHAR + M.TILE.replace(', one clear subject in the center', ''), (160, 80)),
}
# Description du sprite pour les essais « style » (comparaison seulement)
BOSS_DESC = ('a colossal smooth white and pale blue whale with a rounded head, small black eye and orange eye, light blue striped throat pleats, '
             'a very long straight pale cyan ice narwhal horn pointing up-left, a block of blue glacier ice on its back carrying a snowy village '
             'of brown wooden houses with red-brown roofs, the whale arches out of cyan ice splashes')


def gen_one(arg):
    from pl939_api import call, images_of, wait
    name, _, s = arg.partition('@')
    p, g = SPECS[name]
    seed = int(s)
    body = {'description': p + ', ' + M.STYLE, 'image_size': {'width': g[0], 'height': g[1]}, 'no_background': False, 'seed': seed,
            'outline': 'single color black outline', 'shading': 'medium shading', 'detail': 'highly detailed'}
    try:
        im = images_of(wait(call('POST', '/create-image-pixflux', body)))[0]
    except Exception as e:  # noqa: BLE001
        return f'{arg} ERREUR {str(e)[:200]}'
    os.makedirs(CAND, exist_ok=True)
    im.save(os.path.join(CAND, f'{name}@{seed}.png'))
    return f'{arg} ok'


def style_one(seed):
    from pl939_api import with_style
    desc = (f'wide night scene: {BOSS_DESC}, bursting from cracked pack ice under green aurora; on the left a small old nordic warrior with a white beard, '
            'white fur cape and blue ice hammer; on the right a small sorceress with long white hair, ice crystal crown, dark blue robe and ice staff')
    try:
        ims = with_style(desc, [boss_frame().crop((0, 0, 256, 256))], seed=int(seed), style_description=BOSS_DESC)
    except Exception as e:  # noqa: BLE001
        return f'style@{seed} ERREUR {str(e)[:200]}'
    os.makedirs(CAND, exist_ok=True)
    for i, im in enumerate(ims):
        im.save(os.path.join(CAND, f'style@{seed}_{i}.png'))
    return f'style@{seed} ok ({len(ims)})'


def boss_frame():
    im = Image.open(BOSS).convert('RGBA')
    return im.crop((0, 0, im.height, im.height))


def sprite(name):
    im = Image.open(os.path.join(SPR, name + '.png')).convert('RGBA')
    return im.crop(im.getbbox())


def up(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def shrink(im, h):
    # réduction : moyenne par blocs puis alpha net (pas de franges)
    w = round(im.width * h / im.height)
    s = im.resize((w, h), Image.BOX)
    a = s.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    s.putalpha(a)
    return s


def bg(name, size):
    im = Image.open(os.path.join(RAW, f'{name}.png')).convert('RGBA')
    im = M.trim(im)
    q = im.convert('RGB').quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    return M.fit(q, size)


def shadow(canvas, x, y, w):
    sh = Image.new('RGBA', (w, max(4, w // 6)), (0, 0, 0, 0))
    from PIL import ImageDraw
    ImageDraw.Draw(sh).ellipse((0, 0, sh.width - 1, sh.height - 1), fill=(8, 16, 40, 110))
    canvas.alpha_composite(sh, (x, y - sh.height // 2))


def compose_key():
    W, H = 1100, 300
    c = bg('bg_key', (W, H))
    b = boss_frame().crop(boss_frame().getbbox())  # ~237×231
    k = 1
    bx, by = (W - b.width) // 2 + 30, H - b.height - 6
    c.alpha_composite(up(b, k), (bx, by))
    bram, hiv = up(sprite('ally_bram'), 2), up(sprite('ally_hivria'), 2)
    gy = H - 14
    shadow(c, 250, gy, bram.width); c.alpha_composite(bram, (250, gy - bram.height))
    shadow(c, 760, gy, hiv.width); c.alpha_composite(hiv, (760, gy - hiv.height))
    return c


def compose_tile():
    W, H = 320, 160
    c = bg('bg_tile', (W, H))
    b = boss_frame(); b = b.crop(b.getbbox())
    s = shrink(b, 150)
    c.alpha_composite(s, ((W - s.width) // 2, H - s.height - 4))
    return c


def install():
    os.makedirs(RAW, exist_ok=True)
    for f in ('key.png', 'banner.png', 'tile_boss.png'):
        old = os.path.join(RAW, 'old_' + f)
        if not os.path.exists(old):
            shutil.copy(os.path.join(DST, f), old)
    key = compose_key()
    key.save(os.path.join(DST, 'key.png'), optimize=True)
    M.fit(key, (960, 240)).save(os.path.join(DST, 'banner.png'), optimize=True)
    compose_tile().save(os.path.join(DST, 'tile_boss.png'), optimize=True)
    print('key/banner/tile_boss → assets/ui/art1024/2027-01')


def preview():
    rows = []
    for f, sc in (('key.png', 1), ('banner.png', 1), ('tile_boss.png', 2)):
        a = Image.open(os.path.join(RAW, 'old_' + f)).convert('RGBA')
        b = Image.open(os.path.join(DST, f)).convert('RGBA')
        a, b = up(a, sc), up(b, sc)
        rows.append((a, b))
    W = max(a.width for a, _ in rows) + 16
    H = sum(a.height + b.height + 24 for a, b in rows) + 8
    sheet = Image.new('RGBA', (W, H), (24, 28, 44, 255))
    y = 8
    for a, b in rows:
        sheet.paste(a, (8, y)); y += a.height + 8
        sheet.paste(b, (8, y)); y += b.height + 16
    sheet.save(os.path.join(HERE, 'preview_narvalorn10244.png'))


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'install'
    if cmd == 'gen':
        with ThreadPoolExecutor(4) as ex:
            for r in ex.map(gen_one, sys.argv[2:]):
                print(r, flush=True)
    elif cmd == 'style':
        with ThreadPoolExecutor(4) as ex:
            for r in ex.map(style_one, sys.argv[2:] or ['10244', '10245']):
                print(r, flush=True)
    elif cmd == 'install':
        install()
    elif cmd == 'preview':
        preview()

"""v10.27.0 (partie E) : la bannière et la tuile World Boss de « La Nuit du Grand Gel » ne montrent plus la même image.

  python3 -I tools/art/pl1027_grandgel.py gen [nom@graine…]   fonds PixelLab → tools/art/pixellab1027/cand/<nom>@<graine>.png
  python3 -I tools/art/pl1027_grandgel.py cands               planche des candidats → tools/art/preview_1027_cands.png
  python3 -I tools/art/pl1027_grandgel.py install             compose et installe key.png, banner.png, tile_boss.png
  python3 -I tools/art/pl1027_grandgel.py preview             avant / après → tools/art/preview_1027_grandgel.png

Bannière (key.png 1100×300, banner.png 960×240) : paysage du Grand Gel (aurores, banquise, village), SANS Narvalorn ni
héros ; le jeu pose les vrais portraits de Bram (gauche) et Hivria (droite) par-dessus.
Tuile World Boss (tile_boss.png 320×160) : Narvalorn en gros plan qui attaque = la VRAIE image de combat
(frost_colossus_attack, image 5 : queue levée, avant de l'abattre), agrandie au plus proche voisin sur un fond
PixelLab de mer déchaînée, avec traits de vitesse et gerbes d'écume dessinés en pixels.
Clé : PIXELLAB_API_KEY, jamais affichée ni écrite."""
import os, random, shutil, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import pl1024_menus as M  # noqa: E402

RAW = os.path.join(HERE, 'pixellab1027'); CAND = os.path.join(RAW, 'cand')
DST = os.path.join(ROOT, 'assets', 'ui', 'art1024', '2027-01')
FC = os.path.join(ROOT, 'assets', 'world-boss', 'frost_colossus')
NOCHAR = ', no creatures, no whale, no characters, no people, no animals'
SPECS = {
    'bg_key': ('frozen polar night landscape panorama: bright green and violet aurora borealis waving across a starry dark blue sky, '
               'snowy mountains on the far horizon, in the exact horizontal center of the image a small cozy nordic village of wooden houses with snowy roofs, '
               'warm glowing yellow windows and chimney smoke on a snowy shore, a frozen sea of white pack ice and ice floes with blue cracks '
               'in the foreground, the left and right quarters are only flat open pack ice and sky with no buildings, snowflakes' + NOCHAR + M.SCENE, (384, 104)),
    'bg_tile': ('stormy arctic sea at night close-up: huge dark blue crashing waves, white foam and spray flying, shattered pack ice blocks '
                'and ice shards in the air, green aurora in the dark sky, dramatic motion' + NOCHAR + ', full frame edge to edge, no black bars', (160, 80)),
}
ATTACK_FRAME = 5  # frost_colossus_attack : la queue est levée au plus haut


def gen_one(arg):
    from pl939_api import call, images_of, wait
    name, _, s = arg.partition('@')
    p, g = SPECS[name]
    body = {'description': p + ', ' + M.STYLE, 'image_size': {'width': g[0], 'height': g[1]}, 'no_background': False, 'seed': int(s),
            'outline': 'single color black outline', 'shading': 'medium shading', 'detail': 'highly detailed'}
    try:
        im = images_of(wait(call('POST', '/create-image-pixflux', body)))[0]
    except Exception as e:  # noqa: BLE001
        return f'{arg} ERREUR {str(e)[:200]}'
    os.makedirs(CAND, exist_ok=True); im.save(os.path.join(CAND, f'{name}@{s}.png')); return f'{arg} ok'


def pick(name):
    return open(os.path.join(RAW, f'pick_{name}.txt')).read().strip()


def bg(name, size):
    im = Image.open(os.path.join(CAND, f'{name}@{pick(name)}.png')).convert('RGBA')
    im = M.trim(im)
    q = im.convert('RGB').quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    return M.fit(q, size)


def frame(sheet, i):
    im = Image.open(os.path.join(FC, f'frost_colossus_{sheet}.png')).convert('RGBA')
    return im.crop((i * im.height, 0, (i + 1) * im.height, im.height))


def compose_key():
    return bg('bg_key', (1100, 300))


def compose_tile(seed=1027):
    W, H = 320, 160
    c = bg('bg_tile', (W, H))
    rnd = random.Random(seed)
    d = ImageDraw.Draw(c)
    # traits de vitesse (le boss fonce vers la gauche, vers l'équipe)
    for _ in range(16):
        y = rnd.randrange(30, H - 40); x = rnd.randrange(250, W - 20); ln = rnd.randrange(18, 46)
        d.line((x, y, x + ln, y), fill=(220, 244, 255, 150), width=1)
    b = frame('attack', ATTACK_FRAME)  # planche 256 px, tête vers (60, 108)
    k = 0.75  # les tuiles sont affichées en « cover » (PC : bande centrale y≈31..129, texte en bas) : tête vers y≈70
    s = b.resize((round(b.width * k), round(b.height * k)), Image.BOX)
    s.putalpha(s.getchannel('A').point(lambda v: 255 if v >= 128 else 0))
    bx, by = 70, -11
    c.alpha_composite(s, (bx, by))
    # gerbe d'impact devant (pixels francs) : écume blanche et éclats de glace bleu clair à gauche de la tête
    for _ in range(70):
        x = rnd.randrange(bx + 10, bx + 150); y = rnd.randrange(H - 30, H - 2)
        s = rnd.choice((1, 2, 2, 3)); col = rnd.choice(((255, 255, 255, 255), (214, 240, 255, 255), (126, 200, 255, 255)))
        d.rectangle((x, y, x + s - 1, y + s - 1), fill=col)
    return c


def install():
    os.makedirs(RAW, exist_ok=True)
    for f in ('key.png', 'banner.png', 'tile_boss.png'):
        old = os.path.join(RAW, 'old_' + f)
        if not os.path.exists(old): shutil.copy(os.path.join(DST, f), old)
    key = compose_key()
    key.save(os.path.join(DST, 'key.png'), optimize=True)
    M.fit(key, (960, 240)).save(os.path.join(DST, 'banner.png'), optimize=True)
    compose_tile().save(os.path.join(DST, 'tile_boss.png'), optimize=True)
    print('key/banner/tile_boss → assets/ui/art1024/2027-01')


def sheet(paths, out, scale=1, cols=2):
    ims = [Image.open(p).convert('RGBA') for p in paths]
    ims = [i.resize((i.width * scale, i.height * scale), Image.NEAREST) for i in ims]
    w = max(i.width for i in ims); h = max(i.height for i in ims)
    rows = (len(ims) + cols - 1) // cols
    s = Image.new('RGB', (cols * (w + 8) + 8, rows * (h + 22) + 8), (24, 28, 44)); d = ImageDraw.Draw(s)
    for n, (p, i) in enumerate(zip(paths, ims)):
        x = 8 + (n % cols) * (w + 8); y = 8 + (n // cols) * (h + 22)
        d.text((x, y), os.path.basename(p), fill=(240, 240, 240)); s.paste(i.convert('RGB'), (x, y + 14))
    s.save(out)


def preview():
    rows = []
    for f, sc in (('key.png', 1), ('banner.png', 1), ('tile_boss.png', 3)):
        a = Image.open(os.path.join(RAW, 'old_' + f)).convert('RGBA'); b = Image.open(os.path.join(DST, f)).convert('RGBA')
        rows.append((f, a.resize((a.width * sc, a.height * sc), Image.NEAREST), b.resize((b.width * sc, b.height * sc), Image.NEAREST)))
    W = max(a.width for _, a, _ in rows) * 2 + 24
    H = sum(a.height + 30 for _, a, _ in rows) + 8
    s = Image.new('RGB', (W, H), (24, 28, 44)); d = ImageDraw.Draw(s); y = 8
    for f, a, b in rows:
        d.text((8, y), f + ' avant', fill=(255, 140, 140)); d.text((16 + a.width, y), f + ' apres', fill=(140, 255, 140))
        s.paste(a.convert('RGB'), (8, y + 14)); s.paste(b.convert('RGB'), (16 + a.width, y + 14)); y += a.height + 30
    s.save(os.path.join(HERE, 'preview_1027_grandgel.png'))


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'install'
    if cmd == 'gen':
        with ThreadPoolExecutor(4) as ex:
            for r in ex.map(gen_one, sys.argv[2:]): print(r, flush=True)
    elif cmd == 'cands':
        fs = sorted(os.listdir(CAND))
        sheet([os.path.join(CAND, f) for f in fs if f.startswith('bg_key')], os.path.join(HERE, 'preview_1027_cands_key.png'), 2)
        sheet([os.path.join(CAND, f) for f in fs if f.startswith('bg_tile')], os.path.join(HERE, 'preview_1027_cands_tile.png'), 3)
    elif cmd == 'install': install()
    elif cmd == 'preview': preview()

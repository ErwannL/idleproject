"""v10.24.0 (lot 3) : pose dans le jeu des dessins PixelLab de Bram et Hivria (tools/art/pl1024_heroes.py).
Pillow ne sert ici qu'à recadrer, agrandir au plus proche voisin et poser dans un canevas les sorties PixelLab.
  - vue de combat → tools/art/pixellab/ally_<id>.png (colonne 1, comme pl939_apply.py) → src/render/art.js (repos + pas)
    et vue de référence des animations (pixellab/anim_allies/_ref) ; ensuite tools/art/pixellab_allies.py
  - portrait → assets/hd/px/ally_<id>.webp (×3) + thumb ; éveil → assets/hd/px/awake/ally_<id>.webp (645×855)
  - Hivria : bannière d'invocation assets/hd/px/banner/ally_hivria.webp, révélation assets/hd/px/reveal/ally_hivria.webp"""
import json, os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pixellab as pl
from pl939_import import entries, patch
from pl1024_heroes import AA, GAIT, HEIGHT, PICKS, PX, RAW, HERE

ROOT = os.path.dirname(os.path.dirname(HERE))
PICK = {'bram': {'awake': 0}, 'hivria': {'awake': 3, 'banner': 0, 'reveal': 0},
        'orin': {'awake': 1}, 'nyx': {'awake': 5},  # v10.24.1 : Orin et Nyx (avril)
        'kael': {'awake': 0}, 'seraphine': {'awake': 1, 'banner': 1, 'reveal': 0},  # v10.24.1 février
        'moussette': {'awake': 4}, 'lysandre': {'awake': 3, 'banner': 1, 'reveal': 0}}  # v10.24.1 mars
# v10.24.1 : bannière et révélation refaites AVEC référence (pl1024_heroes.gen_wide_ref) : fichier brut retenu.
WIDE_PICK = {'hivria': {'banner': 'bannerref_B_v1', 'reveal': 'revealref_A_v0'},
             'nyx': {'banner': 'bannerref_A_v1', 'reveal': 'revealref_B_v1'}}


def raw(cid, mode):
    n = PICKS.get(cid, {}).get(mode, PICK.get(cid, {}).get(mode, 0))
    im = Image.open(os.path.join(RAW, cid, f'{mode}_v{n}.png')).convert('RGBA')
    return im


def crop(im):
    return im.crop(im.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox())


def sprite(cid):
    key = f'ally_{cid}'
    v = raw(cid, 'sprite')
    sheet = Image.new('RGBA', (512, 64)); sheet.paste(v, (64, 0)); sheet.save(os.path.join(HERE, 'pixellab', f'{key}.png'))
    pl.TARGET[key] = HEIGHT[key]; pl.GAIT[key] = GAIT[key]
    stepping = GAIT[key] == 'walk'
    base = pl._frame(key)
    extra = {'scale': round(HEIGHT[key] / base.height, 4), 'gait': GAIT[key]}
    out = {key: (pl._shear(base, 0), dict(extra))}
    if stepping:
        out[key + '_w1'] = (pl._step(base, True, 1), dict(extra))
        out[key + '_w2'] = (pl._step(base, False, 1), dict(extra))
    patch(entries(out, crop=False))
    box = v.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()
    os.makedirs(os.path.join(AA, '_ref'), exist_ok=True)
    v.save(os.path.join(AA, '_ref', f'{key}.png'))
    json.dump({'ox': box[0] - pl.MARGIN, 'oy': box[1], 'scale': extra['scale']}, open(os.path.join(AA, '_ref', f'{key}.json'), 'w'))


def fit(im, W, H, pad=10):
    """Agrandi au plus proche (facteur entier), pieds en bas, centré, dans un canevas W×H."""
    im = crop(im); k = max(1, min((W - 2 * pad) // im.width, (H - 2 * pad) // im.height))
    big = im.resize((im.width * k, im.height * k), Image.NEAREST)
    c = Image.new('RGBA', (W, H)); c.alpha_composite(big, ((W - big.width) // 2, H - big.height - pad)); return c


def hd(cid):
    p = crop(raw(cid, 'hd'))
    p.save(os.path.join(PX, 'thumb', f'ally_{cid}.webp'), lossless=True)
    big = p.resize((p.width * 3, p.height * 3), Image.NEAREST)
    c = Image.new('RGBA', (big.width + 30, big.height + 30)); c.alpha_composite(big, (15, 15))
    c.save(os.path.join(PX, f'ally_{cid}.webp'), lossless=True)
    fit(raw(cid, 'awake'), 645, 855).save(os.path.join(PX, 'awake', f'ally_{cid}.webp'), lossless=True)


def wide(cid):
    for kind in ('banner', 'reveal'):
        f = WIDE_PICK.get(cid, {}).get(kind)
        im = Image.open(os.path.join(RAW, cid, f + '.png')).convert('RGBA') if f else raw(cid, kind)
        os.makedirs(os.path.join(PX, kind), exist_ok=True)
        im.resize((im.width * 3, im.height * 3), Image.NEAREST).save(os.path.join(PX, kind, f'ally_{cid}.webp'), lossless=True)


def strips(cid):
    """v10.24.1 : planches assets/sprites/ally_<id>_<anim>.png (images PixelLab de anim_allies côte à côte, 64 px),
    comme celles de Bram et Hivria."""
    key = f'ally_{cid}'
    for a in ('idle', 'walk', 'attack', 'cast'):
        d = os.path.join(AA, f'{key}_{a}'); n = len([f for f in os.listdir(d) if f.endswith('.png')])
        sheet = Image.new('RGBA', (64 * n, 64))
        for i in range(n): sheet.alpha_composite(Image.open(os.path.join(d, f'f{i}.png')).convert('RGBA'), (64 * i, 0))
        sheet.save(os.path.join(ROOT, 'assets', 'sprites', f'{key}_{a}.png'))


def main(ids):
    for cid in ids:
        sprite(cid); hd(cid); strips(cid)
        if cid in ('hivria', 'nyx', 'seraphine', 'lysandre'): wide(cid)
        print(cid, 'posé')

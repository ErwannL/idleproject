"""v10.39 : VRAIS sprites de combat d'Ysolde (ally_aurora_blade) et de Nouki (ally_snow_hunter), à la place des copies
recolorées de la Lame rose et de l'Archère elfe (render/recolor-units.js). Même chaîne que les compagnons v9.4 (pl939_*) :
vue 64×64 de trois-quarts face à droite (style des vues PixelLab des alliés), puis animations animate-pixminimax
(marche, attaque, repos, compétence, ultime, coup reçu, victoire : tout ce qu'ont la Lame rose et l'Archère elfe).

  python3 -I tools/art/pixellab1039/sprites/pl1039_sprites.py gen [id…]      propositions de vue → <id>/view_<méthode>_<graine>_<n>.png
        S : /generate-with-style-v2, style = vues de la Lame rose, de l'Archère elfe, de l'Archange et de la Reine démone
        R : /generate-image-v2 64×64, référence = illustration HD (assets/hd/px/thumb), style = vue de la classe
  python3 -I tools/art/pixellab1039/sprites/pl1039_sprites.py sheet [id…]    planche des propositions → <id>/cands.png
  python3 -I tools/art/pixellab1039/sprites/pl1039_sprites.py anims <id> [anim,…] [graine]   → <id>/anim_<a>/fN.png
  python3 -I tools/art/pixellab1039/sprites/pl1039_sprites.py install [id…]  pose la vue (pick.json) et ses animations :
        tools/art/pixellab/ally_<id>.png (colonne 1), src/render/art.js (repos + pas, pl939_import.patch),
        pixellab/anim_allies/_ref + ally_<id>_<anim>/ ; assets/sprites/ally_<id>.png, _w1, _w2 et planches d'animation
  python3 -I tools/art/pixellab1039/sprites/pl1039_sprites.py js             ajoute leurs images à art-anim-allies(-extra).js
  python3 -I tools/art/pixellab1039/sprites/pl1039_sprites.py preview        planche avant/après → preview.png
Clé : PIXELLAB_API_KEY, jamais affichée ni écrite. Pillow : recadrer, poser, réduire/agrandir au plus proche seulement.
"""
import json, os, shutil, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(os.path.dirname(HERE))
ROOT = os.path.dirname(os.path.dirname(ART))
sys.path.insert(0, ART)
from pl939_api import b64, call, images_of, to_img, wait  # noqa: E402

PL = os.path.join(ART, 'pixellab')
AA = os.path.join(PL, 'anim_allies')
SPR = os.path.join(ROOT, 'assets', 'sprites')
PX = os.path.join(ROOT, 'assets', 'hd', 'px')
IDS = ['aurora_blade', 'snow_hunter']
CLASS_REF = {'aurora_blade': 'ally_rose_blade', 'snow_hunter': 'ally_elf_archer'}
HEIGHT = 48  # hauteur à l'écran des compagnons v9.4 (pl939_apply.DEFAULT_H), comme la Lame rose et l'Archère elfe
# Préambule des vues v9.4 (pl939_chars.P) : même gabarit (4 têtes), même contour, même lumière.
P = ('pixel art fantasy RPG character, full body, about 4 heads tall, detailed armor and clothing, 1px dark outline, soft light '
     'from top-left, three-quarter view facing right, transparent background, same style as reference, ')
DESC = {
    'aurora_blade': 'young woman swordswoman assassin, long straight silver white hair, teal green eyes, polished silver plate chest armor '
                    'and silver pauldrons, emerald aurora green cape and short green skirt, silver armored boots, holding a long '
                    'glowing translucent mint green energy sword pointing down',
    'snow_hunter': 'young woman snow hunter archer, short light blue hair, big white fur hood with thick fur trim, glacier blue tunic '
                   'with white fur trim, brown leather belt, boots and quiver, holding a wooden bow with an icy blue string',
}
# Gestes : mêmes descriptions que la Lame rose et l'Archère elfe (pl939_anims, pl971_anims), adaptées à l'arme.
ANIM = {
    'aurora_blade': {
        'walk': ('walking forward, natural walk cycle', 8),
        'attack': ('a quick deep lunge forward with a fast energy sword thrust, sword arm fully extended forward, then stepping back', 8),  # graine 7 : geste trop faible, refait
        'idle': ('standing idle in place, calm breathing, cape and hair moving slightly, weapon held, feet planted', 8),
        'cast': ('raising the glowing green energy sword high, aurora light swirling around her, casting a powerful spell', 12),
        'ultimate': ('performing a big dramatic special attack with a wide sweeping motion of the energy sword, cape and hair flowing', 12),
        'hurt': ('getting hit, flinching backward briefly then recovering, feet planted', 4),
        'victory': ('victory pose, raising the glowing energy sword high above her head in triumph, feet planted', 8),
    },
    'snow_hunter': {
        'walk': ('walking forward, natural walk cycle', 8),
        'attack': ('drawing the bow and shooting an arrow forward', 8),
        'idle': ('standing idle in place, calm breathing, fur hood and hair moving slightly, bow held, feet planted', 8),
        'cast': ('aiming the bow high into the sky and releasing a volley of icy arrows upward', 12),
        'ultimate': ('kneeling, drawing the bow fully and releasing a powerful charged ice arrow, recoil', 12),
        'hurt': ('getting hit, flinching backward briefly then recovering, feet planted', 4),
        'victory': ('victory pose, raising the bow in triumph, feet planted', 8),
    },
}
EXTRA = ('idle', 'cast', 'ultimate', 'hurt', 'victory')
PICK_FILE = os.path.join(HERE, 'pick.json')
PICK = json.load(open(PICK_FILE)) if os.path.exists(PICK_FILE) else {}


def view_of(key):
    """Vue de combat d'un allié (colonne 1 de sa planche PixelLab, 64×64)."""
    return Image.open(os.path.join(PL, f'{key}.png')).convert('RGBA').crop((64, 0, 128, 64))


def thumb(cid, h):
    im = Image.open(os.path.join(PX, 'thumb', f'ally_{cid}.webp')).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox())
    return im.resize((max(1, round(im.width * h / im.height)), h), Image.NEAREST)


def gen(cid, seeds=(11, 23)):
    d = os.path.join(HERE, cid); os.makedirs(d, exist_ok=True)
    styles = [view_of(n) for n in (CLASS_REF[cid], 'ally_rose_blade' if cid != 'aurora_blade' else 'ally_elf_archer', 'ally_archangel', 'ally_demon_queen')]
    ref = thumb(cid, 128); sty = view_of(CLASS_REF[cid]); out = []
    for sd in seeds:
        body = {'description': P + DESC[cid], 'seed': sd, 'no_background': True,
                'style_images': [{'image': b64(i), 'width': i.width, 'height': i.height} for i in styles],
                'style_description': 'slender proportions, about 4 heads tall, not chibi'}
        try:
            for n, im in enumerate(images_of(wait(call('POST', '/generate-with-style-v2', body)))):
                im.save(os.path.join(d, f'view_S_{sd}_{n}.png'))
            out.append(f'S{sd} ok')
        except Exception as e:  # noqa: BLE001
            out.append(f'S{sd} ERR {str(e)[:200]}')
        body = {'description': P + DESC[cid], 'image_size': {'width': 64, 'height': 64}, 'no_background': True, 'seed': sd,
                'style_image': {'image': b64(sty), 'size': {'width': 64, 'height': 64}},
                'reference_images': [{'image': b64(ref), 'size': {'width': ref.width, 'height': ref.height},
                                      'usage_description': 'this exact character: same face, hair, headgear, costume, weapon and colors'}]}
        try:
            for n, im in enumerate(images_of(wait(call('POST', '/generate-image-v2', body)))):
                im.save(os.path.join(d, f'view_R_{sd}_{n}.png'))
            out.append(f'R{sd} ok')
        except Exception as e:  # noqa: BLE001
            out.append(f'R{sd} ERR {str(e)[:200]}')
    return f'{cid}: ' + ', '.join(out)


def sheet(cid, k=3):
    d = os.path.join(HERE, cid)
    files = sorted(f for f in os.listdir(d) if f.startswith('view_') and f.endswith('.png'))
    refs = [('Lame rose', view_of('ally_rose_blade')), ('Archere elfe', view_of('ally_elf_archer')), ('HD', thumb(cid, 64))]
    items = refs + [(f[5:-4], Image.open(os.path.join(d, f)).convert('RGBA')) for f in files]
    cw, ch, cols = 64 * k + 10, 64 * k + 24, 8
    rows = (len(items) + cols - 1) // cols
    out = Image.new('RGBA', (cols * cw, rows * ch), (60, 64, 80, 255)); dr = ImageDraw.Draw(out)
    for i, (name, im) in enumerate(items):
        x, y = (i % cols) * cw, (i // cols) * ch
        if im.height != 64: im = im.resize((im.width * 64 // im.height, 64), Image.NEAREST)
        out.alpha_composite(im.resize((im.width * k, im.height * k), Image.NEAREST), (x + 5, y + 20))
        dr.text((x + 5, y + 4), name, fill=(255, 255, 255, 255))
    out.save(os.path.join(d, 'cands.png')); print(os.path.join(d, 'cands.png'), len(items))


def picked_view(cid):
    v = Image.open(os.path.join(HERE, cid, PICK[cid]['view'])).convert('RGBA')
    if v.size != (64, 64):
        raise SystemExit(f'{cid} : vue {v.size}, 64×64 attendu')
    a = v.getchannel('A').point(lambda x: 255 if x >= 128 else 0); v.putalpha(a)
    return v


def anim(cid, v, name, seed):
    desc, frames = ANIM[cid][name]
    out = os.path.join(HERE, cid, f'anim_{name}' + (f'_s{seed}' if seed != 7 else ''))
    body = {'first_frame': b64(v), 'last_frame': b64(v), 'frame_count': frames, 'seed': seed, 'no_background': True,
            'description': desc, 'direction': 'east', 'view': 'side'}
    r = wait(call('POST', '/animate-pixminimax', body))
    shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
    for i, im in enumerate(r['images']): to_img(im).resize(v.size, Image.NEAREST).save(os.path.join(out, f'f{i}.png'))
    return f'{cid} {name} s{seed} {len(r["images"])} images'


def run_anims(cid, names, seed=7):
    v = picked_view(cid)
    def one(n):
        try: return anim(cid, v, n, seed)
        except Exception as e: return f'{cid} {n} ERR {str(e)[:200]}'  # noqa: BLE001,E701
    with ThreadPoolExecutor(4) as ex: return list(ex.map(one, names))


def install(cid):
    import pixellab as pl
    from pl939_import import entries, patch
    key = f'ally_{cid}'; v = picked_view(cid)
    sheet_ = Image.new('RGBA', (512, 64)); sheet_.paste(v, (64, 0)); sheet_.save(os.path.join(PL, f'{key}.png'))
    pl.TARGET[key] = HEIGHT; pl.GAIT[key] = 'walk'
    base = pl._frame(key)
    extra = {'scale': round(HEIGHT / base.height, 4), 'gait': 'walk'}
    imgs = {key: pl._shear(base, 0), key + '_w1': pl._step(base, True, 1), key + '_w2': pl._step(base, False, 1)}
    patch(entries({k: (im, dict(extra)) for k, im in imgs.items()}, crop=False))
    for k, im in imgs.items(): im.save(os.path.join(SPR, f'{k}.png'))
    box = v.getchannel('A').getbbox()
    v.save(os.path.join(AA, '_ref', f'{key}.png'))
    json.dump({'ox': box[0] - pl.MARGIN, 'oy': box[1], 'scale': extra['scale']}, open(os.path.join(AA, '_ref', f'{key}.json'), 'w'))
    for a in ANIM[cid]:
        src = os.path.join(HERE, cid, PICK[cid].get(a, f'anim_{a}')); out = os.path.join(AA, f'{key}_{a}')
        shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
        fs = sorted((f for f in os.listdir(src) if f.endswith('.png')), key=lambda f: int(f[1:-4]))
        for i, f in enumerate(fs): Image.open(os.path.join(src, f)).convert('RGBA').save(os.path.join(out, f'f{i}.png'))
        strip = Image.new('RGBA', (64 * len(fs), 64))
        for i in range(len(fs)): strip.alpha_composite(Image.open(os.path.join(out, f'f{i}.png')), (64 * i, 0))
        strip.save(os.path.join(SPR, f'{key}_{a}.png'))
    return f'{key} posé ({base.width}×{base.height}, échelle {extra["scale"]})'


def js(keys=('ally_aurora_blade', 'ally_snow_hunter')):
    """Comme pl1026_bram_hivria.js : pixellab_allies.py limité à ces deux personnages. Leurs images, palettes et
    animations sont AJOUTÉES à art-anim-allies.js (marche, attaque) et art-anim-allies-extra.js (le reste) ; rien d'autre
    ne bouge dans ces fichiers."""
    import glob as G, tempfile
    import pixellab_allies as PA
    real = G.glob
    PA.glob.glob = lambda pat, *a, **k: [p for p in real(pat, *a, **k) if not pat.endswith('*_*') or os.path.basename(p).startswith(tuple(k_ + '_' for k_ in keys))]
    parts = PA.split(*PA.build()); PA.glob.glob = real
    for (s, i), fn in zip(parts, ('art-anim-allies.js', 'art-anim-allies-extra.js')):
        tmp = os.path.join(tempfile.mkdtemp(), fn); os.environ['OUT'] = tmp; PA.write(s, i)
        new = open(tmp, encoding='utf-8').read().split('\n'); dst = os.path.join(ROOT, 'src', 'render', fn)
        old = open(dst, encoding='utf-8').read().split('\n')
        mine = lambda ln: ln.startswith('  "') and ln[3:].split('"')[0].rstrip('0123456789').startswith(tuple(k_ + '_' for k_ in keys))  # noqa: E731
        add = [ln for ln in new if mine(ln)]
        kept = [ln for ln in old if not mine(ln)]
        at = next(n for n, ln in enumerate(kept) if ln == '};')
        out = kept[:at] + add + kept[at:]
        for pre in ('export const ALLY_ANIM_PALS = ', 'export const ALLY_ANIMS = '):
            n_ = next(n for n, ln in enumerate(out) if ln.startswith(pre)); o = json.loads(out[n_][len(pre):-1])
            nw = json.loads(next(ln for ln in new if ln.startswith(pre))[len(pre):-1])
            o = {k: v for k, v in o.items() if not (k in keys or k.startswith(tuple(k_ + '_' for k_ in keys)))}
            o.update(nw); out[n_] = pre + json.dumps(o, separators=(',', ':')) + ';'
        open(dst, 'w', encoding='utf-8').write('\n'.join(out))
        print(fn, len(add), 'images')


def preview():
    rows = []
    def row(label, ims, h=128):
        ims = [i.resize((i.width * h // i.height, h), Image.NEAREST) for i in ims]
        r = Image.new('RGBA', (sum(i.width + 6 for i in ims) + 170, h + 8), (52, 56, 70, 255))
        ImageDraw.Draw(r).text((6, h // 2), label, fill='white'); x = 170
        for i in ims: r.alpha_composite(i, (x, 4)); x += i.width + 6
        return r
    for cid in IDS:
        key = f'ally_{cid}'
        rows.append(row(f'{cid} HD / classe / vue', [thumb(cid, 128), view_of(CLASS_REF[cid]), view_of(key)], 192))
        for a in ANIM[cid]:
            d = os.path.join(AA, f'{key}_{a}')
            fs = sorted(os.listdir(d), key=lambda f: int(f[1:-4]))
            rows.append(row(f'{cid} {a}', [Image.open(os.path.join(d, f)).convert('RGBA') for f in fs], 96))
    W = max(r.width for r in rows); H = sum(r.height for r in rows)
    c = Image.new('RGBA', (W, H), (40, 42, 52, 255)); y = 0
    for r in rows: c.alpha_composite(r, (0, y)); y += r.height
    c.save(os.path.join(HERE, 'preview.png')); print(os.path.join(HERE, 'preview.png'), c.size)


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'gen'
    if mode == 'gen':
        with ThreadPoolExecutor(2) as ex: print(*ex.map(gen, sys.argv[2:] or IDS), sep='\n')
    elif mode == 'sheet':
        for c in sys.argv[2:] or IDS: sheet(c)
    elif mode == 'anims':
        names = sys.argv[3].split(',') if len(sys.argv) > 3 else list(ANIM[sys.argv[2]])
        print(*run_anims(sys.argv[2], names, int(sys.argv[4]) if len(sys.argv) > 4 else 7), sep='\n')
    elif mode == 'install':
        for c in sys.argv[2:] or IDS: print(install(c))
    elif mode == 'js':
        js()
    elif mode == 'preview':
        preview()

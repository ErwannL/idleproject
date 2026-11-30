"""v10.24.0 : les 4 World Boss du mois (PixelLab). Consignes : prompt v10.24.0 § 1, méthode des Géants (pl1015_giants.py).

  python3 -I tools/art/pl1024_event_bosses.py --preview gen [id[@graine]…]   pose de repos (3 graines par boss par défaut)
                                                 → tools/art/pixellab1024/<id>/rest_<graine>.png
  python3 -I tools/art/pl1024_event_bosses.py --preview pick <id> <graine>   retient un essai → pixellab1024/<id>/rest.png
  python3 -I tools/art/pl1024_event_bosses.py --preview sheet                planche de contrôle → tools/art/preview_event_bosses.png
  python3 -I tools/art/pl1024_event_bosses.py --anim rest3 <id> [graine…]    pose de colère (phase 33 %) par /edit-image-pixen
  python3 -I tools/art/pl1024_event_bosses.py --anim mirror <id>          pose tournée à droite → miroir (regard à gauche)
  python3 -I tools/art/pl1024_event_bosses.py --anim gen <id> <anim>:<graine>…   /animate-pixminimax → pixellab1024/<id>/_raw/<anim>_s<graine>/g*.png
  python3 -I tools/art/pl1024_event_bosses.py --anim contact <id> <anim>_s<graine>  planche numérotée (contrôle)
  python3 -I tools/art/pl1024_event_bosses.py --anim take <id> <anim> <anim>_s<graine> [i0,i1,…]  retient n images
  python3 -I tools/art/pl1024_event_bosses.py --install [id…]               planches → assets/world-boss/<id>/<id>_<anim>.png

Planche installée : UNE rangée de n images carrées de 256 px, base sur la ligne 250, regard à gauche.
Pas de dessin Pillow : seulement sélection, montage, décalage entier et redimensionnement au plus proche voisin.
Clé : PIXELLAB_API_KEY, jamais affichée ni écrite.
"""
import os
import shutil
import sys
import time
import urllib.error
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(os.path.dirname(HERE))
RAW = os.path.join(HERE, 'pixellab1024')
DST = os.path.join(ROOT, 'assets', 'world-boss')
FRAME = 256
FOOT = FRAME - 6

STYLE = ('16-bit fantasy pixel art colossal boss, gigantic monster, side view facing LEFT, transparent background, '
         'clean 1px dark outline, soft light from top-left, readable silhouette, no text')

# id : (échelle en jeu, sujet court pour l'animation, description de la pose de repos)
BOSSES = {
    'frost_colossus': (2.2, 'a colossal white and blue whale with a crystal narwhal horn and an iceberg with a frozen village on its back',
                       'colossal arctic whale bursting up out of broken pack ice, head and upper back visible, huge long spiral '
                       'narwhal horn made of glowing blue crystal pointing to the left, a jagged iceberg on its back with a tiny '
                       'frozen village of snowy wooden houses on it, pale blue-white skin with frost, small fierce eye, '
                       'water and ice shards splashing at the base'),
    'ash_king': (2.3, 'a giant manticore lion with a flaming mane, small burnt bat wings folded up on its back, and a segmented black obsidian scorpion tail arching over the wings ending in a large curved stinger',
                 'small giant manticore in the lower part of the image, wide framing with empty space above, standing on four lion '
                 'legs; two small burnt tattered black bat wings folded and pointing straight UP from the middle of its back; '
                 'behind them a segmented black obsidian scorpion tail made of thick shiny armored segments rises from the rump, '
                 'arches high ABOVE the wings and curves forward, ending in a big sharp hooked obsidian stinger hanging in front of '
                 'the wings above the head, stinger clearly separated from the wings, NOT a lion tail, no flame on the tail; almost '
                 'human face with glowing ember eyes, huge mane of orange flames, charcoal fur'),
    'sylvan_abomination': (2.4, 'a colossal praying mantis queen with bramble scythe arms, dead-leaf wings and amber eyes',
                           'colossal praying mantis queen standing upright, long green-brown body, raised front scythe arms '
                           'made of thorny brambles, wings made of dead autumn leaves folded on its back, large glowing amber '
                           'compound eyes on a triangular head, silk cocoons hanging under the abdomen, moss and thorns'),
    'void_archon': (2.6, 'a cosmic giant centipede whose shell segments are full of stars',
                    'cosmic giant centipede rearing up its head and front body, huge mandibles and glowing violet eyes, only the '
                    'head and three big armored body rings visible, each dark purple carapace ring is filled with stars and '
                    'nebulae like a night sky, many thin legs, the body curving down and out of frame to the right'),
}
ORDER = list(BOSSES)
SEEDS = {k: [1024 + i * 11 + d for d in (0, 3, 7)] for i, k in enumerate(ORDER)}

ANGRY = {
    'frost_colossus': 'enraged: the same whale breaking out of shattered ice, the crystal horn glowing bright cyan, cracks of blue light on its skin, the iceberg on its back broken and crumbling, fiercer',
    'ash_king': 'enraged: the same manticore with its mane blazing white-hot, burning cracks of lava on its body, the same segmented black obsidian scorpion tail curled high with its large curved stinger glowing yellow at the tip, the same burnt bat wings with glowing ember edges, fiercer',
    'sylvan_abomination': 'enraged: the same mantis queen, the cocons under the belly split open, glowing amber veins, thorns longer and sharper, scythes raised high, fiercer',
    'void_archon': 'enraged: the same cosmic centipede coiled tighter, its star rings blazing bright white and violet, eyes burning, mandibles open wide, fiercer',
}

# anim : (images de la planche, images demandées à l'API (multiple de 4), fin : True = repos, 'rest3', False, base)
ANIMS = {
    'idle': (8, 8, True, 'rest'), 'attack': (9, 12, True, 'rest'), 'hurt': (6, 8, True, 'rest'),
    'throw': (13, 16, True, 'rest'), 'beam': (13, 16, True, 'rest'), 'death': (13, 16, False, 'rest'),
    'transform': (13, 16, True, 'rest'),
    'idle3': (8, 8, True, 'rest3'), 'attack3': (9, 12, True, 'rest3'), 'hurt3': (6, 8, True, 'rest3'),
    'throw3': (13, 16, True, 'rest3'), 'beam3': (13, 16, True, 'rest3'),
}
NO_FX = '; only the creature moves, no projectile, no beam and no effect drawn outside its body'
DESC = {
    'frost_colossus': {
        'idle': 'idle loop: the whale breathes slowly, rising and sinking a little in the ice, the horn bobbing, the iceberg on its back swaying gently',
        'attack': 'tail slap: the whale rears its head up and back, then crashes forward and down to the left with a heavy blow, ice splashing, then settles',
        'hurt': 'hit from the left: the whale recoils backwards to the right, eye shut, head jerking up, then recovers',
        'throw': 'crystal horn charge: the whale pulls its head back (wind up), then thrusts the crystal horn far forward to the left in a fast lunge, then pulls back' + NO_FX,
        'beam': 'frozen blowhole: the whale lifts its head up high, its body swells, then it spouts upward with the blowhole while the head sweeps down, then settles' + NO_FX,
        'death': 'collapsing: the whale groans, its head drops and the whole body sinks heavily down into the broken ice, the horn falls, then still',
        'transform': 'the pack ice shatters: the whale thrashes and heaves up violently, cracks spread through the ice and the iceberg, horn glowing, then settles',
    },
    'ash_king': {
        'idle': 'idle loop: the manticore breathes heavily, the flaming mane flickers, burnt bat wings slowly flex, the segmented scorpion tail sways above with its curved stinger',
        'attack': 'ember claws: the manticore rears up then swipes its front claws down and forward to the left in a fast strike, then settles',
        'hurt': 'hit from the left: the manticore flinches backwards to the right, face grimacing, wings and scorpion tail jerking, then recovers',
        'throw': 'obsidian sting: the segmented scorpion tail arches far back over the body, then whips forward over the head to stab towards the left, then pulls back' + NO_FX,
        'beam': 'roar: the manticore lowers its head then opens its human-like mouth very wide and roars forward to the left, mane flaring, head sweeping down, then closes' + NO_FX,
        'death': 'collapsing: the legs buckle, the manticore falls heavily onto its side, wings fold limp, the scorpion tail drops, flames die out, then still',
        'transform': 'the mane ignites: the manticore rears up on its hind legs, wings spread wide, scorpion tail raised high, mane bursting into huge flames, then lands',
    },
    'sylvan_abomination': {
        'idle': 'idle loop: the mantis sways slowly from side to side, scythes twitching, antennae moving, leaf wings trembling',
        'attack': 'double bramble scythe: the mantis raises both scythe arms then slashes down and forward to the left twice quickly, then settles',
        'hurt': 'hit from the left: the mantis recoils backwards to the right, scythes pulled in, head tilting back, then recovers',
        'throw': 'swarm: the mantis spreads its leaf wings wide and buzzes them fast, leaning forward to the left, then folds them' + NO_FX,
        'beam': 'prayer: the mantis folds both scythes together in front of its face like praying, trembling and charging, then thrusts them forward to the left, then returns' + NO_FX,
        'death': 'collapsing: the mantis staggers, scythes droop, its legs fold and the body topples down to the ground, then still',
        'transform': 'the cocoons hatch: the mantis shudders and arches its body, the cocoons under the belly shake and split open, wings spread, then settles',
    },
    'void_archon': {
        'idle': 'idle loop: the centipede head sways slowly, mandibles clicking, the star rings pulsing and the many legs rippling in a wave',
        'attack': 'void bite: the centipede rears its head back then strikes forward and down to the left with mandibles snapping shut, then pulls back',
        'hurt': 'hit from the left: the centipede head recoils up and back to the right, legs flailing, then recovers',
        'throw': 'rings: the centipede body surges forward to the left in a wave, rings rolling along, head lowered, then returns' + NO_FX,
        'beam': 'star venom: the centipede rears its head high, opens its mandibles very wide, then spits forward to the left with the head sweeping down, then closes' + NO_FX,
        'death': 'collapsing: the centipede writhes, its head drops and the body slumps down to the ground, star rings fading, then still',
        'transform': 'coiling: the centipede coils its body tightly around itself into a shield, rings glowing brighter, then raises its head again',
    },
}
for _gid, d in DESC.items():  # phase 3 : mêmes mouvements, forme de colère
    for _a in ('idle', 'attack', 'hurt', 'throw', 'beam'):
        d[_a + '3'] = 'enraged, faster and more violent: ' + d[_a]


def retry(f):
    for essai in range(8):
        try:
            return f()
        except urllib.error.HTTPError as e:
            if e.code != 429 or essai == 7:
                raise RuntimeError(f'HTTP {e.code} {e.read()[:300]!r}')
            time.sleep(15 * (essai + 1))


def parse(arg):
    gid, _, seed = arg.partition('@')
    return gid, [int(seed)] if seed else SEEDS[gid]


def gen_rest(job):
    from pl939_api import call, images_of, wait
    gid, seed = job
    body = {'description': f'{STYLE}, {BOSSES[gid][2]}', 'image_size': {'width': FRAME, 'height': FRAME}, 'no_background': True,
            'seed': seed, 'outline': 'single color black outline', 'shading': 'detailed shading', 'detail': 'highly detailed'}
    try:
        im = retry(lambda: images_of(wait(call('POST', '/create-image-pixflux', body)))[0])
    except Exception as e:  # noqa: BLE001
        return f'{gid}@{seed} ERREUR {str(e)[:300]}'
    os.makedirs(os.path.join(RAW, gid), exist_ok=True)
    im.save(os.path.join(RAW, gid, f'rest_{seed}.png'))
    return f'{gid}@{seed} ok {im.size}'


def pick(gid, seed):
    shutil.copy(os.path.join(RAW, gid, f'rest_{seed}.png'), os.path.join(RAW, gid, 'rest.png'))
    print(gid, 'retenu', seed)


def _bottom(im):
    bb = im.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()
    return im.crop(bb) if bb else im


def preview_sheet():
    """Planche de contrôle : héros, un Titan, Aurorax, puis les 3 essais de chaque boss, À LEUR TAILLE DANS LE JEU
    (px de scène = px d'image × 1,15 × art.scale ; les planches de 256 px valent 2 px d'image pour 1 px d'une planche
    de 128 : × 0,5). Le tout × 2 pour la lisibilité, sol commun."""
    k = 2
    base = 1.15
    refs = [('héros ×1,4', Image.open(os.path.join(ROOT, 'assets/sprites/hero_idle.png')).convert('RGBA'), 1.4),
            ('Titan', Image.open(os.path.join(DST, 'titan_sun/colossus_idle.png')).convert('RGBA').crop((0, 0, 128, 128)), base * 1.2),
            ('Aurorax ×2,0', Image.open(os.path.join(DST, 'aurorax/aurorax_idle.png')).convert('RGBA').crop((0, 0, 128, 128)), base * 2.0)]
    rows = [refs]
    for gid in ORDER:
        row = []
        for s in SEEDS[gid]:
            p = os.path.join(RAW, gid, f'rest_{s}.png')
            if os.path.exists(p):
                row.append((f'{gid} @{s}', Image.open(p).convert('RGBA'), base * BOSSES[gid][0] * 128 / FRAME))
        rows.append(refs[:1] + row)
    scaled = [[(t, _bottom(im).resize((max(1, round(_bottom(im).width * f * k)), max(1, round(_bottom(im).height * f * k))), Image.NEAREST)) for t, im, f in r] for r in rows]
    W = max(sum(im.width + 24 for _, im in r) for r in scaled) + 24
    H = sum(max(im.height for _, im in r) + 40 for r in scaled) + 20
    sh = Image.new('RGBA', (W, H), (30, 34, 52, 255))
    dr = ImageDraw.Draw(sh)
    y = 10
    for r in scaled:
        h = max(im.height for _, im in r) + 20
        x = 24
        for t, im in r:
            sh.paste(im, (x, y + h - im.height), im)
            dr.text((x, y + h + 4), t, fill=(255, 230, 120, 255))
            x += im.width + 24
        dr.line((0, y + h, W, y + h), fill=(110, 120, 150, 255))
        y += h + 20
    out = os.path.join(HERE, 'preview_event_bosses.png')
    sh.save(out)
    print(out, sh.size)


def view(gid, which):
    return Image.open(os.path.join(RAW, gid, f'{which}.png')).convert('RGBA')


def rest3(gid, seeds):
    from pl939_api import b64, call, to_img, wait
    for s in seeds:
        body = {'image': b64(view(gid, 'rest')), 'description': ANGRY[gid], 'seed': s, 'no_background': True}
        r = retry(lambda: wait(call('POST', '/edit-image-pixen', body)))
        im = to_img(r['image']) if r.get('image') else to_img(r['images'][0])
        im.resize((FRAME, FRAME), Image.NEAREST).save(os.path.join(RAW, gid, f'rest3_{s}.png'))
        print(gid, 'rest3', s, im.size, flush=True)


def gen_anim(job):
    from pl939_api import b64, call, to_img, wait
    gid, name, seed = job
    n, ask, end, base = ANIMS[name]
    v = view(gid, base)
    body = {'first_frame': b64(v), 'frame_count': ask, 'seed': seed, 'no_background': True, 'description': DESC[gid][name],
            'direction': 'west', 'view': 'side', 'subject_description': BOSSES[gid][1]}
    if end:
        body['last_frame'] = b64(view(gid, end) if isinstance(end, str) else v)
    try:
        r = retry(lambda: wait(call('POST', '/animate-pixminimax', body)))
    except Exception as e:  # noqa: BLE001
        return f'{gid} {name}@{seed} ERREUR {str(e)[:300]}'
    out = os.path.join(RAW, gid, '_raw', f'{name}_s{seed}')
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    for i, im in enumerate(r['images']):
        to_img(im).resize(v.size, Image.NEAREST).save(os.path.join(out, f'g{i}.png'))
    return f'{gid} {name}@{seed} {len(r["images"])} images ({to_img(r["images"][0]).size})'


def contact(gid, tag, cols=6, k=1):
    d = os.path.join(RAW, gid, '_raw', tag)
    files = sorted((f for f in os.listdir(d) if f[0] == 'g'), key=lambda f: int(f[1:-4]))
    ims = [Image.open(os.path.join(d, f)).convert('RGBA') for f in files]
    rows = (len(ims) + cols - 1) // cols
    cw = FRAME * k
    sh = Image.new('RGBA', (cols * cw, rows * cw), (70, 80, 100, 255))
    dr = ImageDraw.Draw(sh)
    for n, im in enumerate(ims):
        x, y = (n % cols) * cw, (n // cols) * cw
        sh.paste(im, (x, y), im)
        dr.rectangle((x, y, x + cw - 1, y + cw - 1), outline=(120, 130, 150, 255))
        dr.text((x + 4, y + 2), str(n), fill=(255, 255, 0, 255))
    p = os.path.join(os.environ.get('SHEETS', RAW), f'contact_{gid}_{tag}.png')
    sh.save(p)
    print(p, len(ims))


def take(gid, name, tag, idx=None):
    src = os.path.join(RAW, gid, '_raw', tag)
    files = sorted((f for f in os.listdir(src) if f[0] == 'g'), key=lambda f: int(f[1:-4]))
    n = ANIMS[name][0]
    if idx is None:  # à intervalles réguliers (boucle : on évite la dernière image, égale à la première)
        L = len(files)
        loop = name.startswith('idle')
        idx = [min(L - 1, round(i * L / n) if loop else round(i * (L - 1) / (n - 1))) for i in range(n)]
    assert len(idx) == n, f'{name} : {n} images attendues'
    out = os.path.join(RAW, gid, name)
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    for i, j in enumerate(idx):
        shutil.copy(os.path.join(src, files[j]), os.path.join(out, f'f{i}.png'))
    print(gid, name, 'images', idx, 'de', tag)


def install(ids):
    for gid in ids or ORDER:
        rest = view(gid, 'rest')
        bb = rest.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()
        dy = bb[3] - FOOT if bb else 0  # base du repos sur la ligne FOOT, même décalage pour toutes les planches
        for name, (n, *_r) in ANIMS.items():
            d = os.path.join(RAW, gid, name)
            if not os.path.isdir(d):
                continue
            sheet = Image.new('RGBA', (FRAME * n, FRAME))
            for i in range(n):
                f = Image.open(os.path.join(d, f'f{i}.png')).convert('RGBA')
                if f.size != (FRAME, FRAME):
                    f = f.resize((FRAME, FRAME), Image.NEAREST)
                f = f.transform(f.size, Image.AFFINE, (1, 0, 0, 0, 1, dy), Image.NEAREST)
                sheet.paste(f, (i * FRAME, 0))
            out = os.path.join(DST, gid)
            os.makedirs(out, exist_ok=True)
            sheet.save(os.path.join(out, f'{gid}_{name}.png'), optimize=True)
            print(gid, name, n)


if __name__ == '__main__':
    mode, cmd, args = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else ''), sys.argv[3:]
    if mode == '--preview':
        if cmd == 'gen':
            jobs = [(g, s) for a in (args or ORDER) for g, ss in [parse(a)] for s in ss]
            with ThreadPoolExecutor(4) as ex:
                for m in ex.map(gen_rest, jobs):
                    print(m, flush=True)
        elif cmd == 'pick':
            pick(args[0], args[1])
        elif cmd == 'balance':
            from pl939_api import call
            print(call('GET', '/balance')['subscription'])
        else:
            preview_sheet()
    elif mode == '--anim':
        if cmd == 'rest3':
            rest3(args[0], [int(s) for s in args[1:]] or [1, 2])
        elif cmd == 'mirror':  # pose générée tournée à droite : miroir horizontal (aucun dessin), comme MIRROR de pixellab_anim.py
            for w in ('rest', 'rest3'):
                view(args[0], w).transpose(Image.FLIP_LEFT_RIGHT).save(os.path.join(RAW, args[0], f'{w}.png'))
            print(args[0], 'rest et rest3 retournés (regard à gauche)')
        elif cmd == 'gen':
            gid = args[0]
            jobs = [(gid, a.split(':')[0], int(a.split(':')[1])) for a in args[1:]]
            with ThreadPoolExecutor(4) as ex:
                for m in ex.map(gen_anim, jobs):
                    print(m, flush=True)
        elif cmd == 'contact':
            contact(args[0], args[1])
        elif cmd == 'take':
            take(args[0], args[1], args[2], [int(x) for x in args[3].split(',')] if len(args) > 3 else None)
    elif mode == '--install':
        install(sys.argv[2:])

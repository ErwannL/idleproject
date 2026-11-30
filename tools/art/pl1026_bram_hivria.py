"""v10.26.0 (Partie F) : Bram et Hivria identiques partout. Référence unique : le portrait HD
(assets/hd/px/ally_<id>.webp). Ce script refait la vue de combat 64×64 (face à droite) et ses 4 animations à partir du portrait.

  python3 -I tools/art/pl1026_bram_hivria.py sprite [id…]   candidats de vue → pixellab1026/<id>/sprite_<méthode>_<graine>.png
        A : /generate-image-v2 64×64, image de référence = portrait réduit, style = vue PixelLab d'un allié du jeu
        B : /create-image-bitforge 64×64, init_image = portrait réduit (au plus proche) posé dans la case, color_image = portrait
  python3 -I tools/art/pl1026_bram_hivria.py anims <id> <fichier vue>   4 animations (animate-pixminimax, comme pl1024_heroes)
        → pixellab1026/<id>/anim_<a>/fN.png
  python3 -I tools/art/pl1026_bram_hivria.py install [id…]   pose la vue choisie (PICK) et ses animations dans les dossiers
        de pl1024 (pixellab1024/heroes/<id>/sprite_vN.png + picks.json, pixellab/anim_allies/ally_<id>_<a>/), puis
        pl1024_install.sprite/strips (art.js + planches assets/sprites) ; ensuite python3 tools/art/pixellab_allies.py
  python3 -I tools/art/pl1026_bram_hivria.py preview         avant/après → tools/art/preview_1026_bram_hivria.png
Clé : PIXELLAB_API_KEY, jamais affichée. Pillow : réduire, poser, recadrer seulement.
"""
import json, os, shutil, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from pl939_api import b64, call, images_of, to_img, wait  # noqa: E402

RAW = os.path.join(HERE, 'pixellab1026')
PX = os.path.join(ROOT, 'assets', 'hd', 'px')
SPR = os.path.join(ROOT, 'assets', 'sprites')
DESC = {
    'hivria': 'blizzard sorceress woman, very long wavy flowing white hair down to her knees, big tall crown of ice stalactites, cyan eyes, '
              'midnight blue long robe with white frost patterns and white fur trim, holding a tall silver crystal staff topped with a glowing cyan ice crystal',
    'bram': 'big nordic warrior dwarf-like man, steel horned helmet with ice spikes, full frosty white beard and moustache, steel-blue plate armor '
            'over brown fur, big white fur cape, holding a big two-handed hammer with a blocky glowing blue ice head',
}
P = 'pixel art fantasy RPG battle sprite, full body, side view facing right, 1px dark outline, same character as the reference, '
ANIM = {
    'hivria': {'walk': ('gliding forward, robe and long hair floating', 8),
               'attack': ('big spell attack: swinging the crystal staff from behind her head down to the front, releasing a burst of ice shards forward', 8),
               'cast': ('raising the crystal staff high and summoning a swirling blizzard of snowflakes', 12),
               'idle': ('standing idle in place, calm breathing, long hair moving slightly, staff held, feet planted', 8)},
    'bram': {'walk': ('walking forward, natural walk cycle, horned helmet stays on', 8),
             'attack': ('big overhead swing: lifting the ice hammer high above his head then smashing it down hard in front of him, impact', 8),
             'cast': ('planting the ice hammer in the ground, a shield of ice rising in front of him, bracing', 12),
             'idle': ('standing idle in place, calm breathing, fur cape moving slightly, hammer held, feet planted, horned helmet stays on', 8)},
}
# Vue retenue après examen des candidats (nom de fichier dans pixellab1026/<id>/).
PICK = json.load(open(os.path.join(RAW, 'pick.json'))) if os.path.exists(os.path.join(RAW, 'pick.json')) else {}


def portrait(cid):
    im = Image.open(os.path.join(PX, f'ally_{cid}.webp')).convert('RGBA')
    return im.crop(im.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox())


def small(cid, h):
    p = portrait(cid); k = h / p.height
    return p.resize((max(1, round(p.width * k)), h), Image.BOX)


def init64(cid, h=56):
    s = small(cid, h)
    if s.width > 62: s = s.resize((62, round(s.height * 62 / s.width)), Image.BOX)
    a = s.getchannel('A').point(lambda v: 255 if v >= 128 else 0); s.putalpha(a)
    c = Image.new('RGBA', (64, 64)); c.alpha_composite(s, ((64 - s.width) // 2, 64 - s.height - 2)); return c


def style_ref():
    return Image.open(os.path.join(HERE, 'pixellab', 'ally_ice_empress.png')).convert('RGBA').crop((64, 0, 128, 64))


def gen_sprite(cid, seeds=(3, 11, 29)):
    d = os.path.join(RAW, cid); os.makedirs(d, exist_ok=True)
    ref = small(cid, 128); sty = style_ref(); ini = init64(cid); ini.save(os.path.join(d, 'init64.png'))
    out = []
    for sd in seeds:
        body = {'description': P + DESC[cid], 'image_size': {'width': 64, 'height': 64}, 'no_background': True, 'seed': sd,
                'style_image': {'image': b64(sty), 'size': {'width': 64, 'height': 64}},
                'reference_images': [{'image': b64(ref), 'size': {'width': ref.width, 'height': ref.height},
                                      'usage_description': 'this exact character: same face, hair, headgear, costume, weapon and colors'}]}
        try:
            for n, im in enumerate(images_of(wait(call('POST', '/generate-image-v2', body)))):
                im.save(os.path.join(d, f'sprite_A_{sd}_{n}.png')); out.append(f'A{sd}_{n}')
        except Exception as e: out.append(f'A{sd} ERR {str(e)[:120]}')
        for st in (300, 500):
            body = {'description': P + DESC[cid], 'image_size': {'width': 64, 'height': 64}, 'no_background': True, 'seed': sd,
                    'init_image': b64(ini), 'init_image_strength': st, 'color_image': b64(ini),
                    'outline': 'single color black outline', 'shading': 'medium shading', 'detail': 'highly detailed'}
            try:
                im = images_of(wait(call('POST', '/create-image-bitforge', body)))[0]
                im.save(os.path.join(d, f'sprite_B{st}_{sd}.png')); out.append(f'B{st}_{sd}')
            except Exception as e: out.append(f'B{st}_{sd} ERR {str(e)[:120]}')
    return f'{cid}: ' + ', '.join(out)


def anim(cid, v, name, seed):
    desc, frames = ANIM[cid][name]
    out = os.path.join(RAW, cid, f'anim_{name}' + (f'_s{seed}' if seed != 3 else ''))
    body = {'first_frame': b64(v), 'frame_count': frames, 'seed': seed, 'no_background': True, 'description': desc, 'direction': 'east', 'view': 'side'}
    if name != 'cast': body['last_frame'] = b64(v)
    r = wait(call('POST', '/animate-pixminimax', body))
    shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
    for i, im in enumerate(r['images'][:frames + 1]): to_img(im).save(os.path.join(out, f'f{i}.png'))
    return f'{cid} {name} s{seed} {len(r["images"])} images'


def run_anims(cid, vfile, names=('walk', 'attack', 'cast', 'idle'), seed=3):
    v = Image.open(os.path.join(RAW, cid, vfile)).convert('RGBA')
    with ThreadPoolExecutor(4) as ex: return list(ex.map(lambda n: anim(cid, v, n, seed), names))


def install(cid):
    """Pose via la chaîne de pl1024 (même format que les autres compagnons)."""
    import pl1024_heroes as H
    import pl1024_install as I
    pk = PICK[cid]; d = os.path.join(H.RAW, cid)
    n = max(int(f[8:-4]) for f in os.listdir(d) if f.startswith('sprite_v')) + 1
    shutil.copy(os.path.join(RAW, cid, pk['sprite']), os.path.join(d, f'sprite_v{n}.png'))
    picks = json.load(open(os.path.join(H.RAW, 'picks.json'))); picks[cid]['sprite'] = n
    json.dump(picks, open(os.path.join(H.RAW, 'picks.json'), 'w'), separators=(',', ':'))
    H.PICKS[cid] = picks[cid]; I.PICKS[cid] = picks[cid]
    v = H.view(cid)
    for a in ('idle', 'walk', 'attack', 'cast'):
        src = os.path.join(RAW, cid, pk.get(a, f'anim_{a}')); out = os.path.join(H.AA, f'ally_{cid}_{a}')
        shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
        fs = sorted((f for f in os.listdir(src) if f.endswith('.png')), key=lambda f: int(f[1:-4]))
        for i, f in enumerate(fs): Image.open(os.path.join(src, f)).convert('RGBA').resize(v.size, Image.NEAREST).save(os.path.join(out, f'f{i}.png'))
    I.sprite(cid); I.strips(cid)
    return f'{cid} posé (sprite_v{n})'


def js(keys=('ally_bram', 'ally_hivria')):
    """Comme tools/art/pixellab_allies.py, mais limité à ces deux personnages (le script complet reconstruit tous les
    alliés et prend > 10 min) : leurs lignes, palettes et animations sont remplacées dans art-anim-allies(-extra).js,
    le reste des fichiers ne bouge pas."""
    import glob as G, tempfile
    import pixellab_allies as PA
    real = G.glob
    PA.glob.glob = lambda pat, *a, **k: [p for p in real(pat, *a, **k) if not pat.endswith('*_*') or os.path.basename(p).startswith(tuple(k_ + '_' for k_ in keys))]
    parts = PA.split(*PA.build()); PA.glob.glob = real
    for (s, i), fn in zip(parts, ('art-anim-allies.js', 'art-anim-allies-extra.js')):
        tmp = os.path.join(tempfile.mkdtemp(), fn); os.environ['OUT'] = tmp; PA.write(s, i)
        new = open(tmp, encoding='utf-8').read().split('\n'); dst = os.path.join(ROOT, 'src', 'render', fn)
        old = open(dst, encoding='utf-8').read().split('\n')
        mine = lambda ln: ln.startswith('  "') and ln[3:].split('"')[0].rstrip('0123456789').startswith(tuple(k_ + '_' for k_ in keys))
        add = [ln for ln in new if mine(ln)]
        at = next((n for n, ln in enumerate(old) if mine(ln)), None)
        kept = [ln for ln in old if not mine(ln)]
        if at is None: at = next(n for n, ln in enumerate(kept) if ln == '};')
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
    def sheet_row(label, ims, h=128):
        ims = [i.resize((i.width * h // i.height, h), Image.NEAREST) for i in ims]
        w = sum(i.width for i in ims) + 6 * len(ims) + 160
        r = Image.new('RGBA', (w, h + 8), (52, 56, 70, 255)); ImageDraw.Draw(r).text((6, h // 2), label, fill='white'); x = 160
        for i in ims: r.alpha_composite(i, (x, 4)); x += i.width + 6
        return r
    before = os.path.join(RAW, 'before')
    for cid in ('hivria', 'bram'):
        rows.append(sheet_row(f'{cid} portrait / awake', [portrait(cid), Image.open(os.path.join(PX, 'awake', f'ally_{cid}.webp')).convert('RGBA')], 200))
        for tag, base in (('AVANT', before), ('APRES', SPR)):
            for a in ('idle', 'walk', 'attack', 'cast'):
                p = os.path.join(base, f'ally_{cid}_{a}.png')
                if not os.path.exists(p): continue
                s = Image.open(p).convert('RGBA'); fr = [s.crop((64 * i, 0, 64 * i + 64, 64)) for i in range(s.width // 64)]
                rows.append(sheet_row(f'{tag} {cid} {a}', fr, 96))
    W = max(r.width for r in rows); H = sum(r.height for r in rows)
    c = Image.new('RGBA', (W, H), (40, 42, 52, 255)); y = 0
    for r in rows: c.alpha_composite(r, (0, y)); y += r.height
    c.save(os.path.join(HERE, 'preview_1026_bram_hivria.png'))


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'sprite'
    if mode == 'sprite':
        with ThreadPoolExecutor(2) as ex: print(*ex.map(gen_sprite, sys.argv[2:] or ['hivria', 'bram']), sep='\n')
    elif mode == 'anims':
        names = sys.argv[4].split(',') if len(sys.argv) > 4 else ('walk', 'attack', 'cast', 'idle')
        seed = int(sys.argv[5]) if len(sys.argv) > 5 else 3
        print(*run_anims(sys.argv[2], sys.argv[3], names, seed), sep='\n')
    elif mode == 'install':
        for c in sys.argv[2:] or ['hivria', 'bram']: print(install(c))
    elif mode == 'js':
        js()
    elif mode == 'preview':
        preview()

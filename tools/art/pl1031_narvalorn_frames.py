"""v10.31 (H) : Narvalorn — frames coupées au bord de leur case (256 px) redessinées dans une case de 320 px.

  python3 -I tools/art/pl1031_narvalorn_frames.py gen [anim:n ...]   inpaint PixelLab des pixels manquants (fichiers de travail)
  python3 -I tools/art/pl1031_narvalorn_frames.py build               pose les 12 planches en cases de 320 px (assets/world-boss/frost_colossus/)

Méthode : la case d'origine (256 px) est posée au point PAD de la toile 320 px, sur fond uni ; PixelLab (/inpaint-v3)
peint seulement la couronne extérieure (masque blanc) ; Pillow fait le reste (jamais d'autre outil) : seuls les pixels de
la couronne gardés sont ceux qui ne sont PAS la couleur de fond, recolorés dans la palette EXACTE de la frame d'origine
(aucune couleur étrangère, aucun flou), alpha binaire. Les pixels d'origine ne sont jamais modifiés. Clé : PIXELLAB_API_KEY.
"""
import os, sys, json
from PIL import Image
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(os.path.dirname(HERE))
DST = os.path.join(ROOT, 'assets', 'world-boss', 'frost_colossus')
SRC = os.path.join(HERE, 'pixellab1031', 'narv', 'orig_256')  # copie des planches d'origine (256 px) : `build` repart toujours d'elles
WORK = os.path.join(HERE, 'pixellab1031', 'narv')
OLD, NEW = 256, 320
PAD = (32, 16)  # position de l'ancienne case dans la nouvelle
BG = (255, 0, 255)
PROMPT = ('pixel art, a colossal white and pale blue narwhal whale with a long ice horn, a block of glacier ice and a snowy village on its back, '
          'splashing ice waves, same style, continue the drawing naturally where it was cut off, everything else is a flat solid magenta background')


def frames(anim):
    im = Image.open(os.path.join(SRC, f'frost_colossus_{anim}.png')).convert('RGBA')
    h = OLD
    return [im.crop((i * h, 0, (i + 1) * h, h)) for i in range(im.width // h)]


def cut_frames(anim, w=OLD):
    out = []
    for i, f in enumerate(frames(anim)):
        a = np.array(f)[:, :, 3] > 0
        if a[0].any() or a[-1].any() or a[:, 0].any() or a[:, -1].any():
            out.append(i)
    return out


MARGIN = 8  # px de fond uni gardés au bord de la nouvelle case (jamais peints, jamais gardés) : ≥ 6 px de vide garantis


def regions(f, m=24):
    """Rectangles (x0, y0, x1, y1) de la toile 320 où le dessin d'origine a été coupé : de chaque côté touché, la couronne
    extérieure sur les lignes (ou colonnes) touchées, élargie de m px. Le reste de la couronne reste du fond uni, jamais peint."""
    a = np.array(f)[:, :, 3] > 0
    px, py = PAD
    out = []
    for side, line in (('L', a[:, 0]), ('R', a[:, -1]), ('T', a[0]), ('B', a[-1])):
        if not line.any():
            continue
        idx = np.nonzero(line)[0]
        lo, hi = max(0, idx.min() - m), min(OLD, idx.max() + 1 + m)
        if side == 'L': out.append((MARGIN, py + lo, px, py + hi))
        if side == 'R': out.append((px + OLD, py + lo, NEW - MARGIN, py + hi))
        if side == 'T': out.append((px + lo, MARGIN, px + hi, py))
        if side == 'B': out.append((px + lo, py + OLD, px + hi, NEW - MARGIN))
    return out


def canvas_of(f):
    c = Image.new('RGBA', (NEW, NEW), BG + (255,))
    c.alpha_composite(f, PAD)
    mask = Image.new('RGB', (NEW, NEW), 'black')
    for r in regions(f):
        mask.paste((255, 255, 255), r)
    return c.convert('RGB'), mask


def gen_one(anim, i, seed=7, tag='m8'):
    from pl939_api import call, wait, images_of, b64
    f = frames(anim)[i]
    c, m = canvas_of(f)
    body = {'description': PROMPT, 'seed': seed, 'no_background': False, 'crop_to_mask': False,
            'inpainting_image': {'image': b64(c), 'size': {'width': NEW, 'height': NEW}},
            'mask_image': {'image': b64(m), 'size': {'width': NEW, 'height': NEW}}}
    ims = images_of(wait(call('POST', '/inpaint-v3', body)))
    os.makedirs(WORK, exist_ok=True)
    for n, im in enumerate(ims[:1]):
        im.save(os.path.join(WORK, f'{anim}_{i}_{tag}s{seed}_{n}.png'))
    return f'{anim}#{i + 1} ok'


# (anim, index 0-based) -> jet retenu (fichier work : 's7' = 1er jet, masque large ; 'm8s21' = jet avec marge de 8 px, graine 21). Défaut 's7'.
PICK = {('idle', 2): 'm8s21', ('throw', 2): 'm8s33', ('throw', 3): 'm8s21', ('throw', 7): 'm8s21', ('transform', 3): 'm8s7', ('transform', 4): 'm8s21',
        ('hurt3', 1): 'm8s7', ('throw3', 3): 'm8s7', ('throw3', 5): 'm8s21', ('throw3', 6): 'm8s21', ('throw3', 7): 'm8s7', ('throw3', 8): 'm8s7',
        ('beam3', 2): 'm8s7', ('beam3', 4): 'm8s33'}
ANIMS = ('idle', 'attack', 'hurt', 'throw', 'beam', 'death', 'transform', 'idle3', 'attack3', 'hurt3', 'throw3', 'beam3')


def bg_of(g, ring):
    vals, cnt = np.unique(g[ring].reshape(-1, 3), axis=0, return_counts=True)
    return vals[cnt.argmax()]


def fix_frame(anim, i, f):
    """Frame d'origine f (256) -> case 320 : pixels d'origine intacts + pixels recréés (couronne) recolorés dans la palette de f."""
    out = Image.new('RGBA', (NEW, NEW))
    out.alpha_composite(f, PAD)
    suffix = PICK.get((anim, i), 's7')  # 's7' : 1er jet (masque large) ; 'm8s7' : jet avec marge de 8 px
    p = os.path.join(WORK, f'{anim}_{i}_{suffix}_0.png')
    if not os.path.exists(p):
        return out, False
    g = np.array(Image.open(p).convert('RGB')).astype(int)
    o = np.array(out)
    pal = np.array(sorted({tuple(px) for px in np.array(f).reshape(-1, 4) if px[3] > 0}))[:, :3].astype(int)
    ring = np.zeros((NEW, NEW), bool)
    for x0, y0, x1, y1 in regions(f):
        ring[y0:y1, x0:x1] = True
    bg = bg_of(g, ring)  # PixelLab remplit parfois le fond en blanc au lieu du magenta : on prend la couleur dominante de la couronne
    d_bg = np.abs(g - bg).sum(2)
    keep = ring & (d_bg > 60) & ~((g[:, :, 0] > 150) & (g[:, :, 2] > 150) & (g[:, :, 1] < 110))  # ni fond ni rose de bord
    # snap sur la palette d'origine (aucune couleur étrangère)
    idx = np.abs(g[:, :, None, :] - pal[None, None, :, :]).sum(3).argmin(2)
    snapped = pal[idx]
    # on ne garde que ce qui touche la figure d'origine (pas de poussière isolée)
    solid = (o[:, :, 3] > 0) | keep
    seen = (o[:, :, 3] > 0).copy(); stack = list(zip(*np.nonzero(seen)))
    while stack:  # remplissage depuis la figure d'origine (voisins à 8 directions)
        y, x = stack.pop()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                yy, xx = y + dy, x + dx
                if 0 <= yy < NEW and 0 <= xx < NEW and solid[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True; stack.append((yy, xx))
    keep &= seen
    if anim == 'throw' and i == 7:  # faisceau-corne épais coupé par la marge : on l'effile en pointe (aucun nouveau pixel, on en retire)
        cols = {x: np.nonzero(keep[:, x])[0] for x in range(MARGIN, 44) if keep[:, x].any()}
        ref = cols.get(44) if 44 in cols else np.nonzero(keep[:, 44] | (o[:, 44, 3] > 0))[0]
        hw = max(1.0, (ref.max() - ref.min()) / 2) if len(ref) else 6.0
        for x, ys in cols.items():
            cy = (ys.min() + ys.max()) / 2
            allow = max(0.5, hw * (x - MARGIN) / (44 - MARGIN))
            keep[np.abs(np.arange(NEW) - cy) > allow, x] = False
    o[keep, :3] = snapped[keep]; o[keep, 3] = 255
    return Image.fromarray(o.astype('uint8')), True


def build():
    for a in ANIMS:
        sheet = Image.open(os.path.join(SRC, f'frost_colossus_{a}.png')).convert('RGBA')
        n = sheet.width // OLD
        out = Image.new('RGBA', (n * NEW, NEW))
        for i in range(n):
            fr, _ = fix_frame(a, i, sheet.crop((i * OLD, 0, (i + 1) * OLD, OLD)))
            out.paste(fr, (i * NEW, 0))
        out.save(os.path.join(DST, f'frost_colossus_{a}.png'), optimize=True)
        print(a, out.size)


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'build':
        build()
    if cmd == 'gen':
        for arg in sys.argv[2:]:
            a, _, n = arg.partition(':')
            print(gen_one(a, int(n)), flush=True)
    elif cmd == 'genall':
        from concurrent.futures import ThreadPoolExecutor
        seeds = [int(s) for s in sys.argv[2:]] or [7]
        jobs = [(a, i, s) for a in ('idle', 'attack', 'hurt', 'throw', 'beam', 'death', 'transform', 'idle3', 'attack3', 'hurt3', 'throw3', 'beam3') for i in cut_frames(a) for s in seeds]
        def run(j):
            try:
                return gen_one(*j) + f' s{j[2]}'
            except Exception as e:  # noqa: BLE001
                return f'{j} ERREUR {str(e)[:150]}'
        with ThreadPoolExecutor(6) as ex:
            for r in ex.map(run, jobs):
                print(r, flush=True)
    elif cmd == 'genm8':  # genm8 7,21,33 idle:2 throw:2 …  (frames à refaire avec la marge de 8 px)
        from concurrent.futures import ThreadPoolExecutor
        seeds = [int(x) for x in sys.argv[2].split(',')]
        jobs = [(a, int(n), s) for arg in sys.argv[3:] for a, n in [arg.split(':')] for s in seeds]
        def run(j):
            try:
                return gen_one(*j) + f' s{j[2]}'
            except Exception as e:  # noqa: BLE001
                return f'{j} ERREUR {str(e)[:150]}'
        with ThreadPoolExecutor(6) as ex:
            for r in ex.map(run, jobs):
                print(r, flush=True)

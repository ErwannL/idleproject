"""v10.24.0 (lot 3) : Bram et Hivria, les 2 personnages de janvier, dessinés par PixelLab (prompt 10.24 § 3).
Même recette que les alliés actuels :
  sprite   vue de combat 64×64 face à DROITE (generate-with-style-v2, références : vues PixelLab de l'Impératrice des
           glaces et du Barbare) → pixellab1024/heroes/<id>/sprite_vN.png
  anims    marche, attaque, compétence (cast), repos (idle) : animate-pixminimax depuis la vue choisie, comme
           pl939_anims.py / pl971_anims.py → pixellab/anim_allies/<clé>_<anim>/fN.png
  hd       portrait (cartes, boutique, écran Événements) au style des Légendaires (pl98_portraits.py)
  awake    illustration éveillée (pl99_awaken.py) → 645×855
  banner   (Hivria) bannière d'invocation, style Reine démone ; reveal : grande image de révélation
  install  recadrage / mise à l'échelle (Pillow, uniquement sur les sorties PixelLab) et pose dans le jeu
Toutes les sorties brutes : tools/art/pixellab1024/heroes/. Choix des variantes : PICKS ci-dessous.
Usage : python3 tools/art/pl1024_heroes.py sprite|anims|hd|awake|banner|reveal|install [id…]"""
import json, os, shutil, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pl939_api import b64, call, pixflux, to_img, wait, with_style

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
RAW = os.path.join(HERE, 'pixellab1024', 'heroes')
AA = os.path.join(HERE, 'pixellab', 'anim_allies')
PX = os.path.join(ROOT, 'assets', 'hd', 'px')

HEROES = {
  'bram': 'tall nordic warrior man, full frosty white beard, steel-blue plate armor over brown fur armor, white fur cape, '
          'big two-handed hammer made of blue ice crystal, sturdy guardian stance',
  'hivria': 'blizzard sorceress woman, long flowing white hair, crown of ice stalactites, midnight blue and silver robe, '
            'tall crystal staff with glowing cyan crystal, snowflakes swirling around her',
}
COLORS = {'bram': 'colors: steel blue, white, brown fur', 'hivria': 'colors: midnight blue, silver, icy white, cyan accents'}
P = ('pixel art fantasy RPG character, full body, about 4 heads tall, detailed armor and clothing, 1px dark outline, soft light '
     'from top-left, three-quarter view facing right, transparent background, same style as reference, ')
HEIGHT = {'ally_bram': 46, 'ally_hivria': 50}  # Épique ≈ 44 (Bram est grand), Légendaire 50 (Impératrice des glaces)
GAIT = {'ally_bram': 'walk', 'ally_hivria': 'glide'}
ATTACK = {'ally_bram': 'big overhead swing: lifting the ice hammer high above his head then smashing it down hard in front of him, impact',
          'ally_hivria': 'big spell attack: swinging the crystal staff from behind her head down to the front, releasing a large burst of ice shards forward'}
CAST = {'ally_bram': 'planting the ice hammer in the ground, a shield of ice rising in front of him, bracing',
        'ally_hivria': 'raising the crystal staff high and summoning a swirling blizzard of snowflakes'}
WALK = {'ally_bram': 'walking forward, natural walk cycle', 'ally_hivria': 'gliding forward, robe and hair floating'}
IDLE = 'standing idle in place, calm breathing, cape and hair moving slightly, weapon held, feet planted'
# Variantes retenues (numéro dans pixellab1024/heroes/<id>/<mode>_vN.png).
PICKS = json.load(open(os.path.join(RAW, 'picks.json'))) if os.path.exists(os.path.join(RAW, 'picks.json')) else {}


def sprite_refs():
    return [Image.open(os.path.join(HERE, 'pixellab', f'{n}.png')).convert('RGBA').crop((64, 0, 128, 64)) for n in ('ally_ice_empress', 'ally_barbarian')]


def native(name, k):
    im = Image.open(os.path.join(PX, f'ally_{name}.webp')).convert('RGBA')
    return im.resize((im.width // k, im.height // k), Image.NEAREST)


def gen_sprite(cid):
    d = os.path.join(RAW, cid); os.makedirs(d, exist_ok=True)
    if os.path.exists(os.path.join(d, 'sprite_v0.png')): return f'{cid} sprite déjà là'
    ims = with_style(P + HEROES[cid] + ', ' + COLORS[cid], sprite_refs(), seed=24, style_description='slender proportions, about 4 heads tall, not chibi')
    for n, im in enumerate(ims): im.save(os.path.join(d, f'sprite_v{n}.png'))
    return f'{cid} sprite {len(ims)} variantes'


BASE = ('full body fantasy hero character, anime-inspired face, vibrant saturated colors, ornate costume, heroic pose, crisp pixel art, '
        'rim lighting, transparent background, same style as reference')


def gen_hd(cid, mode):
    """mode hd : portrait (référence : Impératrice des glaces) ; awake : forme éveillée (référence : le portrait choisi)."""
    d = os.path.join(RAW, cid); os.makedirs(d, exist_ok=True)
    out = os.path.join(d, f'{mode}_v0.png')
    if os.path.exists(out): return f'{cid} {mode} déjà là'
    if mode == 'hd':
        desc = f'{HEROES[cid]}, {COLORS[cid]}. {BASE}'
        refs = [native('ice_empress', 6), native('demon_queen', 3)]
    else:
        desc = (f'{HEROES[cid]}, {COLORS[cid]}, AWAKENED FORM: more ornate upgraded armor, surrounded by a big swirling glowing '
                f'blue water and frost aura with sparkles, heroic stance. {BASE}, same character and colors as reference')
        p = Image.open(os.path.join(d, f"hd_v{PICKS.get(cid, {}).get('hd', 0)}.png")).convert('RGBA'); refs = [p.crop(p.getbbox())]
    ims = []
    for seed in (5, 17):
        ims += with_style(desc, refs, seed=seed)
    for n, im in enumerate(ims): im.save(os.path.join(d, f'{mode}_v{n}.png'))
    return f'{cid} {mode} {len(ims)} variantes'


def gen_wide(kind):
    """Hivria : bannière d'invocation (paysage) et révélation (grande image), style de la Reine démone."""
    d = os.path.join(RAW, 'hivria'); out = os.path.join(d, f'{kind}_v0.png')
    if os.path.exists(out): return f'hivria {kind} déjà là'
    if kind == 'banner':
        body = {'description': 'pixel art gacha summon banner illustration, wide landscape, the blizzard sorceress Hivria with long white hair, '
                'crown of ice stalactites, midnight blue and silver robe, crystal staff with glowing cyan crystal, standing on the right, '
                'frozen night sky with pale aurora, falling snowflakes, ice crystals, dramatic lighting, vivid colors, no text, 16-bit fantasy pixel art like a demon queen gacha banner',
                'image_size': {'width': 320, 'height': 128}, 'no_background': False}
    else:
        body = {'description': 'pixel art legendary hero reveal splash art, the blizzard sorceress Hivria casting a blizzard, long white hair flowing, '
                'crown of ice stalactites, midnight blue and silver robe, crystal staff with glowing cyan crystal, swirling snowflakes and frost aura, '
                'dark blue icy background with light rays, dramatic heroic pose, vivid colors, no text, 16-bit fantasy pixel art like a demon queen gacha banner',
                'image_size': {'width': 192, 'height': 256}, 'no_background': False}
    # generate-with-style-v2 refuse une taille imposée (422) : create-image-pixflux, comme les bannières de pl1014_art.py.
    ims = []
    for seed in (7, 21, 33):
        ims += pixflux(body['description'], 0, seed=seed, image_size=body['image_size'], no_background=False)
    os.makedirs(d, exist_ok=True)
    for n, im in enumerate(ims): im.save(os.path.join(d, f'{kind}_v{n}.png'))
    return f'hivria {kind} {len(ims)} variantes'


# ---------------------------------------------------------------- animations (PixelLab animate-pixminimax)

def view(cid):
    return Image.open(os.path.join(RAW, cid, f"sprite_v{PICKS[cid]['sprite']}.png")).convert('RGBA')


def anim(key, v, name, desc, frames=8, seed=3):
    out = os.path.join(AA, f'{key}_{name}')
    if os.path.exists(os.path.join(out, 'f0.png')): return f'{key} {name} déjà là'
    body = {'first_frame': b64(v), 'frame_count': frames, 'seed': seed, 'no_background': True, 'description': desc, 'direction': 'east', 'view': 'side'}
    if name in ('walk', 'attack', 'idle'): body['last_frame'] = b64(v)
    r = wait(call('POST', '/animate-pixminimax', body))
    raw = os.path.join(RAW, key[5:], f'anim_{name}'); shutil.rmtree(raw, ignore_errors=True); os.makedirs(raw)
    shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
    for i, im in enumerate(r['images'][:frames + 1]):
        im = to_img(im); im.save(os.path.join(raw, f'f{i}.png'))
        im.resize(v.size, Image.NEAREST).save(os.path.join(out, f'f{i}.png'))
    return f'{key} {name} {len(r["images"])} images'


def run_anims(cid):
    key = f'ally_{cid}'; v = view(cid)
    jobs = [('walk', WALK[key], 8), ('attack', ATTACK[key], 8), ('cast', CAST[key], 12), ('idle', IDLE, 8)]
    with ThreadPoolExecutor(4) as ex:
        return [f.result() for f in [ex.submit(anim, key, v, n, d, k) for n, d, k in jobs]]


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'sprite'
    ids = sys.argv[2:] or list(HEROES)
    if mode == 'sprite':
        with ThreadPoolExecutor(2) as ex: print(*ex.map(gen_sprite, ids), sep='\n')
    elif mode in ('hd', 'awake'):
        with ThreadPoolExecutor(2) as ex: print(*ex.map(lambda c: gen_hd(c, mode), ids), sep='\n')
    elif mode in ('banner', 'reveal'):
        print(gen_wide(mode))
    elif mode == 'anims':
        for c in ids: print(*run_anims(c), sep='\n')
    elif mode == 'install':
        import pl1024_install; pl1024_install.main(ids)

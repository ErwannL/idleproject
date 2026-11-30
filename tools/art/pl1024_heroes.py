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
  # v10.24.1 : février (Cendres, boss Ignarok la Manticore) et mars (Ronces, boss Sylvamante la Mante)
  'kael': 'young blond knight man, short blond hair, crimson red and gold plate armor, red tabard with gold flame emblem, '
          'longsword with glowing orange edge trailing smoke and embers, confident warrior stance',
  'seraphine': 'fierce berserker woman, long silver hair, two curved ivory horns, black and crimson spiked plate armor, '
               'very long greatsword wreathed in scarlet flames, embers floating around her',
  'moussette': 'small young druid girl, big round red mushroom cap hat with white spots, robe made of green moss and leaves, '
               'gnarled wooden staff topped with blooming pink flowers, cheerful healer',
  'lysandre': 'dark elf archer woman, dusky grey-violet skin, long white hair, pointed ears, cape of red autumn leaves, '
              'dark green leather armor with thorny vines, longbow of living wood with thorns and leaves',
}
COLORS = {'bram': 'colors: steel blue, white, brown fur', 'hivria': 'colors: midnight blue, silver, icy white, cyan accents',
          'kael': 'colors: crimson red, gold, dark steel, orange embers', 'seraphine': 'colors: black, crimson, silver hair, ivory horns, scarlet fire',
          'moussette': 'colors: moss green, red mushroom cap, brown wood, pink flowers', 'lysandre': 'colors: dark green, autumn red leaves, white hair, brown wood'}
P = ('pixel art fantasy RPG character, full body, about 4 heads tall, detailed armor and clothing, 1px dark outline, soft light '
     'from top-left, three-quarter view facing right, transparent background, same style as reference, ')
HEIGHT = {'ally_bram': 46, 'ally_hivria': 50, 'ally_kael': 44, 'ally_seraphine': 50, 'ally_moussette': 40, 'ally_lysandre': 50}  # Épique ≈ 44 (Bram est grand), Légendaire 50 (Impératrice des glaces)
GAIT = {'ally_bram': 'walk', 'ally_hivria': 'glide', 'ally_kael': 'walk', 'ally_seraphine': 'walk', 'ally_moussette': 'walk', 'ally_lysandre': 'walk'}
ATTACK = {'ally_bram': 'big overhead swing: lifting the ice hammer high above his head then smashing it down hard in front of him, impact',
          'ally_hivria': 'big spell attack: swinging the crystal staff from behind her head down to the front, releasing a large burst of ice shards forward',
          'ally_kael': 'fast sword combo: three quick slashes forward with the smoking longsword, sparks and embers flying',
          'ally_seraphine': 'big overhead swing: lifting the flaming greatsword high then slashing down hard in front of her, burst of fire',
          'ally_moussette': 'swinging the flowered staff forward, releasing a burst of green leaves and petals',
          'ally_lysandre': 'drawing the bow fully and shooting a thorny arrow forward, bow recoil'}
CAST = {'ally_bram': 'planting the ice hammer in the ground, a shield of ice rising in front of him, bracing',
        'ally_hivria': 'raising the crystal staff high and summoning a swirling blizzard of snowflakes',
        'ally_kael': 'raising the longsword which bursts into flames, fire swirling around him',
        'ally_seraphine': 'spinning with the greatsword as five blades of fire appear around her',
        'ally_moussette': 'raising the flowered staff, glowing green healing light and leaves swirling around her',
        'ally_lysandre': 'aiming the bow up to the sky and shooting a volley of glowing green arrows'}
WALK = {'ally_bram': 'walking forward, natural walk cycle', 'ally_hivria': 'gliding forward, robe and hair floating',
        'ally_kael': 'walking forward, natural walk cycle', 'ally_seraphine': 'walking forward, natural walk cycle',
        'ally_moussette': 'walking forward, natural walk cycle', 'ally_lysandre': 'walking forward, natural walk cycle'}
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


# Aura de la forme éveillée (défaut : celle de janvier, eau et givre).
AURA = {'kael': 'swirling glowing orange fire and ember aura with sparks', 'seraphine': 'swirling glowing scarlet flame aura with sparks',
        'moussette': 'swirling glowing green leaves, petals and healing light aura', 'lysandre': 'swirling glowing green thorny vines and red leaves aura'}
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
        desc = (f'{HEROES[cid]}, {COLORS[cid]}, AWAKENED FORM: more ornate upgraded armor, surrounded by a big '
                f"{AURA.get(cid, 'swirling glowing blue water and frost aura with sparkles')}, heroic stance"
                f'. {BASE}, same character and colors as reference')
        p = Image.open(os.path.join(d, f"hd_v{PICKS.get(cid, {}).get('hd', 0)}.png")).convert('RGBA'); refs = [p.crop(p.getbbox())]
    ims = []
    for seed in (5, 17):
        ims += with_style(desc, refs, seed=seed)
    for n, im in enumerate(ims): im.save(os.path.join(d, f'{mode}_v{n}.png'))
    return f'{cid} {mode} {len(ims)} variantes'


# Légendaires de bannière (v10.24.1 : + Séraphine, Lysandre) : bannière d'invocation et révélation.
WIDE = {
  'seraphine': {'banner': 'pixel art gacha summon banner illustration, wide landscape, the scarlet flame berserker Seraphine with long silver hair, '
                'two curved ivory horns, black and crimson spiked armor, long greatsword wreathed in scarlet flames, standing on the right, '
                'volcanic night sky full of ash and embers, lava glow, dramatic lighting, vivid colors, no text, 16-bit fantasy pixel art like a demon queen gacha banner',
                'reveal': 'pixel art legendary hero reveal splash art, the scarlet flame berserker Seraphine swinging a flaming greatsword, long silver hair flowing, '
                'two curved ivory horns, black and crimson spiked armor, five blades of fire around her, embers and ash, '
                'dark red volcanic background with light rays, dramatic heroic pose, vivid colors, no text, 16-bit fantasy pixel art like a demon queen gacha banner'},
  'lysandre': {'banner': 'pixel art gacha summon banner illustration, wide landscape, the thorn archer Lysandre, dark elf woman with long white hair, '
               'cape of red autumn leaves, dark green leather armor, longbow of living wood with thorns, standing on the right, '
               'dark enchanted forest with giant thorny brambles, glowing green fireflies, dramatic lighting, vivid colors, no text, 16-bit fantasy pixel art like a demon queen gacha banner',
               'reveal': 'pixel art legendary hero reveal splash art, the thorn archer Lysandre drawing her bow, dark elf woman with long white hair flowing, '
               'cape of red autumn leaves, longbow of living wood with thorns, glowing green thorny arrow, swirling leaves and vines, '
               'dark green forest background with light rays, dramatic heroic pose, vivid colors, no text, 16-bit fantasy pixel art like a demon queen gacha banner'},
}


def gen_wide(kind, cid='hivria'):
    """Légendaire : bannière d'invocation (paysage) et révélation (grande image), style de la Reine démone."""
    d = os.path.join(RAW, cid); out = os.path.join(d, f'{kind}_v0.png')
    if os.path.exists(out): return f'{cid} {kind} déjà là'
    if cid in WIDE:
        body = {'description': WIDE[cid][kind], 'image_size': {'width': 320, 'height': 128} if kind == 'banner' else {'width': 192, 'height': 256}}
    elif kind == 'banner':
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
    return f'{cid} {kind} {len(ims)} variantes'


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
        for c in (sys.argv[2:] or ['hivria']): print(gen_wide(mode, c))
    elif mode == 'anims':
        for c in ids: print(*run_anims(c), sep='\n')
    elif mode == 'install':
        import pl1024_install; pl1024_install.main(ids)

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
from pl939_api import b64, call, images_of, pixflux, to_img, wait, with_style

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
RAW = os.path.join(HERE, 'pixellab1024', 'heroes')
AA = os.path.join(HERE, 'pixellab', 'anim_allies')
PX = os.path.join(ROOT, 'assets', 'hd', 'px')

HEROES = {
  'bram': 'tall nordic warrior man, full frosty white beard, steel-blue plate armor over brown fur armor, white fur cape, '
          'big two-handed hammer made of blue ice crystal, sturdy guardian stance',
  'hivria': 'blizzard sorceress woman, long flowing white hair, crown of ice stalactites, midnight blue and silver robe, '
            'tall crystal staff with glowing cyan crystal, snowflakes swirling around her',
  # v10.24.1 : avril (Nyxapode)
  'orin': 'serene young monk man, shaved head with a small glowing golden star mark on the forehead, white and gold monk robes '
          'embroidered with stars, long prayer-bead rosary of glowing star beads in hand, sandals, calm kind support healer',
  'nyx': 'void reaper assassin woman, short black hair, glowing violet eyes, dark purple hooded cloak, sleek black leather armor, '
         'two curved void daggers with violet glow, wisps of shadow',
}
COLORS = {'bram': 'colors: steel blue, white, brown fur', 'hivria': 'colors: midnight blue, silver, icy white, cyan accents',
          'orin': 'colors: white, gold, warm starlight yellow', 'nyx': 'colors: black, deep purple, violet glow'}
P = ('pixel art fantasy RPG character, full body, about 4 heads tall, detailed armor and clothing, 1px dark outline, soft light '
     'from top-left, three-quarter view facing right, transparent background, same style as reference, ')
HEIGHT = {'ally_bram': 46, 'ally_hivria': 50, 'ally_orin': 44, 'ally_nyx': 50}  # Épique ≈ 44 (Bram est grand), Légendaire 50 (Impératrice des glaces)
GAIT = {'ally_bram': 'walk', 'ally_hivria': 'glide', 'ally_orin': 'walk', 'ally_nyx': 'walk'}
ATTACK = {'ally_bram': 'big overhead swing: lifting the ice hammer high above his head then smashing it down hard in front of him, impact',
          'ally_hivria': 'big spell attack: swinging the crystal staff from behind her head down to the front, releasing a large burst of ice shards forward',
          'ally_orin': 'palm strike: stepping forward and thrusting an open palm, a burst of golden starlight hits in front of him',
          'ally_nyx': 'fast double slash: dashing forward and slashing both void daggers across in front of her, violet trails'}
CAST = {'ally_bram': 'planting the ice hammer in the ground, a shield of ice rising in front of him, bracing',
        'ally_hivria': 'raising the crystal staff high and summoning a swirling blizzard of snowflakes',
        'ally_orin': 'praying with the star rosary raised, golden stars and light swirling up around him',
        'ally_nyx': 'crouching and vanishing into violet shadow smoke, then reappearing with daggers ready'}
WALK = {'ally_bram': 'walking forward, natural walk cycle', 'ally_hivria': 'gliding forward, robe and hair floating',
        'ally_orin': 'walking forward calmly, robe swaying', 'ally_nyx': 'sneaking forward quickly, cloak flowing'}
AURA = {'orin': 'golden starlight aura with tiny stars', 'nyx': 'violet void shadow aura with dark wisps'}  # éveil (défaut : eau / givre)
HEROES.update({
  # v10.24.1 : février (Cendres, boss Ignarok la Manticore) et mars (Ronces, boss Sylvamante la Mante)
  'kael': 'young blond knight man, short blond hair, crimson red and gold plate armor, red tabard with gold flame emblem, '
          'longsword with glowing orange edge trailing smoke and embers, confident warrior stance',
  'seraphine': 'fierce berserker woman, long silver hair, two curved ivory horns, black and crimson spiked plate armor, '
               'very long greatsword wreathed in scarlet flames, embers floating around her',
  'moussette': 'small young druid girl, big round red mushroom cap hat with white spots, robe made of green moss and leaves, '
               'gnarled wooden staff topped with blooming pink flowers, cheerful healer',
  'lysandre': 'dark elf archer woman, dusky grey-violet skin, long white hair, pointed ears, cape of red autumn leaves, '
              'dark green leather armor with thorny vines, longbow of living wood with thorns and leaves',
})
COLORS.update({'bram': 'colors: steel blue, white, brown fur', 'hivria': 'colors: midnight blue, silver, icy white, cyan accents',
          'kael': 'colors: crimson red, gold, dark steel, orange embers', 'seraphine': 'colors: black, crimson, silver hair, ivory horns, scarlet fire',
          'moussette': 'colors: moss green, red mushroom cap, brown wood, pink flowers', 'lysandre': 'colors: dark green, autumn red leaves, white hair, brown wood'})
HEIGHT.update({'ally_bram': 46, 'ally_hivria': 50, 'ally_kael': 44, 'ally_seraphine': 50, 'ally_moussette': 40, 'ally_lysandre': 50})  # Épique ≈ 44 (Bram est grand), Légendaire 50 (Impératrice des glaces)
GAIT.update({'ally_bram': 'walk', 'ally_hivria': 'glide', 'ally_kael': 'walk', 'ally_seraphine': 'walk', 'ally_moussette': 'walk', 'ally_lysandre': 'walk'})
ATTACK.update({'ally_bram': 'big overhead swing: lifting the ice hammer high above his head then smashing it down hard in front of him, impact',
          'ally_hivria': 'big spell attack: swinging the crystal staff from behind her head down to the front, releasing a large burst of ice shards forward',
          'ally_kael': 'fast sword combo: three quick slashes forward with the smoking longsword, sparks and embers flying',
          'ally_seraphine': 'big overhead swing: lifting the flaming greatsword high then slashing down hard in front of her, burst of fire',
          'ally_moussette': 'swinging the flowered staff forward, releasing a burst of green leaves and petals',
          'ally_lysandre': 'drawing the bow fully and shooting a thorny arrow forward, bow recoil'})
CAST.update({'ally_bram': 'planting the ice hammer in the ground, a shield of ice rising in front of him, bracing',
        'ally_hivria': 'raising the crystal staff high and summoning a swirling blizzard of snowflakes',
        'ally_kael': 'raising the longsword which bursts into flames, fire swirling around him',
        'ally_seraphine': 'spinning with the greatsword as five blades of fire appear around her',
        'ally_moussette': 'raising the flowered staff, glowing green healing light and leaves swirling around her',
        'ally_lysandre': 'aiming the bow up to the sky and shooting a volley of glowing green arrows'})
WALK.update({'ally_bram': 'walking forward, natural walk cycle', 'ally_hivria': 'gliding forward, robe and hair floating',
        'ally_kael': 'walking forward, natural walk cycle', 'ally_seraphine': 'walking forward, natural walk cycle',
        'ally_moussette': 'walking forward, natural walk cycle', 'ally_lysandre': 'walking forward, natural walk cycle'})
IDLE = 'standing idle in place, calm breathing, cape and hair moving slightly, weapon held, feet planted'
# v10.24.2 : Kael n'a pas de cape (sa vue de base) : la consigne générique en faisait apparaître une.
IDLE_BY = {'ally_kael': 'standing idle in place, calm breathing, hair moving slightly, weapon held, feet planted, no cape, no cloak, '
           'same outfit as the first frame, nothing added'}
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
AURA.update({'kael': 'swirling glowing orange fire and ember aura with sparks', 'seraphine': 'swirling glowing scarlet flame aura with sparks',
        'moussette': 'swirling glowing green leaves, petals and healing light aura', 'lysandre': 'swirling glowing green thorny vines and red leaves aura'})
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


# ---------------------------------------------------------------- v10.24.1 : bannière et révélation AVEC référence
# En 10.24, generate-with-style-v2 répondait 422 dès qu'on imposait une taille large (sa sortie est toujours carrée,
# déduite des images de style). Deux contournements, tous deux 100 % PixelLab, comparés à l'œil :
#   A « wide »   : generate-image-v2, qui accepte une taille non carrée (≤ 688×384 en 16:9), avec image de style
#                  (éveil de la Reine démone) + image de référence (portrait choisi du héros).
#   B « outpaint »: personnage carré en style Reine démone (generate-with-style-v2, réf. Reine démone + portrait),
#                  posé dans une toile au format final, puis le reste de la toile peint par inpaint-v3 (masque blanc =
#                  à peindre). Pillow ne fait que poser, masquer et recadrer.
# Sorties : pixellab1024/heroes/<id>/<kind>ref_<A|B>_vN.png ; choix dans pl1024_install.PICK (clé 'bannerref' / 'revealref').
WIDE_REF = {
    'hivria': ('the blizzard sorceress with long flowing white hair, crown of ice stalactites, midnight blue and silver robe, '
               'crystal staff with glowing cyan crystal', 'frozen night sky with pale aurora, snowy mountains, falling snowflakes, ice crystals'),
    'nyx': ('the void reaper assassin woman with short black hair and glowing violet eyes, dark purple hooded cloak, black leather armor, '
            'two curved violet void daggers', 'dark violet void sky with a giant shadowy centipede silhouette, purple mist, floating void shards'),
}
REF_SIZE = {'banner': (320, 128), 'reveal': (192, 256)}


def dq_style():
    im = Image.open(os.path.join(PX, 'awake', 'ally_demon_queen.webp')).convert('RGBA')
    return im.resize((im.width // 3, im.height // 3), Image.NEAREST)


def hero_ref(cid):
    p = Image.open(os.path.join(RAW, cid, f"hd_v{PICKS.get(cid, {}).get('hd', 0)}.png")).convert('RGBA')
    return p.crop(p.getbbox())


def ref_prompt(cid, kind):
    who, bg = WIDE_REF[cid]
    where = 'standing on the right side, left side open scenery' if kind == 'banner' else 'centered, dramatic heroic pose, light rays'
    return (f'pixel art gacha {"summon banner" if kind == "banner" else "legendary hero reveal splash art"}, {who}, {where}, {bg}, '
            'vivid saturated colors, crisp pixel art with dark outlines, no text, same pixel style as the demon queen style image')


def gen_wide_ref(cid, kind):
    d = os.path.join(RAW, cid); os.makedirs(d, exist_ok=True)
    if os.path.exists(os.path.join(d, f'{kind}ref_A_v0.png')): return f'{cid} {kind} (réf.) déjà là'
    W, H = REF_SIZE[kind]; dq = dq_style(); hr = hero_ref(cid); n = 0
    # A : generate-image-v2 à la taille finale, style + référence.
    for seed in (7, 21):
        body = {'description': ref_prompt(cid, kind), 'image_size': {'width': W, 'height': H}, 'no_background': False, 'seed': seed,
                'style_image': {'image': b64(dq), 'size': {'width': dq.width, 'height': dq.height}},
                'reference_images': [{'image': b64(hr), 'size': {'width': hr.width, 'height': hr.height},
                                      'usage_description': 'this exact character: same face, hair, costume and colors'}]}
        for im in images_of(wait(call('POST', '/generate-image-v2', body))):
            im.save(os.path.join(d, f'{kind}ref_A_v{n}.png')); n += 1
    # B : personnage carré (style Reine démone), puis extension de la toile par inpaint-v3.
    S = H if kind == 'banner' else W  # carré : hauteur de la bannière, largeur de la révélation
    m = 0
    for seed in (5, 17):
        sq = Image.new('RGBA', (S, S)); style = [dq, hr]
        chars = with_style(f'{WIDE_REF[cid][0]}, full body, heroic pose, crisp pixel art, same style as the demon queen reference', style, seed=seed)
        for ch in chars[:1]:
            ch = ch.crop(ch.getbbox()); k = min((S - 4) / ch.width, (S - 4) / ch.height)
            ch = ch.resize((max(1, int(ch.width * k)), max(1, int(ch.height * k))), Image.NEAREST)
            canvas = Image.new('RGBA', (W, H), (0, 0, 0, 255)); mask = Image.new('RGB', (W, H), 'white')
            x = W - ch.width - 8 if kind == 'banner' else (W - ch.width) // 2; y = H - ch.height
            canvas.alpha_composite(ch, (x, y))
            mask.paste((0, 0, 0), (x, y), ch.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
            body = {'description': ref_prompt(cid, kind), 'seed': seed, 'no_background': False, 'crop_to_mask': False,
                    'inpainting_image': {'image': b64(canvas), 'size': {'width': W, 'height': H}},
                    'mask_image': {'image': b64(mask), 'size': {'width': W, 'height': H}}}
            for im in images_of(wait(call('POST', '/inpaint-v3', body)))[:2]:
                im.save(os.path.join(d, f'{kind}ref_B_v{m}.png')); m += 1
    return f'{cid} {kind} (réf.) A:{n} B:{m}'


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
    jobs = [('walk', WALK[key], 8), ('attack', ATTACK[key], 8), ('cast', CAST[key], 12), ('idle', IDLE_BY.get(key, IDLE), 8)]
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
    elif mode in ('bannerref', 'revealref'):  # v10.24.1 : avec référence (Hivria, Nyx)
        with ThreadPoolExecutor(2) as ex: print(*ex.map(lambda c: gen_wide_ref(c, mode[:-3]), ids), sep='\n')
    elif mode == 'idlecand':  # v10.24.2 : candidats de repos → pixellab1024/heroes/<id>/idle_cand/s<graine>/  (idlecand kael 11 12 …)
        cid, seeds = sys.argv[2], [int(x) for x in sys.argv[3:]]
        def one(sd):
            out = os.path.join(RAW, cid, 'idle_cand', f's{sd}'); shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
            v = view(cid); key = f'ally_{cid}'
            body = {'first_frame': b64(v), 'last_frame': b64(v), 'frame_count': 8, 'seed': sd, 'no_background': True,
                    'description': IDLE_BY.get(key, IDLE), 'direction': 'east', 'view': 'side'}
            r = wait(call('POST', '/animate-pixminimax', body))
            for i, im in enumerate(r['images'][:9]): to_img(im).save(os.path.join(out, f'f{i}.png'))
            return f'{cid} idle s{sd} {len(r["images"])} images'
        with ThreadPoolExecutor(4) as ex: print(*ex.map(one, seeds), sep='\n')
    elif mode == 'anims':
        for c in ids: print(*run_anims(c), sep='\n')
    elif mode == 'install':
        import pl1024_install; pl1024_install.main(ids)

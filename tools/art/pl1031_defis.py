"""v10.31.0 (point L) : une illustration par défi du grand événement (Nuit du Grand Gel).
  python3 -I tools/art/pl1031_defis.py gen      fonds PixelLab -> tools/art/pixellab1031/<nom>.png
  python3 -I tools/art/pl1031_defis.py install  compose (plus proche voisin, 96x144) -> assets/ui/art1024/2027-01/chal_<nom>.png
Narvalorn = la VRAIE image du boss (frost_colossus_idle) posée sur un fond PixelLab. Clé : PIXELLAB_API_KEY (jamais écrite)."""
import os, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
RAW = os.path.join(HERE, 'pixellab1031'); DST = os.path.join(ROOT, 'assets', 'ui', 'art1024', '2027-01')
STYLE = ('16-bit fantasy pixel art, rich colors, clean 1px dark outline, soft light from top-left, no text, no letters, '
         'full frame edge to edge, no black bars, no border, vertical illustration, one clear subject in the center, icy night palette')
SPECS = {
  'mages': 'a glowing blue and violet magic summoning circle with runes on frozen ground, three hooded mages in robes standing around it casting spells, sparkles',
  'healer': 'a large red heart split in two broken halves with a crack and floating pieces, on a dark icy background, sad mood',
  'sixty': 'a big golden hourglass with sand running through, frost on the glass, on a dark icy background',
  'boss': 'stormy arctic sea at night, dark blue crashing waves, pack ice shards, green aurora in the sky, no creatures, no whale, no animals',
  'blessed': 'a bright golden holy light beam falling from the sky onto a snowy altar, glowing halo, sparkles and rays, divine blessing',
}
def gen():
    from pl939_api import call, images_of, wait
    os.makedirs(RAW, exist_ok=True)
    for n, p in SPECS.items():
        body = {'description': p + ', ' + STYLE, 'image_size': {'width': 128, 'height': 192}, 'no_background': False, 'seed': 1031,
                'outline': 'single color black outline', 'shading': 'medium shading', 'detail': 'highly detailed'}
        try: images_of(wait(call('POST', '/create-image-pixflux', body)))[0].save(os.path.join(RAW, n + '.png')); print(n, 'ok')
        except Exception as e: print(n, 'ERREUR', str(e)[:200])
def install():
    for n in SPECS:
        im = Image.open(os.path.join(RAW, n + '.png')).convert('RGB').quantize(colors=48, dither=Image.Dither.NONE).convert('RGBA').resize((96, 144), Image.NEAREST)
        if n == 'boss':
            sh = Image.open(os.path.join(ROOT, 'assets/world-boss/frost_colossus/frost_colossus_idle.png')).convert('RGBA')
            f = sh.crop((0, 0, 256, 256)); f = f.crop(f.getbbox()); w = 96; f = f.resize((w, round(f.height * w / f.width)), Image.NEAREST)
            im.alpha_composite(f, (0, 144 // 2 - f.height // 2 + 6))
        im.save(os.path.join(DST, f'chal_{n}.png'))
if __name__ == '__main__': {'gen': gen, 'install': install}[sys.argv[1]]()

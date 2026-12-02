"""v10.32.0 (point C) : vignette Expédition de la Nuit du Grand Gel : une vraie scène (route enneigée qui part du village et monte
vers le palais de glace, l'équipe qui avance), même style que tile_boss / tile_survival (PixelLab, 320x160).
  python3 -I tools/art/pl1032_expedition.py gen [seeds...]   candidats -> tools/art/pixellab1032/cand/
  python3 -I tools/art/pl1032_expedition.py install <seed>   quantifie (64 couleurs), x2 plus proche voisin -> tile_adventure.png
Clé : PIXELLAB_API_KEY (jamais affichée ni écrite)."""
import os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import pl1024_menus as M  # noqa: E402
CAND = os.path.join(HERE, 'pixellab1032', 'cand')
DST = os.path.join(ROOT, 'assets', 'ui', 'art1024', '2027-01', 'tile_adventure.png')
PROMPT = ('snowy winding road seen from a low angle at night: in the bottom left a small cozy wooden village with snowy roofs and warm yellow windows, '
          'a snow-covered road curving up through snowy pine trees toward a huge glowing blue ice palace with crystal towers on a hill at the top right, '
          'green aurora in the starry sky, a small party of four tiny adventurers (warrior, mage, archer, healer) with cloaks walking in a line on the road, seen from behind, '
          'snowflakes, no text, full frame edge to edge, no black bars')
def gen_one(s):
    from pl939_api import call, images_of, wait
    body = {'description': PROMPT + ', ' + M.STYLE, 'image_size': {'width': 160, 'height': 80}, 'no_background': False, 'seed': int(s),
            'outline': 'single color black outline', 'shading': 'medium shading', 'detail': 'highly detailed'}
    try: im = images_of(wait(call('POST', '/create-image-pixflux', body)))[0]
    except Exception as e: return f'{s} ERREUR {str(e)[:200]}'
    os.makedirs(CAND, exist_ok=True); im.save(os.path.join(CAND, f'exp@{s}.png')); return f'{s} ok'
def install(seed):
    im = Image.open(os.path.join(CAND, f'exp@{seed}.png')).convert('RGB')
    q = im.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    M.fit(q, (320, 160)).save(DST, optimize=True); print('->', DST)
if __name__ == '__main__':
    if sys.argv[1] == 'gen':
        with ThreadPoolExecutor(4) as ex:
            for r in ex.map(gen_one, sys.argv[2:] or ['1','2','3','4']): print(r)
    else: install(sys.argv[2])

"""v10.26.0 : orientation des animations de Bram et Hivria (même score que check_orientation.py, qui ne couvre que les
monstres). Référence : le sprite du jeu assets/sprites/ally_<id>.png (tourné vers la droite). Score > 0 : même sens.
  python3 -I tools/art/check_orientation_1026.py
"""
import glob, os, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from check_orientation import _grid, score  # noqa: E402
# Vérifiées à l'œil (planche v10.26.0) : Bram regarde bien à droite ; c'est la cape qui s'envole vers la gauche pendant
# le coup de marteau qui fait baisser le score.
VU_CORRECT = {('ally_bram', 'attack'): {2, 4, 5, 6, 7}}
bad = 0
for k in ['ally_bram', 'ally_hivria']:
    base = Image.open(os.path.join(ROOT, 'assets', 'sprites', f'{k}.png')).convert('RGBA')
    bg, mg = _grid(base), _grid(base.transpose(Image.FLIP_LEFT_RIGHT))
    for a in ['idle', 'walk', 'attack', 'cast']:
        fs = sorted(glob.glob(os.path.join(HERE, 'pixellab', 'anim_allies', f'{k}_{a}', 'f*.png')), key=lambda p: int(os.path.basename(p)[1:-4]))
        sc = [score(Image.open(f).convert('RGBA'), bg, mg) for f in fs]
        low = [(i, round(s, 3)) for i, s in enumerate(sc) if s < 0 and i not in VU_CORRECT.get((k, a), ())]
        bad += len(low)
        print(f'{k} {a}: {len(fs)} images, score min {min(sc):+.3f}', 'DOUTE ' + str(low) if low else 'ok')
print('aucun doute' if not bad else f'{bad} image(s) douteuse(s)')
sys.exit(1 if bad else 0)

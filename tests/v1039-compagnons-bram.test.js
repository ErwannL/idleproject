// v10.39.0 (agent 2) : Bram redessiné au style des 20 compagnons d'origine, éveils de Bram et Hivria par awaken().
// Contrôles au pixel avec Python + Pillow (outils d'art du dépôt) ; ignorés si absents.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { HD_PX } from '../src/data/hd-px.js';

const PX = 'assets/hd/px/';

test('Bram et Hivria : illustration, vignette et éveil présents, dans HD_PX', () => {
  for (const id of ['bram', 'hivria']) {
    assert.ok(HD_PX.has(`ally_${id}`));
    for (const sub of ['', 'thumb/', 'awake/']) assert.ok(existsSync(`${PX}${sub}ally_${id}.webp`), `${sub}ally_${id}`);
  }
});

const PY = `
import sys
from PIL import Image
PX = '${PX}'
def load(p): return Image.open(PX + p).convert('RGBA')
def grid(im, k):
    """Part des blocs k×k (alignés sur la boîte du personnage) d'une seule couleur : ~1 pour du pixel art franc."""
    bb = im.getbbox(); px = im.load(); u = t = 0
    for y in range(bb[1], bb[3] - k + 1, k):
        for x in range(bb[0], bb[2] - k + 1, k):
            c = px[x, y]
            if not c[3]: continue
            t += 1; u += all(px[x + i, y + j] == c for i in range(0, k, 3) for j in range(0, k, 3))
    return u / max(1, t)
err = []
for c in ('bram', 'hivria'):
    n = load('ally_%s.webp' % c); th = load('thumb/ally_%s.webp' % c); aw = load('awake/ally_%s.webp' % c)
    for name, im, m in (('normal', n, 27), ('vignette', th, 9), ('éveil', aw, 27)):
        bb = im.getbbox(); w, h = im.size
        if min(bb[0], bb[1], w - bb[2], h - bb[3]) < m: err.append('%s %s : touche le bord %s' % (c, name, bb))
    # pixel d'art de 12 px (grande image), alpha franc, comme les 20 d'origine
    if grid(n, 12) < 0.97: err.append('%s : pas de grille de 12 px (%.2f)' % (c, grid(n, 12)))
    if any(0 < a < 255 for a in n.getchannel('A').get_flattened_data()): err.append('%s : alpha non franc' % c)
    # vignette = grande image / 3
    if (th.width * 3, th.height * 3) != n.size: err.append('%s : vignette %s ≠ grande / 3 %s' % (c, th.size, n.size))
    # hauteur du personnage comme les 20 d'origine (≈ 660 à 760 px)
    bb = n.getbbox()
    if not 650 <= bb[3] - bb[1] <= 770: err.append('%s : hauteur %d' % (c, bb[3] - bb[1]))
    # éveil : liseré de l'élément Eau (awaken), pas de bloc carré, pas de bande vide en haut
    bb = aw.getbbox(); a = list(aw.getchannel('A').get_flattened_data())
    semi = sum(1 for v in a if 0 < v < 255) / len(a)
    if semi > 0.09: err.append('%s éveil : %.3f de pixels semi-transparents (bloc ?)' % (c, semi))
    blue = sum(1 for p in aw.get_flattened_data() if p[3] and p[:3] == (70, 180, 255))
    if blue < 5000: err.append('%s éveil : liseré Eau absent (%d)' % (c, blue))
    if bb[1] > 40: err.append('%s éveil : %d px vides en haut' % (c, bb[1]))
    # coins de la boîte vides (le liseré suit la silhouette au lieu de remplir un rectangle)
    px = aw.load(); corners = [px[x, y][3] for x in (bb[0], bb[2] - 1) for y in (bb[1], bb[3] - 1)]
    if sum(1 for v in corners if v) > 2: err.append('%s éveil : coins pleins (bloc carré)' % c)
    if not (n.width < aw.width < n.width * 1.2 and n.height < aw.height < n.height * 1.2): err.append('%s éveil : taille %s' % (c, aw.size))
print('\\n'.join(err) or 'ok'); sys.exit(1 if err else 0)
`;

test('Bram et Hivria : pixel 12, marge, éveil awaken() sans bloc ni bande vide', (t) => {
  const r = spawnSync('python3', ['-I', '-c', PY], { encoding: 'utf8' });
  if (r.error || /No module named 'PIL'/.test(r.stderr)) { t.skip('Python + Pillow absents'); return; }
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('les sprites de combat de Bram et Hivria ne changent pas (aucun fichier de rendu touché)', () => {
  const r = spawnSync('git', ['diff', '--name-only', 'HEAD', '--', 'assets/sprites', 'src/render'], { encoding: 'utf8' });
  if (r.error) return;
  assert.equal(r.stdout.split('\n').filter((f) => /ally_(bram|hivria)|art-anim-allies/.test(f)).length, 0, r.stdout);
});

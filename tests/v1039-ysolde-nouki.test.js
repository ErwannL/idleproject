// v10.39.0 (compagnons, partie C) : illustrations d'Ysolde (ally_aurora_blade) et Nouki (ally_snow_hunter) au style des
// 20 compagnons d'origine (pixel d'art 12 px, marge 30 px), vignettes, éveils (awaken() de tools/art/pl10_fiches.py)
// et image de la page du Festival (aurora_ysolde.png, 256 × 256, rien ne touche les bords).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const KEYS = ['ally_aurora_blade', 'ally_snow_hunter'];
const FILES = KEYS.flatMap((k) => [`assets/hd/px/${k}.webp`, `assets/hd/px/thumb/${k}.webp`, `assets/hd/px/awake/${k}.webp`])
  .concat('assets/ui/art1022/aurora_ysolde.png');

test('v10.39 Ysolde et Nouki : les 7 images existent', () => {
  for (const f of FILES) assert.ok(existsSync(f), f);
});

// Contrôles au pixel avec Python + Pillow (outils d'art du dépôt) ; ignorés si absents.
const PY = `
import sys
from PIL import Image
KEYS = ${JSON.stringify(KEYS)}
def info(p):
    im = Image.open(p).convert('RGBA'); a = im.getchannel('A'); w, h = im.size
    al = a.tobytes(); bb = a.getbbox(); vis = sum(1 for v in al if v)
    semi = sum(1 for v in al if 0 < v < 255)
    return im, w, h, bb, semi / max(1, vis)
err = []
# Part de pixels semi-transparents des éveils : la recette awaken() en donne 14 à 18 % des pixels visibles chez les
# 20 d'origine (aura alpha 200 et frange alpha 110) ; on exige de rester dans cette plage (au plus la Lame rose + 1 point).
ref = max(info('assets/hd/px/awake/ally_%s.webp' % n)[4] for n in ('squire', 'dwarf', 'azure_paladin', 'rose_blade')) + 0.01
for k in KEYS:
    im, w, h, bb, semi = info('assets/hd/px/%s.webp' % k)
    th, tw, thh, tbb, _ = info('assets/hd/px/thumb/%s.webp' % k)
    if bb != (30, 30, w - 30, h - 30): err.append('%s : marge de 30 px attendue %s' % (k, bb))
    if not 700 <= bb[3] - bb[1] <= 760: err.append('%s : hauteur du personnage %d' % (k, bb[3] - bb[1]))
    if semi > 0: err.append('%s : pixels semi-transparents dans l illustration' % k)
    if (w, h) != (tw * 3, thh * 3) or th.resize((w, h), Image.NEAREST).tobytes() != im.tobytes(): err.append('%s : illustration = vignette x3 attendue' % k)
    # pixel d'art de 12 px : chaque bloc 12x12 (aligné sur la marge de 30 px) est d'une seule couleur
    px = im.load(); bad = 0
    for y in range(30, h - 30, 12):
        for x in range(30, w - 30, 12):
            c = px[x, y]
            if any(px[x + dx, y + dy] != c for dx in (0, 11) for dy in (0, 11)): bad += 1
    if bad: err.append('%s : %d blocs de 12 px non uniformes' % (k, bad))
    aw, aww, awh, abb, asemi = info('assets/hd/px/awake/%s.webp' % k)
    if min(abb[0], abb[1], aww - abb[2], awh - abb[3]) < 15: err.append('%s : éveil touche un bord %s' % (k, abb))
    if asemi > ref: err.append('%s : éveil %.1f %% semi-transparent (référence %.1f %%)' % (k, asemi * 100, ref * 100))
    if abb[1] > 0.15 * awh: err.append('%s : bande vide en haut de l éveil' % k)
ev, w, h, bb, _ = info('assets/ui/art1022/aurora_ysolde.png')
if (w, h) != (256, 256) or min(bb[0], bb[1], w - bb[2], h - bb[3]) < 16: err.append('aurora_ysolde.png : marge %s' % (bb,))
print('\\n'.join(err) or 'ok'); sys.exit(1 if err else 0)
`;

test('v10.39 Ysolde et Nouki : pixel 12, marges, éveils sans bord touché ni bande vide', (t) => {
  const r = spawnSync('python3', ['-I', '-c', PY], { encoding: 'utf8' });
  if (r.error || /No module named 'PIL'/.test(r.stderr)) { t.skip('Python + Pillow absents'); return; }
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

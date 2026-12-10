// v10.27.0 (partie A item 2, partie E) : liseré des éveils de Bram et Hivria ; bannière du Grand Gel ≠ tuile World Boss.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const AW = 'assets/hd/px/awake/';
const GG = 'assets/ui/art1024/2027-01/';

function size(path) {
  const b = readFileSync(path);
  if (b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  assert.equal(b.toString('ascii', 8, 12), 'WEBP', path);
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test('v10.27 art : tailles des images', () => {
  // v10.39 : éveils de Bram et Hivria refaits par awaken() (comme les 20 d'origine) : un peu plus grands que
  // l'illustration normale (aura et marge), de moins de 20 %.
  for (const c of ['bram', 'hivria']) {
    const [aw, ah] = size(AW + `ally_${c}.webp`), [nw, nh] = size(`assets/hd/px/ally_${c}.webp`);
    assert.ok(aw >= nw && ah >= nh && aw <= nw * 1.2 && ah <= nh * 1.2, `${c} : éveil ${aw}×${ah}, illustration ${nw}×${nh}`);
  }
  assert.deepEqual(size(GG + 'key.png'), [1100, 300]);
  assert.deepEqual(size(GG + 'banner.png'), [960, 240]);
  assert.deepEqual(size(GG + 'tile_boss.png'), [320, 160]);
});

// Contrôles au pixel avec Python + Pillow (outils d'art du dépôt) ; ignorés si absents.
const PY = `
import sys
from PIL import Image
# v10.41 : éveils nettoyés, marge mini 15 px comme v1039-compagnons-art (avant 30).
# v10.39 : liseré de l'élément Eau (awaken() de tools/art/pl10_fiches.py), bleu (70, 180, 255).
def gold(p): return p[3] and abs(p[0] - 70) < 30 and abs(p[1] - 180) < 30 and p[2] > 220
for c in ('bram', 'hivria'):
    im = Image.open('${AW}ally_%s.webp' % c).convert('RGBA'); w, h = im.size; px = im.load()
    # premier pixel visible depuis chaque bord, sur la ligne / colonne du milieu du personnage = le liseré doré
    bb = im.getbbox(); my = (bb[1] + bb[3]) // 2; mx = (bb[0] + bb[2]) // 2
    hits = 0
    for x in range(w):
        if px[x, my][3]: hits += gold(px[x, my]); break
    for x in range(w - 1, -1, -1):
        if px[x, my][3]: hits += gold(px[x, my]); break
    edge = [px[x, y] for y in range(h) for x in range(w) if px[x, y][3] and (x in (bb[0], bb[2] - 1) or y in (bb[1], bb[3] - 1))]
    gr = sum(bool(gold(p)) for p in edge) / max(1, len(edge))
    gp = sum(1 for p in im.getdata() if gold(p))
    if hits < 1 or gr < 0.4 or gp < 5000 or bb[0] < 15 or bb[2] > w - 15: print('FAIL', c, hits, gr, gp, bb); sys.exit(1)
def small(p): return Image.open('${GG}' + p).convert('RGB').resize((64, 32), Image.BOX)
def diff(a, b): return sum(abs(x - y) for p, q in zip(a.getdata(), b.getdata()) for x, y in zip(p, q)) / (64 * 32 * 3)
t = small('tile_boss.png'); k = small('key.png'); bn = small('banner.png')
if diff(k, t) < 25 or diff(bn, t) < 25: print('FAIL bannière trop proche de la tuile', diff(k, t), diff(bn, t)); sys.exit(1)
print('ok')
`;

test('v10.27 art : liseré (Eau) des éveils, bannière différente de la tuile World Boss', (t) => {
  const r = spawnSync('python3', ['-I', '-c', PY], { encoding: 'utf8' });
  if (r.error || /No module named 'PIL'/.test(r.stderr)) { t.skip('Python + Pillow absents'); return; }
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

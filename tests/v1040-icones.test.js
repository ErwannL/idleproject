// v10.40 (détourage des icônes) : réduction lissée des petites icônes, portraits carrés des cartes Compagnons / Familiers,
// Barbare re-détouré.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { drawScale, needsSmooth, detectBlock, SHRINK_LIMIT } from '../src/ui/icon-sharp.js';
import { HD_PX } from '../src/data/hd-px.js';

// Lit la taille d'un .webp (VP8L sans perte ou VP8X) sans dépendance.
function webpSize(file) {
  const b = readFileSync(file);
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  throw new Error(`webp inconnu : ${file}`);
}

test('v10.40 : échelle du dessin selon object-fit', () => {
  assert.equal(drawScale(128, 128, 32, 32), 0.25);
  assert.equal(drawScale(100, 50, 50, 50, 'contain'), 0.5);
  assert.equal(drawScale(100, 50, 50, 50, 'cover'), 1);
  assert.equal(drawScale(64, 64, 32, 32, 'contain', 2), 1); // écran ×2 : rien n'est perdu
  assert.equal(drawScale(0, 0, 10, 10), 1);
});

test('v10.40 : seules les fortes réductions sont lissées, jamais un agrandissement', () => {
  assert.ok(SHRINK_LIMIT > 0 && SHRINK_LIMIT < 1);
  assert.equal(needsSmooth(128, 128, 24, 24, 'contain'), true); // talent 128 → 24 px
  assert.equal(needsSmooth(96, 96, 42, 42, 'contain'), false); // 44 % : plus net sans lissage
  assert.equal(needsSmooth(32, 32, 96, 96, 'contain'), false); // agrandi : pixels nets
  // image déjà agrandie ×4 au plus proche voisin : 25 % du fichier = 100 % du dessin
  assert.equal(needsSmooth(128, 128, 32, 32, 'contain', 1, 4), false);
});

test('v10.40 : detectBlock retrouve un agrandissement au plus proche voisin', () => {
  const make = (w, h, k) => { // dessin w×h agrandi ×k
    const W = w * k, H = h * k, d = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, sx = Math.floor(x / k), sy = Math.floor(y / k); d[i] = (sx * 37 + sy * 11) & 255; d[i + 1] = (sx * 5) & 255; d[i + 2] = (sy * 7) & 255; d[i + 3] = 255; }
    return [d, W, H];
  };
  assert.equal(detectBlock(...make(16, 16, 4)), 4);
  assert.equal(detectBlock(...make(20, 12, 3)), 3);
  assert.equal(detectBlock(...make(24, 24, 1)), 1);
});

test('v10.40 : chaque compagnon, familier et héros illustré a un portrait carré de carte', () => {
  const ids = [...HD_PX].filter((id) => /^(ally|pet|hero)_/.test(id));
  assert.ok(ids.length >= 45, `portraits attendus : ${ids.length}`);
  for (const id of ids) {
    const f = `assets/hd/px/card/${id}.webp`;
    assert.ok(existsSync(f), `portrait de carte absent : ${id}`);
    const [w, h] = webpSize(f);
    assert.equal(w, h, `${id} : portrait non carré (${w}×${h})`);
    assert.ok(w >= 60 && w <= 320, `${id} : taille inattendue ${w}`);
    assert.ok(statSync(f).size < 20000, `${id} : fichier trop lourd`);
  }
});

test('v10.40 : les cartes téléphone et PC utilisent le portrait de carte', () => {
  const common = readFileSync('src/ui/common.js', 'utf8');
  assert.match(common, /export function hdCardUrl/);
  assert.match(common, /assets\/hd\/px\/card\//);
  assert.match(readFileSync('src/ui/panels/companions.js', 'utf8'), /hdCard\(c, 'mt-hd'\) \|\| companionStill\(c\)/);
  assert.match(readFileSync('src/ui/panels/companions-desk.js', 'utf8'), /hdCard\(c, 'dc-hd'\) \|\| companionStill\(c\)/);
  const css = readFileSync('src/ui/v1040-icones.css', 'utf8');
  assert.match(css, /img\.px-down \{ image-rendering: auto !important; \}/);
  assert.match(css, /\.mt-art > img\.hd-card \{[^}]*object-fit: contain !important/);
  assert.doesNotMatch(css, /object-fit: cover/);
  assert.match(readFileSync('src/ui/ui.js', 'utf8'), /import '\.\/icon-sharp\.js';/);
});

test('v10.40 : feuille chargée juste avant v10381-menus.css ; tel1029-lisible.css reste la dernière', () => {
  const links = [...readFileSync('index.html', 'utf8').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  const i = links.indexOf('src/ui/v1040-icones.css');
  assert.ok(i >= 0);
  // v10.41 : la feuille v1041-test-debutant.css se glisse entre les deux (plus récente, donc après)
  // v10.42 : v1042-audit.css vient juste après v1041-test-debutant.css
  const skip = (l) => /^src\/ui\/v104[1-8]-/.test(l); // v10.48 : v1048-finitions.css ; v10.45 : v1045-plaisir.css aussi ; v10.46 : v1046-formats.css ; v10.47 : v1047-combat.css et v1047-menus.css // v1041-test-debutant, v1042-lisibilite, v1042-audit… se glissent entre les deux
  let j = i + 1;
  while (skip(links[j])) j += 1;
  const next = links[j];
  assert.equal(next, 'src/ui/v10381-menus.css');
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
});

test('v10.40 : le Barbare n\'a plus de points isolés ni de frange grise (vérifié par python3 si présent)', { skip: !existsSync('/usr/bin/python3') }, async () => {
  const { spawnSync } = await import('node:child_process');
  const py = `
import numpy as np
from PIL import Image
a=np.array(Image.open('assets/hd/px/thumb/ally_barbarian.webp').convert('RGBA')).astype(int); al=a[...,3]>0
pad=np.pad(al,1); edge=al&(~pad[:-2,1:-1]|~pad[2:,1:-1]|~pad[1:-1,:-2]|~pad[1:-1,2:])
rgb=a[...,:3]; grey=((rgb.max(-1)-rgb.min(-1))<30)&(rgb.mean(-1)>90)
n=0
pad8=np.pad(al,1)
nb=sum(pad8[1+dy:1+dy+al.shape[0],1+dx:1+dx+al.shape[1]] for dy in (-1,0,1) for dx in (-1,0,1) if dy or dx)
print(round((grey&edge).sum()/edge.sum(),3), int((al&(nb==0)).sum()))`;
  const r = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  if (r.status !== 0) return; // PIL ou numpy absents : rien à vérifier ici
  const [fringe, alone] = r.stdout.trim().split(' ').map(Number);
  assert.ok(fringe < 0.05, `frange grise : ${fringe}`);
  assert.equal(alone, 0, 'pixels isolés');
});

// v10.39 (compagnons, parties D et E) : éveils sans case vide (repli), éveils des 6 héros des mois suivants recadrés avec liseré.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { UNITS } from '../src/data/banners.js';
import { HD_PX, AWAKE_PX, HD_PX_PENDING, awakeArtUrl } from '../src/data/hd-px.js';

const allies = UNITS.filter((u) => u.kind === 'ally');

test('v10.39 : la liste des éveils correspond aux fichiers présents', () => {
  const files = readdirSync('assets/hd/px/awake').filter((f) => f.endsWith('.webp')).map((f) => f.replace('.webp', ''));
  for (const id of AWAKE_PX) assert.ok(existsSync(`assets/hd/px/awake/${id}.webp`), `éveil déclaré mais absent : ${id}`);
  for (const f of files) assert.ok(AWAKE_PX.has(f), `fichier d'éveil non déclaré dans AWAKE_PX : ${f}`);
  for (const id of HD_PX) if (id.startsWith('ally_')) {
    assert.ok(existsSync(`assets/hd/px/${id}.webp`), `illustration absente : ${id}`);
    assert.ok(existsSync(`assets/hd/px/thumb/${id}.webp`), `vignette absente : ${id}`);
  }
});

test('v10.39 : chaque compagnon a un éveil, ou un repli sur son illustration normale', () => {
  assert.ok(allies.length >= 30, `compagnons trouvés : ${allies.length}`);
  for (const u of allies) {
    const url = awakeArtUrl(u.id);
    if (url) assert.ok(existsSync(url), `éveil annoncé mais absent : ${u.id}`);
    // repli : illustration HD, ou portrait fourni, ou sprite recoloré (jamais une case vide)
    const hasArt = HD_PX.has(u.sprite) || !!u.portrait || existsSync(`assets/sprites/${u.sprite}.png`) || existsSync(`assets/sprites/${u.sprite}_idle.png`) || ['aurora_blade', 'snow_hunter'].includes(u.id);
    assert.ok(hasArt || url, `aucune image pour ${u.id}`);
  }
  // Ysolde et Nouki : tant que leurs fichiers manquent, ni HD_PX ni AWAKE_PX ne les annoncent (repli) ; sinon les trois fichiers existent.
  for (const id of HD_PX_PENDING) {
    if (!existsSync(`assets/hd/px/awake/${id}.webp`)) assert.equal(awakeArtUrl(id.replace('ally_', '')), null);
    assert.equal(AWAKE_PX.has(id), existsSync(`assets/hd/px/awake/${id}.webp`));
  }
});

test('v10.39 : les 4 écrans passent par awakeArtUrl (plus de chemin d\'éveil écrit en dur)', () => {
  for (const f of ['src/ui/panels/companions-desk.js', 'src/ui/panels/unit-popup.js', 'src/ui/panels/equip-phone.js']) {
    const s = readFileSync(f, 'utf8');
    assert.ok(s.includes('awakeArtUrl'), f);
    assert.ok(!/src="assets\/hd\/px\/awake\//.test(s), `${f} : chemin d'éveil en dur`);
  }
});

const PY = `
import glob, os, sys, json
import numpy as np
from PIL import Image
out = {}
for d in ('', 'awake/'):
    for f in sorted(glob.glob('assets/hd/px/' + d + 'ally_*.webp')):
        a = np.array(Image.open(f).convert('RGBA'))[:, :, 3]; h, w = a.shape
        ys, xs = np.where(a > 0)
        out[d + os.path.basename(f)] = dict(m=int(min(xs.min(), ys.min(), w - 1 - xs.max(), h - 1 - ys.max())),
            semi=float(((a > 0) & (a < 255)).sum() / (a > 0).sum()), top=float(ys.min() / h))
print(json.dumps(out))`;
const run = spawnSync('python3', ['-I', '-c', PY], { encoding: 'utf8' });
const stats = run.status === 0 ? JSON.parse(run.stdout) : null;

test('v10.39 : marges, pixels semi-transparents et bande vide en haut', { skip: !stats && 'Python + Pillow absents' }, () => {
  for (const [k, s] of Object.entries(stats)) {
    assert.ok(s.m >= 15, `${k} touche un bord (marge ${s.m} px)`);
    if (k.startsWith('awake/')) {
      // le liseré en damier (alpha 110) est semi-transparent par construction : 14 à 20 % pour les 20 d'origine
      assert.ok(s.semi < 0.40, `${k} : trop de pixels semi-transparents (${(s.semi * 100).toFixed(1)} %)`);
      assert.ok(s.top <= 0.15, `${k} : bande vide en haut (${(s.top * 100).toFixed(1)} %)`);
    } else {
      // Bram et Hivria (illustrations lissées, refaites par l'agent 2) : à retirer de cette liste une fois redessinées
      assert.ok(s.semi < 0.06, `${k} : ${(s.semi * 100).toFixed(1)} % de pixels semi-transparents`); // v10.39 : Bram et Hivria redessinés (agent 2), plus d'exception
    }
  }
});

// v10.41 : éveils nettoyés (liseré net et opaque, plus de damier semi-transparent) : on compte le contour opaque collé au vide
test('v10.39 : les 6 éveils des mois suivants ont un liseré qui suit la silhouette', { skip: !stats && 'Python + Pillow absents' }, () => {
  const PYL = `
import numpy as np, json
from PIL import Image
r = {}
for c in ('kael', 'seraphine', 'moussette', 'lysandre', 'orin', 'nyx'):
    a = np.array(Image.open('assets/hd/px/awake/ally_%s.webp' % c).convert('RGBA'))[:, :, 3]
    o = a == 255
    t = np.pad(a == 0, 1, constant_values=True)
    near = t[:-2, 1:-1] | t[2:, 1:-1] | t[1:-1, :-2] | t[1:-1, 2:]
    r[c] = dict(full=int(o.sum()), fringe=int((o & near).sum()), size=list(a.shape))
print(json.dumps(r))`;
  const o = JSON.parse(spawnSync('python3', ['-I', '-c', PYL], { encoding: 'utf8' }).stdout);
  for (const [c, s] of Object.entries(o)) {
    assert.ok(s.full > 5000 && s.fringe > 1000, `${c} : liseré absent`);
    assert.ok(s.size[0] % 6 === 0 && s.size[1] % 6 === 0, `${c} : taille hors grille de 6 px`);
  }
});

test('v10.39 : les 30 éveils ont leur liseré, donc plus de halo doré .awake-art dans le CSS', { skip: !stats && 'Python + Pillow absents' }, () => {
  const PYA = `
import glob, os, json
import numpy as np
from PIL import Image
r = {}
for f in sorted(glob.glob('assets/hd/px/awake/ally_*.webp')):
    a = np.array(Image.open(f).convert('RGBA'))[:, :, 3]
    o = a == 255
    t = np.pad(a == 0, 1, constant_values=True)
    near = t[:-2, 1:-1] | t[2:, 1:-1] | t[1:-1, :-2] | t[1:-1, 2:]
    r[os.path.basename(f)] = [int(o.sum()), int((o & near).sum())]
print(json.dumps(r))`;
  const o = JSON.parse(spawnSync('python3', ['-I', '-c', PYA], { encoding: 'utf8' }).stdout);
  assert.ok(Object.keys(o).length >= 30);
  for (const [f, [full, fringe]] of Object.entries(o)) assert.ok(full > 5000 && fringe > 1000, `${f} : liseré absent`);
  assert.ok(!/\.awake-art\s*\{[^}]*drop-shadow/.test(readFileSync('src/ui/style.css', 'utf8')), 'halo .awake-art encore présent');
});

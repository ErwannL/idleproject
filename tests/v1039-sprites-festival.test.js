// v10.39 : vrais sprites de combat d'Ysolde (ally_aurora_blade) et de Nouki (ally_snow_hunter), dessinés par PixelLab
// (tools/art/pixellab1039/sprites/pl1039_sprites.py) dans le gabarit de la Lame rose et de l'Archère elfe : vue 64 × 64,
// repos + 2 pas (art.js), marche et attaque (art-anim-allies.js), repos, compétence, ultime, coup reçu et victoire
// (art-anim-allies-extra.js). Plus de copie recolorée pour ces deux-là (Pompon garde la sienne).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { ART } from '../src/render/art.js';
import { ALLY_ANIMS } from '../src/render/art-anim-allies.js';
import * as EXTRA from '../src/render/art-anim-allies-extra.js';
import { FESTIVAL_RECOLOR } from '../src/data/festival-units.js';

const PAIRS = { ally_aurora_blade: 'ally_rose_blade', ally_snow_hunter: 'ally_elf_archer' };
const BASE = ['walk', 'attack'];
const MORE = ['idle', 'cast', 'ultimate', 'hurt', 'victory'];
const rowsOf = (e) => e.rows.map((r) => r.replace(/`(.)(\d+)`/g, (_, c, n) => c.repeat(Number(n))));

test('v10.39 sprites : les fichiers existent (repos, pas, planches d\'animation, vue de référence)', () => {
  for (const k of Object.keys(PAIRS)) {
    for (const s of ['', '_w1', '_w2', ...BASE.map((a) => `_${a}`), ...MORE.map((a) => `_${a}`)]) assert.ok(existsSync(`assets/sprites/${k}${s}.png`), `${k}${s}.png`);
    assert.ok(existsSync(`tools/art/pixellab/${k}.png`) && existsSync(`tools/art/pixellab/anim_allies/_ref/${k}.png`), `${k} : planche et vue`);
    for (const a of [...BASE, ...MORE]) assert.ok(existsSync(`tools/art/pixellab/anim_allies/${k}_${a}/f0.png`), `${k}_${a}`);
  }
});

test('v10.39 sprites : déclarés dans art.js, au gabarit de la référence (même hauteur à l\'écran, même démarche)', () => {
  for (const [k, ref] of Object.entries(PAIRS)) {
    for (const s of ['', '_w1', '_w2']) {
      const e = ART[k + s], r = ART[ref + s];
      assert.ok(e && r, `${k}${s} déclaré`);
      const rows = rowsOf(e);
      assert.ok(rows.every((x) => x.length === rows[0].length), `${k}${s} : grille rectangulaire`);
      assert.equal(e.gait, r.gait);
      // Hauteur affichée (lignes × échelle) : 48 px de jeu, comme la Lame rose et l'Archère elfe.
      assert.ok(Math.abs(rows.length * e.scale - r.rows.length * r.scale) < 1, `${k}${s} : ${rows.length * e.scale} vs ${r.rows.length * r.scale}`);
      assert.ok(e.pal && Object.keys(e.pal).length > 8, `${k}${s} : palette propre`);
    }
    assert.equal(ART[`${k}_w1`].rows.length, ART[k].rows.length);
  }
});

test('v10.39 sprites : mêmes animations que la référence (mêmes gestes, mêmes nombres d\'images, mêmes cadences)', () => {
  for (const [k, ref] of Object.entries(PAIRS)) {
    for (const a of BASE) {
      const e = ALLY_ANIMS[k]?.[a], r = ALLY_ANIMS[ref][a];
      assert.ok(e, `${k} ${a} déclaré`);
      assert.deepEqual([e.frames.length, e.fps, e.hit === undefined], [r.frames.length, r.fps, r.hit === undefined], `${k} ${a}`);
      for (const f of e.frames) assert.ok(f.startsWith(`${k}_${a}`), f);
    }
    for (const a of MORE) {
      const e = EXTRA.ALLY_ANIMS[k]?.[a], r = EXTRA.ALLY_ANIMS[ref][a];
      assert.ok(e, `${k} ${a} déclaré (extra)`);
      assert.deepEqual([e.frames.length, e.fps], [r.frames.length, r.fps], `${k} ${a}`);
    }
  }
});

test('v10.39 sprites : plus de recoloration pour Ysolde et Nouki (Pompon la garde)', async () => {
  assert.ok(!FESTIVAL_RECOLOR.ally_aurora_blade && !FESTIVAL_RECOLOR.ally_snow_hunter);
  assert.equal(FESTIVAL_RECOLOR.pet_pompon?.from, 'pet_kitsune');
  const { SPRITES } = await import('../src/render/sprites.js');
  const { RECOLOR_ANIMS } = await import('../src/render/recolor-units.js');
  await import('../src/render/ally-anim.js');
  for (const [k, ref] of Object.entries(PAIRS)) {
    assert.ok(SPRITES[k] && SPRITES[`${k}_attack0`], k);
    assert.ok(!RECOLOR_ANIMS[k], `${k} : pas de copie recolorée`);
    assert.notDeepEqual(SPRITES[k].rows, SPRITES[ref].rows, `${k} : dessin propre, pas la grille de ${ref}`);
  }
  assert.ok(SPRITES.pet_pompon, 'Pompon : copie recolorée gardée');
  const src = readFileSync('src/render/recolor-units.js', 'utf8') + readFileSync('src/data/festival-units.js', 'utf8');
  assert.ok(!/ally_aurora_blade:\s*\{\s*from/.test(src) && !/ally_snow_hunter:\s*\{\s*from/.test(src));
});

// Contrôles au pixel (Pillow) : PNG exportés = grilles d'art.js, vues 64 × 64 comme les références.
const PY = `
import json, sys
from PIL import Image
pairs = ${JSON.stringify(PAIRS)}
err = []
for k, ref in pairs.items():
    v, rv = Image.open('tools/art/pixellab/anim_allies/_ref/%s.png' % k), Image.open('tools/art/pixellab/anim_allies/_ref/%s.png' % ref)
    if v.size != rv.size: err.append('%s : vue %s / %s' % (k, v.size, rv.size))
    a = Image.open('assets/sprites/%s.png' % k).size
    for s in ('_w1', '_w2'):
        if Image.open('assets/sprites/%s%s.png' % (k, s)).size != a: err.append('%s%s : taille' % (k, s))
    for an in ('walk', 'attack', 'idle', 'cast', 'ultimate', 'hurt', 'victory'):
        st = Image.open('assets/sprites/%s_%s.png' % (k, an))
        if st.height != 64 or st.width % 64: err.append('%s_%s : planche %s' % (k, an, st.size))
    print(k, a)
dims = json.loads(sys.argv[1])
for k, (w, h) in dims.items():
    if Image.open('assets/sprites/%s.png' % k).size != (w, h): err.append('%s : PNG %s, art.js %s' % (k, Image.open('assets/sprites/%s.png' % k).size, (w, h)))
print('\\n'.join(err) or 'OK')
sys.exit(1 if err else 0)
`;
test('v10.39 sprites : PNG aux dimensions des grilles déclarées, vues 64 × 64 comme les références', (t) => {
  const dims = {};
  for (const k of Object.keys(PAIRS)) for (const s of ['', '_w1', '_w2']) { const r = rowsOf(ART[k + s]); dims[k + s] = [r[0].length, r.length]; }
  const r = spawnSync('python3', ['-c', PY, JSON.stringify(dims)], { encoding: 'utf8' });
  if (r.error || /No module named/.test(r.stderr)) return t.skip('python3 + Pillow absents');
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

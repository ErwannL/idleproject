// v10.24 (§ 1) : les 4 World Boss du mois dessinés (PixelLab, 256 px), colossaux, et leurs mécaniques comptées.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { EVENT_BOSSES, EVENT_BOSS_SHEETS } from '../src/data/grand-bosses.js';
import { createNewState } from '../src/core/state.js';
import { WorldBossFight } from '../src/core/world-boss.js';
import { fitColossal } from '../src/render/world-boss-scene.js';

test('les 4 boss sont dessinés : 12 planches de 256 px, une rangée, ready, sans silhouette', () => {
  for (const b of EVENT_BOSSES) {
    assert.equal(b.ready, true, b.id);
    assert.equal(b.colossal, true);
    assert.equal(b.art.frame, 256);
    assert.equal(b.art.unit, 0.5);
    assert.ok(!b.art.silhouette && !existsSync(`assets/world-boss/${b.id}/silhouette`));
    for (const a of EVENT_BOSS_SHEETS) {
      const file = `assets/world-boss/${b.id}/${b.id}_${a}.png`;
      const png = readFileSync(file);
      assert.equal(png.readUInt32BE(16), 256 * b.art.anims[a].n, file);
      assert.equal(png.readUInt32BE(20), 256, file);
    }
    assert.equal(b.art.eyes.beam.length, 13);
    assert.equal(b.art.eyes.beam[0].length, 4);
    const [bx, by, bw, bh] = b.art.box;
    assert.ok(bx >= 0 && by >= 0 && bx + bw <= 256 && by + bh <= 256, `${b.id} : box dans l'image`);
  }
});

test('cadrage colossal : tête dans la scène, jamais devant le héros, deux tiers droits sur téléphone', () => {
  for (const b of EVENT_BOSSES) {
    for (const phone of [false, true]) {
      const k0 = 1.21 * b.art.scale * b.art.unit;
      const { x, k } = fitColossal({ k: k0, box: b.art.box, head: b.art.head, sceneRight: 600, sceneLeft: phone ? -100 : 0, heroRight: 140, groundY: 300, foot: 250, phone, top: 10 });
      assert.ok(k <= k0 + 1e-9 && k > 0.3, `${b.id} : zoom ${k}`);
      assert.ok(x + b.art.box[0] * k >= 140 - 1, `${b.id} : corps après le héros`);
      const headY = 300 - (250 - b.art.head[1]) * k;
      assert.ok(headY >= 10 - 1, `${b.id} : tête sous le haut`);
      assert.ok(x + b.art.head[0] * k <= 600, `${b.id} : tête dans la largeur`);
      if (phone) assert.ok(x + b.art.box[0] * k >= -100 + 700 / 3 - 1, 'téléphone : deux tiers droits');
    }
  }
});

test('mécaniques : Prière interrompue (Sylvamante) et coups à la tête pendant l\'Éclipse (Nyxapode) renvoyés par le combat', () => {
  const state = createNewState(Date.UTC(2027, 2, 3));
  const syl = new WorldBossFight(state, { seed: 3, maxHp: 1e300, bossId: 'sylvan_abomination' });
  syl.phase = 2; // la Prière arrive à partir de la phase 66 %
  const r1 = syl.finish();
  assert.ok(Number.isInteger(r1.interrupts) && r1.interrupts >= 0, 'interrupts renvoyé');
  assert.equal(r1.headHits, undefined);
  const charged = syl.out.filter((e) => e.type === 'interrupted' || e.type === 'chargeHit').length;
  assert.ok(charged > 0, 'la Prière a été lancée');
  assert.equal(syl.out.filter((e) => e.type === 'interrupted').length, r1.interrupts);
  const nyx = new WorldBossFight(state, { seed: 3, maxHp: 1e3, bossId: 'void_archon' });
  const r2 = nyx.finish();
  assert.ok(Number.isInteger(r2.headHits), 'headHits renvoyé');
  if (r2.phase >= 2) assert.ok(r2.headHits > 0, 'Éclipse franchie : la tête a été visée');
  assert.equal(r2.interrupts, undefined);
});

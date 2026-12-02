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
    assert.equal(b.art.frame, b.id === 'frost_colossus' ? 320 : 256); // v10.31 (H) : Narvalorn en cases de 320 px
    assert.equal(b.art.unit, 0.5);
    assert.ok(!b.art.silhouette && !existsSync(`assets/world-boss/${b.id}/silhouette`));
    for (const a of EVENT_BOSS_SHEETS) {
      const file = `assets/world-boss/${b.id}/${b.id}_${a}.png`;
      const png = readFileSync(file);
      assert.equal(png.readUInt32BE(16), b.art.frame * b.art.anims[a].n, file);
      assert.equal(png.readUInt32BE(20), b.art.frame, file);
    }
    assert.equal(b.art.eyes.beam.length, 13);
    assert.equal(b.art.eyes.beam[0].length, 4);
    const [bx, by, bw, bh] = b.art.box;
    assert.ok(bx >= 0 && by >= 0 && bx + bw <= b.art.frame && by + bh <= b.art.frame, `${b.id} : box dans l'image`);
  }
});

test('cadrage colossal : tête dans la scène, jamais devant le héros, deux tiers droits sur téléphone', () => {
  for (const b of EVENT_BOSSES) {
    for (const phone of [false, true]) {
      const k0 = 1.21 * b.art.scale * b.art.unit;
      const { x, k } = fitColossal({ k: k0, box: b.art.box, head: b.art.head, sceneRight: 600, sceneLeft: phone ? -100 : 0, heroRight: 140, groundY: 300, foot: b.art.foot, phone, top: 10 });
      assert.ok(k <= k0 + 1e-9 && k > 0.3, `${b.id} : zoom ${k}`);
      assert.ok(x + b.art.box[0] * k >= 140 - 1, `${b.id} : corps après le héros`);
      const headY = 300 - (b.art.foot - b.art.head[1]) * k;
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

// v10.24.1 : Rugissement d'Ignarok (équipe étourdie 1 s) et Plongée de Narvalorn (2 s hors d'atteinte, puis un coup).
test('Rugissement d\'Ignarok : l\'équipe n\'attaque plus pendant 1 s, puis reprend', () => {
  const roar = EVENT_BOSSES.find((b) => b.id === 'ash_king').fight.abilities.find((a) => a.id === 'igna_roar');
  assert.equal(roar.stun, 1);
  const f = new WorldBossFight(createNewState(Date.UTC(2027, 1, 3)), { seed: 5, maxHp: 1e300, bossId: 'ash_king' });
  f.phase = 2; // le Rugissement (3e attaque) arrive à partir de la phase 33 %
  let ev = null;
  while (!f.done && !ev) { f.tick(); ev = f.out.find((e) => e.id === 'igna_roar'); }
  assert.ok(ev, 'Rugissement lancé');
  assert.equal(ev.stun, 1);
  assert.ok(Math.abs(f.world.stunUntil - f.world.time - 1) < 1e-6, 'étourdie 1 s');
  f.world.events.length = 0;
  const d0 = f.damage;
  for (let i = 0; i < 57; i++) f.tick(); // 0,95 s
  assert.equal(f.damage, d0, 'aucun dégât pendant l\'étourdissement');
  assert.ok(!f.world.events.some((e) => e.type === 'heroAttack'), 'le héros ne frappe pas');
  for (let i = 0; i < 180 && f.damage === d0; i++) f.tick();
  assert.ok(f.damage > d0, 'l\'équipe frappe de nouveau');
  const other = EVENT_BOSSES.flatMap((b) => b.fight.abilities).filter((a) => a.stun);
  assert.deepEqual(other.map((a) => a.id), ['igna_roar']);
});

test('Plongée de Narvalorn (33 %) : 2 s non ciblable, aucun dégât reçu, puis il jaillit avec le coup de la phase', () => {
  const ph = EVENT_BOSSES.find((b) => b.id === 'frost_colossus').fight.phases[1];
  assert.equal(ph.id, 'narv_dive');
  assert.deepEqual(ph.dive, { seconds: 2 });
  const f = new WorldBossFight(createNewState(Date.UTC(2027, 0, 3)), { seed: 5, maxHp: 1e12, bossId: 'frost_colossus' });
  while (!f.boss) f.tick();
  for (let i = 0; i < 60; i++) f.tick();
  f.phase = 1;
  f.run.damage = f.maxHp * 0.7; // barre sous 33 %
  f.tick();
  const start = f.out.find((e) => e.type === 'phase' && e.id === 'narv_dive');
  assert.ok(start && start.dive === 2, 'Plongée lancée');
  assert.equal(f.boss.hidden, true);
  const d0 = f.damage;
  let n = 0;
  while (f.dive) { f.tick(); n += 1; assert.equal(f.damage, d0, 'aucun dégât reçu sous la glace'); }
  assert.ok(Math.abs(n / 60 - 2) < 0.05, `≈ 2 s (${n / 60})`);
  assert.equal(f.boss.hidden, false);
  const hit = f.out.find((e) => e.type === 'diveHit');
  assert.ok(hit && Math.abs(hit.damage - start.damage) < 1e-9, 'il jaillit avec le coup de la phase');
  for (let i = 0; i < 240 && f.damage === d0; i++) f.tick();
  assert.ok(f.damage > d0, 'de nouveau ciblable');
});

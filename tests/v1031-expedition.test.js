// v10.31 K : l'Expédition se joue comme le mode de base (vagues, gardien de rang aux étapes 10/20/30, 3 mondes de glace).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { festGuardian, EXP_WORLDS, FestBattleSim, PRELUDE_EACH } from '../src/render/fest-battle-scene.js';
import { createNewState } from '../src/core/state.js';
import { FEST_RULES } from '../src/data/fest.js';

test('K : gardien de rang aux étapes 10, 20 et 30, monstre ordinaire sinon', () => {
  assert.deepEqual([10, 20, 30].map((n) => festGuardian('mountains', n).rank), ['Mini-boss', 'Boss', 'Grand boss']);
  for (const n of [10, 20, 30]) assert.equal(festGuardian('mountains', n).boss, true);
  for (const n of [1, 5, 9, 11, 19, 21]) assert.equal(festGuardian('mountains', n).boss, false);
});

test('K : 3 mondes de glace, 3 régions sur la carte', () => {
  assert.equal(EXP_WORLDS.length, 3);
  assert.equal(FEST_RULES.map.regions, 3);
  assert.equal(FEST_RULES.map.stagesPerRegion, 10);
});

test('K : une vague de 2 à 4 monstres tombe avant le gardien, chrono du gardien intact', () => {
  const s = createNewState();
  const sim = new FestBattleSim(s, { type: 'wolf', boss: false, zone: 0, level: 5, seconds: 30, need: 100, have: 200, seed: 3, wave: 3, waveTypes: ['slime', 'yeti'] });
  assert.equal(sim.wave.length, 3);
  assert.equal(sim.world.enemies.length, 4, 'vague + gardien');
  assert.ok(sim.prelude >= 3 * PRELUDE_EACH - 1e-9);
  const t0 = sim.time;
  for (let i = 0; i < 60 * 3; i++) sim.tick();
  assert.equal(sim.wave.every((m) => m.dropped), true);
  assert.ok(sim.time - t0 < 3 - sim.prelude + 0.05, 'le prélude ne compte pas dans le chrono');
});

test('K : récompense par festFight(n) une seule fois par étape, gardien de rang agrandi', () => {
  const run = readFileSync(new URL('../src/ui/exp-run.js', import.meta.url), 'utf8');
  assert.equal((run.match(/ui\.actions\.festFight\(/g) ?? []).length, 1, 'un seul appel, dans settle()');
  const scene = readFileSync(new URL('../src/render/fest-battle-scene.js', import.meta.url), 'utf8');
  assert.match(scene, /rankK/);
});

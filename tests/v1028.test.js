// v10.28 (A, B) : World Boss sur téléphone (densité imposée) et les 3 mondes de l'Expédition.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('Expédition : les 3 mondes ont tous leurs calques', async () => {
  globalThis.Image ??= class { };
  const { BG } = await import('../src/render/bg.js');
  const src = readFileSync('src/render/fest-battle-scene.js', 'utf8');
  assert.match(src, /EXP_WORLDS/);
  for (const id of ['exp1', 'exp2', 'exp3']) assert.ok(src.includes(`id: '${id}'`), id);
  for (const f of ['exp2_far', 'exp2_trees', 'exp2_near', 'exp3_far', 'exp3_ruins', 'exp3_pools', 'exp3_near', 'exp3_ground']) assert.ok(existsSync(`assets/bg/${f}.png`), f);
  assert.ok(BG.mountains);
});

test('World Boss : le combat posé dans <body> compte comme écran couvrant, et la toile du téléphone suit l\'écran', () => {
  const main = readFileSync('src/main.js', 'utf8');
  assert.match(main, /document\.querySelector\('\.wb-overlay'\)/);
  const wb = readFileSync('src/ui/world-boss.js', 'utf8');
  assert.match(wb, /dprOverride/);
  const scene = readFileSync('src/render/scene.js', 'utf8');
  assert.match(scene, /this\.dprOverride \?\? \(window\.devicePixelRatio/);
});

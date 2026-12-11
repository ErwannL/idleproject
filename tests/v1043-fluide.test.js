// v10.43 : menus fluides et cadrage téléphone. La simulation (tick) n'est jamais conditionnée par un menu ouvert.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bandHeight } from '../src/ui/page.js';

test('bande du téléphone : 140-170 px, 104-120 px sur écran court', () => {
  assert.equal(bandHeight(1.5, 900), 147);
  assert.equal(bandHeight(1.5, 640), 120);
  assert.equal(bandHeight(1, 640), 104);
  assert.equal(bandHeight(2, 701), 170);
});

test('la simulation tourne avant tout choix de rendu (menu ouvert ou non)', () => {
  const src = readFileSync('src/main.js', 'utf8');
  const frame = src.slice(src.indexOf('function frame(ts)'), src.indexOf('requestAnimationFrame(frame);\n}'));
  const tickAt = frame.indexOf('tick();');
  assert.ok(tickAt > 0, 'tick() appelé dans frame');
  assert.ok(tickAt < frame.indexOf('const paged'), 'tick() avant le calcul de la scène voilée');
  assert.ok(!/paged[^;\n]*tick\(\)|covered[^;\n]*tick\(\)/.test(frame), 'tick() jamais conditionné');
  assert.match(src, /setInterval\(tick, SIM_INTERVAL_MS\)/);
});

test('scène voilée : pas de chiffres flottants, mêmes allègements que « Réduire les animations »', () => {
  const src = readFileSync('src/render/scene.js', 'utf8');
  assert.match(src, /addText\([^)]*\) \{\n\s*if \(this\.veiled\) return;/);
  assert.match(src, /this\.focus = .*Boolean\(this\.veiled\)/);
});

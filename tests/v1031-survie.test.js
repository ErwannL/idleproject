// v10.31 M : Survie sur une vraie carte (ui/survival-arena.js) : vagues des deux côtés, vagues et vies visibles, pas de familier.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heartsHtml, waveFoes } from '../src/ui/survival-arena.js';

test('chaque vague arrive des deux côtés et grossit', () => {
  for (const w of [1, 2, 7, 25, 70]) {
    const f = waveFoes(w);
    assert.ok(f.some((x) => x.side === 'l') && f.some((x) => x.side === 'r'), `vague ${w}`);
  }
  assert.ok(waveFoes(39).length > waveFoes(1).length);
  assert.ok(waveFoes(10).some((x) => x.boss), 'un gardien toutes les 10 vagues');
});
test('les 3 vies sont des cœurs lisibles', () => {
  const h = heartsHtml(2, 3);
  assert.equal((h.match(/<i/g) ?? []).length, 3);
  assert.match(h, /2 vies sur 3/);
});
test('pas de familier dans le choix, et la carte remplace le simple combat', () => {
  const src = readFileSync(new URL('../src/ui/event-survival.js', import.meta.url), 'utf8');
  assert.match(src, /teamKind\(c\) !== 'pet'/);
  assert.match(src, /survivalMapHtml/);
  const ui = readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /playSurvivalFight\(this/);
});

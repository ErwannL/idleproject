// v10.31 M : Survie sur une vraie carte (ui/survival-arena.js) : vagues des deux côtés, vagues et vies visibles, pas de familier.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lifeHtml, waveFoes } from '../src/ui/survival-arena.js';

test('chaque vague arrive des deux côtés et grossit', () => {
  for (const w of [1, 2, 7, 25, 70]) {
    const f = waveFoes(w);
    assert.ok(f.some((x) => x.side === 'l') && f.some((x) => x.side === 'r'), `vague ${w}`);
  }
  assert.ok(waveFoes(39).length > waveFoes(1).length);
  assert.ok(waveFoes(10).some((x) => x.boss), 'un gardien toutes les 10 vagues');
});
test('v10.34.0 : une barre de PV, plus de cœurs ni de « sur 70 »', () => {
  const h = lifeHtml(420);
  assert.match(h, /PV 42 %/);
  assert.match(h, /width:42%/);
  const src = readFileSync(new URL('../src/ui/survival-arena.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /<small>sur \$\{|heartsHtml|♥/);
  assert.match(src, /sans fin/);
  const tab = readFileSync(new URL('../src/ui/event-survival.js', import.meta.url), 'utf8');
  assert.doesNotMatch(tab, /maxWave|SURVIVAL_RULES\.lives/);
});
test('pas de familier dans le choix, et la carte remplace le simple combat', () => {
  const src = readFileSync(new URL('../src/ui/event-survival.js', import.meta.url), 'utf8');
  assert.match(src, /teamKind\(c\) !== 'pet'/);
  assert.match(src, /survivalMapHtml/);
  const ui = readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /playSurvivalRun\(this/);
});

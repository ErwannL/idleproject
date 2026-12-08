// v10.31 N : Brèche, chaque palier montre son monstre (nom, dessin), les bénédictions prises, le boss du palier 10, la vraie faille.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { riftFoeGroups } from '../src/ui/fest-tabs.js';
import { FEST_RULES } from '../src/data/fest.js';
import { riftFoesOf } from '../src/core/fest.js'; // v10.39 : Brèche aux monstres de la région du mois

const tabs = readFileSync(new URL('../src/ui/fest-tabs.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/ui/fest1014.css', import.meta.url), 'utf8');
const block = css.slice(css.indexOf('v10.31 N'));

test('chaque palier a au moins un monstre nommé en français avec son dessin', () => {
  for (let n = 1; n <= FEST_RULES.rift.floors; n += 1) {
    const g = riftFoeGroups(n);
    assert.ok(g.length >= 1, `palier ${n}`);
    for (const m of g) { assert.ok(m.sprite && m.name && m.name !== 'Gardien du néant', `palier ${n}: ${m.sprite}`); assert.ok(m.count >= 1); }
  }
  assert.equal(riftFoesOf(null, 1)[0].name, 'Chevalier du néant'); // v10.39 : sans région du mois, les créatures du néant d'avant
});
test('palier 10 : le boss est seul, marqué boss, et une récompense de première victoire existe', () => {
  const g = riftFoeGroups(10);
  assert.equal(g.length, 1); assert.equal(g[0].boss, true);
  assert.equal(riftFoesOf(null, 10)[0].name, 'Empereur du Néant'); // v10.39 : sinon, le grand boss de la région du mois
  assert.ok(FEST_RULES.rift.firstClear[10]);
  assert.equal(riftFoeGroups(9).some((m) => m.boss), false);
});
test('l\'interface montre les bénédictions avec leur effet, la carte du monstre et la faille', () => {
  assert.match(tabs, /Bénédictions prises/);
  assert.match(tabs, /RIFT_BLESSINGS\[id\]\.text/);
  assert.match(tabs, /BOSS FINAL/);
  assert.match(tabs, /Récompense du boss/);
  assert.match(tabs, /class="rc /); // la faille dessinée (svg), plus un aplat
  assert.match(tabs, /entering\(`rift-foe:/); // animation d'entrée, coupée par entering() quand les animations sont réduites
});
test('CSS : téléphone et PC séparés, animation coupée en mouvement réduit', () => {
  assert.match(block, /#app:not\(\.m-phone\) \.fest-hub \.fh-mob-img/);
  assert.match(block, /#app\.m-phone \.fest-hub \.fh-mob-img/);
  assert.match(block, /prefers-reduced-motion: reduce/);
  for (const line of block.split('\n').filter((l) => /fh-mob-img|fh-bl-list|fh-bl-ico/.test(l) && /^#app/.test(l) && /width|columns/.test(l))) {
    if (/not\(\.m-phone\)/.test(line)) continue;
    if (/^#app\.m-phone/.test(line)) continue;
    assert.ok(!/(?:^|\s)width: \d+px/.test(line) || /fh-bl-ico|fh-mob-img/.test(line) === false, line);
  }
});

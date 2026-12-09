// v10.31 (J) : un bouton doré d'action principale par écran, avec un verbe, et la raison quand c'est impossible.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { primaryRule } from '../src/ui/primary-action.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('chaque écran sans action propre a un verbe et une destination', () => {
  for (const t of ['tree', 'inventory', 'camp', 'campaign', 'summon', 'shop', 'encyclopedia', 'looks', 'boss', 'stats', 'options']) {
    const r = primaryRule(t);
    assert.ok(r && /^[A-ZÉ][a-zéèê]+( |$)/.test(r[0]), `verbe pour ${t}`); // v10.41 (7) : Paramètres → « Sauvegarder » (un seul mot, voulu)
    assert.ok(r[1]);
  }
  assert.equal(primaryRule('forge', { forgeSeg: 'craft' })[0], 'Gagner des éclats');
  assert.match(primaryRule('forge', { forgeSeg: 'fuse' })[3], /assez d'objets pareils/); // v10.33.1 (fin) : la règle « 5 objets… » est dans la carte, pas dans le pied
  assert.equal(primaryRule('upgrades'), null);
});

test('le branchement : ui.js appelle withPrimary avant dockGold, gold-dock écrit la ligne de raison', () => {
  assert.match(read('src/ui/ui.js'), /dockGold\(withPrimary\(/);
  assert.match(read('src/ui/gold-dock.js'), /whyLine/);
});

test('prix PC : « il manque X » dans le bouton gris', () => {
  assert.match(read('src/ui/common.js'), /cb-miss">il manque/);
  assert.match(read('src/ui/panels/upgrades.js'), /missInside: pcFrame/);
});

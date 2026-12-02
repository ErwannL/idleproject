// v10.31 (D) : sur les cartes adverses de l'Arène, nom, dessin et rôle vont ensemble.
import test from 'node:test';
import assert from 'node:assert/strict';
import { floorCards, enemyRole, monsterOf, floorElement } from '../src/core/arena-cards.js';
import { ENEMIES } from '../src/data/enemies.js';

test('chaque adversaire défini : nom affiché = nom du monstre dessiné, rôle déterministe lié à la créature', () => {
  let n = 0;
  for (let f = 1; f <= 125; f++) {
    for (const c of floorCards(f).cards) {
      if (!c.enemyId || c.guardian) continue;
      const e = ENEMIES[c.enemyId] ?? null;
      if (e) { assert.equal(c.name, e.name, `étage ${f}`); assert.equal(c.sprite, e.sprite, `étage ${f}`); }
      if (!c.boss) { assert.equal(c.sub, `Rôle : ${enemyRole(c.enemyId)}`); n++; }
      else assert.ok(['Boss', 'Gardien'].includes(c.sub));
    }
  }
  assert.ok(n > 300);
});
test('tout ennemi a un rôle clair, et un loup n\'est pas un lancier', () => {
  for (const id of Object.keys(ENEMIES)) assert.match(enemyRole(id), /^[A-ZÉ][\p{L} ]+$/u);
  assert.equal(enemyRole('ice_wolf'), 'Fauve');
  assert.equal(enemyRole('slime_ice'), 'Mou');
  assert.ok(!/Lancier|Arbalétrier|Mage noir/.test(Object.keys(ENEMIES).map(enemyRole).join()));
});
test('le rôle ne dépend pas de l\'étage', () => {
  assert.equal(floorCards(3).cards.every((c) => !c.enemyId || c.boss || c.sub === `Rôle : ${enemyRole(c.enemyId)}`), true);
});

// v10.31 (C) : Boutique › Skins : chaque carte montre le vrai dessin du skin, deux skins n'ont jamais la même image.
import test from 'node:test';
import assert from 'node:assert/strict';
import { skinOffers } from '../src/core/store.js';
import { heroById } from '../src/core/heroes.js';
import { skinArt } from '../src/ui/panels/shop.js';

test('chaque skin a un aperçu propre, jamais partagé', () => {
  const offers = skinOffers();
  assert.ok(offers.length >= 12);
  const srcs = offers.map((o) => skinArt(o).match(/src="([^"]+)"/)?.[1] ?? null);
  for (const [i, o] of offers.entries()) {
    const h = heroById(o.skins[0]);
    const id = h.skin ?? `hero_${h.id}`;
    assert.ok(srcs[i]?.includes(`${id}.webp`), `${o.name} montre son dessin (${srcs[i]})`);
  }
  assert.equal(new Set(srcs).size, srcs.length);
});

test('un skin sans dessin montre « Dessin à faire » avec son nom', () => {
  const html = skinArt({ name: 'Inconnu', skins: ['knight_sans_dessin'] });
  assert.match(html, /Dessin à faire/);
  assert.match(html, /Inconnu/);
  assert.doesNotMatch(html, /<img/);
});

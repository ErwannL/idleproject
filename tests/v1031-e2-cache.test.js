import test from 'node:test';
import assert from 'node:assert/strict';
import { LruCache, SPRITE_CACHE_MAX } from '../src/render/lru.js';
import { spriteCacheStats } from '../src/render/pixel.js';

test('limite explicite ~600', () => {
  assert.equal(SPRITE_CACHE_MAX, 600);
  assert.equal(spriteCacheStats().max, 600);
});

test('le cache ne dépasse jamais la limite et garde le plus récemment utilisé', () => {
  const c = new LruCache(SPRITE_CACHE_MAX);
  c.set('hot', 'H');
  for (let i = 0; i < SPRITE_CACHE_MAX * 3; i++) {
    c.set('k' + i, i);
    assert.equal(c.get('hot'), 'H'); // reste « récent »
    assert.ok(c.size <= SPRITE_CACHE_MAX);
  }
  assert.equal(c.size, SPRITE_CACHE_MAX);
  assert.equal(c.get('hot'), 'H');
  assert.equal(c.get('k0'), undefined); // la plus ancienne est évincée
  assert.equal(c.get('k' + (SPRITE_CACHE_MAX * 3 - 1)), SPRITE_CACHE_MAX * 3 - 1);
});

test('get rafraîchit : l\'entrée lue survit à l\'éviction', () => {
  const c = new LruCache(3);
  c.set('a', 1); c.set('b', 2); c.set('c', 3);
  c.get('a');
  c.set('d', 4);
  assert.equal(c.get('b'), undefined);
  assert.equal(c.get('a'), 1);
});

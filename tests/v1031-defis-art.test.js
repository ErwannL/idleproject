import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { EVENT_CHALLENGES } from '../src/data/event-relics.js';

const ART = { mages_only: 'mages', no_healer: 'healer', sixty: 'sixty', frozen_boss: 'boss', blessed_run: 'blessed' };
test('v10.31 L : chaque défi a sa propre illustration, toutes différentes', () => {
  const hashes = new Set();
  for (const c of EVENT_CHALLENGES) {
    const f = `assets/ui/art1024/2027-01/chal_${ART[c.id]}.png`;
    assert.ok(existsSync(f), f);
    hashes.add(createHash('sha1').update(readFileSync(f)).digest('hex'));
  }
  assert.equal(hashes.size, EVENT_CHALLENGES.length);
});
test('v10.31 L : la page des Défis utilise ces images, règles téléphone et PC séparées', () => {
  const js = readFileSync('src/ui/fest-hub.js', 'utf8');
  for (const id of Object.keys(ART)) assert.ok(js.includes(`${id}: '${ART[id]}'`));
  assert.match(readFileSync('src/ui/pc1027-fest.css', 'utf8'), /#app:not\(\.m-phone\) \.fest-hub \.fd-pic\.fd-art/);
  assert.match(readFileSync('src/ui/tel1027-fest.css', 'utf8'), /#app\.m-phone \.fest-hub \.fd-pic\.fd-art/);
});

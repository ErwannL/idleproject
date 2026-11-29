// v10.24 lots 4 et 5 : dessins PixelLab des menus de l'événement (assets/ui/art1024/<mois>/, tools/art/pl1024_menus.py).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SEASONS, seasonArtPaths } from '../src/data/seasons/index.js';
import { relicsOfMonth } from '../src/data/event-relics.js';
import { festMonth } from '../src/data/fest.js';

const size = (p) => { const b = readFileSync(p); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }; // en-tête PNG

test('v10.24 : chaque dessin déclaré dans data/seasons existe, à la taille du tableau § 2.1', () => {
  for (const s of Object.values(SEASONS)) {
    const a = s.art;
    for (const p of seasonArtPaths(s)) assert.ok(existsSync(p), `${s.month} : ${p}`);
    assert.deepEqual(size(a.key), [1100, 300], `${s.month} key`);
    assert.deepEqual(size(a.banner), [960, 240], `${s.month} banner`);
    assert.deepEqual(size(a.currency), [64, 64], `${s.month} currency`);
  }
});

test('v10.24 : janvier a ses 3 décors, ses 6 tuiles et l\'icône de ses 6 reliques', () => {
  const a = SEASONS['2027-01'].art;
  assert.equal(a.regions.length, 3);
  assert.equal(new Set(a.regions).size, 3, '3 décors différents');
  for (const r of a.regions) assert.deepEqual(size(r), [960, 200]);
  assert.deepEqual(Object.keys(a.tiles).sort(), ['adventure', 'boss', 'challenges', 'missions', 'shop', 'survival']);
  for (const t of Object.values(a.tiles)) assert.deepEqual(size(t), [320, 160]);
  for (const r of relicsOfMonth('2027-01')) { assert.ok(a.relics[r.id], r.id); assert.deepEqual(size(a.relics[r.id]), [64, 64]); }
  const g = festMonth(0).grand;
  assert.equal(g.mapTitle, 'Les terres du Grand Gel');
  assert.deepEqual(g.regions, ['Avant-poste gelé', 'Forêt de sapins', 'Sanctuaire de glace']);
  assert.equal(g.art.regions[0], a.regions[0]);
});

test('v10.24 : février à avril ont une nouvelle bannière (pas l\'ancien thème art1014) et leur monnaie', () => {
  for (const i of [1, 2, 3]) {
    const g = festMonth(i).grand;
    assert.ok(g.art.key.includes('art1024/'), g.month);
    assert.ok(g.art.currency.includes('art1024/'));
  }
});

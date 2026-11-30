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

// v10.24.1 : février, mars et avril ont aussi leurs 3 décors, leurs 6 tuiles, leurs 6 reliques et leur titre de Carte.
test('v10.24.1 : février à avril ont décors, tuiles, reliques et noms de régions', () => {
  for (const [i, mo] of [[1, '2027-02'], [2, '2027-03'], [3, '2027-04']]) {
    const a = SEASONS[mo].art;
    assert.equal(new Set(a.regions).size, 3, mo);
    for (const r of a.regions) { assert.ok(r.startsWith(`assets/ui/art1024/${mo}/`), r); assert.deepEqual(size(r), [960, 200], r); }
    assert.deepEqual(Object.keys(a.tiles).sort(), ['adventure', 'boss', 'challenges', 'missions', 'shop', 'survival']);
    for (const t of Object.values(a.tiles)) { assert.ok(t.includes(`art1024/${mo}/`)); assert.deepEqual(size(t), [320, 160], t); }
    for (const r of relicsOfMonth(mo)) { assert.ok(a.relics[r.id], `${mo} ${r.id}`); assert.deepEqual(size(a.relics[r.id]), [64, 64]); }
    const g = festMonth(i).grand;
    assert.ok(g.mapTitle && g.regions.length === 3, mo);
    assert.equal(g.art.regions[2], a.regions[2], `${mo} : décor du World Boss`);
    assert.ok(!g.art.regions.some((r) => r.includes('art1014')), mo);
  }
});

// v10.24 lot 6 (§ 5) : aucun fichier de dessin manquant, saisons, World Boss du mois et personnages de l'événement compris.
test('v10.24 lot 6 : chaque chemin de dessin (saisons, EVENT_BOSSES, personnages dessinés) existe', async () => {
  const { EVENT_BOSSES, EVENT_BOSS_SHEETS } = await import('../src/data/grand-bosses.js');
  const { EVENT_UNITS } = await import('../src/data/event-units.js');
  const { readdirSync } = await import('node:fs');
  const files = readdirSync('src/data/seasons').filter((f) => /^\d{4}-\d{2}\.js$/.test(f));
  assert.ok(files.length >= 4);
  for (const f of files) {
    const s = SEASONS[f.replace('.js', '')];
    assert.ok(s, f);
    for (const p of seasonArtPaths(s)) assert.ok(existsSync(p), `${f} : ${p}`);
    assert.ok(EVENT_BOSSES.some((b) => b.id === s.boss), `${f} : boss ${s.boss}`);
  }
  for (const b of EVENT_BOSSES) {
    assert.equal(b.drawn, true, b.id);
    for (const a of EVENT_BOSS_SHEETS) assert.ok(existsSync(`${b.art.dir}/${b.art.prefix}${a}.png`), `${b.id} ${a}`);
  }
  for (const u of EVENT_UNITS.filter((x) => x.portrait)) {
    for (const p of [u.portrait, u.bannerArt, u.revealArt, `assets/hd/px/awake/${u.sprite}.webp`].filter(Boolean)) assert.ok(existsSync(p), `${u.id} : ${p}`);
    for (const k of ['', '_idle', '_walk', '_attack', '_cast']) assert.ok(existsSync(`assets/sprites/${u.sprite}${k}.png`), `${u.id} sprite${k}`);
  }
  assert.ok(['bram', 'hivria'].every((id) => EVENT_UNITS.find((u) => u.id === id).portrait), 'janvier : Bram et Hivria dessinés');
});

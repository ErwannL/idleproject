// v10.27.0 (partie C) : attaques des World Boss du mois (Narvalorn, Ignarok, Sylvamante, Nyxapode).
import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENT_BOSSES, GRAND_BOSSES } from '../src/data/grand-bosses.js';
import { EVENT_SKILLS, EVENT_SKILL_HITS, EVENT_SCENE_PHASES } from '../src/render/event-boss-skills.js';
import { artLook } from '../src/render/world-boss-scene.js';
import { WorldBossFight, pickAbility } from '../src/core/world-boss.js';
import { createNewState } from '../src/core/state.js';

test('Narvalorn a 5 attaques, dont Chant des profondeurs et Iceberg', () => {
  const n = EVENT_BOSSES.find((b) => b.id === 'frost_colossus');
  assert.deepEqual(n.fight.abilities.map((a) => a.id), ['narv_tail', 'narv_horn', 'narv_spout', 'narv_song', 'narv_iceberg']);
  assert.equal(n.attacks.length, 5);
  assert.deepEqual(n.fight.abilities.find((a) => a.id === 'narv_song').slow, { seconds: 3, pct: 0.3 });
  assert.equal(n.art.throwAs, 'charge');
  for (const k of ['horn', 'pivot', 'blowhole', 'tail', 'iceberg', 'mouth']) assert.ok(n.art.marks[k], k);
});

test('les nouvelles attaques gardent l\'équilibre : mêmes parts de PV par tour', () => {
  const cfg = EVENT_BOSSES[0].fight;
  const seq = Array.from({ length: 8 }, (_, i) => pickAbility(0, i, cfg).id);
  assert.deepEqual(seq, ['narv_tail', 'narv_horn', 'narv_iceberg', 'narv_spout', 'narv_tail', 'narv_song', 'narv_iceberg', 'narv_horn']);
  for (let i = 0; i < 12; i++) assert.equal(pickAbility(0, i, cfg).hit, i % 2 ? 0.15 : 0.11);
});

test('chaque attaque et chaque phase des boss du mois a son effet visuel', () => {
  for (const b of EVENT_BOSSES) {
    for (const a of b.fight.abilities) assert.equal(typeof EVENT_SKILLS[a.id], 'function', `${b.id} ${a.id}`);
    for (const p of b.fight.phases) assert.ok(EVENT_SKILLS[p.id] || EVENT_SCENE_PHASES.includes(p.id), `${b.id} ${p.id}`);
    for (const a of b.fight.abilities.filter((x) => x.interrupt)) assert.equal(typeof EVENT_SKILL_HITS[a.id], 'function');
  }
});

test('aucun boss du mois ne lance le rocher du Colosse (wb_boulder)', () => {
  for (const b of EVENT_BOSSES) assert.notEqual(b.art.throwAs ?? 'boulder', 'boulder', b.id);
  for (const [id, g] of Object.entries(GRAND_BOSSES)) {
    if (id === 'colossus' || id === 'shade' || !g.art?.anims?.throw) continue;
    const uses = (g.art.throwAs ?? 'boulder') === 'boulder' && artLook(g.art).projectile.vfx === 'wb_boulder';
    // géants hérités : leur projectile propre peut rester le rocher teinté ; les boss du mois, jamais
    if (g.eventBoss) assert.equal(uses, false, id);
  }
});

test('Chant des profondeurs : vrai ralentissement (dégâts de l\'équipe −30 % pendant 3 s)', () => {
  const run = (slow) => {
    const f = new WorldBossFight(createNewState(Date.UTC(2027, 0, 2)), { bossId: 'frost_colossus', seed: 3, maxHp: 1e15 });
    f.nextAbility = 1e9; // aucune attaque propre : seul le ralentissement compte
    for (let i = 0; i < 300; i++) f.tick();
    if (slow) { f.slow = { until: f.time + 3, pct: 0.3 }; }
    const d0 = f.run.damage;
    for (let i = 0; i < 180; i++) f.tick();
    return f.run.damage - d0;
  };
  const a = run(false), b = run(true);
  assert.ok(a > 0);
  assert.ok(Math.abs(b / a - 0.7) < 1e-9, `${b} / ${a}`);
});

// v10.48 (lot 4 B, audit v10.47 n° 1) : règles de gemmes choisies par simulation (docs/mesures/v10.48/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { combatGemFactor, combatGems, startBonusDaysLeft, startBonusTick } from '../src/core/gem-rules.js';
import { GEM_RULES, COPIES, INCOME } from '../src/data/economy.js';
import { EXPEDITION_GEMS } from '../src/core/expeditions.js';

const NOW = Date.UTC(2026, 11, 17, 12);
const DAY = 86400000;

test('gemmes du combat : entières jusqu\'à la référence, puis × réf / record, jamais sous le plancher', () => {
  const s = createNewState(NOW);
  const { ref, floor } = GEM_RULES.combat;
  s.maxStage = ref; assert.equal(combatGemFactor(s), 1);
  s.maxStage = ref * 2; assert.equal(combatGemFactor(s), 0.5);
  s.maxStage = ref * 100; assert.equal(combatGemFactor(s), floor);
  assert.equal(combatGems(s, 35), Math.round(35 * floor));
  assert.equal(combatGems(s, 1), 1, 'une source qui donnait une gemme en donne encore une');
  assert.equal(combatGems(s, 0), 0);
});

test('bonus de début : perMinute gemmes par minute de combat, seulement les premiers jours du compte', () => {
  const s = createNewState(NOW);
  const { perMinute, days } = GEM_RULES.startBonus;
  const g0 = s.gems;
  for (let i = 0; i < 600; i++) startBonusTick(s, 0.25, NOW + DAY); // 150 s
  assert.equal(s.gems - g0, 2 * perMinute);
  assert.equal(startBonusDaysLeft(s, NOW + DAY), days - 1);
  const g1 = s.gems;
  for (let i = 0; i < 600; i++) startBonusTick(s, 0.25, NOW + (days + 1) * DAY);
  assert.equal(s.gems, g1, 'plus rien après les premiers jours');
  assert.equal(startBonusDaysLeft(s, NOW + (days + 1) * DAY), 0);
});

test('bonus de début : gardé dans la sauvegarde, et une sauvegarde v10.47 (sans le champ) se charge', () => {
  const s = createNewState(NOW);
  startBonusTick(s, 90, NOW);
  const back = sanitizeState(JSON.parse(JSON.stringify(s)), undefined, NOW);
  assert.deepEqual(back.startBonus, s.startBonus);
  const old = JSON.parse(JSON.stringify(createNewState(NOW))); delete old.startBonus;
  const g = sanitizeState(old, undefined, NOW);
  assert.equal(g.startBonus, undefined);
  assert.equal(g.gems, old.gems, 'aucune gemme retirée au chargement');
});

test('données : expéditions fixes, doublons ÷ 2, tickets de héros réduits', () => {
  assert.deepEqual(EXPEDITION_GEMS, { perHour: 3, power: false, ticket: false, affinity: false });
  assert.deepEqual(COPIES.overflow.hero, { R: { gems: 5 }, SR: { gems: 15 }, SSR: { gems: 50 } });
  assert.deepEqual(INCOME.loginDaily.each, { ticketLimited: 1, ticketPermanent: 0 });
  assert.deepEqual(INCOME.bossDaily.cap, { ticketLimited: 5, ticketPermanent: 5 });
});

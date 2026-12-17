// v10.48 (lot 3, audit v10.47 n° 6 et 7) : courbe v10.48 posée seulement sur les parties neuves ou encore au 1er cycle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { stagesPerCycle, curve1048 } from '../src/core/combat.js';

const NOW = Date.UTC(2026, 11, 17, 12);
const oldSave = (stage) => {
  const s = JSON.parse(JSON.stringify(createNewState(NOW)));
  delete s.curve; delete s.startBonus;
  s.stage = stage; s.maxStage = stage; s.records = { ...(s.records ?? {}), bestStage: stage };
  s.gems = 12345;
  return s;
};

test('partie neuve : courbe v10.48', () => {
  assert.equal(createNewState(NOW).curve, 1048);
  assert.equal(curve1048(createNewState(NOW)), true);
});

test('sauvegarde v10.47 au 1er cycle : passe à la courbe v10.48 sans rien perdre', () => {
  const s = sanitizeState(oldSave(150), undefined, NOW);
  assert.equal(s.curve, 1048);
  assert.equal(s.maxStage, 150);
  assert.equal(s.gems, 12345);
});

test('sauvegarde v10.47 déjà au 2e cycle : garde sa courbe (pas de mur soudain)', () => {
  const st = stagesPerCycle() + 20;
  const s = sanitizeState(oldSave(st), undefined, NOW);
  assert.equal(s.curve, undefined);
  assert.equal(curve1048(s), false);
  assert.equal(s.maxStage, st);
});

test('courbe v10.48 gardée au rechargement, même après le 2e cycle', () => {
  const raw = oldSave(stagesPerCycle() + 20); raw.curve = 1048;
  assert.equal(sanitizeState(raw, undefined, NOW).curve, 1048);
});

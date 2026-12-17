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

// v10.48.4 (n° 6) : élan de Renaissance.
test('élan de Renaissance : or et XP multipliés jusqu\'au record, seulement après une Renaissance', async () => {
  const { rebirthRushMult, earlyBoost } = await import('../src/core/boost.js');
  const { BALANCE } = await import('../src/data/balance.js');
  const k = BALANCE.rebirthRush.mult;
  const s = createNewState(NOW); s.playSeconds = 1e7;
  s.maxStage = 100; s.records.bestStage = 300;
  assert.equal(rebirthRushMult(s), 1, 'jamais reparti : pas d\'élan');
  s.records.rebirths = 1;
  assert.equal(rebirthRushMult(s), k);
  const plain = { ...s, records: { ...s.records, rebirths: 0 } };
  assert.ok(Math.abs(earlyBoost(s, BALANCE, NOW).gold / earlyBoost(plain, BALANCE, NOW).gold - k) < 1e-9);
  assert.ok(Math.abs(earlyBoost(s, BALANCE, NOW).xp / earlyBoost(plain, BALANCE, NOW).xp - k) < 1e-9);
  s.maxStage = 300;
  assert.equal(rebirthRushMult(s), 1, 'record retrouvé : fin de l\'élan');
});

// v10.48.4 (n° 6) : boss de l'étape 15 moins robustes à partir du 2e cycle seulement.
test('boss de l\'étape 15 : PV × hpAfterCycle / hp à partir du 2e cycle, 1er cycle inchangé', async () => {
  const { BALANCE } = await import('../src/data/balance.js');
  const { createCombat, changeStage, step } = await import('../src/core/combat.js');
  const { Rng } = await import('../src/core/rng.js');
  const t = BALANCE.stages.tiers.hard;
  const bossHp = (stage) => {
    const s = createNewState(NOW); s.maxStage = stage; s.records.bestStage = stage; s.autoAdvance = false;
    let w = createCombat(s); changeStage(s, w, stage); w = createCombat(s); s.kills = 1e6;
    const rng = new Rng(3);
    for (let i = 0; i < 400; i++) { step(s, w, 0.25, rng); const b = w.enemies.find((e) => e.boss); if (b) return b.maxHp; }
    return null;
  };
  const spc = stagesPerCycle();
  const keep = t.hpAfterCycle;
  const on0 = bossHp(195), on1 = bossHp(spc + 195);
  delete t.hpAfterCycle;
  const off0 = bossHp(195), off1 = bossHp(spc + 195);
  t.hpAfterCycle = keep;
  assert.ok(on0 > 0 && on1 > 0, 'boss vu');
  assert.equal(on0, off0, '1er cycle inchangé');
  assert.ok(Math.abs(on1 / off1 - keep / t.hp) < 1e-6, `rapport ${on1 / off1}`);
});

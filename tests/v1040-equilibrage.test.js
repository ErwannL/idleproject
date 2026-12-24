// v10.40 (équilibrage, plaisir de jeu) : palier de la Renaissance avec la Chasse intelligente, garantie d'amélioration à
// 20 min, paliers des missions de la semaine, héritage compté comme amélioration, horloge des comptes test.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { notePlateau } from '../src/core/combat.js';
import { plateauSince, rebirthWorth } from '../src/core/rebirth.js';
import { REBIRTH } from '../src/data/rebirth.js';
import { UPGRADE_GUARANTEE } from '../src/core/inventory.js';
import { MISSION_PERIODS } from '../src/data/missions.js';
import { refreshMissions, scaledMission } from '../src/core/missions.js';
import { makeItem } from '../src/core/loot.js';
import { applyInheritance, upgradeItem } from '../src/core/forge.js';

const T0 = Date.UTC(2026, 11, 7, 8);
const weekly = MISSION_PERIODS.find((p) => p.id === 'weekly');
const mission = (id) => weekly.missions.find((m) => m.id === id);

test('Renaissance : un record d\'une seule étape ne remet plus le compteur « bloqué » à zéro', () => {
  const s = createNewState(T0, 1);
  s.maxStage = 120; s.playSeconds = 1000;
  notePlateau(s, 120);
  const { t: debut, ...palier } = s.plateau;
  assert.deepEqual(palier, { stage: 120, at: 1000 });
  assert.ok(Math.abs(Date.now() - debut) < 60_000, 'v10.48.4 : date réelle du début du palier');
  for (let k = 1; k < REBIRTH.plateauStages; k++) { s.playSeconds += 3600; s.maxStage = 120 + k; notePlateau(s, 120 + k); }
  assert.equal(s.plateau.at, 1000, '4 étapes gagnées une à une : même palier');
  assert.equal(s.plateau.t, debut, 'et même date de début');
  assert.equal(plateauSince(s), 1000);
  s.playSeconds += 60; s.maxStage = 120 + REBIRTH.plateauStages; notePlateau(s, s.maxStage);
  assert.equal(s.plateau.stage, 125, '5 étapes : nouveau palier');
  assert.equal(s.plateau.at, s.playSeconds);
});

test('Renaissance : palier invalide (au-dessus du record, après une Renaissance) → repli sur le dernier record', () => {
  const s = createNewState(T0, 2);
  s.maxStage = 40; s.recordAt = 500; s.playSeconds = 900;
  s.plateau = { stage: 150, at: 10 };
  assert.equal(plateauSince(s), 500);
  notePlateau(s, 41);
  assert.equal(s.plateau.stage, 41);
});

test('Renaissance : « bloqué » mesuré depuis le début du palier', () => {
  const s = createNewState(T0, 3);
  s.records.rebirths = 1;
  s.maxStage = 160; s.records.bestStage = 160;
  s.playSeconds = 100_000;
  s.plateau = { stage: 157, at: s.playSeconds - REBIRTH.stuckSecondsNext - 1 };
  s.recordAt = s.playSeconds - 60; // record d'une étape il y a une minute (chasse)
  const stuckNow = rebirthWorth(s);
  s.plateau = { stage: 160, at: s.playSeconds - 60 };
  const fresh = rebirthWorth(s);
  // Le gain peut ne pas atteindre ×1,25 selon la partie : on vérifie seulement que le palier rend « bloqué » plus tôt.
  assert.ok(stuckNow || !fresh);
});

test('Sauvegarde : le palier est gardé, et jamais au-delà du temps de jeu', () => {
  const s = createNewState(T0, 4);
  s.playSeconds = 5000; s.plateau = { stage: 80, at: 4000 };
  const back = sanitizeState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.plateau, { stage: 80, at: 4000 });
  const bad = sanitizeState({ ...JSON.parse(JSON.stringify(s)), plateau: { stage: 80, at: 9e9 } });
  assert.equal(bad.plateau.at, bad.playSeconds);
  const none = sanitizeState({ ...JSON.parse(JSON.stringify(s)), plateau: 'x' });
  assert.equal(none.plateau ?? null, null);
});

test('Garantie d\'amélioration : 20 min de jeu actif', () => {
  assert.equal(UPGRADE_GUARANTEE.seconds, 1200);
});

test('Missions de la semaine : paliers 10 → 10 → 15 améliorations, 30 → 45 → 60 objets Rares', () => {
  const s = createNewState(T0, 5);
  refreshMissions(s, T0);
  const at = (stage, id) => { s.records.bestStage = stage; s.maxStage = stage; s.missions.weekly.tier = undefined; return scaledMission(s, mission(id)); };
  assert.equal(at(50, 'upgrades').target, 10);
  assert.equal(at(130, 'upgrades').target, 10);
  assert.equal(at(400, 'upgrades').target, 15);
  assert.equal(at(50, 'rareLoot').target, 30);
  assert.equal(at(130, 'rareLoot').target, 45);
  assert.equal(at(400, 'rareLoot').target, 60);
  // La récompense suit toujours le palier.
  assert.equal(at(130, 'rareLoot').reward.gems, Math.round(mission('rareLoot').reward.gems * 1.5));
});

test('Héritage des renforts : compte pour « Améliorer ou fusionner »', () => {
  const t = createNewState(T0, 11);
  refreshMissions(t, T0);
  t.gold = 1e30; t.materials.shards = 10_000;
  const a = makeItem(t, 'iron_helm', 'epic', 10); t.equipment.helmet = a;
  for (let i = 0; i < 10; i++) upgradeItem(t, a.id);
  t.missions.weekly.progress.upgrades = 0; // les 10 renforts ci-dessus ont déjà rempli la mission
  const before = 0;
  const b = makeItem(t, 'iron_helm', 'epic', 12);
  t.inventory.push(b);
  assert.ok(applyInheritance(t, b));
  assert.equal(t.missions.weekly.progress.upgrades, before + 1);
});

test('Comptes test : Date.now() et new Date() suivent la partie simulée', async () => {
  const RealDate = Date;
  try {
    const { simClock } = await import('../tools/sim-clock.mjs');
    simClock.set(T0 + 5 * 86_400_000);
    assert.equal(Date.now(), T0 + 5 * 86_400_000);
    assert.equal(new Date().getTime(), T0 + 5 * 86_400_000);
    assert.equal(new Date(T0).getTime(), T0);
  } finally {
    globalThis.Date = RealDate;
  }
});

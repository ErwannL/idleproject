import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tickTeamAdvice, teamAdvice, adviceStats } from '../src/core/team-advisor.js';

const load = () => JSON.parse(readFileSync(new URL('./fixtures/endgame.json', import.meta.url)));

test('E3 : la clé n\'est pas recalculée à chaque image (5 s à 60 i/s)', () => {
  const st = load();
  let now = 1e6;
  for (let i = 0; i < 4000 && !teamAdvice(st); i++) tickTeamAdvice(st, now += 16); // calcul initial
  const k0 = adviceStats.keyCalls;
  for (let i = 0; i < 300; i++) tickTeamAdvice(st, now += 16.67);
  const calls = adviceStats.keyCalls - k0;
  console.log('appels adviceKey sur 5 s :', calls);
  assert.ok(calls <= 3, 'trop d\'appels : ' + calls);
});

test('E3 : changer l\'équipe relance le conseil', () => {
  const st = load();
  let now = 2e6;
  for (let i = 0; i < 4000 && !teamAdvice(st); i++) tickTeamAdvice(st, now += 16);
  assert.ok(teamAdvice(st));
  const j0 = adviceStats.jobs;
  st.companions.equipped = (st.companions.equipped ?? []).slice(0, -1);
  assert.equal(teamAdvice(st), null);
  for (let i = 0; i < 4000 && !teamAdvice(st); i++) tickTeamAdvice(st, now += 16);
  assert.equal(adviceStats.jobs, j0 + 1);
  assert.ok(teamAdvice(st));
});

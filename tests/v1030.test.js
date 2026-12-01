import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveGame, loadGame, SAVE_KEY, BACKUP_KEY, BROKEN_KEY } from '../src/core/save.js';
import { createNewState } from '../src/core/state.js';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

test('v10.30 : une principale illisible n\'écrase pas le secours', () => {
  const s = mem();
  const st = createNewState(0); st.level = 42;
  saveGame(st, s, 1); saveGame(st, s, 2);
  s.setItem(SAVE_KEY, '{cassé');
  const l = loadGame(s);
  assert.equal(l.source, 'backup'); assert.equal(l.damaged, true); assert.equal(l.state.level, 42);
  saveGame(l.state, s, 3);
  assert.equal(JSON.parse(s.getItem(BACKUP_KEY)).level, 42);
  assert.equal(s.getItem(BROKEN_KEY), '{cassé');
});

test('v10.30 : tout illisible → nouvelle partie signalée, copie gardée', () => {
  const s = mem(); s.setItem(SAVE_KEY, 'xx'); s.setItem(BACKUP_KEY, 'yy');
  const l = loadGame(s);
  assert.equal(l.source, 'new'); assert.equal(l.damaged, true); assert.equal(s.getItem(BROKEN_KEY), 'xx');
});

test('v10.30 : objectifs > 1e9, 22 objectifs, événements récents et powerRef gardés', () => {
  const s = mem();
  const st = createNewState(0);
  st.economy ??= {}; st.economy.events ??= {};
  for (let i = 0; i < 50; i++) st.economy.events[`old${i}`] = { cleared: 1, coins: 0, bought: {}, goals: {}, claimed: [], boss: {}, fragment: false };
  const goals = Object.fromEntries(Array.from({ length: 22 }, (_, i) => [`g${i}`, i]));
  goals.b_100 = 5e12;
  st.economy.events.cur = { cleared: 0, coins: 0, bought: {}, goals, claimed: [], boss: {}, fragment: false, powerRef: 1234.5 };
  saveGame(st, s, 1);
  const e = loadGame(s).state.economy?.events?.cur;
  assert.ok(e, 'événement courant gardé');
  assert.equal(e.goals.b_100, 5e12);
  assert.equal(Object.keys(e.goals).length, 23);
  assert.equal(e.powerRef, 1234.5);
});


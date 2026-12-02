// v10.31 (O) : niveau des ouvriers — partie neuve au niveau 1, XP de travail, absence plafonnée, migration des anciennes sauvegardes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { assignWorker, bastionTick, workerInfo } from '../src/core/bastion.js';
import { BALANCE } from '../src/data/balance.js';

const T0 = Date.UTC(2026, 10, 21, 9);
const HOUR = 3_600_000;
function opened() {
  const s = createNewState(T0, 7);
  s.maxStage = 60; s.stage = 60; s.records.bestStage = 60;
  for (const id of ['dwarf', 'priestess', 'ranger', 'squire']) s.companions.owned[id] = { stars: 1, level: 1 };
  bastionTick(s, T0);
  s.gold = 1e30;
  return s;
}

test('partie neuve : tous les ouvriers au niveau 1, 0 XP', () => {
  const s = opened();
  for (const id of ['dwarf', 'priestess', 'ranger', 'squire']) assert.deepEqual(workerInfo(s, id), { workerXp: 0, workerLevel: 1 });
});

test('une nuit entière hors ligne ne monte plus un ouvrier au niveau 10', () => {
  const s = opened();
  assignWorker(s, 'forge', 'dwarf', T0);
  bastionTick(s, T0 + 24 * HOUR);
  assert.equal(workerInfo(s, 'dwarf').workerXp, 120);
  assert.ok(workerInfo(s, 'dwarf').workerLevel < 10);
  assert.equal(workerInfo(s, 'squire').workerXp, 0, 'sans poste : rien');
});

test('migration : seule l\'XP au-dessus du temps de jeu est retirée ; le travail réel est gardé ; une seule fois', () => {
  const s = opened();
  s.playSeconds = 200 * 60; // 200 min de jeu : maximum légitime = 200 XP
  s.bastion.workers = { dwarf: { workerXp: 550, workerLevel: 10 }, ranger: { workerXp: 100, workerLevel: 4 } };
  delete s.bastion.xpv;
  const once = sanitizeState(JSON.parse(JSON.stringify(s)), BALANCE, T0 + 1000);
  assert.equal(once.bastion.xpv, 2);
  assert.equal(workerInfo(once, 'dwarf').workerXp, 200, 'plafonné au temps de jeu');
  assert.equal(workerInfo(once, 'dwarf').workerLevel, 5);
  assert.equal(workerInfo(once, 'ranger').workerXp, 100, 'XP réellement travaillée : intacte');
  assert.equal(workerInfo(once, 'ranger').workerLevel, 4);
  const twice = sanitizeState(JSON.parse(JSON.stringify(once)), BALANCE, T0 + 2000);
  assert.equal(workerInfo(twice, 'dwarf').workerXp, 200, 'pas de seconde réduction');
});

import { readFileSync, existsSync } from 'node:fs';
test('carte du Bastion : village par âge, portrait de l\'ouvrier ou « + » rouge, bâtiment sans ouvrier grisé', () => {
  const camp = readFileSync(new URL('../src/ui/panels/camp.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/ui/v1031-bastion.css', import.meta.url), 'utf8');
  for (let a = 1; a <= 5; a++) assert.ok(existsSync(new URL(`../assets/ui/art1031/bastion_village_age${a}.png`, import.meta.url)));
  assert.match(camp, /art1031\/bastion_village_age/);
  assert.match(camp, /bs-wport/);
  assert.match(css, /\.bs-plot\.idle \.bs-bimg \{ filter: grayscale/);
  assert.match(css, /\.bs-need \{[^}]*#d62b2b/);
});

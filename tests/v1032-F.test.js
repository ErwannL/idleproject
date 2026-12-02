// v10.32.0 (F) : Bastion › Ouvriers — ligne d'XP (temps exact), « ? », étiquettes des compagnons pris, vieille sauvegarde niveau 10.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { bastionTick, workerInfo } from '../src/core/bastion.js';
import { BALANCE } from '../src/data/balance.js';
import { WORKER_RULES } from '../src/data/bastion.js';
import { XP_HELP, minutesText, minutesToNextLevel, shortBuilding, xpRateLine } from '../src/ui/worker-xp-info.js';

test('temps avant le niveau suivant : calculé sur l\'XP réelle (1 XP par minute)', () => {
  assert.equal(minutesToNextLevel({ workerXp: 0, workerLevel: 1 }), 30);
  assert.equal(xpRateLine({ workerXp: 0, workerLevel: 1 }), '+1 XP par minute de travail · niveau 2 dans 30 min');
  assert.equal(minutesToNextLevel({ workerXp: 12.4, workerLevel: 1 }), 18); // ceil(17,6)
  assert.equal(minutesToNextLevel({ workerXp: 30, workerLevel: 2 }), 30); // 60 - 30
  assert.equal(minutesToNextLevel({ workerXp: 59.9, workerLevel: 2 }), 1);
  assert.equal(minutesToNextLevel({ workerXp: 450, workerLevel: 9 }), 100);
  assert.equal(xpRateLine({ workerXp: 450, workerLevel: 9 }), '+1 XP par minute de travail · niveau 10 dans 1 h 40');
  assert.equal(minutesToNextLevel({ workerXp: 550, workerLevel: 10 }), null);
  assert.match(xpRateLine({ workerXp: 550, workerLevel: 10 }), /niveau maximal/);
  assert.equal(minutesText(59), '59 min'); assert.equal(minutesText(60), '1 h'); assert.equal(minutesText(125), '2 h 05');
});

test('le temps annoncé est bien le temps de jeu qu\'il faut : N minutes de travail donnent le niveau suivant', () => {
  const T0 = Date.UTC(2026, 10, 21, 9);
  const s = createNewState(T0, 7);
  s.maxStage = 60; s.stage = 60; s.records.bestStage = 60;
  s.companions.owned.dwarf = { stars: 1, level: 1 };
  bastionTick(s, T0);
  s.bastion.buildings.forge.worker = 'dwarf';
  s.bastion.workers = { dwarf: { workerXp: 12.4, workerLevel: 1 } };
  const min = minutesToNextLevel(workerInfo(s, 'dwarf'));
  let t = T0;
  const work = (minutes) => { for (let i = 0; i < minutes * 4; i++) { t += 15_000; bastionTick(s, t); } }; // en jeu : petits pas de 15 s
  work(min - 1); // 1 minute de moins : pas encore
  assert.equal(workerInfo(s, 'dwarf').workerLevel, 1);
  work(1);
  assert.equal(workerInfo(s, 'dwarf').workerLevel, 2);
});

test('« ? » : +2 % de vitesse par niveau, jusqu\'au niveau 10', () => {
  assert.equal(WORKER_RULES.levelPct, 2); assert.equal(WORKER_RULES.maxLevel, 10);
  assert.match(XP_HELP, /\+2 % de vitesse/); assert.match(XP_HELP, /niveau 10/); assert.match(XP_HELP, /1 XP par minute/);
});

test('étiquette de bâtiment', () => {
  assert.equal(shortBuilding('Forge du forgeron'), 'Forge');
  assert.equal(shortBuilding("Atelier d'enchantement"), 'Enchantement');
  assert.equal(shortBuilding("Camp d'entraînement"), 'Camp');
});

test('vieille sauvegarde (sans xpv) avec ouvriers niveau 10 : ils restent niveau 10', () => {
  const T0 = Date.UTC(2026, 10, 21, 9);
  const s = createNewState(T0, 7);
  s.maxStage = 60; s.stage = 60; s.records.bestStage = 60;
  for (const id of ['dwarf', 'priestess']) s.companions.owned[id] = { stars: 1, level: 1 };
  bastionTick(s, T0);
  s.playSeconds = 60; // très peu de temps de jeu : l'ancien plafond les aurait ramenés au niveau 1
  s.bastion.workers = { dwarf: { workerXp: 550, workerLevel: 10 }, priestess: { workerXp: 550, workerLevel: 10 } };
  delete s.bastion.xpv;
  const loaded = sanitizeState(JSON.parse(JSON.stringify(s)), BALANCE, T0 + 1000);
  for (const id of ['dwarf', 'priestess']) assert.deepEqual(workerInfo(loaded, id), { workerXp: 550, workerLevel: 10 });
});

test('le code pose l\'étiquette et le grisé sur les deux listes', () => {
  const camp = readFileSync(new URL('../src/ui/panels/camp.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/ui/v1032-ouvriers.css', import.meta.url), 'utf8');
  assert.match(camp, /'Expédition' : 'Équipe'/);
  assert.match(camp, /freeTiles\(state, 56\)/);
  assert.match(css, /\.bs-wcard\.busy \{ opacity: \.45/);
  assert.match(css, /\.bs-ghost \.m-tile \{ opacity: \.45/);
});

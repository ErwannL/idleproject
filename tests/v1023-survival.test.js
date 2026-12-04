// v10.23 lot C-3 : Survie des Compagnons (core/event-survival.js, data/event-survival.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SURVIVAL_REWARDS, SURVIVAL_RULES, SURVIVAL_UPGRADES, SURVIVAL_WAVES } from '../src/data/event-survival.js';
import {
  SURVIVAL_HOOKS, claimSurvivalWave, startSurvival, survivalFight, survivalOffer, survivalPick, survivalQuit, survivalStatus, survivalUnitDps,
} from '../src/core/event-survival.js';
import { currentFest } from '../src/core/fest.js';
import { resetLive } from '../src/core/live.js';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { COMPANIONS } from '../src/data/companions.js';
import { companionMultiplier } from '../src/core/companions.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const T = at(2027, 2, 5); // février 2027 : grand événement
const fresh = () => {
  resetLive();
  const s = createNewState(T);
  const f = currentFest(T);
  const other = COMPANIONS.find((c) => c.kind === 'ally' && c.id !== f.featured && c.id !== f.freeHero).id;
  s.companions.owned[other] = { level: 1, stars: 1, copies: 1 };
  return { s, f, other };
};
const strong = { dps: 1e12, hpOf: () => 1 };
const weak = { dps: 0, hpOf: () => 1e9 };

test('données : vagues 10 à 70, récompenses sans nouvelle monnaie', () => {
  assert.deepEqual(SURVIVAL_WAVES, [10, 20, 30, 40, 50, 60, 70]);
  const okKeys = ['gems', 'ticketLimited', 'ticketPermanent', 'gold', 'grimoire', 'ascension', 'shards'];
  for (const g of Object.values(SURVIVAL_REWARDS)) for (const k of Object.keys(g)) assert.ok(okKeys.includes(k), k);
  assert.equal(SURVIVAL_RULES.triesPerDay, 3);
  assert.ok(Object.keys(SURVIVAL_UPGRADES).length >= 3);
});

test('ouverte pendant le grand événement seulement', () => {
  const { s } = fresh();
  assert.equal(currentFest(T).kind, 'grand');
  assert.ok(survivalStatus(s, T).open);
  assert.equal(survivalStatus(s, at(2027, 2, 20)), null, 'secondaire : pas de Survie');
});

test('un essai (v10.34.0) : combat continu, pause toutes les 3 vagues, record et missions comptés une fois', () => {
  const { s, other } = fresh();
  assert.ok(other, 'un compagnon possédé');
  assert.equal(startSurvival(s, 'inconnu', T), null);
  const run = startSurvival(s, other, T);
  assert.ok(run && run.wave === 1 && run.hp === 1000);
  assert.equal(startSurvival(s, other, T), null, 'un seul essai à la fois');
  const r1 = survivalFight(s, strong, T);
  assert.equal(r1.waves.length, SURVIVAL_RULES.pickEvery, 'les vagues s\'enchaînent jusqu\'à la pause');
  assert.ok(r1.waves.every((w) => w.won) && !r1.died && r1.record === 3);
  assert.equal(run.offer.length, 3);
  assert.equal(new Set(run.offer).size, 3);
  assert.deepEqual(survivalFight(s, strong, T), { error: 'state' }, 'choisir avant de reprendre');
  assert.ok(survivalPick(s, run.offer[0], T));
  assert.equal(run.wave, 4);
  const r2 = survivalFight(s, strong, T);
  assert.equal(r2.record, 3);
  assert.deepEqual(r2.waves.map((w) => w.wave), [4, 5, 6]);
  survivalPick(s, run.offer[1], T);
  const end = survivalQuit(s, T);
  assert.equal(end.waves, 6);
  assert.equal(survivalStatus(s, T).best, 6);
  // deuxième essai moins bon : le record ne monte pas, rien n'est recompté
  startSurvival(s, other, T);
  const r = survivalFight(s, strong, T);
  assert.equal(r.record, undefined);
  survivalQuit(s, T);
});

test('vraie survie : pas de dernière vague, ça dure jusqu\'à la chute du compagnon', () => {
  const { s, other } = fresh();
  startSurvival(s, other, T);
  // les PV des vagues grimpent vite : le compagnon finit toujours par tomber
  s.maxStage = 100; s.records = { ...(s.records ?? {}), bestStage: 100 };
  const climb = { dps: 1e6, hpOf: (lvl) => 4e5 * 1.08 ** lvl }; // le héros tue le boss du record (niv. 100) en ≈ 1 min
  let r; let guard = 0; let waves = 0;
  do {
    r = survivalFight(s, climb, T);
    waves += r.waves.length;
    if (!r.died) survivalPick(s, r.offer[0], T);
    guard += 1;
  } while (!r.died && guard < 200);
  assert.ok(r.died && r.end, 'l\'essai finit par la chute');
  assert.equal(r.waves.at(-1).won, false);
  assert.equal(r.waves.at(-1).to, 0);
  assert.equal(r.end.waves, r.waves.at(-1).wave - 1, 'vagues tenues = celle où il tombe − 1');
  assert.ok(waves > 3, 'il tient plusieurs vagues');
  // les PV ne remontent jamais au-dessus du max et baissent pendant une vague
  for (const w of r.waves) { assert.ok(w.from <= 1000 && w.to <= 1000); }
  assert.equal(survivalStatus(s, T).run, null);
  assert.equal(SURVIVAL_RULES.maxWave, undefined, 'plus de vague maximale');
  assert.equal(SURVIVAL_RULES.lives, undefined, 'plus de vies');
});

test('défaites : un compagnon trop faible tombe à la vague 1 ; 3 essais par jour, + reliques', () => {
  const { s, other } = fresh();
  for (let k = 0; k < 3; k += 1) {
    assert.ok(startSurvival(s, other, T));
    const r = survivalFight(s, weak, T);
    assert.ok(r.died && r.end && r.end.waves === 0);
  }
  assert.equal(survivalStatus(s, T).triesLeft, 0);
  assert.equal(startSurvival(s, other, T), null);
  SURVIVAL_HOOKS.extraTries = () => 1;
  assert.ok(startSurvival(s, other, T));
  SURVIVAL_HOOKS.extraTries = () => 0;
  survivalQuit(s, T);
  assert.equal(survivalStatus(s, at(2027, 2, 6)).triesLeft, 3, 'nouveau jour');
});

test('compagnons du mois : comptent double', () => {
  const { s, f, other } = fresh();
  const id = f.featured;
  s.companions.owned[id] = { level: 1, stars: 1, copies: 1 };
  assert.ok(survivalStatus(s, T).featured.includes(id));
  const a = survivalUnitDps(s, f, other, 1000);
  const b = survivalUnitDps(s, f, id, 1000);
  assert.ok(a > 0);
  assert.ok(Math.abs(a - 1000 * SURVIVAL_RULES.unitShare * companionMultiplier(s, other)) < 1e-6);
  assert.ok(Math.abs(b - 2 * 1000 * SURVIVAL_RULES.unitShare * companionMultiplier(s, id)) < 1e-6, 'x2');
  assert.equal(survivalUnitDps(s, f, 'absent', 1000), 0);
});

test('récompenses de vague : une fois, quand le record l\'atteint ; sauvegarde gardée', () => {
  const { s, other } = fresh();
  assert.equal(claimSurvivalWave(s, 10, T), null);
  startSurvival(s, other, T);
  for (let k = 0; k < 4; k += 1) { survivalFight(s, strong, T); if (k < 3) survivalPick(s, s.economy.events[currentFest(T).id].fest.survival.run.offer[0], T); }
  assert.equal(survivalStatus(s, T).best, 12);
  assert.ok(survivalStatus(s, T).rewards[0].ready);
  const g = claimSurvivalWave(s, 10, T);
  assert.ok(g && g.wave === 10);
  assert.equal(claimSurvivalWave(s, 10, T), null, 'pas deux fois');
  const back = sanitizeState(JSON.parse(JSON.stringify(s)), undefined, T);
  const sv = back.economy.events[currentFest(T).id].fest.survival;
  assert.equal(sv.best, 12);
  assert.deepEqual(sv.claimed, [10]);
  assert.ok(sv.run && sv.run.offer.length === 3 && sv.run.v === 2, 'essai en cours gardé');
  // un essai d'avant v10.34 (3 vies) repart avec ses PV pleins
  const old = sanitizeState(JSON.parse(JSON.stringify(s).replace('"v":2,', '')), undefined, T).economy.events[currentFest(T).id].fest.survival.run;
  assert.equal(old.hp, 1000);
});

test('offre déterministe', () => {
  assert.deepEqual(survivalOffer(42, 3), survivalOffer(42, 3));
});

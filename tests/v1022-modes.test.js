// v10.22 (3.5) : modes du Festival des Aurores — Brèche, Pêche sur glace, Histoire, Missions (core/aurora-modes.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewState, sanitizeState } from '../src/core/state.js';
import {
  auroraFest, auroraBalance, auroraRiftStatus, auroraRiftStart, auroraRiftFight, auroraRiftPick, auroraRiftQuit,
  auroraFishStatus, auroraFishCast, auroraFishAuto, auroraFishFight, fishQuality,
  auroraStoryStatus, auroraStoryFight, auroraTrial, auroraMissions, auroraTrack, claimAuroraAll, claimAuroraMission, sanitizeAuroraModes,
} from '../src/core/aurora-modes.js';
import { AURORA_BLESSINGS, AURORA_FISHING, AURORA_STORY, AURORA_DAILY, AURORA_EVENT } from '../src/data/aurora-modes.js';

const at = (d, h = 12) => new Date(2026, 11, d, h).getTime();
const strong = { dps: 1e12, hpOf: () => 1000 };
const weak = { dps: 1, hpOf: () => 1e9 };
const fresh = () => createNewState(at(1));

test('calendrier : 14 → 27/12, pêche à partir du 21', () => {
  assert.equal(auroraFest(at(13)), null);
  assert.equal(auroraFest(at(14, 0)).day, 1);
  assert.equal(auroraFest(at(27, 23)).day, 14);
  assert.equal(auroraFest(at(28, 0)), null);
  assert.equal(auroraFest(at(20)).fishing, false);
  assert.equal(auroraFest(at(21)).fishing, true);
});

test('Brèche : 2 entrées par jour, réserve plafonnée à 6, 6 bénédictions', () => {
  assert.equal(Object.keys(AURORA_BLESSINGS).length, 6);
  const s = fresh();
  assert.equal(auroraRiftStatus(s, at(14)).stock, 2);
  assert.equal(auroraRiftStatus(s, at(15)).stock, 4);
  assert.equal(auroraRiftStatus(s, at(20)).stock, 6, 'réserve plafonnée');
  assert.ok(auroraRiftStart(s, at(20)));
  assert.equal(auroraRiftStatus(s, at(20)).stock, 5);
  assert.equal(auroraRiftStart(s, at(20)), null, 'une course à la fois');
});

test('Brèche : 10 vagues, 3 cœurs, codex des bénédictions', () => {
  const s = fresh();
  auroraRiftStart(s, at(14));
  const run = auroraRiftStatus(s, at(14)).run;
  assert.equal(run.hearts, 3);
  let r;
  for (let n = 1; n <= 10; n += 1) {
    r = auroraRiftFight(s, strong, at(14));
    assert.equal(r.won, true);
    if (n < 10) auroraRiftPick(s, auroraRiftStatus(s, at(14)).run.offer[0], at(14));
  }
  assert.equal(r.end.cleared, 10);
  const st = auroraRiftStatus(s, at(14));
  assert.equal(st.best, 10);
  assert.ok(st.codex.length >= 1 && st.codex.every((b) => AURORA_BLESSINGS[b]));
  assert.ok(auroraBalance(s, at(14)) > 0);
  assert.equal(auroraBalance(s, at(14)), s.economy.events.aurora_fest.coins, 'une seule monnaie : les Aurores de l\'événement');
  // Perte des 3 cœurs → fin de course, le codex reste.
  const before = st.codex.length;
  auroraRiftStart(s, at(14));
  auroraRiftFight(s, weak, at(14)); auroraRiftFight(s, weak, at(14));
  const last = auroraRiftFight(s, weak, at(14));
  assert.ok(last.end);
  assert.equal(auroraRiftStatus(s, at(14)).codex.length, before);
  assert.equal(auroraRiftQuit(s, at(14)), null);
});

test('Pêche : fermée avant le 21, 5 lignes par jour, record de la semaine', () => {
  const s = fresh();
  assert.equal(auroraFishCast(s, 0.5, at(20)).error, 'soon');
  const noBite = () => 0.99;
  assert.equal(fishQuality(0.5), 'perfect');
  assert.equal(fishQuality(0.65), 'good');
  assert.equal(fishQuality(0), 'miss');
  for (let i = 0; i < 5; i += 1) assert.ok(!auroraFishCast(s, 0.5, at(21), noBite).error);
  assert.equal(auroraFishCast(s, 0.5, at(21), noBite).error, 'empty');
  const st = auroraFishStatus(s, at(21));
  assert.equal(st.left, 0);
  assert.ok(st.record.best > 0);
  assert.equal(auroraFishStatus(s, at(22)).left, 5, 'nouvelles lignes le lendemain');
});

test('Pêche auto : 50 % des gains d\'une bonne prise', () => {
  const s = fresh();
  const r = auroraFishAuto(s, at(22), () => 0.5);
  assert.equal(r.lines.length, 5);
  assert.equal(r.coins, 5 * Math.round(AURORA_FISHING.catches.good.coins * 0.5));
  assert.equal(auroraFishAuto(s, at(22)), null);
});

test('Pêche : Glacéris mord (10 %) → mini-combat', () => {
  assert.equal(AURORA_FISHING.biteChance, 0.1);
  assert.equal(AURORA_FISHING.boss, 'glaceris');
  const s = fresh();
  const r = auroraFishCast(s, 0.5, at(23), () => 0.05);
  assert.equal(r.bite, true);
  assert.equal(auroraFishCast(s, 0.5, at(23)).error, 'bite');
  const f = auroraFishFight(s, strong, at(23));
  assert.equal(f.won, true);
  assert.equal(f.boss, 'glaceris');
  assert.equal(auroraFishStatus(s, at(23)).bite, null);
});

test('Histoire : 14 épisodes, 1 par jour, rattrapables ; essais le 20/12 et le 27/12', () => {
  assert.equal(AURORA_STORY.length, 14);
  assert.ok(AURORA_STORY.every((e) => e.scene.length >= 2 && e.foe));
  const s = fresh();
  assert.equal(auroraStoryFight(s, 2, strong, at(14)).error, 'locked');
  // Rattrapage : le 20/12, les épisodes 1 à 7 sont ouverts.
  const st = auroraStoryStatus(s, at(20));
  assert.equal(st.episodes.filter((e) => e.open).length, 7);
  for (let n = 1; n <= 6; n += 1) assert.equal(auroraStoryFight(s, n, strong, at(20)).won, true);
  assert.equal(auroraTrial(s, 'snow_hunter', strong, at(20)).error, 'locked');
  const e7 = auroraStoryFight(s, 7, strong, at(20));
  assert.equal(e7.trial.hero, 'snow_hunter');
  assert.equal(auroraTrial(s, 'snow_hunter', strong, at(20)).won, true);
  assert.equal(auroraStoryFight(s, 8, strong, at(20)).error, 'locked');
  assert.equal(auroraStoryFight(s, 1, strong, at(20)).error, 'done');
  for (let n = 8; n <= 13; n += 1) auroraStoryFight(s, n, strong, at(27));
  assert.equal(auroraStoryFight(s, 14, strong, at(27)).trial.hero, 'aurora_blade');
  assert.deepEqual(auroraStoryStatus(s, at(27)).trials, ['snow_hunter', 'aurora_blade']);
  assert.equal(auroraStoryFight(s, 3, weak, at(27)).error, 'done');
});

test('Missions : 5 par jour + 10 sur l\'événement, « Tout récupérer »', () => {
  assert.equal(AURORA_DAILY.length, 5);
  assert.equal(AURORA_EVENT.length, 10);
  const s = fresh();
  auroraTrack(s, 'kills', 600, at(14));
  auroraTrack(s, 'bosses', 4, at(14));
  const m = auroraMissions(s, at(14));
  assert.equal(m.daily.filter((x) => x.ready).length, 3); // connexion, monstres, boss
  const r = claimAuroraAll(s, at(14));
  assert.equal(r.coins, 8 + 10 + 10);
  assert.equal(claimAuroraAll(s, at(14)), null);
  assert.equal(claimAuroraMission(s, 'd_login', at(14)), null);
  // Nouveau jour : missions du jour remises à zéro, cumul de l'événement gardé.
  assert.equal(auroraMissions(s, at(15)).daily.find((x) => x.id === 'd_login').ready, true);
  for (let d = 16; d <= 20; d += 1) auroraMissions(s, at(d));
  assert.equal(auroraMissions(s, at(20)).event.find((x) => x.id === 'e_login').ready, true);
  assert.equal(auroraMissions(s, at(28)), null);
});

test('sauvegarde : champs nettoyés, partie sans le mode intacte', () => {
  const s = fresh();
  auroraRiftStart(s, at(14));
  auroraFishCast(s, 0.5, at(21), () => 0.5);
  auroraStoryFight(s, 1, strong, at(21));
  const back = sanitizeState(JSON.parse(JSON.stringify(s)), undefined, at(21));
  assert.deepEqual(back.auroraModes, s.auroraModes);
  assert.equal(sanitizeState(JSON.parse(JSON.stringify(fresh())), undefined, at(2)).auroraModes, undefined);
  const bad = sanitizeAuroraModes({ rift: { stock: 99, codex: ['x', 'frost'] }, story: { done: [0, 3, 99], trials: ['hack'] }, coins: -5 });
  assert.equal(bad.rift.stock, 6);
  assert.deepEqual(bad.rift.codex, ['frost']);
  assert.deepEqual(bad.story.done, [3]);
  assert.deepEqual(bad.story.trials, []);
  assert.equal(bad.coins, 0);
});

// v10.22 (intégration) : une seule monnaie. Les gains des modes vont aux Aurores de l'événement (compteur de la page,
// boutique, passe) ; une réserve d'avant l'unification (state.auroraModes.coins) y est versée une fois.
test('Aurores : gains des modes = monnaie de l\'événement, réserve migrée', () => {
  const s = fresh();
  s.auroraModes = sanitizeAuroraModes({ coins: 37 });
  const r = claimAuroraMission(s, 'nope', at(15));
  assert.equal(r, null);
  assert.equal(auroraBalance(s, at(15)), 37, 'réserve versée');
  assert.equal(s.auroraModes.coins, 0);
  const ev = s.economy.events.aurora_fest;
  assert.equal(ev.coins, 37);
  assert.equal(ev.fest.earned, 37, 'compte pour le passe');
  auroraRiftStart(s, at(15));
  const w = auroraRiftFight(s, strong, at(15));
  assert.equal(ev.coins, 37 + w.coins);
  assert.equal(auroraBalance(s, at(15)), ev.coins);
});

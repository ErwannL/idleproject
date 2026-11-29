// v10.23 lot D-1 : événement secondaire (jours 15 à 28) — Faille dimensionnelle (la Brèche au secondaire), Tour des
// Épreuves (20 étages, une règle par étage, enregistrement à part), missions « Semaine 2 », boutique de la 2e partie.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FEST_RULES, FEST_SHOPS, festMonth } from '../src/data/fest.js';
import { SECONDARY_MODES } from '../src/data/seasons/index.js';
import { EVENT_TOWER, WEEK2_MISSIONS, WEEK2_SHOP } from '../src/data/event-tower.js';
import { festRecord, festReady, festShop, riftFight, riftQuit, riftStatus, startRift } from '../src/core/fest.js';
import {
  claimTowerFloor, claimWeek2, secondaryStatus, startTower, towerFight, towerFloorRule, towerQuit, towerStatus, week2Missions,
} from '../src/core/event-tower.js';
import { TOWER_RULES } from '../src/core/tower.js';
import { resetLive } from '../src/core/live.js';
import { createNewState, sanitizeState } from '../src/core/state.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const fresh = (t) => { resetLive(); const s = createNewState(t); s.companions.owned = {}; return s; };
const strong = { dps: 1e12, hpOf: () => 1 };
const weak = { dps: 0, hpOf: () => 1 };

test('modes : Faille et Tour jouables, Escouade et Chasse reportées ; mois de janvier et février', () => {
  assert.equal(SECONDARY_MODES.rift.ready, true);
  assert.equal(SECONDARY_MODES.tower.ready, true);
  assert.equal(SECONDARY_MODES.squad.ready, false);
  assert.equal(SECONDARY_MODES.relic_hunt.ready, false);
  assert.equal(festMonth(0).light.secondaryMode, 'rift');
  assert.equal(festMonth(1).light.secondaryMode, 'tower');
  assert.equal(festMonth(1).light.title, 'Tour des Épreuves', 'titre du fichier de saison, le mode étant jouable');
});

test('secondaryStatus : verrouillé pendant le grand événement, ouvert du 15 au 28, échange ensuite, rien pour un mode reporté', () => {
  const s = fresh(at(2027, 1, 3));
  const soon = secondaryStatus(s, at(2027, 1, 3));
  assert.equal(soon.phase, 'soon');
  assert.equal(soon.mode, 'rift');
  assert.equal(soon.open, false);
  assert.equal(soon.start, at(2027, 1, 15, 0));
  const on = secondaryStatus(s, at(2027, 1, 15, 1));
  assert.deepEqual([on.mode, on.ready, on.open, on.phase], ['rift', true, true, 'play']);
  assert.equal(secondaryStatus(s, at(2027, 1, 30)).open, false, 'échange : fermé');
  const sq = secondaryStatus(s, at(2027, 3, 20));
  assert.deepEqual([sq.mode, sq.ready, sq.open], ['squad', false, false], 'Escouade : reportée, rien de simulé');
  assert.equal(towerStatus(s, at(2027, 3, 20)), null);
  assert.deepEqual(week2Missions(s, at(2027, 3, 20)), []);
});

test('Faille dimensionnelle : la Brèche s\'ouvre au secondaire de janvier, dans l\'enregistrement du secondaire', () => {
  const t = at(2027, 1, 16);
  const s = fresh(t);
  const r = riftStatus(s, t);
  assert.ok(r?.open);
  assert.equal(r.stock, FEST_RULES.rift.perDay);
  assert.ok(startRift(s, t));
  assert.ok(riftFight(s, strong, t).won);
  assert.ok(s.economy.events['fest-2027-01-l'].fest.rift, 'enregistrement du secondaire');
  assert.equal(s.economy.events['fest-2027-01-g'], undefined, 'le grand n\'est pas touché');
  assert.equal(riftQuit(s, t).cleared, 1);
  const w = week2Missions(s, t);
  assert.deepEqual(w.map((m) => m.id), WEEK2_MISSIONS.rift.map((m) => m.id));
  assert.equal(w.find((m) => m.type === 'floors').p, 1, 'un palier gagné compté une fois');
  assert.equal(w.find((m) => m.type === 'runs').p, 1, 'une course terminée comptée une fois');
  assert.equal(w.find((m) => m.type === 'best').p, 1);
  // Février : mode Tour, la Brèche reste fermée au secondaire.
  assert.equal(riftStatus(s, at(2027, 2, 20)), null);
});

test('Tour des Épreuves : 20 étages, une règle par étage, 3 ascensions par jour, défaite = fin, enregistrement à part', () => {
  const t = at(2027, 2, 16);
  const s = fresh(t);
  const towerBefore = JSON.stringify([s.tower, s.towerBest, s.towerWeek, s.towerDay]);
  const st = towerStatus(s, t);
  assert.deepEqual([st.open, st.floors, st.triesLeft, st.best], [true, 20, 3, 0]);
  for (let n = 1; n <= EVENT_TOWER.floors; n += 1) {
    const r = towerFloorRule('fest-2027-02-l', n);
    assert.ok(r.name && r.text, `règle de l'étage ${n}`);
    if (TOWER_RULES[r.id]) assert.equal(r.name, TOWER_RULES[r.id].name, 'règles de la Tour de l\'Éternité reprises');
  }
  const ids = Array.from({ length: 6 }, (_, i) => towerFloorRule('fest-2027-02-l', i + 1).id);
  assert.equal(new Set(ids).size, 6, 'chaque règle revient à tour de rôle');
  assert.equal(towerFight(s, strong, t).error, 'state', 'monter d\'abord');
  assert.ok(startTower(s, t));
  assert.equal(startTower(s, t), null, 'une ascension à la fois');
  let last;
  for (let n = 1; n <= 20; n += 1) { last = towerFight(s, strong, t); assert.ok(last.won, `étage ${n}`); }
  assert.equal(last.end.reached, 20);
  assert.equal(towerStatus(s, t).best, 20);
  assert.ok(festRecord(s, t).coins > 0, 'monnaie du mois gagnée');
  assert.equal(JSON.stringify([s.tower, s.towerBest, s.towerWeek, s.towerDay]), towerBefore, 'Tour de l\'Éternité intacte');
  // Récompenses tous les 5 étages, une seule fois.
  const ready = towerStatus(s, t).milestones.filter((m) => m.ready).map((m) => m.at);
  assert.deepEqual(ready, [5, 10, 15, 20]);
  const gems = s.gems ?? 0;
  assert.ok(claimTowerFloor(s, 5, t));
  assert.equal(claimTowerFloor(s, 5, t), null);
  assert.ok((s.gems ?? 0) >= gems + 100);
  // Défaite : fin de l'ascension.
  startTower(s, t);
  const lost = towerFight(s, weak, t);
  assert.equal(lost.won, false);
  assert.equal(lost.end.reached, 0);
  assert.equal(towerStatus(s, t).run, null);
  startTower(s, t);
  assert.equal(towerStatus(s, t).triesLeft, 0);
  assert.equal(startTower(s, t), null, '3 par jour');
  assert.equal(towerQuit(s, t).reached, 0);
  assert.equal(towerStatus(s, at(2027, 2, 17)).triesLeft, 3, 'remis à zéro le lendemain');
  // Semaine 2 : étages et ascensions comptés une fois.
  const w = week2Missions(s, t);
  assert.equal(w.find((m) => m.type === 'floors').p, 20);
  assert.equal(w.find((m) => m.type === 'runs').p, 3);
  const best = w.find((m) => m.type === 'best');
  assert.ok(best.ready);
  const before = festRecord(s, t).coins;
  assert.ok(claimWeek2(s, best.id, t));
  assert.equal(claimWeek2(s, best.id, t), null, 'une seule fois');
  assert.equal(festRecord(s, t).coins, before + best.coins);
  assert.ok(festReady(s, t) >= 3, 'pastilles : paliers prêts');
  // Sauvegarde.
  const back = sanitizeState(JSON.parse(JSON.stringify(s)), undefined, t);
  const ft = back.economy.events['fest-2027-02-l'].fest;
  assert.equal(ft.tower.best, 20);
  assert.deepEqual(ft.tower.claimed, [5]);
  assert.deepEqual(ft.week2.claimed, [best.id]);
  // Échange (1er mars : mois de 28 jours → plus de secondaire) : fermé.
  assert.equal(towerStatus(s, at(2027, 3, 1)), null);
});

test('boutique de la 2e partie : articles ajoutés au secondaire', () => {
  for (const i of WEEK2_SHOP) assert.ok(FEST_SHOPS.light.some((x) => x.id === i.id));
  assert.equal(new Set(FEST_SHOPS.light.map((x) => x.id)).size, FEST_SHOPS.light.length, 'ids uniques');
  const s = fresh(at(2027, 1, 20));
  const ids = festShop(s, at(2027, 1, 20)).map((i) => i.id);
  for (const i of WEEK2_SHOP) assert.ok(ids.includes(i.id));
});

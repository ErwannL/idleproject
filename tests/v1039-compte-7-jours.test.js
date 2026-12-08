// v10.39 (agent 10) : compte de 7 jours (tests/fixtures/compte-7-jours.json, joué par tools/sim-compte.mjs --hours 4
// --days 7 --seed 1, sauvegarde finale). Le 1er jour du grand événement, l'étape 30 de l'Expédition n'est pas gagnable
// avec ce compte : la courbe du gardien (guardianV2, data/fest.js) lui demande deux fois sa force de départ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resetLive } from '../src/core/live.js';
import { sanitizeState } from '../src/core/state.js';
import { computeHeroStats } from '../src/core/stats.js';
import { festFightPreview, festRecord, guardianPart } from '../src/core/fest.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const D1 = at(2027, 1, 1); // 1er jour du grand événement de janvier 2027 (comme tests/v1026-expedition-power.test.js)
const account = () => { resetLive(); return sanitizeState(JSON.parse(readFileSync(new URL('./fixtures/compte-7-jours.json', import.meta.url), 'utf8'))); };

// Force de référence = celle du soir précédent, figée au 1er combat : ici, la force du compte à la fin de ses 7 jours.
function dayOneState() {
  const s = account();
  const dps = computeHeroStats(s).dps;
  assert.ok(dps > 0, 'le compte a une force');
  festRecord(s, D1).powerRef = dps;
  return { s, dps };
}
// Étape la plus haute gagnable avec une force = `k` fois la référence.
function bestStage(s, dps, k) {
  let best = 0;
  for (let n = 1; n <= 30; n += 1) if (festFightPreview(s, n, { dps: dps * k, hpOf: () => 1 }, D1)?.win) best = n;
  return best;
}

test('compte de 7 jours : la sauvegarde se charge et a fait environ 110 étapes', () => {
  const s = account();
  assert.ok(s.maxStage >= 100 && s.maxStage <= 125, `étape max ${s.maxStage}`);
  assert.ok(s.level >= 40 && s.level <= 80, `niveau ${s.level}`);
  assert.equal(s.prestige?.count ?? 0, 0, 'aucune Renaissance');
  assert.equal(festRecord(s, D1).cleared, 0, 'aucune étape de l\'Expédition jouée');
});

test('compte de 7 jours : l\'étape 30 de l\'Expédition n\'est pas gagnable le 1er jour de l\'événement', () => {
  const { s, dps } = dayOneState();
  assert.equal(guardianPart(30), 2, 'l\'étape 30 demande 2 fois la force de départ');
  for (const k of [1, 1.09, 1.5, 1.9]) {
    const p = festFightPreview(s, 30, { dps: dps * k, hpOf: () => 1 }, D1);
    assert.ok(p, 'aperçu disponible pendant la grande fête');
    assert.equal(p.win, false, `force ×${k} : étape 30 perdue`);
    assert.ok(p.ratio < 1, `force ×${k} : ratio ${p.ratio}`);
  }
});

test('compte de 7 jours : le 1er jour, environ 20 étapes sont gagnables, pas davantage', () => {
  const { s, dps } = dayOneState();
  const best = bestStage(s, dps, 1.09);
  assert.ok(best >= 20 && best <= 24, `étape max le 1er jour : ${best}`);
  assert.ok(best < 30);
  assert.equal(festFightPreview(s, 20, { dps, hpOf: () => 1 }, D1).win, true, 'l\'étape 20 est gagnable avec la force de départ');
});

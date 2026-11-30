// v10.26.0 (G) : la page Expédition montre la force demandée (PV du gardien) et la force actuelle, calculées comme festFight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resetLive } from '../src/core/live.js';
import { createNewState } from '../src/core/state.js';
import { festFight, festFightPreview, festRecord } from '../src/core/fest.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const D1 = at(2027, 1, 1);
const fresh = () => { resetLive(); const s = createNewState(); s.maxStage = 100; return s; };

test('G : l\'aperçu donne le même résultat que le combat (gagné / perdu, PV, dégâts)', () => {
  for (const dps of [5, 40, 200, 5000]) {
    for (const old of [100, 1000, 1e9]) {
      const s = fresh();
      const power = { dps, hpOf: () => old };
      festFight(s, 1, { dps: 100, hpOf: () => 1e12 }, D1); // force de référence figée au 1er combat
      const n = festRecord(s, D1).cleared + 1;
      const p = festFightPreview(s, n, power, D1);
      const ref = JSON.stringify(festRecord(s, D1));
      const r = festFight(s, n, power, D1);
      assert.equal(p.win, r.won, `dps ${dps}, ancien ${old}`);
      assert.equal(Math.round(p.need), Math.round(r.hp));
      assert.equal(Math.round(p.have), Math.round(r.dealt));
      assert.ok(ref.length > 0);
    }
  }
});

test('G : l\'aperçu ne fige pas la force de référence', () => {
  const s = fresh();
  const p = festFightPreview(s, 1, { dps: 40, hpOf: () => 1e9 }, D1);
  assert.equal(festRecord(s, D1).powerRef ?? 0, 0);
  assert.ok(p.win, 'étape 1 : 45 % de la force du joueur');
  assert.equal(festFightPreview(s, 1, { dps: 40, hpOf: () => 1 }, at(2026, 11, 1)), null, 'hors grande fête');
});

test('G : jauge verte ou rouge sur PC et téléphone, un seul bouton doré', () => {
  const hub = readFileSync('src/ui/fest-hub.js', 'utf8');
  assert.ok(/festFightPreview\(state, n, festPower\(state\)\)/.test(hub));
  assert.ok(/fh-gauge \$\{p\.win \? 'win' : 'lose'\}/.test(hub));
  assert.ok(/Force demandée/.test(hub) && /Ta force/.test(hub));
  const fight = hub.slice(hub.indexOf('const fight = next <= total'), hub.indexOf("'<div class=\"fh-card good\">"));
  const pcBranch = fight.slice(fight.indexOf('pcScreen()'), fight.indexOf(': `<button type="button" class="m-btn"'));
  const phoneBranch = fight.slice(fight.indexOf(': `<button type="button" class="m-btn"'));
  assert.equal((pcBranch.match(/m-btn-gold/g) ?? []).length, 1);
  assert.equal((phoneBranch.match(/m-btn-gold/g) ?? []).length, 1);
  const pc = readFileSync('src/ui/pc1025.css', 'utf8');
  const tel = readFileSync('src/ui/tel1025.css', 'utf8');
  for (const sheet of [pc, tel]) {
    assert.ok(/\.fh-gauge\.win \.fh-gauge-bar > i \{ background: linear-gradient\(90deg, #2f9d55/.test(sheet), 'vert');
    assert.ok(/\.fh-gauge\.lose \.fh-gauge-bar > i \{ background: linear-gradient\(90deg, #a8282f/.test(sheet), 'rouge');
  }
  for (const m of pc.matchAll(/font-size:\s*(\d+)px/g)) assert.ok(Number(m[1]) >= 11);
  const g = pc.slice(pc.indexOf('(G) Expédition'));
  for (const m of g.matchAll(/font-size:\s*(\d+)px/g)) assert.ok(Number(m[1]) >= 12, 'PC ≥ 12 px');
});

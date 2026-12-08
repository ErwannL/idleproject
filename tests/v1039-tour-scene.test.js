// v10.39 : la Tour des Épreuves de la petite fête (secondaire en mode Tour) se joue dans la scène de l'Expédition,
// décor de la région du mois, gardien de l'étage et sa règle ; l'issue reste celle de towerFight (aucun chiffre changé).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startTower, towerFight, towerPreview, towerStatus } from '../src/core/event-tower.js';
import { festBattleSpec } from '../src/ui/fest-battle.js';
import { resetLive } from '../src/core/live.js';
import { createNewState } from '../src/core/state.js';
import { translate as en } from '../src/i18n/en.js';
import { translate as ko } from '../src/i18n/ko.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const fresh = (t) => { resetLive(); const s = createNewState(t); s.companions.owned = {}; return s; };
const mk = (dps, hp = 1000) => ({ dps, hpOf: () => hp });

test('aperçu de la Tour = issue réelle de towerFight (victoire, défaite, toutes les règles)', () => {
  const t = at(2027, 2, 16);
  for (const [dps, hp] of [[1e9, 1000], [0, 1000], [100, 1000], [34, 1000], [200, 1000]]) {
    for (let floor = 1; floor <= 6; floor++) {
      const s = fresh(t);
      assert.ok(startTower(s, t));
      for (let i = 1; i < floor; i++) towerFight(s, mk(1e12, 1), t);
      const p = towerPreview(s, mk(dps, hp), t);
      assert.ok(p, 'aperçu disponible');
      assert.equal(p.floor, floor);
      assert.equal(towerStatus(s, t).seconds, p.seconds);
      const r = towerFight(s, mk(dps, hp), t);
      assert.equal(p.win, r.won, `aperçu = issue réelle (dps ${dps}, étage ${floor})`);
      assert.equal(p.need, r.hp);
      assert.equal(p.have, r.dealt);
    }
  }
});

test('l\'aperçu ne change rien ; null sans ascension', () => {
  const t = at(2027, 2, 16);
  const s = fresh(t);
  assert.equal(towerPreview(s, mk(1), t), null);
  startTower(s, t);
  const before = JSON.stringify(s.economy);
  towerPreview(s, mk(1), t);
  assert.equal(JSON.stringify(s.economy), before);
});

test('scène de la Tour : décor de la région du mois, gardien de l\'étage et règle', () => {
  const t = at(2027, 2, 16);
  const s = fresh(t);
  assert.equal(festBattleSpec(s, { kind: 'tower' }, t).error, 'state', 'pas d\'ascension : rien à montrer');
  assert.ok(startTower(s, t));
  const spec = festBattleSpec(s, { kind: 'tower' }, t);
  assert.equal(spec.error, undefined);
  assert.equal(spec.kind, 'tower');
  assert.equal(spec.title, 'Tour · étage 1/20');
  assert.equal(spec.guardian.rank, 'Gardien de l\'étage 1');
  assert.equal(spec.guardian.name, towerStatus(s, t).boss.name);
  assert.ok(spec.rule.name && spec.rule.text);
  assert.match(spec.art, /2027-02\/region1\.png/);
  assert.equal(spec.f.kind, 'light');
  assert.equal(spec.seconds, towerStatus(s, t).seconds);
});

test('hors du secondaire : fermé', () => {
  const s = fresh(at(2027, 2, 5));
  assert.ok(festBattleSpec(s, { kind: 'tower' }, at(2027, 2, 5)).error, 'grand événement : pas de Tour');
});

test('traductions et branchement de l\'action fest-tower', () => {
  assert.equal(en('Tour · étage 3/20'), 'Tower · floor 3/20');
  assert.equal(ko('Tour · étage 3/20'), '탑 · 3/20층');
  assert.equal(en('Gardien de l\'étage 4'), 'Floor 4 guardian');
  assert.equal(ko('Gardien de l\'étage 4'), '4층 수호자');
  assert.equal(en('Défaite : l\'ascension s\'arrête.'), 'Defeat: the climb ends.');
  assert.equal(en('Gardien trop solide : l\'ascension s\'arrête.'), 'Guardian too strong: the climb ends.');
  const ui = readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /openFestBattle\(this, \{ kind: 'tower' \}/);
});

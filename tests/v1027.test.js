// v10.27 : correctifs du test complet de la 10.26.1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { upgradeCost } from '../src/core/economy.js';
import { pickAbility } from '../src/core/world-boss.js';
import { EVENT_BOSSES } from '../src/data/grand-bosses.js';

test('v10.27 : après une Renaissance, les améliorations ne coûtent plus le prix de l\'étape record', () => {
  const s = { maxStage: 8, records: { bestStage: 140 } };
  assert.equal(upgradeCost('damage', 0, undefined, s), upgradeCost('damage', 0));
});

test('v10.27 : les 3 attaques des World Boss du mois tournent dès la 1re phase', () => {
  for (const b of EVENT_BOSSES) {
    const names = new Set(Array.from({ length: 12 }, (_, n) => pickAbility(0, n, b.fight).id));
    assert.equal(names.size, b.fight.abilities.length, b.name); // v10.27.0 (C) : Narvalorn en a 5
  }
});

test('v10.27 : « Invoquer › » de la page Événement ferme l\'écran de l\'événement', () => {
  const ui = readFileSync('src/ui/ui.js', 'utf8');
  assert.match(ui, /case 'open-tab':[^\n]*closest\('\.ev1023, \.fest-hub'\)/);
});

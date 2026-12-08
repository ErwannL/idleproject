// v10.39 : la Faille de la petite fête (secondaire en mode Brèche) se joue dans la scène de l'Expédition,
// avec les monstres et le décor de la région du mois ; l'issue reste celle de riftFight (aucun chiffre changé).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { festMonth } from '../src/data/fest.js';
import { riftFight, riftFoesOf, riftHostOf, riftPreview, riftZoneOf, startRift } from '../src/core/fest.js';
import { festBattleSpec } from '../src/ui/fest-battle.js';
import { resetLive } from '../src/core/live.js';
import { createNewState } from '../src/core/state.js';
import { translate as en } from '../src/i18n/en.js';
import { translate as ko } from '../src/i18n/ko.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const fresh = (t) => { resetLive(); const s = createNewState(t); s.companions.owned = {}; return s; };
const mk = (dps) => ({ dps, hpOf: () => 1000 });

test('la petite fête prend la région et les monstres du grand événement du même mois', () => {
  const light = festMonth(0).light;
  assert.equal(riftHostOf(light).kind, 'grand');
  assert.equal(riftZoneOf(light).id, 'mountains');
  const foes = riftFoesOf(light, 1);
  assert.ok(foes.length >= 2 && foes.every((x) => x.name && x.name !== 'Gardien du néant'));
  assert.deepEqual(riftFoesOf(light, 1), riftFoesOf(festMonth(0).grand, 1));
  assert.equal(riftFoesOf(light, 10)[0].boss, true);
});

test('scène de la Faille : décor de la région du mois, aperçu = issue réelle (victoire et défaite)', () => {
  for (const dps of [1e9, 0]) {
    const t = at(2027, 1, 16);
    const s = fresh(t);
    assert.ok(startRift(s, t));
    const p = riftPreview(s, mk(dps), t);
    const spec = festBattleSpec(s, { kind: 'rift' }, t);
    assert.equal(spec.error, undefined);
    assert.equal(spec.kind, 'rift');
    assert.ok(spec.title.startsWith('Faille · palier 1/'));
    assert.equal(spec.region, 'Avant-poste gelé');
    assert.match(spec.art, /2027-01\/region1\.png/);
    assert.equal(spec.f.kind, 'light');
    assert.ok(spec.waveTypes.length >= 1);
    const r = riftFight(s, mk(dps), t);
    assert.equal(p.win, r.won, `aperçu = issue réelle (dps ${dps})`);
  }
});

test('échange : fermé ; le grand événement garde son propre hôte', () => {
  const s = fresh(at(2027, 1, 5));
  assert.equal(riftHostOf(festMonth(0).grand).kind, 'grand');
  assert.equal(festBattleSpec(s, { kind: 'rift' }, at(2027, 1, 30)).error, 'pause');
});

test('traductions du titre « Faille · palier n/m » et action de la Faille', () => {
  assert.equal(en('Faille · palier 3/10'), 'Rift · floor 3/10');
  assert.equal(ko('Faille · palier 3/10'), '균열 · 3/10층');
  const ui = readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /openFestBattle\(this, \{ kind: 'rift' \}/);
});

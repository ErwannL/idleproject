// v10.33.0 (A.3, A.4) : Équipement avant la Forge, Renaissance cachée, « Avancer » sur la Carte, légendes du combat, baisse de stat en rouge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { primaryRule } from '../src/ui/primary-action.js';
import { rebirthShown } from '../src/ui/panels/upgrades.js';
import { invFeatureOpen } from '../src/core/unlocks.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (o = {}) => ({ maxStage: 1, records: { bestStage: 1, bossesDefeated: 0 }, inventory: [], stash: [], equipment: {}, ui: {}, unlocks: { base: {} }, ...o });

test('Renaissance : cachée au début, visible au boss du monde 1 ou à l\'étape rentable', () => {
  assert.equal(rebirthShown(fresh()), false);
  assert.equal(rebirthShown(fresh({ maxStage: 8, records: { bestStage: 8 } })), false);
  assert.equal(rebirthShown(fresh({ records: { bestStage: 1, bossesDefeated: 1 } })), true);
  assert.equal(rebirthShown(fresh({ maxStage: 11, records: { bestStage: 11 } })), true);
  assert.equal(rebirthShown(fresh({ maxStage: 30, records: { bestStage: 30 } })), true);
  assert.equal(rebirthShown(JSON.parse(read('tests/fixtures/endgame.json'))), true);
});

test('Carte : « Avancer » tant qu\'aucun donjon n\'est ouvert, « Voir les donjons » ensuite', () => {
  assert.equal(primaryRule('campaign', {}, { dungeonsOpen: false })[0], 'Avancer');
  assert.equal(primaryRule('campaign', {}, { dungeonsOpen: false })[4], 'close-panel');
  assert.equal(primaryRule('campaign', {}, { dungeonsOpen: false, autoAdvance: false })[4], 'advance');
  assert.equal(primaryRule('campaign', {}, { dungeonsOpen: true })[0], 'Voir les donjons');
  assert.equal(primaryRule('campaign')[0], 'Voir les donjons');
  assert.match(read('src/ui/ui.js'), /dungeonsOpen: this\.tabVisible\.dungeons !== false/);
});

test('Équipement : la porte est la Forge (étape 10) ; avant, ni Améliorer, ni Reforger, ni Ensembles, ni rapide, ni filtres', () => {
  assert.equal(invFeatureOpen(JSON.parse(read('tests/fixtures/endgame.json')), 'forge'), true);
  for (const f of ['src/ui/panels/equip-desk.js', 'src/ui/panels/equip-phone.js']) {
    const s = read(f);
    assert.match(s, /forgeOn|early/, f);
  }
  const d = read('src/ui/panels/equip-desk.js');
  assert.match(d, /ctx\.early \? '' : slotRow \+ rarRow/);
  assert.match(d, /const modes = early \? ''/);
  assert.match(d, /ctx\.early\s*\n?\s*\? \(unit/);
  const p = read('src/ui/panels/equip-phone.js');
  // v10.42 : la fiche téléphone n'a plus de rangée d'onglets : avant la Forge, ni l'autre mode ni le « ⋯ » (seulement « Équiper »)
  assert.match(p, /const second = early \|\|/);
  assert.match(p, /const more = early \|\|/);
});

test('PC : badge de bonus avec son mot, compteurs avec leur mot dessous, chiffres du héros avec un mot', () => {
  const ui = read('src/ui/ui.js');
  assert.match(ui, /'Or et XP '/);
  assert.match(ui, /boostText\(boost, !this\.root\?\.classList\.contains\('m-phone'\)\)/);
  assert.doesNotMatch(read('src/ui/tel1029-lisible.css'), /#app:not\(\.m-phone\) #goals-pill \.gp-w \{ display: none; \}/);
  assert.match(read('src/ui/desk-hud.css'), /#goals-pill > span > \.gp-w \{ display: block/);
  const ph = read('src/ui/panels/equip-phone.js');
  assert.match(ph, /desk \? 'Dégâts' : 'Dégâts\/s'/);
  assert.match(ph, /desk \? 'PV' : 'Vie'/);
  assert.match(read('src/ui/pages1020.css'), /\.m-k\) \{ display: block/);
});

test('Fiche d\'objet : la stat qui baisse est écrite en rouge sous « Équiper »', () => {
  const ph = read('src/ui/panels/equip-phone.js');
  assert.match(ph, /\$\{btn\}\$\{lossLine\}/);
  assert.match(ph, /→ \$\{e\(r\.b\)\}/);
  assert.match(read('src/ui/desk-equip.css'), /\.em-loss \{[^}]*var\(--m-ko\)/);
  assert.match(read('src/ui/mobile-equip.css'), /\.em-loss \{[^}]*var\(--m-ko\)/);
});

// v10.36 : fiche « Détails de l'équipement » sur téléphone, plus claire (une seule zone qui défile, bouton doré collé en bas).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('src/ui/v1036-equip-tel.css');

test('v10.36 : la feuille est chargée, avant tel1029 (qui reste la dernière)', () => {
  const links = [...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  const i = links.indexOf('src/ui/v1036-equip-tel.css'); // v10.37.1 : v1037-tel-onglets.css se glisse entre les deux
  assert.ok(i > -1 && i < links.length - 1);
});

test('v10.36 : toutes les règles visent le téléphone (le PC ne change pas)', () => {
  for (const rule of css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.split('{')[0].trim()).filter(Boolean)) {
    for (const sel of rule.split(',')) assert.match(sel.trim(), /^#app\.m-phone #eq-sheet/, `règle hors téléphone : ${sel}`);
  }
});

test('v10.36 : toute la fiche défile, le panneau suit son contenu, le bouton doré reste collé en bas', () => {
  assert.match(css, /#eq-sheet:has\(\.em-sheet-scroll\) > \.m-sheet-body \{[^}]*overflow-y: auto;/);
  assert.match(css, /#eq-sheet \.em-sheet-scroll \{[^}]*overflow: visible !important;/);
  assert.match(css, /#eq-sheet \.em-panel, #app\.m-phone #eq-sheet \.em-panel\.em-panel-equip \{ height: auto !important; max-height: none !important;/);
  assert.match(css, /\.em-panel > \.m-btn-gold, [^{]*\{ position: sticky; bottom: 0;/);
});

test('v10.36 : après Améliorer / Reforger / Changer, la fiche montre les onglets (téléphone seulement)', () => {
  const ui = read('src/ui/ui.js');
  assert.match(ui, /case 'item-tab': this\.itemDockPending = true;/);
  assert.match(ui, /function showItemDock\(root\) \{\n  if \(!root\?\.classList\?\.contains\('m-phone'\)\) return;/);
});

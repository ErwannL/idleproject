// v10.37.1 : téléphone, retours du joueur sur la v10.37.0 : la fiche d'objet ne saute plus, les coûts ne sont plus coupés,
// les onglets du haut ne débordent plus sur un écran étroit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const ui = read('src/ui/ui.js');

test('fiche redessinée : on garde la position de ses zones qui défilent, et elle ne rejoue pas son entrée', () => {
  assert.match(ui, /const scroll = new Map\(old\.map\(\(x\) => \[x\.id \|\| 'm', sheetScrolls\(x\)\]\)\);/);
  assert.match(ui, /if \(scroll\.has\(k\)\) x\.style\.animation = 'none';/);
  assert.match(ui, /function sheetScrolls\(sheet\) \{/);
  assert.match(ui, /function restoreSheetScrolls\(sheet, list\) \{/);
  assert.match(ui, /end \? Infinity : el\.scrollTop/, 'tout en bas : on reste en bas si la fiche s\'allonge');
});

test('fiche d\'objet : coûts en deux colonnes égales, chiffre sous la case (« 12 M/18,4 K » tient)', () => {
  const css = read('src/ui/v1036-equip-tel.css');
  assert.match(css, /#eq-sheet \.em-panel \.m-costs \{ display: grid; grid-template-columns: repeat\(auto-fit, minmax\(0, 1fr\)\);/);
  assert.match(css, /#eq-sheet \.em-panel \.m-costs \.m-cost \{ flex-direction: column;/);
});

test('onglets du haut : texte à la largeur de l\'écran, téléphone seulement, feuille chargée avant tel1029', () => {
  const css = read('src/ui/v1037-tel-onglets.css');
  assert.match(css, /font-size: clamp\(9\.5px, 2\.9vw, 12px\) !important;/);
  for (const rule of css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.split('{')[0].trim()).filter(Boolean)) {
    for (const sel of rule.split(',')) assert.match(sel.trim(), /^#app#app#app#app#app\.m-phone #panel #panel-subtabs/, `règle hors téléphone : ${sel}`);
  }
  const links = [...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  assert.equal(links.at(-2), 'src/ui/v1037-tel-onglets.css');
});

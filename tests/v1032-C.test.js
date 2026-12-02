// v10.32.0 C : accueil de l'événement. Plus de blocs Bram, étiquette « Héros gratuit : Bram » -> fiche, 6 vignettes, vignette Expédition dessinée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const page = readFileSync('src/ui/event-page.js', 'utf8');
const css = readFileSync('src/ui/v1028.css', 'utf8');

test('10.32.0 C : plus de bloc « Obtenir Bram (gratuit) » ni « Bram au max » sur l\'accueil', () => {
  assert.ok(!/Obtenir \$\{|au max<|freeBar|maxCard|ev-free"|ev-max"/.test(page));
  assert.ok(!/\.ev1023 \.ev-(mx|max)/.test(css));
});
test('10.32.0 C : l\'étiquette « Héros gratuit : Bram » ouvre sa fiche', () => {
  assert.match(page, /class="ev-tag green ev-free-tag" data-action="open-tab" data-value="companions"/);
  assert.match(page, /Héros gratuit : \$\{escapeHtml\(unitName\(id\)\)\}/);
  assert.match(page, /sheetOpen: 'companion'/);
});
test('10.32.0 C : tuile Expédition = un dessin (plus le collage à pointillés), 2 colonnes et 140 px minimum sur téléphone', () => {
  assert.ok(!/expPreview|ev-exp-prev|ev-exp-road/.test(page));
  assert.match(css, /#app\.m-phone \.ev1023 \.ev-tiles \{ grid-template-columns: repeat\(2/);
  assert.match(css, /#app\.m-phone \.ev1023 \.ev-tile\.drawn \{[^}]*height: 152px; min-height: 140px/);
  assert.ok(statSync('assets/ui/art1024/2027-01/tile_adventure.png').size > 3000);
  const sz = execFileSync('python3', ['-I', '-c', "from PIL import Image;print(Image.open('assets/ui/art1024/2027-01/tile_adventure.png').size)"]).toString();
  assert.match(sz, /320, 160/);
});
test('10.32.0 C essai 4 : « Obtenir Bram » et « Bram au max » vivent dans Missions > Histoire', () => {
  const ft = readFileSync('src/ui/fest-tabs.js', 'utf8');
  assert.match(ft, /Obtenir \$\{escapeHtml\(p\.name\)\} \(gratuit\)/);
  assert.match(ft, /\$\{escapeHtml\(x\.name\)\} au max/);
  assert.match(ft, /freeHeroMax, freeHeroProgress/);
});
test('10.32.0 C essai 4 : vignettes = dessin entier (contain) avec titre en pastille posée dessus', () => {
  assert.match(css, /ev-tile-art::after \{ inset: 0; background-size: contain/);
  assert.match(css, /ev-tile\.drawn \.ev-tile-txt \{ width: auto;/);
});

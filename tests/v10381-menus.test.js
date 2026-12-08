// v10.38.1 : test des menus et des illustrations (✕ et « ? », menu Plus, barre du bas, Compagnons en 347, Tour, Boutique, Compétences, onglets PC).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = read('src/ui/v10381-menus.css');
const html = read('index.html');

test('v10381-menus.css est chargée juste avant v1038-cadres.css, et tel1029-lisible.css reste la dernière', () => {
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  const i = links.indexOf('src/ui/v10381-menus.css');
  assert.ok(i > 0, 'feuille chargée');
  assert.equal(links[i + 1], 'src/ui/v1038-cadres.css');
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  // 6 × #app partout : passe devant v1038-cadres (5 × #app) malgré l'ordre
  for (const sel of css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}@]+(?=\{)/g).filter((s) => s.includes('#app'))) assert.match(sel.trim(), /^#app#app#app#app#app#app[.:]/, sel.trim());
});

test('aucune animation, aucune valeur de jeu : seulement de la mise en page', () => {
  assert.doesNotMatch(css, /@keyframes|animation\s*:/);
  assert.doesNotMatch(css, /content:\s*"[^"]+"/, 'aucun texte ajouté en CSS');
});

test('téléphone : le « ? » quitte le coin du ✕, la Boutique et l\'Invocation posent le ✕ sur la ligne du titre', () => {
  assert.match(css, /\.m-frame:not\(\.em\) > \.m-title \.m-help,[\s\S]*?left: 8px !important/);
  assert.match(css, /\.m-frame\.m-tr > \.m-title \.m-help \{ left: auto !important; right: 50px !important; \}/);
  assert.match(css, /#panel:has\(> #panel-subtabs\.hidden\) > header \{ top: 28px !important; \}/);
});

test('téléphone : menu Plus en 2 rangées de 58 px, sans onglet actif plus haut que les autres', () => {
  assert.match(css, /#panel-subtabs\.m-many:has\(\.subtab\) \{ grid-auto-rows: 58px !important;/);
  assert.match(css, /#panel-subtabs\.m-many \.subtab\.active \{ height: 58px !important;/);
});

test('téléphone : la barre du bas passe devant le panneau ouvert, mais pas devant les fiches (z-index 52)', () => {
  const z = Number(css.match(/:has\(#panel:not\(\.hidden\)\) #tabs \{ z-index: (\d+) !important; \}/)?.[1]);
  assert.ok(z > 50 && z < 52, `z-index ${z}`);
});

test('téléphone ≤ 370 px : Compagnons et Familiers en 3 colonnes', () => {
  assert.match(css, /@media \(max-width: 370px\) \{[\s\S]*?\.mt-comp \.mt-grid3 \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\) !important;/);
});

test('PC : Tour sans raccords, héros de la Boutique entiers, étiquette des Compétences en haut à droite', () => {
  assert.match(css, /\.tw-art::after \{[\s\S]*?mask-image: linear-gradient\(90deg, transparent/);
  assert.match(css, /tower\.png\) center 62% \/ cover/);
  assert.match(css, /img\.shop-skin-hd \{ height: 100% !important; max-height: 100% !important;/);
  assert.match(css, /\.dsk-play \{ top: 8px !important; bottom: auto !important; left: auto !important; right: 8px !important;/);
});

test('keep-tabs.js garde le titre du cadre visible au-dessus de la rangée d\'onglets quand les deux tiennent', () => {
  const js = read('src/ui/keep-tabs.js');
  assert.match(js, /querySelector\(':scope > \.m-title'\)/);
  assert.match(js, /const gap = lead\.getBoundingClientRect\(\)\.top/);
});

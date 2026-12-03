// v10.33.0 (PCX) : PC — éclat de changement de monde sur le crâne du boss, titres des vignettes sous le dessin,
// ouvriers du Bastion à 45 % (équipe, expédition, pris ailleurs), Statistiques avec le pied doré sous la liste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('src/ui/v1033-pcx.css');
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.trim()).filter(Boolean);

test('la feuille est chargée avant tel1029-lisible.css (qui reste la dernière)', () => {
  const links = [...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  assert.ok(links.indexOf('src/ui/v1033-pcx.css') > -1);
});

test('l\'éclat de changement de monde ne se pose plus au centre de la carte de zone', () => {
  const src = read('src/ui/ui-vfx.js');
  assert.doesNotMatch(src, /playOn\('unlock', document\.getElementById\('zone-card'\)/);
  assert.doesNotMatch(src, /play\('unlock'|playOn\('unlock', (skull|zc)/);
  assert.match(src, /pulse\(skull, 'vfx-glow', 800\)/);
});

test('vignettes de l\'événement : PC seulement, titre dans une bande sous le dessin, 12 px au moins', () => {
  const tile = rules.filter((r) => r.includes('.ev-tile'));
  assert.ok(tile.length >= 3);
  for (const r of tile) for (const sel of r.split('{')[0].replace(/^@media[^{]*$/, '').split(',')) if (sel.trim()) assert.match(sel.trim(), /^(#app:not\(\.m-phone\)|#app#app:not)/, sel);
  assert.match(css, /\.ev-tile-art::after \{ inset: 0 0 var\(--evt-band\) 0/);
  assert.match(css, /\.ev-tile-txt \{[^}]*height: var\(--evt-band\)/);
  for (const m of css.matchAll(/font-size:\s*([\d.]+)px/g)) assert.ok(Number(m[1]) >= 12, `police ${m[1]} px`);
});

test('ouvriers : équipe/expédition (.off) et pris ailleurs (.busy) ont la même opacité 0,45', () => {
  assert.match(css, /\.bs-wcard\.off, \.bs-wcard\.busy \{ opacity: \.45; \}/);
  assert.match(read('src/ui/v1032-ouvriers.css'), /\.m-tilewrap\.bs-ghost \.m-tile \{ opacity: \.45/);
});

test('Statistiques PC : la liste défile dans .st-scroll, pas sur téléphone', () => {
  const src = read('src/ui/panels/stats.js');
  assert.match(src, /phone \? inner : `<div class="st-scroll">/);
  for (const r of rules.filter((x) => x.includes('st-scroll'))) for (const sel of r.split('{')[0].split(',')) assert.match(sel.trim(), /^#app(#app)*:not\(\.m-phone\)/, sel);
  assert.match(css, /> \.gold-dock \{ position: static !important/);
});

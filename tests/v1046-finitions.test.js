// v10.46 (audit v10.45, lot 3 « Petites finitions ») :
// - B-11 : « Équiper [compagnon] : objet » sur le Sceau équipe en un clic (comme « Équiper le meilleur »), sans ouvrir la fiche ;
// - chiffres de dégâts de fin de partie sans exposants (« 7,2e103 », police pixel qui a maintenant un « e ») ;
// - noms et étoiles des compagnons lisibles (téléphone) ; Renaissance : « N déjà faite » sur PC comme sur téléphone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatCombatNumber, formatNumber } from '../src/core/format.js';
import { bigCovers } from '../src/render/pixel.js';
import { translate as en } from '../src/i18n/en.js';
import { translate as ko } from '../src/i18n/ko.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('Sceau : équiper un compagnon se fait en un clic (gearDo), la fiche ne s\'ouvre plus que si l\'objet a disparu', () => {
  const ui = src('src/ui/ui.js');
  const at = ui.indexOf("if (n.action === 'equip-unit') {");
  assert.ok(at > 0);
  const body = ui.slice(at, at + 900);
  assert.match(body, /this\.actions\.gearDo\('equip', n\.value, n\.itemId\)/);
  assert.ok(body.indexOf('gearDo') < body.indexOf('this.openGearFor(n.value)'));
});

test('chiffres de dégâts : « 7,2e103 » au-delà des suffixes, dans la police pixel', () => {
  assert.equal(formatCombatNumber(7.25e103), '7,2e103');
  assert.equal(formatCombatNumber(1.5e12), formatNumber(1.5e12));
  assert.equal(formatCombatNumber(512), '512');
  assert.ok(bigCovers(formatCombatNumber(7.25e103)));
  assert.ok(!bigCovers(formatNumber(7.25e103)), 'les exposants passaient par la petite police de secours');
  const scene = src('src/render/scene.js');
  assert.match(scene, /this\.addText\(formatCombatNumber\(event\.damage\)/);
  assert.match(scene, /m\.text = formatCombatNumber\(/);
});

test('compagnons (téléphone) : nom détouré, étoiles vides plus visibles ; feuille chargée après v1046-formats.css', () => {
  const css = src('src/ui/v1046-finitions.css');
  assert.match(css, /\.m-phone \.mt-comp \.mt-ucard \.mt-name \{ text-shadow:/);
  assert.match(css, /\.mt-stars i \{ color: rgba\(255, 255, 255, \.45\); \}/);
  const links = [...src('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links[links.indexOf('src/ui/v1046-formats.css') + 1], 'src/ui/v1046-finitions.css');
});

test('Renaissance : « déjà faite » sur PC comme sur téléphone, traduit', () => {
  const tree = src('src/ui/panels/tree.js');
  assert.doesNotMatch(tree, /\$\{n\} effectuée/);
  assert.equal(en('0 déjà faite'), '0 done');
  assert.equal(en('3 déjà faites'), '3 done');
  assert.ok(!/déjà/.test(ko('3 déjà faites')));
});

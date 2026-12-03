// v10.33.0 : téléphone — rangées d'onglets : aucun mot coupé au milieu (« Équipemen / t »), police ≥ 12 px. Rien ne change sur PC.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('src/ui/v1033-onglets.css');
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.trim()).filter(Boolean);

test('la feuille est chargée juste avant tel1029-lisible.css (qui reste la dernière)', () => {
  const links = [...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  assert.equal(links.at(-2), 'src/ui/v1033-onglets.css');
});

test('téléphone seulement : chaque sélecteur est sous #app…m-phone', () => {
  for (const r of rules) for (const sel of r.split('{')[0].split(',')) assert.match(sel.trim(), /^#app(#app)*\.m-phone /, sel);
});

test('tuiles de mode et rangée du haut : mot entier (nowrap, keep-all) et 12 px au moins', () => {
  const mode = rules.find((r) => r.includes('.m-modes .m-mode span'));
  assert.match(mode, /white-space: nowrap/); assert.match(mode, /word-break: keep-all/); assert.match(mode, /font-size: 12px/);
  const sub = rules.find((r) => r.includes('#panel-subtabs .subtab span'));
  assert.match(sub, /font-size: 12px !important/); assert.match(sub, /white-space: nowrap/);
  for (const m of css.matchAll(/font-size:\s*([\d.]+)px/g)) assert.ok(Number(m[1]) >= 12, `police ${m[1]} px`);
});

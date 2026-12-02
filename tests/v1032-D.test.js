import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = read('src/ui/v1032-ameliorations.css');

test('v10.32 (D) : la feuille Améliorations PC est chargée par index.html', () => {
  assert.match(read('index.html'), /src\/ui\/v1032-ameliorations\.css/);
});
test('v10.32 (D) : PC seulement, aucune règle sans :not(.m-phone)', () => {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.trim()).filter((r) => r && !r.startsWith('@media'));
  for (const r of rules) assert.ok(/^#app(#app)*:not\(\.m-phone\)/.test(r.replace(/^@media[^{]*\{\s*/, '')), r.slice(0, 80));
});
test('v10.32 (D) : rangées de même hauteur, bouton de 150 px, pastille dans le bouton, « il manque » même taille', () => {
  assert.match(css, /--upg-r:/);
  assert.match(css, /height: var\(--upg-r\) !important/);
  assert.match(css, /width: 150px !important/);
  assert.match(css, /::after\s*\{[^}]*position: static; order: -1/);
  assert.match(css, /:disabled:has\(\.cb-miss\)\s*\{[^}]*flex-direction: column/);
});

// v10.33.0 (DB : D.5, D.10, D.11) : un seul message « presque sans effet » sur la fiche d'objet ; Encyclopédie sans doré inutile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('D.5 : téléphone, « Presque rien dans ta puissance totale » est tu quand l\'étiquette « Presque sans effet » est là', () => {
  const s = read('src/ui/panels/equip-phone.js');
  assert.match(s, /flags\.weak = weak;/);
  assert.match(s, /pct < 0\.05 \? \(f\.weak \? '' :/);
});

test('D.5 : PC, même règle dans la fiche (equip-sheet)', () => {
  const s = read('src/ui/panels/equip-sheet.js');
  assert.match(s, /share = pct < 0\.05 \? \(isWeak \? '' :/);
});

test('D.10 : « Récupérer » doré seulement quand un palier est prêt (PC et téléphone)', () => {
  const s = read('src/ui/panels/encyclopedia.js');
  assert.match(s, /st\.ready\s*\n\s*\? `<button class="btn small btn-gold" data-action="claim-collection"/);
  assert.ok(s.includes('next.ready') && s.includes('data-action="enc-claim"'));
  assert.match(s, /mBtn\)\('Récupérer', \{ action: 'claim-collection', value: sec, disabled: !st\.ready/);
});

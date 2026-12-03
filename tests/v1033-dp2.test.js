// v10.33.0 (DP2) : Objectifs PC, « Tout récupérer » épinglé en bas ; bande de l'atelier basse (35 px à l'écran à 1920).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/ui/v1033-dp.css', import.meta.url), 'utf8');
test('DP2 : Tout récupérer en bas du cadre, sur PC seulement', () => {
  assert.match(css, /#app:not\(\.m-phone\) #panel \.mp-frame:has\(\.obj-sec\) > \.gold-dock \{[^}]*position: sticky !important;[^}]*bottom: 0;[^}]*order: 50/);
});
test('DP2 : bande de l\'atelier à 28 px CSS (35 px à l\'écran)', () => {
  assert.match(css, /\.d-topart \{ height: 28px; \}/);
});

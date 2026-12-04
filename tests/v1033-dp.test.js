// v10.33.0 (DP : D.2, D.3, D.6, D.7) : pastille de Plus, Améliorations, Bastion › Ouvrier sans compagnon libre, Tour › Défi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = read('src/ui/v1033-dp.css');

test('D.2 : la gemme de Plus est une pastille de coin (PC)', () => {
  assert.match(css, /#app:not\(\.m-phone\) #tabs button\[data-menu="goals"\] \.menu-reward \{ position: absolute; top: 3px; right: 3px;/);
  assert.match(read('index.html'), /v1033-dp\.css/);
});

test('D.3 : rangées alignées, Renaissance sur 2 lignes, bande de l\'atelier à 36 px', () => {
  assert.match(css, /\.g-strike > \.upg-list \{ justify-content: flex-start !important/);
  assert.match(css, /white-space: normal !important/);
  assert.match(css, /\.d-topart \{ height: 28px; \}/);
});

test('D.6 : Bastion › Ouvrier sans compagnon libre : texte et deux boutons (PC)', () => {
  const s = read('src/ui/panels/camp.js');
  assert.match(s, /!PHONE && !list\.length/);
  assert.match(s, /Tous tes compagnons sont dans l'équipe\. Retire-en un de l'équipe, ou invoque un nouveau compagnon/);
  assert.match(s, /data-value="companions">Mon équipe/);
  assert.match(s, /data-value="summon">Invoquer/);
});

test('D.7 : Tour › Défi : dessin de la Tour (pas la bannière de l\'Arène) et règles en mots', () => {
  const s = read('src/ui/panels/tower.js');
  assert.match(s, /isRealPhone\(ui\) \? '' : '<div class="tw-art"/); // v10.35 : aussi dans la partie Tour (PC)
  assert.match(s, /art98\/tower\.png/);
  assert.match(s, /cb-ruleword/);
  assert.match(s, /escapeHtml\(m\.text\)/);
});

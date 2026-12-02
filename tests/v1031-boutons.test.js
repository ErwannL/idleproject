// v10.31 (J) : boutons d'action visibles (prix des Améliorations, fiche compagnon, raison quand l'action est impossible).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = read('src/ui/v1031-boutons.css');

test('la feuille de style v1031-boutons.css est chargée par index.html', () => {
  assert.match(read('index.html'), /src\/ui\/v1031-boutons\.css/);
});

test('téléphone et PC séparés : chaque règle commence par #app#app…m-phone ou :not(.m-phone)', () => {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.split('{')[0].trim()).filter(Boolean);
  for (const sel of rules.flatMap((r) => r.split(','))) {
    const s = sel.trim(); if (!s) continue;
    assert.ok(/m-phone/.test(s) || /^@media/.test(s) || /#app#app#app \.up-bubble/.test(s), `règle sans appareil : ${s}`);
  }
});

test('prix des Améliorations au téléphone : or si achetable, gris + « il manque » sinon, au moins 44 px', () => {
  assert.match(css, /m-buy\.ok \{[^}]*#f0b93f/);
  assert.match(css, /m-buy:disabled \{[^}]*#1c2240/);
  const h = css.match(/\.m-uprow \.m-buy \{[^}]*height: (\d+)px/);
  assert.ok(h && Number(h[1]) >= 44, 'hauteur du bouton de prix');
  assert.match(read('src/ui/panels/upgrades.js'), /class="m-miss">il manque/);
});

test('prix des Améliorations au PC : bouton de 46 px, pièce visible, flèche verte sur les achetables', () => {
  assert.match(css, /height: 46px !important/);
  assert.match(css, /btn img \{ display: inline-block !important/);
  assert.match(css, /:not\(:disabled\)::after \{ content: "▲"/);
});

test('fiche compagnon : « Améliorer » de la compétence reste doré, avec le coût, et la raison est dite', () => {
  const up = read('src/ui/panels/unit-popup.js');
  assert.match(up, /class="btn btn-gold" data-action="skill-up"/);
  assert.match(up, /up-why/);
  const desk = read('src/ui/panels/companions-desk.js');
  assert.ok(!/replace\('class="btn btn-gold"', 'class="btn btn-primary"'\)/.test(desk), 'le bouton de la bulle ne doit plus être rendu sombre');
  assert.match(desk, /skillPop \? mBtn : mBtnGold\)\("Mettre dans l'équipe"/);
  assert.match(read('src/ui/panels/companions.js'), /skillOpen/);
});

test('un seul bouton or vif sur Améliorations : les prix achetables sont en or foncé, la quantité choisie n\'est pas dorée (téléphone)', () => {
  assert.match(css, /m-buy\.ok \{[^}]*#8f6a1c/);
  assert.match(css, /m-uphead \.m-chip\.on/);
});

test('PC : la fiche compagnon range le dessin quand la bulle de compétence est ouverte, pour atteindre « Mettre dans l\'équipe »', () => {
  assert.match(css, /\.dc-sheet:has\(\.up-bubble\) > \.dc-art/);
});

test('PC : la fiche garde « Mettre dans l\'équipe » + la rangée du bas collées en bas (sticky) quand la bulle est ouverte, et range stats/éveil/progression', () => {
  assert.match(css, /\.dc-sheet:has\(\.up-bubble\) > \.dc-foot \{[^}]*position: sticky/);
  assert.match(css, /\.dc-sheet:has\(\.up-bubble\) > \.dc-st3/);
  assert.match(read('src/ui/panels/companions-desk.js'), /<div class="dc-foot">\$\{main\}\$\{second\}<\/div>/);
});

test('« Améliorer » grisé (ressource manquante) reste lisible : opacité pleine, pas de gris terne', () => {
  assert.match(css, /skill-up"\]:disabled \{ opacity: 1;/);
});

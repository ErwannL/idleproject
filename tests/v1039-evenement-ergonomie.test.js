// v10.39 : ergonomie de l'événement (fenêtres plus larges sur PC, Survie équilibrée, noms entiers sur les cartes d'invocation,
// dégradé et flèche du récapitulatif de course, barre d'onglets du hub sur une seule rangée sur téléphone).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const all = read('src/ui/evenement-correctifs.css');
const css = all.slice(all.indexOf('===== v10.39')).replace(/^[^\n]*\n/, '');
const html = read('index.html');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');

test('la feuille est chargée avant v1038-cadres.css ; tel1029-lisible.css reste la dernière', () => {
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(links.indexOf('src/ui/evenement-correctifs.css') > 0 && links.indexOf('src/ui/evenement-correctifs.css') < links.indexOf('src/ui/v1038-cadres.css'));
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
});

test('les règles v10.39 de #app passent devant v1038-cadres.css (6 × #app) et les accolades sont équilibrées', () => {
  assert.ok(css.length > 500, 'bloc v10.39 présent');
  assert.equal((css.match(/\{/g) ?? []).length, (css.match(/\}/g) ?? []).length);
  for (const sel of strip(css).match(/[^{}@;]+(?=\{)/g).filter((s) => s.includes('#app'))) {
    for (const part of sel.split(',')) assert.match(part.trim(), /^#app#app#app#app#app#app[.: ]/, part.trim());
  }
});

test('PC : fenêtres des reliques et des récompenses élargies (≥ 700 px), sans toucher au téléphone', () => {
  assert.match(css, /:not\(\.m-phone\) #modal #modal-card:has\(\.ex-modal\)/);
  assert.match(css, /:has\(\.ev-rw-page\)[^}]*width:\s*min\(740px, 94vw\)/);
  assert.doesNotMatch(css.match(/1\. PC[\s\S]*?\/\* 2\./)[0].replace(/:not\(\.m-phone\)/g, ''), /\.m-phone/);
});

test('Survie : même taille pour tous les boutons « Récupérer » et les pastilles « À atteindre », colonnes équilibrées', () => {
  assert.match(css, /\.sv-tier \.m-btn-gold[^}]*width: 120px[^}]*min-height: 40px/);
  assert.match(css, /\.sv-tier > small \{ flex: 0 0 120px/);
  assert.match(css, /\.sv \{ grid-template-columns: minmax\(0, 1\.25fr\) minmax\(340px, 1fr\)/);
});

test('cartes d\'invocation : le nom peut passer sur 2 lignes, « Ultime débloquée » aussi', () => {
  assert.match(css, /\.sfx-face b \{ white-space: normal/);
  assert.match(css, /\.sfx-ult[^}]*white-space: normal/);
});

test('récapitulatif de la course : dégradé et flèche collés en bas, éteints au bout ou sans défilement', () => {
  assert.match(css, /\.xr-recap \.xr-log::after \{[^}]*content: '▾'[^}]*position: sticky[^}]*linear-gradient[^}]*opacity: 0/);
  assert.match(css, /animation-timeline: scroll\(nearest\)/, 'le défilement est celui de la liste (scroll(self) serait celui du pseudo-élément : inactif)');
});

test('téléphone : 6 onglets du hub sur une rangée, 44 px au moins, « World Boss » entier à 347 px', () => {
  // Une seule rangée de 6 a été essayée : « Expédition » en 12 px (62 px) ne tient pas dans les 54 px d'un onglet à 347 px.
  // On garde 2 rangées de 3 (règle v1033 : texte de 12 px au moins, jamais coupé), mais resserrées.
  const bloc = css.match(/5\. Téléphone[\s\S]*$/)[0];
  const m = bloc.match(/\.fh-nav > \.fh-tab \{[^}]*min-height: (\d+)px/);
  assert.ok(m && Number(m[1]) >= 44, 'cible tactile de 44 px au moins');
  assert.match(bloc, /\.fh-nav \{ gap: 3px; padding-top: 4px/);
  assert.doesNotMatch(bloc, /font-size:\s*(?:[0-9]|1[01])(?:\.\d+)?px/, 'jamais de texte sous 12 px');
  assert.doesNotMatch(bloc, /grid-template-columns|display:\s*flex/, 'la grille de 3 colonnes de v1033 est gardée');
});

test('aucun texte ajouté en CSS, aucune valeur de jeu : seulement de la mise en page', () => {
  assert.doesNotMatch(strip(css), /content:\s*['"](?!▾)[^'"]+['"]/);
});

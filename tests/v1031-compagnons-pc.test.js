// v10.31.0 (B) : Compagnons PC — « Ton équipe », la puissance, « Meilleure équipe » et « Filtrer » au-dessus de la bannière.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const js = readFileSync('src/ui/panels/companions-desk.js', 'utf8');
const css = readFileSync('src/ui/pc1031-compagnons.css', 'utf8');

test('la ligne du haut est hors de la bannière et contient « Filtrer »', () => {
  const m = js.match(/const headRow = `(<div class="dc-team-head">.*?)`;/s);
  assert.ok(m, 'la ligne dc-team-head existe');
  assert.match(m[1], /Ton équipe/);
  assert.match(m[1], /dc-team-best/);
  assert.match(m[1], /dc-team-pw/);
  // PC : ligne + « Filtrer » AVANT la section ; téléphone : mise en page d'origine (ligne dans la bannière, « Filtrer » dans la rangée des onglets)
  assert.match(js, /return `\$\{headRow\}\$\{fBtn\}<\/div>(?:\s|\\n)*<section class="dc-team"/);
  assert.match(js, /if \(phone\) return `<section class="dc-team"[^`]*\$\{headRow\}<\/div>/);
  assert.match(js, /\$\{phone \? fBtn : ''\}/);
  assert.match(js, /banner\(ui, state, sel, bestBtn, phone \? '' : fBtn\)/);
});

test('la feuille de style est réservée au PC', () => {
  const sels = css.replace(/\/\*.*?\*\//gs, '').split('{').map((b) => b.split('}').pop().trim()).filter((x) => x && !x.startsWith('@'));
  for (const s of sels) assert.match(s, /#app(#app)*:not\(\.m-phone\)/, s);
});

test('une colonne : la fiche garde toute sa hauteur, la colonne défile', () => {
  assert.match(css, /max-width: 699px\)\s*\{[^}]*dc-cols \{ overflow-y: auto/s);
  assert.match(css, /dc-sheet \{ max-height: none; overflow: visible/);
});

test('deux colonnes dès 700 px de cadre (1116 px de fenêtre) et conseils visibles sur écran bas', () => {
  assert.match(css, /min-width: 700px\) and \(max-width: 779px\)/);
  assert.match(css, /max-height: 820px\)\s*\{[^}]*dc-tips \{ display: block/s);
});

test('PC : le mot « Puissance d\'équipe » n\'est plus caché dans la page (seul le téléphone le garde)', () => {
  assert.match(js, /\$\{phone \? '<span class="dc-pw-x">/);
});

test('PC : « Filtrer » reste sur la même rangée que « Ton équipe » à ~1116 px (pas de retour à la ligne)', () => {
  assert.match(css, /min-width: 700px\) and \(max-width: 779px\)\s*\{[^}]*dc-team-head \{ flex-wrap: nowrap/s);
});

test('PC : le dessin d\'un personnage ne recouvre pas son libellé « Avant / Arrière »', () => {
  assert.match(css, /dc-u-btn \{ clip-path: inset\(-12px -12px 0 -12px\)/);
});

test('téléphone inchangé : toutes les règles de pc1031-compagnons.css sont réservées au PC, et le téléphone ne passe pas par companions-desk.js', () => {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const sels = [...body.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g)].map((m) => m[1].trim()).filter(Boolean);
  assert.ok(sels.length > 5);
  for (const s of sels) for (const one of s.split(/,(?![^(]*\))/)) assert.match(one, /:not\(\.m-phone\)/, one);
  const comp = readFileSync('src/ui/panels/companions.js', 'utf8');
  assert.match(comp, /if \(phone\) \{[\s\S]*?return deskCompanions\(/);
  assert.equal((comp.match(/deskCompanions\(/g) ?? []).length, 1);
});

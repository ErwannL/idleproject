// v10.25.0 : cadrages (Boutique et « Plus » en page sur PC, Bastion, PC 1366 × 768, téléphone) — contrôles statiques.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const splitSel = (r) => { const out = []; let d = 0, cur = ''; for (const ch of r) { if (ch === '(') d += 1; if (ch === ')') d -= 1; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
const rules = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '').split('}').map((r) => r.split('{')[0].trim()).filter(Boolean);

test('Bastion PC : onglets Constructions / Recherches / Ouvriers sur les 3 vues', () => {
  const src = read('src/ui/panels/camp.js');
  const m = src.match(/function deskModes\(view, canFill\) \{([\s\S]*?)\n\}/);
  assert.ok(m, 'deskModes existe');
  for (const [label, value] of [['Constructions', 'map'], ['Recherches', 'research'], ['Ouvriers', 'workers']]) {
    assert.match(m[1], new RegExp(`label: '${label}'.*value: '${value}'`));
  }
  assert.match(src, /deskModes\('research', canFill\)/, 'la page Recherches garde les onglets');
  assert.match(src, /const modes = deskModes\(view, canFill\)/, 'Constructions et Ouvriers (renderBastionDesk)');
  assert.doesNotMatch(src.replace(/\/\/.*$/gm, ''), /‹ Carte du Bastion/, 'plus de petit bouton de retour');
});

test('Compagnons PC : au-delà de 14 cartes, rangées automatiques', () => {
  const css = read('src/ui/pc1025.css');
  assert.match(css, /:not\(\.m-phone\)[^{]*\.dc-grid:has\(> :nth-child\(15 of \.dc-card\)\)\s*\{[^}]*grid-auto-rows:\s*auto/);
  assert.match(css, /:nth-child\(15 of \.dc-card\)\)\s*>\s*\.dc-card\s*\{[^}]*height:\s*150px/);
  assert.match(read('index.html'), /pc1025\.css/);
});

test('PC : la Boutique et les pages du menu « Plus » s\'ouvrent en grande page (comme Héros et Objectifs)', async () => {
  const { PC_PAGES_1025, PAGE_WHEN, pageActive } = await import('../src/ui/page.js');
  for (const id of ['shop', 'encyclopedia', 'boss', 'looks', 'ranking', 'guild', 'stats']) {
    assert.ok(PC_PAGES_1025.includes(id), id);
    assert.equal(typeof PAGE_WHEN[id], 'function', id);
    assert.equal(pageActive({ tab: id, layout: 'tall', root: { clientWidth: 1920 } }), true, `${id} en page sur PC`);
  }
  // petite fenêtre (mini) : jamais de page
  assert.equal(pageActive({ tab: 'shop', layout: 'mini', root: { clientWidth: 1920 } }), false);
});

test('Vignette : la scène ne change pas de largeur logique quand une page PC s\'ouvre ou se ferme', () => {
  assert.match(read('src/main.js'), /classList\.contains\('page-ui'\)\) && renderer\.frameKey === key\) return;/);
  assert.match(read('src/ui/page.js'), /r\.heroScreenX \/ \(r\.width \* r\.scale\)/);
});

test('pc1025-layout.css : PC seulement, toast du Bastion, 1366 × 768', () => {
  const css = read('src/ui/pc1025-layout.css');
  const sels = rules(css).flatMap(splitSel);
  assert.ok(sels.length > 10);
  for (const s of sels) assert.match(s.trim(), /^#app(#app)*:not\(\.m-phone\)/, s);
  assert.match(css, /\.bs-kick\.bs-toast \{[^}]*position: fixed/);
  assert.match(css, /max-height: 820px/);
  assert.match(css, /min-width: 1900px\)[\s\S]*scrollbar-width: none/);
  assert.match(read('index.html'), /pc1025-layout\.css/);
});

test('tel1025.css : téléphone seulement, âge du Bastion en pleine largeur', () => {
  const css = read('src/ui/tel1025.css');
  for (const s of rules(css).flatMap(splitSel)) assert.match(s.trim(), /^#app(#app)*\.m-phone/, s);
  assert.match(css, /#app\.m-phone \.bs-age \{[^}]*flex-direction: column/);
});

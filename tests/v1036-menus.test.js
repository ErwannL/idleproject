// v10.36 : test complet des menus (PC et téléphone) — bilan dans les fichiers du projet (test-menus-v10.36.0/BILAN.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('v1036-menus.css est chargée après v1035-menus.css et avant tel1029-lisible.css (qui reste la dernière)', () => {
  const html = read('index.html');
  const a = html.indexOf('src/ui/v1035-menus.css'), b = html.indexOf('src/ui/v1036-menus.css'), c = html.indexOf('src/ui/tel1029-lisible.css');
  assert.ok(a > 0 && b > a && c > b);
});

test('PC : la bande sous le pied doré épinglé prend la couleur du cadre ; la raison d\'un bouton grisé passe sous la ligne de carte', () => {
  const css = read('src/ui/v1036-menus.css');
  assert.match(css, /> \.gold-dock \{ box-shadow: 0 46px 0 0 #0b1124; \}/);
  assert.match(css, /\.m-card\.mp-row:has\(> \.why-auto\) \{ flex-wrap: wrap;/);
  assert.match(css, /\.m-shop > \.m-modes \{ display: grid;/);
});

test('Bastion (carte montrée entière) et Talents (arbre avancé centré) gardent la rangée d\'onglets visible', () => {
  assert.match(read('src/ui/keep-tabs.js'), /export function keepTabsVisible\(body\)/);
  assert.match(read('src/ui/panels/camp.js'), /if \(over > 0\) sc\.scrollTop \+= over;[\s\S]{0,200}keepTabsVisible\(body\);/);
  assert.match(read('src/ui/panels/tree.js'), /scrollIntoView\?\.\(\{ block: 'center' \}\); keepTabsVisible\(body\);/);
  assert.match(read('src/ui/ui.js'), /import \{ keepTabsVisible \} from '\.\/keep-tabs\.js';/);
});

test('Tour (PC) : le ciel du dessin continue sur toute la largeur du bandeau', () => {
  assert.match(read('src/ui/panels/tower.js'), /class="tw-art"[^>]*art98\/tower\.png\), linear-gradient\(#1a2457/);
});

test('téléphone 390 : le Bastion et les Talents › Arbre avancé s\'ouvrent avec leurs onglets visibles', { timeout: 300000 }, async () => {
  const { startApp, openGame, openTab } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  const errs = [];
  try {
    const g = await openGame(app, 'endgame', 390, 844); const { page } = g;
    const tabsVisible = () => page.evaluate(() => { const sc = document.querySelector('#panel-body'); const row = sc.querySelector('[role="tablist"]'); return row ? row.getBoundingClientRect().top >= sc.getBoundingClientRect().top - 1 : false; });
    await openTab(page, 'camp'); await page.waitForTimeout(600);
    if (!await tabsVisible()) errs.push('Bastion : onglets cachés');
    await openTab(page, 'tree');
    const b = page.locator('#panel-body [role="tab"]').filter({ hasText: 'Arbre avancé' }).first();
    if (await b.count()) { await b.tap(); await page.waitForTimeout(900); if (!await tabsVisible()) errs.push('Talents › Arbre avancé : onglets cachés'); }
    await g.ctx.close();
  } finally { await app.close(); }
  assert.deepEqual(errs, []);
});

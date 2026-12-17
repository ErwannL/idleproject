// v10.34 (CHIPS) : rangées de pastilles / onglets qui défilent sur le côté — jamais coupées net sans fondu (téléphone et PC).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('src/ui/v1034-chips.css');
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');

test('la feuille est chargée, avant tel1029-lisible.css (qui reste la dernière)', () => {
  const links = [...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  const i = links.indexOf('src/ui/v1034-chips.css');
  assert.ok(i > -1 && i < links.length - 1);
});

test('téléphone et PC séparés ; fondu piloté par le défilement ; choix ramené en vue', () => {
  const sels = [...bare.matchAll(/(^|\})\s*([^@{}][^{}]*)\{/g)].map((m) => m[2].trim()).filter((s) => !/^\d+%|^from|^to|^@/.test(s));
  for (const s of sels) assert.ok(/^(#app)+(\.m-phone|:not\(\.m-phone\)) /.test(s), s);
  assert.match(bare, /animation-timeline:\s*scroll\(self inline\)/);
  // v10.35 : la pastille choisie est centrée par ui.js (sur le côté seulement), plus par scroll-initial-target.
  assert.doesNotMatch(bare, /scroll-initial-target/);
  assert.match(read('src/ui/ui.js'), /const CHIP_ROWS = '\.m-chips, \.mp-chips/);
  for (const k of ['.m-chips', '.mp-chips', '.m-tabs', '.m-modes', '.sc-chips', '.eq-tabs', '.eq-whos', '.em-whos-row', '.em-bag-tabs', '#panel-subtabs', '.who-row', '.ct-floors', '.fest-steps', '#hq-events', '.ev-rw-row']) {
    assert.ok(bare.includes(`.m-phone :is(`) && bare.split('.m-phone :is(')[1].includes(k), `téléphone : ${k}`);
    assert.ok(bare.split(':not(.m-phone) :is(')[1].includes(k), `PC : ${k}`);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// Rendu réel (Playwright) : aucune rangée qui défile sur le côté sans fondu au bord coupé.
const SCAN = () => [...document.querySelectorAll('#app *')].filter((e) => {
  const s = getComputedStyle(e); const r = e.getBoundingClientRect();
  return /auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 2 && r.width > 0 && r.height > 0 && r.height < 130 && e.children.length > 1 && !e.classList.contains('m-grid');
}).map((e) => { const s = getComputedStyle(e); return { cls: `${e.id ? `#${e.id} ` : ''}${e.className}`, sl: e.scrollLeft, max: e.scrollWidth - e.clientWidth, mask: s.maskImage || s.webkitMaskImage || 'none' }; });

test('téléphone 360 / 390 et PC 1366 : toute rangée qui défile a un fondu ; Statistiques › Monde : fondu à droite, puis à gauche, monde choisi en vue', { timeout: 900000 }, async () => {
  const { startApp, openGame, openTab, ALL_TABS } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  try {
    for (const [w, h] of [[360, 800], [390, 844], [1366, 768]]) {
      const g = await openGame(app, 'endgame', w, h); const { page } = g;
      for (const t of ALL_TABS) {
        if (!(await openTab(page, t))) continue;
        for (const r of await page.evaluate(SCAN)) assert.notEqual(r.mask, 'none', `${w} ${t} : « ${r.cls} » défile sans fondu`);
      }
      if (w < 600) {
        await openTab(page, 'stats');
        const row = '#panel-body .mp-chips.mp-scroll';
        const m0 = await page.evaluate((s) => getComputedStyle(document.querySelector(s)).maskImage, row);
        assert.match(m0, /^linear-gradient\(90deg, rgb\(0, 0, 0\) 0px.*rgba\(0, 0, 0, 0\)/, `${w} : fondu à droite au départ`);
        // v10.48 : vrai clic (pointeur) comme un joueur. Un .click() en JS ne passe pas par pointerdown/pointerup : le panneau
        // n'était alors redessiné qu'au bout du délai normal (1 s, RENDER_THROTTLE_MS), parfois après la mesure à 900 ms.
        await page.locator(`${row} > :nth-child(10)`).click(); await page.waitForTimeout(900);
        const r = await page.evaluate((s) => { const e = document.querySelector(s); const on = e.querySelector('.on').getBoundingClientRect(); const b = e.getBoundingClientRect(); return { on: on.left >= b.left && on.right <= b.right, txt: e.querySelector('.on').textContent, mask: getComputedStyle(e).maskImage }; }, row);
        assert.ok(r.on, `${w} : le monde choisi « ${r.txt} » est en vue`);
        assert.match(r.mask, /^linear-gradient\(90deg, rgba\(0, 0, 0, 0\) 0px.*rgba\(0, 0, 0, 0\) 100%\)$/, `${w} : fondu des deux côtés au milieu`);
        await page.evaluate((s) => { const e = document.querySelector(s); e.scrollLeft = e.scrollWidth; }, row); await page.waitForTimeout(300);
        const m2 = await page.evaluate((s) => getComputedStyle(document.querySelector(s)).maskImage, row);
        assert.match(m2, /^linear-gradient\(90deg, rgba\(0, 0, 0, 0\) 0px, rgb\(0, 0, 0\) 56px, rgb\(0, 0, 0\) 100%\)$/, `${w} : au bout, fondu à gauche seulement`);
      }
      assert.deepEqual(g.jsErrors, []);
      await g.ctx.close();
    }
  } finally { await app.close(); }
});

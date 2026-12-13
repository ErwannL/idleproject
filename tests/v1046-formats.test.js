// v10.46 (audit v10.45, lot 2 « Formats », B-10) : PC en petite fenêtre, onglet Améliorations.
// 800×600 : une colonne, « Tout acheter » dans le cadre, noms des améliorations lisibles ; 1024×600 : noms entiers.
// Le téléphone garde le portrait (MainActivity, depuis la v10.8) : le paysage 844×390 n'existe que dans un navigateur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cssSelectors } from './pc-guard.test.js';

test('feuille v1046-formats.css : PC seulement, chargée juste après v1045-plaisir.css', () => {
  const sels = cssSelectors(readFileSync('src/ui/v1046-formats.css', 'utf8'));
  assert.ok(sels.length >= 8);
  for (const s of sels) assert.match(s, /^(#app)+:not\(\.m-phone\) #panel \.d-upg /, s);
  const links = [...readFileSync('index.html', 'utf8').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links[links.indexOf('src/ui/v1045-plaisir.css') + 1], 'src/ui/v1046-formats.css');
});

test('téléphone : portrait verrouillé dans l\'APK (petit côté < 600 dp)', () => {
  assert.match(readFileSync('android/app/src/main/java/com/ascendrya/app/MainActivity.java', 'utf8'), /smallestScreenWidthDp < 600[\s\S]{0,80}SCREEN_ORIENTATION_USER_PORTRAIT/);
});

let hasPlaywright = true;
try { createRequire(import.meta.url)('playwright'); } catch { hasPlaywright = false; }

test('vrai jeu : Améliorations en 800×600 et 1024×600 (noms lisibles, rien hors du cadre)', { skip: !hasPlaywright && 'playwright absent', timeout: 300000 }, async () => {
  const { startApp, openGame, openTab } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  try {
    for (const [w, h] of [[800, 600], [1024, 600]]) {
      const g = await openGame(app, 'endgame', w, h);
      assert.ok(await openTab(g.page, 'upgrades'));
      const r = await g.page.evaluate(() => {
        const frame = document.querySelector('.d-upg').getBoundingClientRect();
        const names = [...document.querySelectorAll('.upg-cols3 .upg-card .upg-name')].map((n) => ({ w: n.getBoundingClientRect().width, t: n.firstChild?.textContent?.trim() ?? '', full: n.scrollWidth <= n.clientWidth + 1 || n.getBoundingClientRect().width >= 110 }));
        const buyAll = document.querySelector('.buy-all')?.getBoundingClientRect();
        const bbEl = document.querySelector('.upg-bestbuy .upg-bb-main b');
        const range = document.createRange(); if (bbEl) range.selectNodeContents(bbEl);
        const bb = bbEl ? range.getBoundingClientRect() : null; // le texte, pas la boîte (qui s'étire)
        const bbBtn = document.querySelector('.upg-bestbuy .cost-wrap, .upg-bestbuy > .btn')?.getBoundingClientRect();
        return { frameR: frame.right, minName: Math.min(...names.map((n) => n.w)), buyAllR: buyAll?.right ?? 0, overlap: bb && bbBtn ? Math.max(0, bb.right - bbBtn.left) : 0 };
      });
      assert.ok(r.minName >= 100, `${w}×${h} : nom d'amélioration de ${Math.round(r.minName)} px`);
      assert.ok(r.buyAllR <= r.frameR, `${w}×${h} : « Tout acheter » sort du cadre (${Math.round(r.buyAllR)} > ${Math.round(r.frameR)})`);
      assert.ok(r.overlap <= 2, `${w}×${h} : le prix de « Meilleur achat » recouvre son nom (${Math.round(r.overlap)} px)`);
      assert.deepEqual(g.jsErrors, []);
      await g.ctx.close();
    }
  } finally { await app.close(); }
});

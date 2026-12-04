// v10.34 : compteur de performance caché (src/ui/perf-hud.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, deviceModel, perfWanted, screenName } from '../src/ui/perf-hud.js';
import { startApp, closeAll } from '../tools/lib-1013.mjs';

test('perf : seule l\'adresse ?perf=1 l\'allume', () => {
  assert.equal(perfWanted(''), false);
  assert.equal(perfWanted('?perf=0'), false);
  assert.equal(perfWanted('?perf=10'), false);
  assert.equal(perfWanted('?perf=1'), true);
  assert.equal(perfWanted('?a=2&perf=1'), true);
});

test('perf : noms des écrans et modèle', () => {
  assert.equal(screenName(null), 'Combat');
  assert.equal(screenName('inventory'), 'Équipement');
  assert.equal(screenName('camp'), 'Bastion');
  assert.equal(deviceModel('Mozilla/5.0 (Linux; Android 13; SM-A536B Build/TP1A) AppleWebKit'), 'SM-A536B (Android)');
  assert.equal(deviceModel('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit'), 'K (Android)');
  assert.equal(deviceModel('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), 'iPhone');
});

test('perf : le rapport contient tous les champs', () => {
  const r = buildReport({ model: 'X', width: 390, height: 844, dpr: 3, stats: { Combat: { frames: 600, ms: 10000, worst: 80, slow: 2 } } });
  for (const k of ['Modèle : X', 'Écran : 390x844', 'Densité : 3', 'Combat : 60 img/s, pire 80 ms, >50 ms : 2', 'Équipement : non visité', 'Améliorations', 'Compagnons', 'Bastion', 'Événement']) assert.ok(r.includes(k), k);
});

test('perf : éteint par défaut, allumé par ?perf=1, rapport copiable', { timeout: 120000 }, async () => {
  const app = await startApp();
  try {
    const ctx = await app.browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    const page = await ctx.newPage();
    await page.goto(app.url);
    await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
    await page.waitForTimeout(1500);
    assert.equal(await page.locator('#perf-hud').count(), 0, 'éteint par défaut');
    assert.equal(await page.evaluate(() => __idle.perfHud.on), false);

    await page.goto(`${app.url}?perf=1`);
    await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
    await closeAll(page);
    await page.waitForSelector('#perf-hud');
    await page.waitForTimeout(1500);
    const size = await page.$eval('#perf-hud', (e) => parseFloat(getComputedStyle(e).fontSize));
    assert.ok(size >= 12, `texte ${size}px`);
    assert.match(await page.textContent('#perf-hud'), /img\/s/);
    await page.click('#perf-hud [data-ph=menu]');
    await page.click('#perf-hud [data-ph=copy]');
    await page.waitForTimeout(300);
    const text = await page.evaluate(() => __idle.perfHud.report());
    for (const k of ['Modèle :', 'Écran : 390x844', 'Densité :', 'Combat :', 'Équipement :', 'Améliorations :', 'Compagnons :', 'Bastion :', 'Événement :']) assert.ok(text.includes(k), k);
    assert.match(text, /Combat : \d+ img\/s/);
    await ctx.close();
  } finally { await app.close(); }
});

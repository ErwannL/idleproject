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

// Le compteur (fermé) ne recouvre aucun bouton ni texte du jeu, sur les 6 écrans, aux 4 tailles.
function overlapInPage() {
  const hud = document.querySelector('#perf-hud');
  const h = hud.getBoundingClientRect();
  const menu = hud.querySelector('[data-ph=menu]');
  const out = { tier: hud.dataset.tier, menuFont: parseFloat(getComputedStyle(menu).fontSize), menuW: menu.getBoundingClientRect().width, hits: [] };
  const M = 4; // au moins 4 px d’écart
  const over = (r) => r.width > 1 && r.height > 1 && r.left < h.right + M && r.right > h.left - M && r.top < h.bottom + M && r.bottom > h.top - M;
  const vis = (e) => !e.closest('#perf-hud') && e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  for (const e of document.querySelectorAll('button,a[href],input,select,textarea,[data-action],[role=button],summary')) {
    if (vis(e) && over(e.getBoundingClientRect())) out.hits.push(`bouton « ${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)} »`);
  }
  // cartes, tuiles, icônes, images, fonds : tout objet visible (pas les grands fonds de page)
  const clear = (c) => !c || c === 'transparent' || /,\s*0\)$/.test(c);
  const area = innerWidth * innerHeight;
  for (const e of document.body.querySelectorAll('*')) {
    if (e.closest('#perf-hud') || e.tagName === 'CANVAS') continue;
    const r = e.getBoundingClientRect();
    if (r.width * r.height > area * 0.15 || !over(r) || !vis(e)) continue;
    const cs = getComputedStyle(e);
    const visual = /^(IMG|SVG|VIDEO|PICTURE)$/i.test(e.tagName) || cs.cursor === 'pointer' || cs.backgroundImage !== 'none' || !clear(cs.backgroundColor)
      || ['Top', 'Right', 'Bottom', 'Left'].some((d) => parseFloat(cs[`border${d}Width`]) > 0 && cs[`border${d}Style`] !== 'none' && !clear(cs[`border${d}Color`]));
    if (visual) out.hits.push(`objet <${e.tagName.toLowerCase()}.${String(e.getAttribute('class') ?? '').split(' ')[0]}>`);
  }
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const range = document.createRange();
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!n.nodeValue.trim() || !n.parentElement || !vis(n.parentElement)) continue;
    range.selectNodeContents(n);
    if ([...range.getClientRects()].some(over)) out.hits.push(`texte « ${n.nodeValue.trim().slice(0, 24)} »`);
  }
  return out;
}

const PERF_TABS = [null, 'inventory', 'upgrades', 'companions', 'camp', 'event'];
test('perf : le compteur ne recouvre ni bouton ni texte (6 écrans × 4 tailles)', { timeout: 600000 }, async () => {
  const { openGame } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  const fails = [];
  try {
    for (const [w, h] of [[1920, 1080], [1366, 768], [390, 844], [360, 800]]) {
      const g = await openGame(app, 'endgame', w, h);
      const p = g.page;
      await p.evaluate(() => __idle.perfHud.start());
      for (const t of PERF_TABS) {
        await p.evaluate((t) => { __idle.ui.closePanel(); if (t) __idle.ui.openTab(t); }, t);
        await p.waitForTimeout(1500); await closeAll(p); await p.waitForTimeout(2500);
        let r = await p.evaluate(overlapInPage);
        if (r.hits.length) { await p.waitForTimeout(1300); r = await p.evaluate(overlapInPage); } // un texte vient d'apparaître : le compteur se replace en 1 s
        if (r.menuFont < 12) fails.push(`${w}x${h} ${t}: ≡ en ${r.menuFont}px`);
        if (r.tier === 'none') fails.push(`${w}x${h} ${t ?? 'combat'}: aucune place libre`);
        if (r.hits.length) fails.push(`${w}x${h} ${t ?? 'combat'} (${r.tier}): ${r.hits.slice(0, 4).join(', ')}`);
      }
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.deepEqual(fails, []);
});

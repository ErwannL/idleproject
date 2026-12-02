// v10.31 E5 : preuve d'animation sur l'écran Invocation (scène du haut + révélation) : 6 images espacées de 220 ms, planche + pixels changés.
import { mkdir } from 'node:fs/promises';
import { startApp } from './lib-1013.mjs';
const OUT = process.argv[2] ?? '/tmp/e5s'; await mkdir(OUT, { recursive: true });
const app = await startApp(); const W = 412, H = 915;
const ctx = await app.browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript((s) => { if (!sessionStorage.getItem('c')) { localStorage.setItem('idle-rpg.save', s); sessionStorage.setItem('c', '1'); } }, JSON.stringify(app.fixture));
await page.goto(app.url); await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
await page.evaluate(() => { try { __idle.ui.closeModal(); } catch {} document.querySelectorAll('.prologue2, #boot, .tour').forEach((e) => e.remove()); });
await page.evaluate(() => __idle.ui.openTab('summon')); await page.waitForTimeout(1500);
async function frames(tag, clip) { for (let i = 0; i < 6; i++) { await page.screenshot({ path: `${OUT}/${tag}-${i}.png`, clip }); await page.waitForTimeout(220); } }
await frames('scene', { x: 0, y: 0, width: W, height: 140 });
await page.evaluate(() => { const b = [...document.querySelectorAll('[data-action="summon"]')].find((e) => e.getBoundingClientRect().width > 0); b?.click(); });
await page.waitForTimeout(1800);
await frames('reveal', { x: 0, y: 0, width: W, height: H });
console.log('erreurs JS :', JSON.stringify(errors)); await app.close();

// v10.33 (AC) : captures de la carte 1/3 (tour) sur PC et téléphone, avec les rectangles du héros et des monstres.
import { startApp, chromium } from './lib-1013.mjs';
const OUT = process.env.OUT ?? '/tmp/claude-0/-home-user-idleproject/77b7c0c5-f0e1-537d-878c-becb1427f562/scratchpad/w33/AC';
const app = await startApp();
const sizes = [[1920, 1080], [1366, 768], [390, 844], [360, 800]];
for (const [w, h] of sizes) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  await page.addInitScript(() => { localStorage.removeItem('idle-rpg.save'); });
  await page.goto(app.url + '?tour&learn');
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.waitForSelector('.tour-bubble p', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const b = document.querySelector('.tour-bubble')?.getBoundingClientRect();
    const sc = document.getElementById('stage-area').getBoundingClientRect();
    const cv = document.getElementById('scene'); const rd = window.__idle.ui.renderer; const cr = cv.getBoundingClientRect();
    const kv = cr.height / rd.height; // 1 pixel logique de la scène = kv pixels écran
    // Zone du héros et des monstres : du haut de leurs barres de vie (≈ 95 pixels logiques au-dessus du sol) vers le bas.
    const hero = { top: cr.top + (rd.groundY - 95) * kv, bottom: cr.top + rd.groundY * kv };
    return { bubble: b && { l: b.left, t: b.top, r: b.right, b: b.bottom, h: b.height }, scene: { l: sc.left, t: sc.top, r: sc.right, b: sc.bottom, h: sc.height }, text: document.querySelector('.tour-bubble p')?.textContent, heroZone: hero, clear: b ? b.bottom <= hero.top : null };
  });
  console.log(w + 'x' + h, JSON.stringify(r));
  await page.screenshot({ path: `${OUT}/tour-${w}x${h}.png` });
  await page.click('.tour-help').catch(() => {});
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/tour-${w}x${h}-aide.png` });
  await ctx.close();
}
await app.close();

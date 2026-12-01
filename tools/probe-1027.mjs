// outil temporaire de diagnostic (v10.27.0 misc)
import { closeAll, startApp } from './lib-1013.mjs';
const [w, h, tab, js] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4], process.argv[5]];
const app = await startApp();
const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, ...(w < 600 ? { isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
await page.clock.install({ time: new Date(2026, 11, 1, 15) });
await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
await page.goto(app.url);
await page.waitForFunction(() => window.__idle?.ui);
await page.clock.runFor(6000); await closeAll(page);
await page.evaluate((t) => window.__idle.ui.openTab(t), tab); await page.clock.runFor(1500); await closeAll(page); await page.clock.runFor(300);
console.log(JSON.stringify(await page.evaluate(js), null, 1));
await app.close();

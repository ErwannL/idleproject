// v10.28 (A) : fuite mémoire ? Combat de Narvalorn de 60 s, mémoire après ramasse-miettes toutes les 10 s.
import { startApp, closeAll } from './lib-1013.mjs';
const app = await startApp();
const ctx = await app.browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
await page.goto(app.url);
await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
await page.waitForTimeout(6000); await closeAll(page);
const cdp = await ctx.newCDPSession(page); await cdp.send('Performance.enable');
const snap = async (l) => { await cdp.send('HeapProfiler.collectGarbage'); const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const extra = await page.evaluate(() => { const s = window.__wbScene; return s ? { effects: s.r.effects.length, fx: s.fx?.length ?? s.anims?.length ?? null, attacks: s.attacks?.length, later: s.r.timers?.length ?? s.r.laters?.length ?? null, events: s.fight.world.events?.length, out: s.fight.out?.length, t: Math.round(s.fight.time) } : null; });
  console.log(l, 'tas', (m.JSHeapUsedSize / 1e6).toFixed(1), 'Mo, noeuds', m.Nodes, 'écouteurs', m.JSEventListeners, JSON.stringify(extra)); };
await snap('avant');
await page.evaluate(async () => { const b = document.createElement('button'); b.dataset.action = 'fest-boss14-fight'; document.querySelector('#app').appendChild(b); b.click(); b.remove();
  if (!window.__wbScene) { const m = await import('./src/ui/world-boss.js'); m.openWorldBoss(window.__idle.state, { start: () => ({ event: 'p', day: 'p', attempt: 1, seed: 7, maxHp: 1e300, bossId: 'frost_colossus' }), finish: () => null, left: () => 0, closed: () => {} }); } });
for (let i = 1; i <= 6; i++) { await page.waitForTimeout(10000); await snap(`${i * 10}s`); }
await page.waitForTimeout(8000); await closeAll(page); await page.evaluate(() => document.querySelector('.wb-quit, [data-action="wb-close"]')?.click()); await page.waitForTimeout(2000); await snap('après');
await app.close();

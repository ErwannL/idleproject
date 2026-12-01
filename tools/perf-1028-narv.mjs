// v10.28 : mesure mémoire / fluidité du combat contre Narvalorn sur téléphone (DPR réel), CPU ralenti ×4.
import { startApp, closeAll } from './lib-1013.mjs';
const [w, h, dpr, thr, secs] = [412, 915, Number(process.env.DPR ?? 2.625), Number(process.env.THR ?? 4), Number(process.env.SECS ?? 20)];
const app = await startApp();
const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
await page.goto(app.url);
await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
await page.waitForTimeout(6000);
await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
await closeAll(page);
const cdp = await ctx.newCDPSession(page);
await cdp.send('Performance.enable');
const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
const fps = (label) => page.evaluate(async ([label, secs]) => {
  const t = []; let last = performance.now(); const end = last + secs * 1000;
  await new Promise((res) => { const f = (n) => { t.push(n - last); last = n; if (n < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  t.sort((a, b) => a - b);
  const cv = [...document.querySelectorAll('canvas')].map((c) => ({ cls: c.className, w: c.width, h: c.height, mpx: +(c.width * c.height / 1e6).toFixed(1), vis: c.offsetParent !== null }));
  return { label, frames: t.length, fps: +(t.length / secs).toFixed(1), p50: +t[t.length >> 1].toFixed(1), p95: +t[Math.floor(t.length * 0.95)].toFixed(1), canvases: cv };
}, [label, secs]);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: thr });
const m0 = await metrics();
const base = await fps('jeu normal');
console.log(JSON.stringify(base));
await page.evaluate(async () => {
  const b = document.createElement('button'); b.dataset.action = 'fest-boss14-fight'; document.querySelector('#app').appendChild(b); b.click(); b.remove();
  if (window.__wbScene) return;
  const m = await import('./src/ui/world-boss.js');
  m.openWorldBoss(window.__idle.state, { start: () => ({ event: 'perf', day: 'perf', attempt: 1, seed: 7, maxHp: 1e300, bossId: 'frost_colossus' }), finish: () => null, left: () => 0, closed: () => {} });
});
await page.waitForTimeout(1500);
// coût d'une image de la scène (ms, CPU ralenti)
const fr = await page.evaluate(() => { const s = window.__wbScene; const t0 = performance.now(); for (let i = 0; i < 30; i++) s.frame(1 / 60); return +((performance.now() - t0) / 30).toFixed(2); });
const boss = await fps('Narvalorn');
const m1 = await metrics();
console.log(JSON.stringify({ ...boss, sceneFrameMs: fr }));
console.log(JSON.stringify({ heapMo: [+(m0.JSHeapUsedSize / 1e6).toFixed(1), +(m1.JSHeapUsedSize / 1e6).toFixed(1)], nodes: [m0.Nodes, m1.Nodes] }));
await page.screenshot({ path: process.env.SHOT ?? '/tmp/narv.jpg', type: 'jpeg', quality: 80 });
console.log('erreurs', errors.slice(0, 3));
await app.close();

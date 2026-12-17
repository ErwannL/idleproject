// Performance v10.47 : images/s, longues tâches, ouverture des menus, progression avec menu ouvert, mémoire sur la durée.
import { start, page } from './common.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const [w, h] = process.argv[2].split('x').map(Number); const THR = Number(process.argv[3] ?? 1); const LONG_MIN = Number(process.argv[4] ?? 6);
const save = readFileSync(process.cwd() + '/tests/fixtures/compte-7-jours.json', 'utf8');
const app = await start(); const { p, ctx, errors } = await page(app, w, h, { save, now: true });
const cdp = await ctx.newCDPSession(p);
await p.waitForTimeout(5000);
await p.evaluate(() => { document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"]').forEach((b) => b.click()); try { __idle.ui.closeModal(); } catch {} window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ type: 'longtask', buffered: false }); });
if (THR > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THR });
await cdp.send('Performance.enable');
const measure = (sec) => p.evaluate((sec) => new Promise((res) => { const f = []; let last = performance.now(); const s = __idle.state; const k0 = s.records.kills, g0 = s.gold; window.__lt = []; const t0 = last; const loop = (t) => { f.push(t - last); last = t; if (t - t0 < sec * 1000) requestAnimationFrame(loop); else { f.shift(); f.sort((a, b) => a - b); const avg = f.reduce((a, b) => a + b, 0) / f.length; res({ fps: Math.round(1000 / avg * 10) / 10, p95ms: Math.round(f[Math.floor(f.length * 0.95)]), worstMs: Math.round(f.at(-1)), frames: f.length, longTasks: window.__lt.length, longMs: Math.round(window.__lt.reduce((a, b) => a + b, 0)), killsPerMin: Math.round((s.records.kills - k0) / sec * 60), goldPerSec: (s.gold - g0) / sec }); } }; requestAnimationFrame(loop); }), sec);
const cpu = async (fn) => { const a = await cdp.send('Performance.getMetrics'); const t = Date.now(); const r = await fn(); const b = await cdp.send('Performance.getMetrics'); const m = (o, n) => o.metrics.find((x) => x.name === n).value; const wall = (Date.now() - t) / 1000; return { ...r, cpuPct: Math.round((m(b, 'TaskDuration') - m(a, 'TaskDuration')) / wall * 100), scriptPct: Math.round((m(b, 'ScriptDuration') - m(a, 'ScriptDuration')) / wall * 100), heapMB: Math.round(m(b, 'JSHeapUsedSize') / 1e6), nodes: m(b, 'Nodes') }; };
const out = { size: `${w}x${h}`, throttle: THR, scenes: {} };
out.scenes.combat = await cpu(() => measure(15));
for (const t of ['inventory', 'upgrades', 'companions', 'summon', 'event']) {
  const open = await p.evaluate((t) => new Promise((res) => { const t0 = performance.now(); __idle.ui.openTab(t, t === 'event' ? { eventDoors: true } : null); requestAnimationFrame(() => requestAnimationFrame(() => res(Math.round(performance.now() - t0)))); }), t);
  await p.waitForTimeout(500);
  out.scenes['menu-' + t] = { openMs: open, ...(await cpu(() => measure(10))) };
}
await p.evaluate(() => __idle.ui.closePanel?.());
// navigation continue entre menus pendant le combat
out.scenes['navigation-continue'] = await cpu(async () => { const tabs = ['inventory', 'upgrades', 'skills', 'companions', 'summon', 'shop', 'campaign', 'daybook']; let i = 0; const iv = setInterval(() => p.evaluate((t) => __idle.ui.openTab(t), tabs[i++ % tabs.length]).catch(() => {}), 700); const r = await measure(15); clearInterval(iv); return r; });
await p.evaluate(() => __idle.ui.closePanel?.());
// longue session : mémoire après GC toutes les minutes
const mem = [];
for (let m = 0; m <= LONG_MIN; m++) { await cdp.send('HeapProfiler.collectGarbage'); const x = await cdp.send('Performance.getMetrics'); mem.push({ min: m, heapMB: Math.round(x.metrics.find((y) => y.name === 'JSHeapUsedSize').value / 1e6 * 10) / 10, nodes: x.metrics.find((y) => y.name === 'Nodes').value, listeners: x.metrics.find((y) => y.name === 'JSEventListeners').value }); if (m < LONG_MIN) { for (let k = 0; k < 6; k++) { await p.evaluate((t) => __idle.ui.openTab(t), ['inventory', 'summon', 'upgrades'][k % 3]); await p.waitForTimeout(3000); await p.evaluate(() => __idle.ui.closePanel?.()); await p.waitForTimeout(7000); } } }
out.memory = mem;
out.quality = await p.evaluate(() => ({ q: __idle.state.ui?.sceneQuality ?? null, perf: __idle.ui.perf ? JSON.stringify(__idle.ui.perf).slice(0, 200) : null }));
out.errors = errors;
writeFileSync(`${process.env.AUDIT_OUT ?? '/tmp/audit'}/data/perf-${w}x${h}-x${THR}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
await app.close();

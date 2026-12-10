import { start, page } from './common.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const save = readFileSync('/home/user/erwannl/idleproject/tests/fixtures/endgame.json', 'utf8');
const app = await start();
const out = {};
for (const [w, h, thr, game] of [[390, 844, 1, 'endgame'], [390, 844, 4, 'endgame'], [1366, 768, 1, 'endgame'], [1920, 1080, 1, 'endgame'], [390, 844, 4, 'fresh']]) {
  const { p, ctx, errors } = await page(app, w, h, game === 'endgame' ? { save } : {});
  const cdp = await ctx.newCDPSession(p);
  await p.waitForTimeout(6000);
  await p.evaluate(() => { document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"], #modal:not(.hidden) [data-action="offline-claim"]').forEach((b) => b.click()); try { __idle.ui.closeModal(); } catch {} document.querySelectorAll('.prologue2, #boot, .tour').forEach((e) => e.remove()); });
  if (thr > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: thr });
  const r = await p.evaluate(() => new Promise((res) => { const t = []; let last = performance.now(); const f = (now) => { t.push(now - last); last = now; if (t.length < 600 && now - t0 < 15000) requestAnimationFrame(f); else { t.sort((a, b) => a - b); const avg = t.reduce((a, b) => a + b, 0) / t.length; res({ frames: t.length, fps: Math.round(1000 / avg), p95ms: Math.round(t[Math.floor(t.length * 0.95)]), worstMs: Math.round(t[t.length - 1]), heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null, dom: document.getElementsByTagName('*').length }); } }; const t0 = performance.now(); requestAnimationFrame(f); }));
  const m = await cdp.send('Performance.enable').then(() => cdp.send('Performance.getMetrics'));
  r.layoutCount = m.metrics.find((x) => x.name === 'LayoutCount')?.value; r.jsHeapTotalMB = Math.round(m.metrics.find((x) => x.name === 'JSHeapTotalSize')?.value / 1e6);
  r.errors = errors.length;
  out[`${w}x${h} cpu/${thr} ${game}`] = r; console.log(`${w}x${h} cpu/${thr} ${game}`, JSON.stringify(r));
  await ctx.close();
}
writeFileSync('/tmp/audit/perf.json', JSON.stringify(out, null, 1));
await app.close();

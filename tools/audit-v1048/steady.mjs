// v10.48 (lot 2) : combat à ×N après que la qualité auto s'est réglée (20 s), puis images/s sur 15 s.
//   node tools/audit-v1048/steady.mjs 4 (depuis le dossier du dépôt)
import { readFileSync } from 'node:fs';
const { start, page } = await import(process.cwd() + '/tools/audit-v1048/audit-v1047/common.mjs');
const save = readFileSync(process.cwd() + '/tests/fixtures/compte-7-jours.json', 'utf8');
const app = await start(); const { p, ctx } = await page(app, 390, 844, { save, now: true });
const cdp = await ctx.newCDPSession(p);
await p.waitForTimeout(5000);
await p.evaluate(() => { document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"]').forEach((b) => b.click()); try { __idle.ui.closeModal(); } catch {} });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.argv[2] ?? 4) });
await p.waitForTimeout(20000);
const r = await p.evaluate(() => new Promise((res) => { const f = []; let last = performance.now(); const t0 = last; const loop = (t) => { f.push(t - last); last = t; if (t - t0 < 15000) requestAnimationFrame(loop); else { f.shift(); const avg = f.reduce((a, b) => a + b, 0) / f.length; f.sort((a, b) => a - b); res({ fps: Math.round(10000 / avg) / 10, p95: Math.round(f[Math.floor(f.length * 0.95)]) }); } }; requestAnimationFrame(loop); }));
const q = await p.evaluate(() => (typeof __sceneQuality === 'function' ? __sceneQuality() : null));
console.log(JSON.stringify({ ...r, quality: q }));
await app.close();

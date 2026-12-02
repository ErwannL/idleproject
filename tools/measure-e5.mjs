// v10.31 E5 : mesure du volume de JS chargé au démarrage et du temps jusqu'à window.__idle.ui (téléphone simulé, CPU x4).
// Usage : node tools/measure-e5.mjs [--dir dist/web] [--runs 2] [--tag avant]
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { startServer } = await import(ROOT + '/tools/serve.mjs');
const { chromium } = createRequire(ROOT + '/package.json')('playwright');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const runs = Number(arg('--runs', 2)), tag = arg('--tag', 'mesure');
let server;
if (arg('--dir', null)) { // dossier compilé : petit serveur statique dédié
  const { createServer } = await import('node:http'); const { readFile } = await import('node:fs/promises'); const { extname, join } = await import('node:path');
  const base = resolve(ROOT, arg('--dir')); const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  server = createServer(async (q, s) => { try { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const b = await readFile(join(base, p)); s.writeHead(200, { 'Content-Type': T[extname(p)] ?? 'application/octet-stream' }).end(b); } catch { s.writeHead(404).end(); } }).listen(0);
  await new Promise((r) => server.once('listening', r));
} else server = await startServer(0);
const browser = await chromium.launch();
const res = [];
for (let r = 0; r < runs; r++) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errors = []; const files = new Map(); let uiAt = null;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', async (resp) => { try { const u = resp.url(); if (!/\.js(\?|$)/.test(u)) return; const b = await resp.body(); files.set(u.replace(/^.*\/src\//, 'src/'), { bytes: b.length, t: Date.now(), early: uiAt === null }); } catch {} });
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const t0 = Date.now();
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 180000, polling: 50 });
  uiAt = Date.now(); const ms = uiAt - t0;
  await new Promise((s) => setTimeout(s, 150));
  const atUi = [...files.entries()].filter(([, v]) => v.t <= uiAt + 150);
  await page.waitForTimeout(12000);
  const mb = (l) => l.reduce((a, [, v]) => a + v.bytes, 0) / 1048576;
  const big = atUi.filter(([, v]) => v.bytes > 500000).map(([k, v]) => `${k} ${(v.bytes / 1048576).toFixed(2)}`);
  res.push({ ms, mbAtUi: +mb(atUi).toFixed(2), mbAfter12s: +mb([...files.entries()]).toFixed(2), filesAtUi: atUi.length, big, errors });
  await ctx.close();
}
console.log(tag, JSON.stringify(res, null, 1));
await browser.close(); server.close();

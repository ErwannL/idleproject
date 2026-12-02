// v10.31 E5 : mesure le volume de JS chargé et le temps de démarrage (téléphone 412x915 DPR 2.625, CPU ralenti x4).
// Usage : node tools/measure-e5.mjs <racine du jeu> [essais]
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(process.argv[2] ?? '.'); const runs = Number(process.argv[3] ?? 2);
const { startServer } = await import(pathToFileURL(`${root}/tools/serve.mjs`).href);
const fixture = await readFile('tests/fixtures/endgame.json', 'utf8');
const server = await startServer(0); const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
for (let i = 0; i < runs; i++) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  let bytes = 0, n = 0, late = 0; let ready = false; const errs = []; const big = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('response', async (r) => { if (!/\.js(\?|$)/.test(r.url())) return; try { const b = (await r.body()).length; if (!ready) { bytes += b; n++; if (b > 500000) big.push(`${r.url().split('/').pop()}=${(b / 1e6).toFixed(2)}`); } else late += b; } catch {} });
  await page.addInitScript((s) => localStorage.setItem('idle-rpg.save', s), fixture);
  const t0 = Date.now(); await page.goto(url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 120000 }); const t = Date.now() - t0; ready = true;
  await page.waitForTimeout(12000);
  console.log(`essai ${i + 1} : ui prêt ${(t / 1000).toFixed(2)} s ; JS au démarrage ${(bytes / 1e6).toFixed(2)} Mo (${n} fichiers) ; JS chargé ensuite (12 s) ${(late / 1e6).toFixed(2)} Mo ; gros : ${big.join(' ')} ; erreurs ${errs.length}`);
  await ctx.close();
}
await browser.close(); server.close();

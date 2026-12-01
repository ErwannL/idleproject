// v10.28 (B) : les 3 mondes de l'Expédition en combat (étapes 7, 17, 27).
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { makeOpt, parseSizes, startApp } from './lib-1013.mjs';
import { act, openFest } from './lib-1027-fest.mjs';
const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '390x844,1920x1080'));
const out = opt('out', '/tmp/mondes'); await mkdir(out, { recursive: true });
const app = await startApp();
for (const [w, h] of sizes) for (const n of [7, 17, 27]) {
  const { ctx, page, errors } = await openFest(app, w, h);
  await page.evaluate(async (c) => { const m = await import('./src/core/fest.js'); const f = m.currentFest(); m.festRecord(window.__idle.state).cleared = c; window.__idle.ui.invalidate(); }, n - 1);
  await act(page, 'fest-hub-open', 'adventure'); await page.clock.runFor(1200);
  await page.evaluate(() => { window.__fbManual = true; });
  await page.evaluate(() => document.querySelector('.fh-fight [data-action="fest-fight"]').click());
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__fbFrame(60)); await page.waitForTimeout(1500); await page.evaluate(() => window.__fbFrame(30)); await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, `monde-${n}-${w}x${h}.jpg`), type: 'jpeg', quality: 86 });
  if (errors.length) console.log(w, n, errors.slice(0, 3));
  await ctx.close();
}
await app.close(); console.log('ok');

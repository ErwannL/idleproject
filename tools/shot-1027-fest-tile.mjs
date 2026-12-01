// v10.27.0 (B5) : page de l'événement, tuile « Expédition » (3 régions + chemin).
//   node tools/shot-1027-fest-tile.mjs [--sizes 1920x1080,2560x1440,390x844]
import { makeOpt, parseSizes, startApp } from './lib-1013.mjs';
import { openFest } from './lib-1027-fest.mjs';
const opt = makeOpt(process.argv);
const app = await startApp();
let bad = 0;
for (const [w, h] of parseSizes(opt('sizes', '1920x1080,2560x1440,390x844'))) {
  const { ctx, page, errors } = await openFest(app, w, h);
  await page.evaluate(async () => { const m = await import('./src/core/fest.js'); m.festRecord(window.__idle.state).cleared = 13; });
  await page.evaluate(() => window.__idle.ui.openTab('event')); await page.clock.runFor(2500);
  await page.screenshot({ path: `docs/screenshots/v10.27.0/fest/evenement-tuile-expedition-${w}x${h}.jpg`, type: 'jpeg', quality: 86 });
  const has = await page.evaluate(() => Boolean(document.querySelector('.t-adventure .ev-exp-prev')));
  console.log(w, h, 'aperçu', has, errors.slice(0, 2));
  if (!has || errors.length) bad += 1;
  await ctx.close();
}
await app.close();
process.exit(bad ? 1 : 0);

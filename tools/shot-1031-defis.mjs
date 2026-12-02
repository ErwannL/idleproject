// v10.31.0 (L) : captures de la page des Défis (jour 2 : 4 fermés ; jour 14 : tous ouverts).
import { startApp } from './lib-1013.mjs';
import { openFest, act } from './lib-1027-fest.mjs';
const out = process.argv[2];
const app = await startApp();
for (const [w, h, dpr] of [[1920, 1080, 1], [412, 915, 2.625]]) {
  for (const [tag, date] of [['ferme', [2026, 11, 1, 15]], ['ouvert', [2026, 11, 13, 15]]]) {
    process.env.PHONE_DPR = String(dpr);
    const { ctx, page, errors } = await openFest(app, w, h, { date });
    await act(page, 'fest-hub-open', 'challenges'); await page.clock.runFor(1200);
    await page.screenshot({ path: `${out}/defis-${tag}-${w}.png` });
    if (w < 600) { await page.evaluate(() => document.querySelector('.fest-hub .fh-main')?.scrollTo(0, 99999)); await page.clock.runFor(300); await page.screenshot({ path: `${out}/defis-${tag}-${w}-bas.png` }); }
    console.log(w, tag, 'erreurs', errors.length, await page.evaluate(() => [...document.querySelectorAll('.fd-pic')].map((e) => getComputedStyle(e).backgroundImage.slice(-24) + ' ' + e.offsetWidth + 'x' + e.offsetHeight).join(' | ')));
    await ctx.close();
  }
}
await app.close();

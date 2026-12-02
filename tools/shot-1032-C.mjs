// v10.32.0 C : accueil de l'événement. Mesures (vignettes, blocs Bram retirés, étiquette « Héros gratuit : Bram » -> fiche) + captures.
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { makeOpt, parseSizes, startApp } from './lib-1013.mjs';
import { act, openFest } from './lib-1027-fest.mjs';
const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1920x1080,1366x768,412x915'));
const out = opt('out', '/tmp/event1032'); await mkdir(out, { recursive: true });
const app = await startApp();
for (const [w, h] of sizes) {
  const { ctx, page, errors } = await openFest(app, w, h);
  await act(page, 'event-page-open', 'grand'); await page.clock.runFor(800);
  const m = await page.evaluate(() => {
    const T = [...document.querySelectorAll('.ev-tile')].map((e) => { const r = e.getBoundingClientRect(); const t = e.querySelector('.ev-tile-txt b'); return { t: t?.textContent, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), fs: t && getComputedStyle(t).fontSize }; });
    const tag = document.querySelector('.ev-free-tag');
    return { T, cols: new Set(T.map((x) => x.x)).size, minH: Math.min(...T.map((x) => x.h)), bram: /Obtenir Bram|Bram au max/.test(document.body.innerText), tag: tag?.textContent, drawnArt: document.querySelectorAll('.ev-exp-prev').length };
  });
  console.log(w, h, JSON.stringify({ ...m, T: m.T.map((x) => `${x.t}:${x.w}x${x.h}@${x.fs}`) }));
  await page.screenshot({ path: join(out, `accueil-${w}x${h}.png`) });
  await page.evaluate(() => document.querySelector('.ev-summon')?.scrollIntoView({ block: 'end' })); await page.clock.runFor(300);
  await page.screenshot({ path: join(out, `accueil-bas-${w}x${h}.png`) });
  await page.evaluate(() => document.querySelector('.ev-free-tag')?.click()); await page.clock.runFor(900);
  console.log(w, 'fiche ouverte:', JSON.stringify(await page.evaluate(() => ({ sheet: !!document.querySelector('.sheet, [class*=sheet]'), txt: document.body.innerText.includes('Bram') }))));
  await page.screenshot({ path: join(out, `fiche-bram-${w}x${h}.png`) });
  if (errors.length) console.log(w, errors.slice(0, 3));
  await ctx.close();
}
await app.close(); console.log('ok');

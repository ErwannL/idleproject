// v10.28.0 C : page du grand événement avec la carte « Bram au max » (PC et téléphone), puis la fiche ouverte par le bouton.
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { makeOpt, parseSizes, startApp } from './lib-1013.mjs';
import { act, openFest } from './lib-1027-fest.mjs';
const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1920x1080,2560x1440,412x915,390x844,360x780'));
const out = opt('out', '/tmp/event1028'); await mkdir(out, { recursive: true });
const app = await startApp();
for (const [w, h] of sizes) {
  const { ctx, page, errors } = await openFest(app, w, h);
  await act(page, 'event-page-open', 'grand'); await page.clock.runFor(800);
  const card = await page.evaluate(() => { const e = document.querySelector('.ev-max'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { y: Math.round(b.y), h: Math.round(b.height), txt: e.innerText.replace(/\s+/g, ' ') }; });
  console.log(w, h, JSON.stringify(card));
  await page.clock.runFor(300);
  await page.screenshot({ path: join(out, `event-${w}x${h}.jpg`), type: 'jpeg', quality: 86 });
  await page.evaluate(() => document.querySelector('.ev-mx-go')?.click()); await page.clock.runFor(800);
  await page.screenshot({ path: join(out, `event-fiche-${w}x${h}.jpg`), type: 'jpeg', quality: 86 });
  if (errors.length) console.log(w, errors.slice(0, 3));
  await ctx.close();
}
await app.close(); console.log('ok');

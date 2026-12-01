// v10.28.0 B : les 3 mondes de l'Expédition en course continue (étapes 7, 17, 27) et une course de 3 étapes, PC et téléphone.
// Images : monde-<n>-<w>x<h>.jpg (combat de l'étape n), course-<w>x<h>-<i>.jpg (marche, combat, bannière, étape suivante…),
// carte-<w>x<h>.jpg (Carte avec l'aperçu des 3 mondes et « Partir en expédition »).
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { makeOpt, parseSizes, startApp } from './lib-1013.mjs';
import { act, openFest } from './lib-1027-fest.mjs';
const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '390x844,1920x1080'));
const out = opt('out', '/tmp/mondes'); await mkdir(out, { recursive: true });
const app = await startApp();
const setCleared = (page, c, stars = {}) => page.evaluate(async ([c, stars]) => {
  const m = await import('./src/core/fest.js'); const r = await import('./src/core/event-relics.js');
  const f = m.currentFest(); m.festRecord(window.__idle.state).cleared = c;
  Object.assign(r.expRecord(window.__idle.state, f).stars, stars); window.__idle.ui.invalidate();
}, [c, stars]);
let fails = 0;
for (const [w, h] of sizes) {
  // 1) Les 3 mondes : étapes 7, 17 et 27, en plein combat contre le gardien.
  for (const n of [7, 17, 27]) {
    const { ctx, page, errors } = await openFest(app, w, h);
    await setCleared(page, n - 1, Object.fromEntries(Array.from({ length: n - 1 }, (_, i) => [i + 1, 3])));
    await act(page, 'fest-hub-open', 'adventure'); await page.clock.runFor(1200);
    if (n === 7) await page.screenshot({ path: join(out, `carte-${w}x${h}.jpg`), type: 'jpeg', quality: 86 });
    await page.evaluate(() => { window.__fbManual = true; });
    await page.evaluate(() => document.querySelector('[data-action="fest-run"]').click());
    await page.waitForTimeout(300);
    const st = await page.evaluate(() => { window.__xrFrame(70 + 60 * 3); return window.__expRun(); }); // marche, vague, gardien
    await page.waitForTimeout(1200); await page.evaluate(() => window.__xrFrame(20)); await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, `monde-${n}-${w}x${h}.jpg`), type: 'jpeg', quality: 86 });
    if (st?.n !== n) { fails++; console.log('ÉCHEC', w, n, JSON.stringify(st)); }
    if (errors.length) { fails++; console.log(w, n, errors.slice(0, 3)); }
    await ctx.close();
  }
  // 2) Course continue de 3 étapes (8, 9, 10 : mini-boss et changement de monde), sans revenir à la carte.
  const { ctx, page, errors } = await openFest(app, w, h);
  await setCleared(page, 7, { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 3 });
  await act(page, 'fest-hub-open', 'adventure'); await page.clock.runFor(1200);
  await page.evaluate(() => { window.__fbManual = true; });
  await page.evaluate(() => document.querySelector('[data-action="fest-run"]').click());
  await page.waitForTimeout(300);
  const seen = [];
  for (let i = 0; i < 400; i++) {
    const st = await page.evaluate(() => window.__xrFrame(30));
    const key = `${st.n}-${st.phase}`;
    if (!seen.includes(key)) {
      seen.push(key);
      await page.waitForTimeout(500);
      await page.screenshot({ path: join(out, `course-${w}x${h}-${String(seen.length).padStart(2, '0')}-${key}.jpg`), type: 'jpeg', quality: 80 });
    }
    if (st.ended || st.n > 11) break;
  }
  await page.evaluate(() => document.querySelector('.xr-stop:not(.hidden)')?.click());
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `course-${w}x${h}-recap.jpg`), type: 'jpeg', quality: 86 });
  const cleared = await page.evaluate(async () => (await import('./src/core/fest.js')).festRecord(window.__idle.state).cleared);
  console.log(w, h, 'course :', seen.join(' → '), '· étapes franchies :', cleared);
  if (cleared < 10) { fails++; console.log('ÉCHEC : la course n\'a pas franchi 3 étapes'); }
  if (errors.length) { fails++; console.log(w, errors.slice(0, 3)); }
  await ctx.close();
}
await app.close(); console.log(fails ? `${fails} échec(s)` : 'ok');
if (fails) process.exitCode = 1;

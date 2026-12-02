// v10.31 K : course d'Expédition en TEMPS RÉEL (sans horloge factice) : >= 3 étapes sans blocage, festFight compté.
import { join } from 'node:path';
import { startApp } from './lib-1013.mjs';
import { act, openFest } from './lib-1027-fest.mjs';
const [w, h] = (process.argv[2] ?? '1920x1080').split('x').map(Number); const out = process.argv[3]; const start = Number(process.argv[4] ?? 8);
const app = await startApp();
const { ctx, page, errors } = await openFest(app, w, h);
await page.evaluate(async (c) => { const m = await import('./src/core/fest.js'); const r = await import('./src/core/event-relics.js');
  const f = m.currentFest(); m.festRecord(window.__idle.state).cleared = c;
  Object.assign(r.expRecord(window.__idle.state, f).stars, Object.fromEntries(Array.from({ length: c }, (_, i) => [i + 1, 3]))); window.__idle.ui.invalidate();
  const a = window.__idle.ui.actions, o = a.festFight; window.__calls = []; a.festFight = (n, ...r) => { window.__calls.push(n); return o(n, ...r); }; }, start - 1);
await act(page, 'fest-hub-open', 'adventure'); await page.clock.runFor(1200);
await page.clock.resume();
await page.evaluate(() => document.querySelector('[data-action="fest-run"]').click());
const t0 = Date.now(); const seen = []; let shots = 0;
while (Date.now() - t0 < 150000) {
  const st = await page.evaluate(() => window.__expRun?.());
  if (!st) break;
  const key = `${st.n}-${st.phase}`;
  if (!seen.includes(key)) { seen.push(key); if (st.phase !== 'walk' || shots < 2) { await page.screenshot({ path: join(out, `rt-${w}-${String(seen.length).padStart(2, '0')}-${key}.jpg`), type: 'jpeg', quality: 75 }); shots++; } }
  if (st.ended || st.n >= start + 4) break;
  await page.waitForTimeout(250);
}
const calls = await page.evaluate(() => window.__calls);
console.log(w, 'durée', ((Date.now() - t0) / 1000).toFixed(1), 's', 'phases', seen.join(' > '), 'festFight', JSON.stringify(calls), 'erreurs', JSON.stringify(errors));
await page.evaluate(() => document.querySelector('.xr-stop:not(.hidden)')?.click());
await app.close();

// v10.31 (E1) : dessins/s de la scène (appels de renderer.render) sans / avec un onglet plein écran, + simulation qui continue.
import { startApp, openGame, openTab } from './lib-1013.mjs';
const OUT = process.env.OUT ?? '/tmp/e1';
import { mkdirSync } from 'node:fs'; mkdirSync(OUT, { recursive: true });
const label = process.argv[2] ?? 'run';
const app = await startApp();
const res = [];
for (const [w, h, tab] of [[412, 915, 'inventory'], [1920, 1080, 'inventory']]) {
  const g = await openGame(app, 'endgame', w, h); const { page } = g;
  await page.evaluate(() => { const r = __idle.renderer; window.__n = 0; window.__m = 0; const o = r.render.bind(r); r.render = (...a) => { window.__n++; return o(...a); }; const c = document.querySelector('.pg-mini, #page-mini, canvas[data-frames]'); });
  const meas = async (name) => {
    const a = await page.evaluate(() => ({ n: window.__n, gold: __idle.state.gold ?? __idle.state.coins, kills: __idle.state.records?.kills ?? __idle.state.kills ?? 0, t: performance.now(), f: document.querySelector('canvas[data-frames]')?.dataset.frames }));
    await page.waitForTimeout(2000);
    const b = await page.evaluate(() => ({ n: window.__n, gold: __idle.state.gold ?? __idle.state.coins, kills: __idle.state.records?.kills ?? __idle.state.kills ?? 0, t: performance.now(), f: document.querySelector('canvas[data-frames]')?.dataset.frames }));
    const s = (b.t - a.t) / 1000; const r = { size: `${w}x${h}`, name, rendersPerSec: +((b.n - a.n) / s).toFixed(1), miniCopiesPerSec: a.f ? +((b.f - a.f) / s).toFixed(1) : null, goldBefore: a.gold, goldAfter: b.gold, killsBefore: a.kills, killsAfter: b.kills };
    res.push(r); console.log(JSON.stringify(r));
  };
  await meas('sans onglet');
  await page.screenshot({ path: `${OUT}/${label}-${w}-closed.png` });
  const ok = await openTab(page, tab); console.log('onglet ouvert', ok, await page.evaluate(() => document.getElementById('app').className));
  await meas('onglet ouvert');
  await page.screenshot({ path: `${OUT}/${label}-${w}-open.png` });
  await g.ctx.close();
}
await app.close();

// v10.28 (D) : Équipe › Compagnons sur téléphone (capture du joueur : 412×~900) : taille des personnages, cartes coupées.
import { startApp, openGame, openTab } from './lib-1013.mjs';
const out = process.env.OUT ?? '/tmp/comp';
import { mkdir } from 'node:fs/promises'; await mkdir(out, { recursive: true });
const app = await startApp();
for (const [w, h] of [[412, 915], [390, 844], [360, 780]]) {
  const g = await openGame(app, 'endgame', w, h);
  await openTab(g.page, 'companions');
  await g.page.waitForTimeout(800);
  const m = await g.page.evaluate(() => {
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
    const body = document.querySelector('#panel-body');
    const cards = [...document.querySelectorAll('#panel-body [data-action="companion-open"], #panel-body .cc-card, #panel-body .comp-card, #panel-body .mt-card')].filter((c) => c.offsetParent);
    const vis = cards.filter((c) => { const b = c.getBoundingClientRect(), p = (c.closest('[class*="scroll"], .m-list, .comp-grid') ?? body).getBoundingClientRect(); return b.top < p.bottom && b.bottom > p.top; });
    const imgs = cards.slice(0, 6).map((c) => r(c.querySelector('img, canvas')));
    const team = [...document.querySelectorAll('#panel-body img, #panel-body canvas')].filter((i) => i.offsetParent).slice(0, 8).map(r);
    return { body: r(body), nCards: cards.length, visibleCards: vis.length, firstCard: r(cards[0]), cardImgs: imgs, cls: cards[0]?.className, list: r(cards[0]?.parentElement), listCls: cards[0]?.parentElement?.className, team };
  });
  console.log(w, h, JSON.stringify(m));
  await g.page.screenshot({ path: `${out}/compagnons-${w}x${h}.jpg`, type: 'jpeg', quality: 85 });
  await g.page.evaluate(() => document.querySelector('.mt-comp')?.scrollBy(0, 230)); await g.page.waitForTimeout(400);
  await g.page.screenshot({ path: `${out}/compagnons-defile-${w}x${h}.jpg`, type: 'jpeg', quality: 85 });
  await g.ctx.close();
}
await app.close();

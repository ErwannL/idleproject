import { startApp, openGame, openTab } from '/home/user/idleproject/tools/lib-1013.mjs';
const [tab, sizes, expr] = [process.argv[2], process.argv[3], process.argv[4]];
const app = await startApp();
for (const s of sizes.split(',')) { const [w,h]=s.split('x').map(Number);
  const g = await openGame(app, 'endgame', w, h); await openTab(g.page, tab);
  console.log(s, JSON.stringify(await g.page.evaluate(expr)));
  if (process.argv[5]) await g.page.screenshot({ path: `${process.argv[5]}-${s}.jpg`, type:'jpeg', quality: 70 });
  await g.ctx.close(); }
await app.close();

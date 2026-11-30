import { startApp, openGame, openTab } from './lib-1013.mjs';
const [tab, size, js, out] = process.argv.slice(2);
const [w,h]=size.split('x').map(Number);
const app = await startApp(); const g = await openGame(app, 'endgame', w, h); await openTab(g.page, tab);
if (js) console.log(JSON.stringify(await g.page.evaluate(js)));
await g.page.waitForTimeout(500);
await g.page.screenshot({ path: out, type: 'jpeg', quality: 75 }); await g.ctx.close(); await app.close();

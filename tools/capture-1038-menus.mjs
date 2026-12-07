// v10.38.0 : captures de contrôle des autres menus avec les nouveaux cadres (téléphone et PC).
//   node tools/capture-1038-menus.mjs [--tag apres] [--out test-cadres-v10.38.0/menus] [--sizes 390x844,1366x768] [--tabs upgrades,skills,...]
import { mkdir } from 'node:fs/promises';
import { makeOpt, parseSizes, parseList, startApp, openGame, openTab } from './lib-1013.mjs';
const opt = makeOpt(process.argv.slice(2));
const tag = opt('tag', 'apres'), out = opt('out', 'test-cadres-v10.38.0/menus');
await mkdir(out, { recursive: true });
const app = await startApp();
for (const [w, h] of parseSizes(opt('sizes', '390x844,1366x768'))) {
  const g = await openGame(app, 'endgame', w, h);
  for (const tab of parseList(opt('tabs', 'inventory,upgrades,skills,tree,forge,companions,camp,shop,summon,dungeons'))) {
    if (!(await openTab(g.page, tab))) continue;
    await g.page.waitForTimeout(500);
    await g.page.screenshot({ path: `${out}/${tag}-${w}x${h}-${tab}.png` });
  }
  if (g.jsErrors.length) console.log(w, h, 'erreurs JS :', g.jsErrors);
  await g.ctx.close();
}
await app.close();
console.log('captures :', out);

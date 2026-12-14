// v10.47 : captures des menus (Héros, Équipe, Invocation, Boutique, Événements, Missions, Coffres, fiche d'objet).
//   node tools/audit-v1047/menus.mjs --tag avant|apres [--out docs/screenshots/v10.47/menus] [--sizes ...] [--tabs ...]
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { makeOpt, parseSizes, parseList, startApp, openGame, openTab, closeAll } from '../lib-1013.mjs';
const opt = makeOpt(process.argv.slice(2));
const tag = opt('tag', 'apres'), out = resolve(opt('out', 'docs/screenshots/v10.47/menus'));
const TABS = parseList(opt('tabs', 'inventory,upgrades,skills,tree,forge,companions,camp,expeditions,summon,shop,event,daybook,contracts,chest,item'));
await mkdir(out, { recursive: true });
const app = await startApp();
const errs = [];
for (const [w, h] of parseSizes(opt('sizes', '360x740,390x844,412x915,1366x768,1920x1080'))) {
  const g = await openGame(app, 'endgame', w, h);
  for (const tab of TABS) {
    await closeAll(g.page);
    if (tab === 'item') { // fiche d'objet : 1er objet du Sac
      await openTab(g.page, 'inventory');
      await g.page.waitForTimeout(300);
      await g.page.locator('#panel-body [data-action="select-item"], #panel-body [data-action="eq-slot"]').first().click({ timeout: 3000 }).catch(() => {});
    } else if (tab === 'chest') {
      await g.page.locator('#loot-bag').first().click({ timeout: 3000 }).catch(() => {});
    } else await openTab(g.page, tab);
    await g.page.waitForTimeout(500);
    await g.page.screenshot({ path: `${out}/${tag}-${w}x${h}-${tab}.jpg`, type: 'jpeg', quality: 80 });
  }
  errs.push(...g.jsErrors.map((e) => `${w}x${h}: ${e}`));
  await g.ctx.close();
}
await app.close();
console.log(errs.length ? `ERREURS:\n${errs.join('\n')}` : '0 erreur JS', '\ncaptures :', out);

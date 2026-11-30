// v10.25.0 (partie C 1-4, 5b, 7 ; partie E Classement / Guilde) : captures des pages Améliorations, Forge, Classement,
// Guilde, Équipement (objet du sac choisi), Boutique et Donjons, partie de fin (20 compagnons) avec le sac rempli.
//   node tools/shot-1025-pages.mjs [--tag apres] [--sizes 2250x1360,1920x1080,1366x768,390x844] [--out docs/screenshots/v10.25.0/pages]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { closeAll, makeOpt, openGame, parseSizes, startApp } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const tag = opt('tag', 'apres');
const sizes = parseSizes(opt('sizes', '2250x1360,1920x1080,1366x768,390x844'));
const out = opt('out', 'docs/screenshots/v10.25.0/pages');
const TABS = (opt('tabs', 'upgrades,forge,ranking,guild,inventory,shop,dungeons')).split(',');
await mkdir(out, { recursive: true });
const app = await startApp();
for (const [w, h] of sizes) {
  const g = await openGame(app, 'endgame', w, h);
  const { page } = g;
  // Sac rempli (90 objets variés) et équipement de fin de jeu.
  await page.evaluate(async () => {
    const { generateItem } = await import('/src/core/loot.js');
    const s = window.__idle.state;
    let seed = 7; const rng = { next: () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick(a) { return a[Math.floor(this.next() * a.length)]; } };
    s.inventory = [];
    for (let i = 0; i < 90; i++) s.inventory.push(generateItem(s, rng, { level: 150 + (i % 30), minRarity: i % 3 ? 'rare' : 'epic' }));
    for (const slot of Object.keys(s.equipment)) s.equipment[slot] = generateItem(s, rng, { level: 160, slot, minRarity: 'epic' });
  });
  for (const tab of TABS) {
    await closeAll(page);
    await page.evaluate((t) => { try { __idle.ui.openTab(t); } catch { /* */ } }, tab);
    await page.waitForTimeout(1200);
    if (tab === 'inventory') {
      await page.evaluate(() => { const c = document.querySelector('#panel-body [data-action="select-item"], #panel-body .de-bag [data-id], #panel-body [data-item]'); c?.click(); });
      await page.waitForTimeout(600);
    }
    await closeAll(page);
    const info = await page.evaluate(() => ({ scrollX: document.documentElement.scrollWidth > innerWidth + 1, small: [...document.querySelectorAll('#panel-body *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).length }));
    await page.screenshot({ path: join(out, `${tab}-${tag}-${w}x${h}.jpg`), type: 'jpeg', quality: 80 });
    console.log(tab, `${w}x${h}`, JSON.stringify(info), g.jsErrors.slice(0, 2));
  }
  await g.ctx.close();
}
await app.close();

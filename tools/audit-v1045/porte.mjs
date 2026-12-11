// v10.45 (P1 n° 7) : captures de la porte du monde 7 annoncée (Carte, étape 115) et de la Renaissance rentable devant elle
// (Améliorations, étape 120). Partie neuve poussée à la main. Usage : node tools/audit-v1045/porte.mjs [390x844,1366x768]
import { start, page, closeAll, OUT } from '../audit-v1043/common.mjs';
import { mkdirSync } from 'node:fs';
const sizes = (process.argv[2] ?? '390x844,1366x768').split(',');
const dir = `${OUT}/v1045-porte`; mkdirSync(dir, { recursive: true });
const app = await start(); const errs = [];
for (const size of sizes) {
  const [w, h] = size.split('x').map(Number);
  const { p, errors } = await page(app, w, h);
  await p.waitForTimeout(3000); await closeAll(p);
  await p.evaluate(() => { const s = __idle.state; s.maxStage = 115; s.stage = 115; s.level = 65; s.records.bestStage = 115; __idle.ui.openTab('campaign'); });
  await p.waitForTimeout(1500); await closeAll(p); await p.evaluate(() => __idle.ui.openTab('campaign')); await p.waitForTimeout(1200);
  const notice = await p.evaluate(() => document.querySelector('.gate-ahead')?.textContent.trim().replace(/\s+/g, ' ') ?? null);
  await p.evaluate(() => document.querySelector('.gate-ahead')?.scrollIntoView({ block: 'center' }));
  await p.screenshot({ path: `${dir}/${size}-carte-etape115.png` });
  await p.evaluate(() => { const s = __idle.state; s.maxStage = 120; s.stage = 120; s.level = 70; __idle.ui.openTab('upgrades'); });
  await p.waitForTimeout(1500);
  const rb = await p.evaluate(() => { const c = document.querySelector('.upg-rebirth, .m-uprebirth'); c?.scrollIntoView({ block: 'center' }); return c?.textContent.trim().replace(/\s+/g, ' ') ?? null; });
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${dir}/${size}-ameliorations-etape120.png` });
  console.log(size, JSON.stringify({ notice, rb }));
  errs.push(...errors); await p.context().close();
}
console.log('erreurs', errs.length, errs.slice(0, 3));
await app.close();

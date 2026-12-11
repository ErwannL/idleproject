// v10.45 (P1 n° 5) : capture du conseil chiffré sur la Carte et dans le Sceau (partie neuve bloquée au boss 1-20, 2 défaites).
// Usage : node tools/audit-v1045/conseil.mjs [390x844,1366x768]
import { start, page, closeAll, OUT } from '../audit-v1043/common.mjs';
import { mkdirSync } from 'node:fs';
const sizes = (process.argv[2] ?? '390x844,1366x768').split(',');
const dir = `${OUT}/v1045-conseil`; mkdirSync(dir, { recursive: true });
const app = await start(); let errs = 0;
for (const size of sizes) {
  const [w, h] = size.split('x').map(Number);
  const { p, errors } = await page(app, w, h);
  await p.waitForTimeout(3000); await closeAll(p);
  const r = await p.evaluate(async () => {
    const s = __idle.state; s.maxStage = 20; s.stage = 19; s.gold = 5000; s.autoAdvance = true; s.playSeconds = Math.max(s.playSeconds, 1200);
    const { heroPower, changeStage } = await import('/src/core/combat.js'); const { recordBossLoss } = await import('/src/core/boss-tip.js');
    s.autoAdvance = false; changeStage(s, __idle.world, 19); s.bossRetry = { stage: 20, power: heroPower(s), left: 55 }; recordBossLoss(s, 20); recordBossLoss(s, 20);
    __idle.ui.openTab('campaign');
    await new Promise((res) => setTimeout(res, 1200));
    setInterval(() => { const h = __idle.world.hero; if (h) h.hp = h.maxHp ?? h.hp; }, 30); // capture : le héros ne tombe pas pendant la photo
    s.cheats ??= {}; s.ui.speed = 1; changeStage(s, __idle.world, 19); s.maxStage = 20; __idle.ui.closePanel(); __idle.ui.openTab('campaign');
    await new Promise((res) => setTimeout(res, 400));
    return { st: [s.stage, s.maxStage, JSON.stringify(s.bossTip), JSON.stringify(s.bossRetry), __idle.ui.tab], card: document.querySelector('.retry-tip')?.textContent.trim().replace(/\s+/g, ' '), seal: document.getElementById('next-action-text')?.textContent };
  });
  await p.screenshot({ path: `${dir}/${size}-conseil-carte.png` });
  console.log(size, JSON.stringify(r)); errs += errors.length; await p.context().close();
}
console.log('erreurs', errs); await app.close();

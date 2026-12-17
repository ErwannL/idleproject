// Le combat continue-t-il au même rythme quand un menu est ouvert ? Temps de jeu simulé, monstres, or, sur 40 s par phase.
import { start, page } from './common.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const [w, h] = process.argv[2].split('x').map(Number); const THR = Number(process.argv[3] ?? 1);
const save = readFileSync(process.cwd() + '/tests/fixtures/compte-7-jours.json', 'utf8');
const app = await start(); const { p, ctx } = await page(app, w, h, { save, now: true });
const cdp = await ctx.newCDPSession(p); if (THR > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THR });
await p.waitForTimeout(5000);
await p.evaluate(() => { document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"]').forEach((b) => b.click()); try { __idle.ui.closeModal(); } catch {} const s = __idle.state; s.autoAdvance = false; });
const snap = () => p.evaluate(() => { const s = __idle.state; return { t: performance.now(), ps: s.playSeconds, k: s.records.kills, g: s.gold, stage: s.stage }; });
const out = [];
for (const phase of ['ferme', 'inventory', 'ferme', 'summon', 'ferme', 'upgrades', 'ferme', 'shop']) {
  if (phase === 'ferme') await p.evaluate(() => __idle.ui.closePanel()); else await p.evaluate((t) => __idle.ui.openTab(t), phase);
  await p.waitForTimeout(1000); const a = await snap(); await p.waitForTimeout(40000); const b = await snap();
  const real = (b.t - a.t) / 1000;
  out.push({ phase, real: +real.toFixed(1), simPerReal: +((b.ps - a.ps) / real).toFixed(3), killsPerMin: Math.round((b.k - a.k) / real * 60), goldPerSec: Math.round((b.g - a.g) / real), stage: [a.stage, b.stage], panelOpen: await p.evaluate(() => __idle.ui.tab) });
  console.log(JSON.stringify(out.at(-1)));
}
writeFileSync(`${process.env.AUDIT_OUT ?? '/tmp/audit'}/data/idlemenu-${w}x${h}-x${THR}.json`, JSON.stringify(out, null, 1));
await app.close();

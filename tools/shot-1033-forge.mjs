// v10.33 (AC) E.3 : « Nouveau : Forge » attend la fin de l'Invocation (PC). Captures + comptes.
import { startApp } from './lib-1013.mjs';
import { LEARN } from '../src/ui/learn.js';
const OUT = process.env.OUT ?? '/tmp/claude-0/-home-user-idleproject/77b7c0c5-f0e1-537d-878c-becb1427f562/scratchpad/w33/AC';
const app = await startApp();
for (const [w, h] of [[1920, 1080], [1366, 768]]) {
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { localStorage.removeItem('idle-rpg.save'); });
  await page.goto(app.url + '?learn');
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  const ids = LEARN.filter((x) => x.id !== 'forge').map((x) => x.id);
  await page.evaluate((ids) => { document.querySelectorAll('.howto-card button, .tour button').forEach((b) => b.click()); document.querySelectorAll('.tour, #prologue, .prologue2, .howto-card').forEach((e) => e.remove()); __idle.ui.howtoOpen = false;
    const s = __idle.state; s.ui.hints = [...(s.ui.hints ?? []), 'howto']; s.records.bestStage = s.maxStage = 12; s.records.bossesDefeated = 3; s.ui.learned = ids; s.ui.learnSlots = []; __idle.ui.invalidate(); }, ids);
  await page.waitForFunction(() => __idle.ui.tabVisible.summon !== false, null, { timeout: 20000 });
  const st = () => page.evaluate(() => ({ panel: __idle.ui.tab, card: [...document.querySelectorAll('.learn-card b')].map((e) => e.textContent).join('|'), forgeLearned: __idle.state.ui.learned.includes('forge') }));
  await page.evaluate(() => __idle.ui.openTab('summon'));
  await page.waitForTimeout(4000);
  console.log(w, 'Invocation ouverte, Forge due :', JSON.stringify(await st()));
  await page.screenshot({ path: `${OUT}/forge-${w}x${h}-1-invocation.png` });
  await page.evaluate(() => __idle.ui.closePanel());
  await page.waitForTimeout(4000);
  console.log(w, 'Invocation fermée :', JSON.stringify(await st()));
  await page.screenshot({ path: `${OUT}/forge-${w}x${h}-2-forge.png` });
  await ctx.close();
}
await app.close();

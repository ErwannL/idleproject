// v10.33 (AC) : E.3 sur PC : Invocation ouverte + coffre de butin + notion nouvelle = un seul cadre visible. Captures + comptes.
import { startApp } from './lib-1013.mjs';
const OUT = process.env.OUT ?? '/tmp/claude-0/-home-user-idleproject/77b7c0c5-f0e1-537d-878c-becb1427f562/scratchpad/w33/AC';
const app = await startApp();
for (const [w, h] of [[1920, 1080], [1366, 768]]) {
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => { localStorage.removeItem('idle-rpg.save'); });
  await page.goto(app.url + '?learn');
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { document.querySelectorAll('.howto-card button, .tour button').forEach((b) => b.click()); document.querySelectorAll('.tour, #prologue, .prologue2, .howto-card').forEach((e) => e.remove()); __idle.ui.howtoOpen = false;
    const s = __idle.state; s.ui.hints = [...(s.ui.hints ?? []), 'howto']; s.records.bestStage = s.maxStage = 12; s.records.bossesDefeated = 3;
    s.ui.learned = ['upgrades', 'inventory', 'skills']; s.ui.learnSlots = []; for (let i = 0; i < 6; i++) __idle.addRandomItem('rare'); s.lootBag = s.inventory.splice(0, 6); __idle.ui.invalidate(); });
  await page.waitForFunction(() => __idle.ui.tabVisible.summon !== false, null, { timeout: 20000 });
  const frames = () => page.evaluate(() => ({ chest: Boolean(__idle.ui.lootBag?.open) && !document.getElementById('loot-sheet').classList.contains('hidden'), panel: Boolean(__idle.ui.tab), card: document.querySelectorAll('.learn-card').length, cardTitle: document.querySelector('.learn-card b')?.textContent, hid: JSON.stringify(Object.entries(__idle.ui.tabVisible).filter(([k,v])=>v===false).map(x=>x[0])), slots: JSON.stringify(__idle.state.ui.learnSlots), learned: JSON.stringify(__idle.state.ui.learned), modal: !document.getElementById('modal').classList.contains('hidden'), other: [...document.querySelectorAll('.res-bubble,.best-card,.cinematic,.tour,.howto-card')].map(e=>e.className).join('+'), bag: __idle.state.lootBag?.length }));
  // 1. Invocation ouverte, le coffre est demandé, une notion arrive
  await page.evaluate(() => { __idle.ui.openTab('summon'); __idle.ui.lootBag.toggle(true); });
  if (!(await page.evaluate(() => Boolean(__idle.ui.tab)))) throw new Error('Invocation non ouverte');
  await page.waitForTimeout(3500);
  const a = await frames(); console.log(w, 'Invocation ouverte + coffre demandé + notion due :', JSON.stringify(a));
  await page.screenshot({ path: `${OUT}/e3-${w}x${h}-1-invocation.png` });
  // 2. fermeture de l'Invocation : le coffre s'ouvre, la notion attend toujours
  await page.evaluate(() => __idle.ui.closePanel());
  await page.waitForTimeout(3500);
  const b = await frames(); console.log(w, 'Invocation fermée :', JSON.stringify(b));
  await page.screenshot({ path: `${OUT}/e3-${w}x${h}-2-coffre.png` });
  // 3. fermeture du coffre : la notion arrive
  await page.evaluate(() => __idle.ui.lootBag.toggle(false));
  await page.waitForTimeout(3500);
  const c = await frames(); console.log(w, 'Coffre fermé :', JSON.stringify(c), errs.join('|'));
  await page.screenshot({ path: `${OUT}/e3-${w}x${h}-3-notion.png` });
  await ctx.close();
}
await app.close();

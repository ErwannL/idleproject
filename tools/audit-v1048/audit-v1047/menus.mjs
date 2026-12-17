import { start, page, uiProbe, overlapProbe } from './common.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const sizes = process.argv[2].split(',');
const TABS = ['inventory', 'upgrades', 'skills', 'tree', 'forge', 'companions', 'camp', 'expeditions', 'campaign', 'dungeons', 'arena', 'tower', 'event', 'summon', 'shop', 'daybook', 'contracts', 'encyclopedia', 'looks', 'boss', 'ranking', 'guild', 'stats', 'options', 'hero', 'world', 'inbox'];
const save = readFileSync(process.cwd() + '/tests/fixtures/endgame.json', 'utf8');
const app = await start();
const report = {};
for (const sz of sizes) {
  const [w, h] = sz.split('x').map(Number);
  const dir = `${process.env.AUDIT_OUT ?? '/tmp/audit'}/shots/menus-${sz}`; mkdirSync(dir, { recursive: true });
  const { p, errors, ctx } = await page(app, w, h, { save, now: true });
  await p.waitForTimeout(6000);
  const close = () => p.evaluate(() => { document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"], #modal:not(.hidden) [data-action="offline-claim"]').forEach((b) => b.click()); try { __idle.ui.closeModal(); } catch {} document.querySelectorAll('.prologue2, #boot, .tour').forEach((e) => e.remove()); });
  await close(); await p.waitForTimeout(800);
  await p.screenshot({ path: `${dir}/00-combat.png` });
  const r = { combat: { ui: await p.evaluate(uiProbe), ov: await p.evaluate(overlapProbe) }, tabs: {} };
  for (const t of TABS) {
    const t0 = Date.now();
    await p.evaluate((t) => { try { __idle.ui.openTab(t, t === 'event' ? { eventDoors: true } : null); } catch (e) { window.__err = String(e); } }, t);
    await p.waitForTimeout(900); await close(); await p.waitForTimeout(300);
    const open = await p.evaluate((t) => __idle.ui.tab === t, t);
    if (!open) { r.tabs[t] = { open: false }; continue; }
    await p.screenshot({ path: `${dir}/${t}.png` });
    r.tabs[t] = { open: true, ms: Date.now() - t0, ui: await p.evaluate(uiProbe), ov: await p.evaluate(overlapProbe) };
  }
  r.mem = await p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null);
  r.errors = errors;
  report[sz] = r;
  await ctx.close();
  console.log(sz, 'done', errors.length, 'errors');
}
writeFileSync(`${process.env.AUDIT_OUT ?? '/tmp/audit'}/data/menus-${sizes.join('_')}.json`, JSON.stringify(report, null, 1));
await app.close();

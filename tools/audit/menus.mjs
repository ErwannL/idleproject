import { start, page, uiProbe, overlapProbe } from './common.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
// Usage : node tools/audit/menus.mjs 1366x768,1920x1080,390x844,360x640 [dossier de sortie]
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, process.argv[3] ?? 'docs/captures-v10.42/onglets');
const sizes = process.argv[2].split(',');
const TABS = ['inventory', 'upgrades', 'skills', 'tree', 'forge', 'companions', 'camp', 'expeditions', 'campaign', 'dungeons', 'arena', 'tower', 'event', 'summon', 'shop', 'daybook', 'contracts', 'encyclopedia', 'looks', 'boss', 'ranking', 'guild', 'stats', 'options'];
const save = readFileSync(resolve(ROOT, 'tests/fixtures/endgame.json'), 'utf8');
const app = await start();
const report = {};
for (const sz of sizes) {
  const [w, h] = sz.split('x').map(Number);
  const dir = `${OUT}/${sz}`; mkdirSync(dir, { recursive: true });
  const { p, errors, ctx } = await page(app, w, h, { save });
  await p.waitForTimeout(6000);
  const close = () => p.evaluate(() => { document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"], #modal:not(.hidden) [data-action="offline-claim"]').forEach((b) => b.click()); try { __idle.ui.closeModal(); } catch {} document.querySelectorAll('.prologue2, #boot, .tour').forEach((e) => e.remove()); });
  await close(); await p.waitForTimeout(800);
  await p.screenshot({ path: `${dir}/00-combat.png` });
  const r = { combat: { ui: await p.evaluate(uiProbe), ov: await p.evaluate(overlapProbe) }, tabs: {} };
  for (const t of TABS) {
    const t0 = Date.now();
    await p.evaluate((t) => { try { __idle.ui.openTab(t, t === 'event' ? { eventDoors: true } : null); } catch (e) { window.__err = String(e); } }, t);
    await p.waitForTimeout(900); await close(); await p.waitForTimeout(300);
    const open = await p.evaluate((t) => __idle.ui.tab === (t === 'contracts' ? 'daybook' : t), t); // « contracts » n'est plus un onglet : openTab le renvoie vers Objectifs (daybook), partie « Plus tard » (v10.16)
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
writeFileSync(`${OUT}/rapport-${sizes.join('_')}.json`, JSON.stringify(report, null, 1));
await app.close();

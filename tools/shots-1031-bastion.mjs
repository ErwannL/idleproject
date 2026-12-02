// v10.31 (O) : captures du Bastion (carte, ouvriers, compagnons libres). Usage : node tools/shots-1031-bastion.mjs <dossier> [avant|apres]
import { startApp, openGame, openTab, listModes, clickMode } from './lib-1013.mjs';
const out = process.argv[2]; const tag = process.argv[3] ?? 'apres';
const app = await startApp();
const sizes = [[1920, 1080], [1366, 768], [412, 915], [360, 780]];
for (const [w, h] of sizes) {
  const g = await openGame(app, 'endgame', w, h);
  if (process.env.MANY_FREE) await g.page.evaluate(() => { const o = __idle.ui.state.companions.owned; for (const id of ['squire', 'mercenary', 'ranger', 'pyromancer', 'lancer', 'shadow', 'rose_blade', 'elf_archer', 'high_priest', 'ninja', 'archangel', 'demon_queen', 'ice_empress', 'sylvan_guardian']) o[id] ??= { stars: 1, level: 1 }; });
  const ok = await openTab(g.page, 'camp');
  const modes = await listModes(g.page);
  console.log(w, h, ok, JSON.stringify(modes));
  const map = modes.find((m) => /map|carte|build/i.test(m.value + m.label + m.action)) ?? modes[0];
  if (map) await clickMode(g.page, map);
  await g.page.evaluate(() => { document.querySelectorAll('.bs-toast-x, .bs-kick .bs-toast-x').forEach((b) => b.click()); document.querySelectorAll('.bs-kick').forEach((e) => e.remove()); document.querySelector('.bs-village')?.scrollIntoView({ block: 'start' }); });
  await g.page.waitForTimeout(800);
  await g.page.screenshot({ path: `${out}/${tag}-${w}x${h}.png` });
  console.log('errors', g.jsErrors.slice(0, 3));
  await g.ctx.close();
}
await app.close();

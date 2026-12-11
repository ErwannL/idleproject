// v10.45 (audit v10.43, prompt 3, point 4) : captures des grands nombres sur la partie de fin (tests/fixtures/endgame.json) :
// fiche d'objet (un objet du Sac comparé à celui porté) et Améliorations, téléphone et PC.
// Usage : node tools/audit-v1045/nombres.mjs <étiquette> [390x844,1366x768] ; REPO=<dossier> pour l'« avant ».
import { start, page, closeAll, REPO, OUT } from '../audit-v1043/common.mjs';
import { readFileSync, mkdirSync } from 'node:fs';
const label = process.argv[2] ?? 'apres';
const sizes = (process.argv[3] ?? '390x844,1366x768').split(',');
const save = readFileSync(`${REPO}/tests/fixtures/endgame.json`, 'utf8');
const dir = `${OUT}/v1045-nombres`; mkdirSync(dir, { recursive: true });
const app = await start();
const errs = [];
for (const size of sizes) {
  const [w, h] = size.split('x').map(Number);
  const { p, errors } = await page(app, w, h, { save });
  await p.waitForTimeout(2500); await closeAll(p);
  // Un objet du Sac : copie de l'arme portée, statistiques ×1,5 (ce qui monte et ce qui descend se voit).
  await p.evaluate(() => { const s = __idle.state; const worn = s.equipment.armor ?? s.equipment.weapon; const it = structuredClone(worn); it.id = 'it-capture'; it.stats = Object.fromEntries(Object.entries(worn.stats).map(([k, v], i) => [k, i % 2 ? v * 0.98 : v * 4])); s.inventory.unshift(it); __idle.ui.openTab('inventory'); });
  await p.waitForTimeout(900);
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-action="select-item"]')].find((e) => e.dataset.id === 'it-capture' && e.offsetParent); b?.click(); });
  await p.waitForTimeout(900);
  await p.evaluate(() => { const r = document.querySelector('.em-ba-big, .eq-row-big, .em-ba-pct, .eq-row.chg'); r?.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${dir}/${label}-${size}-fiche-objet.png` });
  await closeAll(p); await p.evaluate(() => __idle.ui.openTab('upgrades')); await p.waitForTimeout(1200);
  await p.screenshot({ path: `${dir}/${label}-${size}-ameliorations.png` });
  errs.push(...errors.map((e) => `${size} ${e}`));
  await p.context().close();
}
console.log(JSON.stringify({ label, errors: errs }));
await app.close();

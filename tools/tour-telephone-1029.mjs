// v10.29 : tour des onglets au téléphone (à placer dans tools/). Mesure : texte coupé, texte qui sort du cadre, texte < 11 px, petite boîte qui défile, texte caché sous le bouton doré.
// Tour de tous les onglets et de leurs modes au téléphone (412x915, DPR 2,625) : captures haut + bas, mesures.
import { boot } from './lib-1029.mjs';
import { writeFile } from 'node:fs/promises';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, ''); // à placer dans tools/
const { ALL_TABS, listModes, clickMode } = await import(ROOT + '/tools/lib-1013.mjs');
const W = Number(process.env.W ?? 412), H = Number(process.env.H ?? 915);
const OUT = process.env.OUT ?? `/tmp/shots/sweep-${W}`;
const g = await boot({ w: W, h: H, save: process.env.SAVE ?? ROOT + '/tests/fixtures/endgame.json', out: OUT });
const { page } = g; await g.closeAll();
const measure = () => page.evaluate(() => {
  const body = document.querySelector('#panel-body'); if (!body) return null;
  const vis = (e) => { const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 1 && e.offsetParent !== null; };
  const res = { cut: [], out: [], covered: [], tiny: [], innerScroll: [] };
  const dock = [...body.querySelectorAll('.gold-dock')].find(vis); const db = dock?.getBoundingClientRect();
  for (const e of body.querySelectorAll('*')) {
    if (!vis(e)) continue; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    const leaf = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
    const name = (e.className?.toString() || e.tagName).split(' ')[0];
    if (leaf && e.scrollWidth > e.clientWidth + 2 && cs.overflow !== 'visible') res.cut.push(`${name} « ${e.textContent.trim().slice(0, 30)} »${cs.textOverflow === 'ellipsis' ? ' (…)' : ''}`);
    if (leaf && parseFloat(cs.fontSize) < 11 && b.top < innerHeight) res.tiny.push(`${name} ${cs.fontSize} « ${e.textContent.trim().slice(0, 20)} »`);
    if (/auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 6 && e !== body) res.innerScroll.push(`${name} ${e.clientHeight}/${e.scrollHeight}px`);
    const p = e.parentElement; if (p && leaf && vis(p)) { const pb = p.getBoundingClientRect(); const pcs = getComputedStyle(p); if ((b.right > pb.right + 3 || b.left < pb.left - 3) && pcs.overflowX !== 'visible') res.out.push(`${name} « ${e.textContent.trim().slice(0, 25)} » sort de ${p.className?.toString().split(' ')[0]}`); }
    if (db && leaf && !dock.contains(e) && b.bottom > db.top + 4 && b.top < db.bottom - 4 && b.left < db.right && b.right > db.left) res.covered.push(`« ${e.textContent.trim().slice(0, 25)} »`);
  }
  for (const k of Object.keys(res)) res[k] = [...new Set(res[k])].slice(0, 12);
  res.dock = dock ? `${dock.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)} @${Math.round(db.top)}-${Math.round(db.bottom)}` : '';
  res.scroll = `${body.scrollHeight}/${body.clientHeight}`;
  return res;
});
const report = [];
const snap = async (name) => {
  const m = await measure(); await g.shot(name);
  const sc = await page.evaluate(() => { const b = document.querySelector('#panel-body'); if (!b || b.scrollHeight <= b.clientHeight + 20) return false; b.scrollTop = b.scrollHeight / 2 - b.clientHeight / 2; return true; });
  let m2 = null; if (sc) { await page.waitForTimeout(400); m2 = await measure(); await g.shot(name + '-milieu'); await page.evaluate(() => { const b = document.querySelector('#panel-body'); b.scrollTop = 1e6; }); await page.waitForTimeout(400); await g.shot(name + '-bas'); await page.evaluate(() => { document.querySelector('#panel-body').scrollTop = 0; }); }
  report.push({ name, m, mid: m2 });
};
// écran de combat principal
await page.evaluate(() => { try { __idle.ui.closePanel?.(); } catch {} }); await page.waitForTimeout(800); await g.shot('ecran-combat');
for (const t of ALL_TABS) {
  await page.evaluate((t) => { try { __idle.ui.openTab(t, t === 'event' ? { eventDoors: true } : null); } catch {} }, t);
  await page.waitForTimeout(1300); await g.closeAll();
  const ok = await page.evaluate((t) => __idle.ui.tab === t, t); if (!ok) { report.push({ name: t, fermé: true }); continue; }
  await snap(t);
  const modes = await listModes(page);
  for (const md of modes.slice(1, 6)) { if (await clickMode(page, md)) await snap(`${t}-${md.label.replace(/[^a-zA-Zéèàç0-9]+/g, '_').slice(0, 14)}`); }
}
await writeFile(`${OUT}/report.json`, JSON.stringify(report, null, 1));
console.log('erreurs', g.errors.slice(0, 5)); await g.close();

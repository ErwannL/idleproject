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
  const p0 = (e) => e.parentElement && e.parentElement.getBoundingClientRect().width > 0;
  const vis = (e) => { const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 1 && e.offsetParent !== null; };
  const res = { cut: [], out: [], covered: [], tiny: [], innerScroll: [], offcenter: [] };
  const foot = document.querySelector('#panel-foot:not([hidden])'); const fb = foot && vis(foot) ? foot.getBoundingClientRect() : null;
  const dock = [...body.querySelectorAll('.gold-dock')].find(vis); const db = dock?.getBoundingClientRect();
  for (const e of body.querySelectorAll('*')) {
    if (!vis(e)) continue; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    const leaf = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
    const name = (e.className?.toString() || e.tagName).split(' ')[0];
    if (leaf && e.scrollWidth > e.clientWidth + 2 && cs.overflow !== 'visible') res.cut.push(`${name} « ${e.textContent.trim().slice(0, 30)} »${cs.textOverflow === 'ellipsis' ? ' (…)' : ''}`);
    if (leaf && parseFloat(cs.fontSize) < 12 && b.top < innerHeight) res.tiny.push(`${name} ${cs.fontSize} « ${e.textContent.trim().slice(0, 20)} »`);
    if (/auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 6 && e !== body) res.innerScroll.push(`${name} ${e.clientHeight}/${e.scrollHeight}px`);
    const p = e.parentElement; if (p && leaf && vis(p)) { const pb = p.getBoundingClientRect(); const pcs = getComputedStyle(p); if ((b.right > pb.right + 3 || b.left < pb.left - 3) && !/visible|auto|scroll/.test(pcs.overflowX)) res.out.push(`${name} « ${e.textContent.trim().slice(0, 25)} » sort de ${p.className?.toString().split(' ')[0]}`); }
    // v10.29 : texte caché sous la barre du bas (#panel-foot) ou sous un bouton doré : le point du texte touche autre chose
    const bb = body.getBoundingClientRect(); const cy = b.top + b.height / 2;
    if (leaf && cy > bb.top + 2 && cy < bb.bottom - 2) { // seulement le texte dans la zone visible de la liste
      const y = Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2)); const hit = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), y);
      if (hit && !e.contains(hit) && !hit.contains(e) && hit.closest('#panel-foot, .m-btn-gold, .btn-gold, .gold-dock') && !hit.closest('#panel-foot')?.contains(e)) res.covered.push(`« ${e.textContent.trim().slice(0, 25)} » sous ${(hit.className?.toString() || hit.tagName).split(' ')[0]}`);
      if (fb && b.top < fb.top - 2 && b.bottom > fb.top + 4 && bb.bottom > fb.top + 2) res.covered.push(`« ${e.textContent.trim().slice(0, 25)} » sous la barre du bas`);
    }
    // titre d'encadré décentré (> 4 px)
    if (/(^|\s)(m-title|m-title-in)(\s|$)/.test(e.className?.toString() ?? '') && p0(e)) { const pb = e.parentElement.getBoundingClientRect(); const d = Math.abs((b.left + b.right) / 2 - (pb.left + pb.right) / 2); if (d > 4) res.offcenter.push(`${name} ${Math.round(d)} px`); }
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
// v10.29 : résumé ; sortie en erreur si un écran a du texte caché, coupé, ou une erreur JS.
const bad = (k) => report.filter((r) => r.m?.[k]?.length || r.mid?.[k]?.length).map((r) => `${r.name}: ${[...(r.m?.[k] ?? []), ...(r.mid?.[k] ?? [])].slice(0, 3).join(' · ')}`);
const screens = report.filter((r) => r.m).length;
for (const k of ['covered', 'cut', 'tiny', 'offcenter', 'out']) { const b = bad(k); console.log(`${k} : ${b.length} écran(s) / ${screens}`); for (const l of b.slice(0, 40)) console.log('  ', l); }
if (bad('covered').length || bad('cut').length || g.errors.length) process.exitCode = 1;
console.log('erreurs', g.errors.slice(0, 5)); await g.close();

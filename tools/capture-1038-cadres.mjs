// v10.38.0 : captures des nouveaux cadres (écran Équipement, fiche objet, barre du bas).
//   node tools/capture-1038-cadres.mjs [--tag apres] [--out test-cadres-v10.38.0] [--sizes 390x844,347x768,1366x768] [--dom 1]
import { mkdir, writeFile } from 'node:fs/promises';
import { makeOpt, parseSizes, startApp, openGame, openTab } from './lib-1013.mjs';
const opt = makeOpt(process.argv.slice(2));
const tag = opt('tag', 'apres'), out = opt('out', 'test-cadres-v10.38.0'), dom = opt('dom', '0') === '1';
await mkdir(out, { recursive: true });
const app = await startApp();
const report = [];
for (const [w, h] of parseSizes(opt('sizes', '390x844,347x768,1366x768'))) {
  const g = await openGame(app, 'endgame', w, h);
  const p = g.page;
  await openTab(p, 'inventory');
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/${tag}-${w}x${h}-equipement.png` });
  if (dom) await writeFile(`${out}/${tag}-${w}x${h}-equipement.html`, await p.evaluate(() => (document.querySelector('#panel') || document.body).outerHTML));
  // Ouvre la fiche de l'arme équipée.
  const opened = await p.evaluate(() => {
    const el = document.querySelector('[data-action="eq-slot"]:not(.empty)');
    if (!el) return false; el.click(); return true;
  });
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${out}/${tag}-${w}x${h}-fiche.png` });
  if (dom) await writeFile(`${out}/${tag}-${w}x${h}-fiche.html`, await p.evaluate(() => [...document.querySelectorAll('.m-sheet, .sheet, #modal:not(.hidden)')].map((e) => e.outerHTML).join('\n') + '\n<!--NAV-->\n' + (document.querySelector('.m-nav, #m-nav, nav')?.outerHTML || '')));
  // Stabilité : descend tout en bas de la zone qui défile, attend 5 s, puis 5 × Améliorer.
  const stab = await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const zones = () => [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.offsetParent && e.closest('.sheet, .m-sheet, #modal, .modal'));
    const last = () => { const sc = zones(); return sc[sc.length - 1]; };
    const z = last();
    if (!z) return { zone: null };
    z.scrollTop = z.scrollHeight; await wait(100);
    const before = z.scrollTop; await wait(5000); const after5s = last()?.scrollTop;
    const btn = [...document.querySelectorAll('button')].find((b) => /^\s*Améliorer\s*$/.test(b.textContent) && b.closest('.sheet, .m-sheet, #modal, .modal') && !b.closest('[class*="tab"]'));
    const r0 = btn?.getBoundingClientRect().top;
    for (let i = 0; i < 5; i++) { btn?.click(); await wait(400); }
    const btn2 = [...document.querySelectorAll('button')].find((b) => /^\s*Améliorer\s*$/.test(b.textContent) && b.closest('.sheet, .m-sheet, #modal, .modal') && !b.closest('[class*="tab"]'));
    return { zone: z.className, before, after5s, btnTop: r0, btnTopAfter: btn2?.getBoundingClientRect().top };
  });
  await p.screenshot({ path: `${out}/${tag}-${w}x${h}-fiche-apres-ameliorer.png` });
  report.push({ size: `${w}x${h}`, opened, stab, jsErrors: g.jsErrors });
  await g.ctx.close();
}
await app.close();
await writeFile(`${out}/${tag}-rapport.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

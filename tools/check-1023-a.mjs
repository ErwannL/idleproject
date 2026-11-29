// v10.23 (A1, A2, A4) : contrôles ciblés dans le vrai jeu (partie de fin).
//   A1 : Invocation — rangée des tickets dans la carte, juste sous les gemmes (pas de pied épinglé), « Taux » présent (PC et téléphone).
//   A2 : PC, horloge au 22/12/2026 : Événement › « Entrer dans le Festival » ferme le panneau et l'écran de la fête est devant.
//   A4 : téléphone : libellé « Invocation » de la barre du bas entier.
//   node tools/check-1023-a.mjs [--out dossier]
import { mkdir } from 'node:fs/promises';
import { makeOpt, startApp, closeAll, openTab, isPhoneSize } from './lib-1013.mjs';

const opt = makeOpt(process.argv.slice(2));
const out = opt('out', '');
if (out) await mkdir(out, { recursive: true });
const app = await startApp();
let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!ok) fails += 1; };
async function open(w, h, time) {
  const phone = isPhoneSize(w);
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  if (time) await page.clock.install({ time });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.waitForTimeout(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  return { ctx, page, errors, phone };
}
try {
  for (const [w, h] of [[1920, 1080], [1366, 768], [390, 844]]) {
    const g = await open(w, h);
    await openTab(g.page, 'summon');
    const r = await g.page.evaluate(() => {
      const rows = [...document.querySelectorAll('#panel-body .m-sum-row')];
      const cur = (row) => row.querySelector('[data-currency]')?.dataset.currency;
      const docked = document.querySelector('.gold-dock .m-sum, .gold-dock [data-action="summon"]');
      const gemsI = rows.findIndex((x) => cur(x) === 'gems');
      const tickI = rows.findIndex((x) => /^ticket/.test(cur(x) ?? ''));
      const gap = gemsI >= 0 && tickI >= 0 ? rows[tickI].getBoundingClientRect().top - rows[gemsI].getBoundingClientRect().bottom : null;
      const taux = [...document.querySelectorAll('#panel-body *')].some((e) => e.children.length === 0 && /^Taux/.test(e.textContent.trim()));
      return { n: rows.length, gemsI, tickI, gap, docked: Boolean(docked), nodock: rows.every((x) => x.hasAttribute('data-nodock')), taux };
    });
    check(r.gemsI === 0 && r.tickI === 1, `${w}x${h} Invocation : gemmes puis tickets (${r.gemsI}, ${r.tickI})`);
    check(!r.docked && r.nodock && r.gap !== null && r.gap >= 0 && r.gap < 40, `${w}x${h} Invocation : tickets dans la carte, juste sous les gemmes (écart ${r.gap?.toFixed?.(0)} px)`);
    if (g.phone) check(r.taux, `${w}x${h} Invocation : « Taux » présent`);
    if (out) await g.page.screenshot({ path: `${out}/a1-invocation-${w}x${h}.png` });
    if (g.phone) {
      const lab = await g.page.evaluate(() => { const s = document.querySelector('#tabs > button[data-menu="summon"] > span'); return { sw: s.scrollWidth, cw: s.clientWidth }; });
      check(lab.sw <= lab.cw, `${w}x${h} barre du bas : « Invocation » entier (${lab.sw}/${lab.cw})`);
    }
    check(!g.errors.length, `${w}x${h} sans erreur JS ${g.errors.join(' ; ')}`);
    await g.ctx.close();
  }
  for (const [w, h] of [[1920, 1080], [1366, 768]]) {
    const g = await open(w, h, new Date(2026, 11, 22, 12).getTime());
    await openTab(g.page, 'event');
    const clicked = await g.page.evaluate(() => { const b = document.querySelector('#panel-body [data-action="fest-hub-open"][data-value=""], #panel-body .m-btn-gold[data-action="fest-hub-open"]'); if (!b) return false; b.click(); return true; });
    await g.page.waitForTimeout(1200);
    const r = await g.page.evaluate(() => {
      const panel = document.querySelector('#panel');
      const hub = document.querySelector('.fest-hub, .aurora-hub, [class*="fest-hub"]');
      const top = hub ? document.elementFromPoint(innerWidth / 2, innerHeight / 2) : null;
      return { panelHidden: !panel || panel.classList.contains('hidden'), hub: Boolean(hub), front: Boolean(hub && top && hub.contains(top)) };
    });
    check(clicked && r.panelHidden && r.hub && r.front, `${w}x${h} Festival : panneau fermé, écran de la fête devant (${JSON.stringify(r)})`);
    if (out) await g.page.screenshot({ path: `${out}/a2-festival-${w}x${h}.png` });
    await g.ctx.close();
  }
} finally { await app.close(); }
console.log(fails ? `${fails} échec(s)` : 'Tout est bon');
process.exitCode = fails ? 1 : 0;

// v10.24.3 : captures et contrôles. Onglet Événement (ouverture directe) au 30/11 (avant-première), 15/12 (Festival des
// Aurores, nouveaux dessins) et 02/01 (janvier) ; Échap ramène au jeu ; Compagnons (rangée « À découvrir »).
//   node tools/shot-10243.mjs [--sizes 1920x1080,1366x768,390x844] [--out docs/screenshots/v10.24.3]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { closeAll, makeOpt, parseSizes, startApp } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1920x1080,1366x768,390x844'));
const out = opt('out', 'docs/screenshots/v10.24.3');
const DATES = [['30-11', [2026, 10, 30, 15]], ['15-12', [2026, 11, 15, 15]], ['02-01', [2027, 0, 2, 15]]];
await mkdir(out, { recursive: true });
const app = await startApp();
let bad = 0;
for (const [key, d] of DATES) {
  for (const [w, h] of sizes) {
    const phone = w <= 600;
    const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.install({ time: new Date(...d) });
    await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
    await page.goto(app.url);
    await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
    await page.clock.runFor(6000);
    await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
    await closeAll(page);
    await page.evaluate(() => window.__idle.ui.openTab('event'));
    await page.clock.runFor(2500); // images testées puis redessin
    await page.evaluate(() => window.__idle.ui.openTab('event'));
    await page.clock.runFor(1500);
    const info = await page.evaluate(() => ({ title: document.querySelector('.fest-hub h1, .fest-hub h2, .fh-title, .m-frame h2')?.textContent?.trim().slice(0, 40) ?? '', hub: Boolean(document.querySelector('.fest-hub, .ev1023')),
      broken: [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0 && i.src).map((i) => i.src.split('/').slice(-1)[0]).slice(0, 4),
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1 }));
    await page.screenshot({ path: join(out, `evenement-${key}-${w}x${h}.jpg`), type: 'jpeg', quality: 80 });
    await page.keyboard.press('Escape');
    await page.clock.runFor(600);
    const closed = await page.evaluate(() => !document.querySelector('.fest-hub, .ev1023') && !window.__idle.ui.tab);
    const ko = !info.hub || info.overflowX || info.broken.length || !closed || errors.length;
    if (ko) bad += 1;
    console.log(`${key} ${w}x${h}`, JSON.stringify({ ...info, escFerme: closed }), errors.slice(0, 3), ko ? '← DÉFAUT' : '');
    if (key === '30-11') {
      await closeAll(page);
      await page.evaluate(() => window.__idle.ui.openTab('companions'));
      await page.clock.runFor(1000);
      const c = await page.evaluate(() => { const f = document.querySelector('.dc-frame, .m-frame'); const r = f?.getBoundingClientRect(); const L = document.querySelector('.dc-locks'); const lr = L?.getBoundingClientRect();
        return { locks: L ? L.querySelectorAll('.dc-lock').length : 0, dedans: !L || !r || (lr.right <= r.right + 1 && [...L.children].every((x) => x.getBoundingClientRect().right <= lr.right + 1)) }; });
      if (!c.dedans) bad += 1;
      console.log(`compagnons ${w}x${h}`, JSON.stringify(c), c.dedans ? '' : '← DÉFAUT');
      await page.screenshot({ path: join(out, `compagnons-${w}x${h}.jpg`), type: 'jpeg', quality: 80 });
    }
    await ctx.close();
  }
}
await app.close();
console.log(bad ? `${bad} défaut(s)` : 'aucun défaut');
process.exit(bad ? 1 : 0);

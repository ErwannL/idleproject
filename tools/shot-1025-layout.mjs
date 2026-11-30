// v10.25.0 : captures des pages (Boutique, Plus, Bastion, 1366×768) ; mesure page-ui, débordements, vignette.
//   node tools/shot-1025-layout.mjs [--sizes 2250x1360,1920x1080,1366x768,390x844] [--tabs shop,camp] [--tag apres]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { closeAll, makeOpt, parseList, parseSizes, startApp } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '2250x1360,1920x1080,1366x768,390x844'));
const tabs = parseList(opt('tabs', 'shop,encyclopedia,boss,looks,ranking,guild,stats,daybook,camp,tower,campaign,arena,expeditions,tree'));
const tag = opt('tag', 'apres');
const out = opt('out', 'docs/screenshots/v10.25.0/layout');
await mkdir(out, { recursive: true });
const app = await startApp();
for (const [w, h] of sizes) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.waitForTimeout(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  for (const t of tabs) {
    await page.evaluate((t) => { try { window.__idle.ui.openTab(t, t === 'event' ? { eventDoors: true } : null); } catch { /* */ } }, t);
    await page.waitForTimeout(1400);
    await closeAll(page);
    const info = await page.evaluate(() => {
      const app = document.getElementById('app');
      const bar = document.getElementById('tabs')?.getBoundingClientRect();
      const scrollers = [...document.querySelectorAll('#panel *')].filter((e) => { const s = getComputedStyle(e); return /(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 40 && e.offsetWidth - e.clientWidth > 0; }).map((e) => e.className.toString().slice(0, 30));
      const under = bar ? [...document.querySelectorAll('#panel-body button, #panel-body .m-row, #panel-body li')].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.bottom > bar.top + 2 && r.top < bar.top && bar.width > 300 && !e.closest('[style*="overflow"]'); }).length : 0;
      return { tab: window.__idle.ui.tab, page: app.classList.contains('page-ui'), scrollers, under };
    });
    console.log(`${w}x${h} ${t}`, JSON.stringify(info));
    await page.screenshot({ path: join(out, `${tag}-${t}-${w}x${h}.jpg`), type: 'jpeg', quality: 75 });
    if (opt('mini', '') && !phone) { // vignette : héros dans la vignette, pendant la fermeture
      await page.evaluate(() => window.__idle.ui.closePanel());
      const xs = [];
      for (let i = 0; i < 6; i += 1) { xs.push(await page.evaluate(() => Math.round(window.__idle.ui.renderer?.heroScreenX ?? -1))); await page.waitForTimeout(200); }
      console.log('   heroScreenX après fermeture', xs.join(','));
    }
    await page.evaluate(() => window.__idle.ui.closePanel?.());
    await page.waitForTimeout(300);
  }
  if (errors.length) console.log('ERREURS', errors.slice(0, 3));
  await ctx.close();
}
await app.close();

// v10.22 (3.5) : captures des 4 modes du Festival des Aurores (PC 1366×768, téléphone 390×844), horloge au 22/12/2026.
//   node tools/capture-1022-modes.mjs [--out docs/screenshots/v10.22/modes] [--sizes 1366x768,390x844]
import { mkdir } from 'node:fs/promises';
import { makeOpt, parseSizes, startApp, closeAll, isPhoneSize } from './lib-1013.mjs';

const opt = makeOpt(process.argv.slice(2));
const out = opt('out', 'docs/screenshots/v10.22/modes');
const sizes = parseSizes(opt('sizes', '1366x768,390x844'));
await mkdir(out, { recursive: true });
const app = await startApp();
const rows = [];
// Les tuiles de la page de l'événement (autre lot) ne sont peut-être pas là : on déclenche directement les actions.
const act = (page, action, value = '') => page.evaluate(([a, v]) => {
  const b = document.createElement('button'); b.dataset.action = a; if (v) b.dataset.value = v;
  document.querySelector('#app').appendChild(b); b.click(); b.remove();
}, [action, value]);
try {
  for (const [w, h] of sizes) {
    const phone = isPhoneSize(w);
    const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date(2026, 11, 22, 12).getTime() });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
    await page.goto(app.url);
    await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
    await page.waitForTimeout(6000);
    await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' }); // comme openGame (lib-1013)
    await closeAll(page);
    const steps = {
      rift: [['aurora-rift'], ['aurora-rift', 'start'], ['aurora-rift', 'fight']],
      fishing: [['aurora-fishing'], ['aurora-fishing', 'cast']],
      story: [['aurora-story'], ['aurora-story', 'fight']],
      missions: [['aurora-missions']],
    };
    for (const [mode, list] of Object.entries(steps)) {
      for (const [a, v] of list) { await act(page, a, v); await page.waitForTimeout(300); }
      await page.evaluate(() => { try { __idle.ui.closeModal(); } catch { /* rien */ } });
      await page.waitForTimeout(2500); // les petits messages s'effacent
      const m = await page.evaluate(() => {
        const el = document.querySelector('.aurora-mode');
        const over = [...el.querySelectorAll('*')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1); }).length;
        return { pageScroll: document.documentElement.scrollHeight > innerHeight + 1, cardsScroll: [...el.querySelectorAll('.au-card')].map((c) => c.scrollHeight > c.clientHeight + 2).join(','), bodyScroll: el.querySelector('.au-body').scrollHeight > el.querySelector('.au-body').clientHeight + 2, over };
      });
      rows.push({ size: `${w}x${h}`, mode, ...m });
      await page.screenshot({ path: `${out}/${phone ? 'tel' : 'pc'}-${w}x${h}-${mode}.jpg`, type: 'jpeg', quality: 80 });
      await act(page, `aurora-${mode}`, 'close');
    }
    if (errors.length) console.log('Erreurs JS', errors);
    await ctx.close();
  }
} finally { await app.close(); }
console.table(rows);

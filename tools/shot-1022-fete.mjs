// v10.22 : captures et contrôle du Festival des Aurores (page de l'événement, Carte des Terres boréales, boutique, passe,
// calendrier) aux dates 14/12 et 21/12 (horloge Playwright), PC 1366×768 et 1920×1080, téléphone 390×844.
// Contrôles : aucune erreur JS, rien ne dépasse en largeur ; sur PC, la page d'accueil, la Carte et la boutique ne défilent pas.
//   node tools/shot-1022-fete.mjs [--sizes 1366x768,1920x1080,390x844] [--out docs/screenshots/v10.22/fete] [--screens home,map,shop,pass,calendar]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { closeAll, makeOpt, parseList, parseSizes, startApp } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1366x768,1920x1080,390x844'));
const out = opt('out', 'docs/screenshots/v10.22/fete');
const screens = parseList(opt('screens', 'home,map,shop,pass,calendar'));
const shots = new Set(parseList(opt('shots', 'home,map,shop')));
const DATES = [{ key: '14-12', d: [2026, 11, 14, 15], cleared: 14, coins: 860, earned: 430 }, { key: '21-12', d: [2026, 11, 21, 15], cleared: 24, coins: 1240, earned: 1180 }];
await mkdir(out, { recursive: true });
const app = await startApp();
let bad = 0;
for (const date of DATES) {
  for (const [w, h] of sizes) {
    const phone = w <= 600;
    const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.install({ time: new Date(...date.d) });
    await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
    await page.goto(app.url);
    await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
    await page.clock.runFor(6000);
    await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
    await closeAll(page);
    await page.evaluate(async (d) => {
      const m = await import('./src/core/fest.js');
      const rec = m.festRecord(window.__idle.state);
      Object.assign(rec, { cleared: d.cleared, coins: d.coins });
      rec.fest.earned = d.earned;
      rec.fest.summons = 30;
    }, date);
    for (const sc of screens) {
      await page.evaluate((t) => { const ui = window.__idle.ui; ui.closeModal?.(); ui.onClick ? null : null; return import('./src/ui/fest-hub.js').then((m) => (ui.festHub ? m.festHubTab(ui, t) : m.openFestHub(ui, t))); }, sc);
      await page.clock.runFor(1200);
      await closeAll(page);
      const info = await page.evaluate(() => {
        const hub = document.querySelector('.fest-hub');
        const main = hub?.querySelector('.fh-main');
        const r = hub?.getBoundingClientRect();
        const bad0 = [...(hub?.querySelectorAll('button, b, small, .au-item, .au-tile, .au-region') ?? [])].filter((e) => { if (e.closest('.au-calgrid')) return false; const b = e.getBoundingClientRect(); return b.width && (b.right > r.right + 1 || b.left < r.left - 1); }).map((e) => e.className || e.textContent.slice(0, 20)).slice(0, 3);
        const outside = [...(hub?.querySelectorAll('button, b, small, .au-item, .au-tile, .au-region') ?? [])].filter((e) => { if (e.closest('.au-calgrid')) return false; const b = e.getBoundingClientRect(); return b.width && (b.right > r.right + 1 || b.left < r.left - 1); }).length;
        return { open: Boolean(hub), cls: hub?.className ?? '', scrollY: main ? main.scrollHeight - main.clientHeight : -1, overflowX: document.documentElement.scrollWidth > window.innerWidth + 1, outside, bad0 };
      });
      const pcNoScroll = !phone && ['home', 'map', 'shop'].includes(sc);
      const ko = !info.open || info.overflowX || info.outside || (pcNoScroll && info.scrollY > 1) || errors.length;
      if (ko) bad += 1;
      console.log(`${date.key} ${w}x${h} ${sc}`, JSON.stringify(info), errors.length ? errors.slice(0, 3) : '', ko ? '← DÉFAUT' : '');
      if (shots.has(sc)) await page.screenshot({ path: join(out, `${sc}-${date.key}-${w}x${h}.jpg`), type: 'jpeg', quality: 80 });
    }
    await ctx.close();
  }
}
await app.close();
console.log(bad ? `${bad} défaut(s)` : '0 défaut');
process.exit(bad ? 1 : 0);

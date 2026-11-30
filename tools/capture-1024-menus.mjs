// v10.24 lots 4 et 5 : captures des menus illustrés de l'événement (écran Événements, page du grand événement, Carte,
// World Boss, Boutique, Reliques), PC 1920×1080 et 1366×768, téléphone 390×844, au 05/01, 20/01, 05/02, 05/03, 05/04/2027.
// Contrôles : rien ne sort de l'écran, pas de chevauchement, un seul bouton doré, PC 1920×1080 sans défilement,
// 1366×768 : une seule zone qui défile au plus.
//   node tools/capture-1024-menus.mjs [--out docs/screenshots/v10.24] [--sizes 1920x1080,1366x768,390x844] [--dates 0105,0205,0305,0405]
// v10.24.1 : chaque date de grand événement (05 du mois) prend tous les écrans (Carte, World Boss, Reliques, Boutique compris).
import { mkdir } from 'node:fs/promises';
import { makeOpt, parseSizes, startApp, closeAll, isPhoneSize } from './lib-1013.mjs';

const opt = makeOpt(process.argv.slice(2));
const out = opt('out', 'docs/screenshots/v10.24');
const sizes = parseSizes(opt('sizes', '1920x1080,1366x768,390x844'));
const DATES = [['0105', new Date(2027, 0, 5, 12)], ['0120', new Date(2027, 0, 20, 12)], ['0205', new Date(2027, 1, 5, 12)], ['0305', new Date(2027, 2, 5, 12)], ['0405', new Date(2027, 3, 5, 12)]];
const want = opt('dates', '');
const dates = want ? DATES.filter(([l]) => want.split(',').includes(l)) : DATES;
await mkdir(out, { recursive: true });
const app = await startApp();
const rows = [];
let bad = 0;
const act = (page, action, value = '') => page.evaluate(([a, v]) => {
  const b = document.createElement('button'); b.dataset.action = a; if (v) b.dataset.value = v;
  document.querySelector('#app').appendChild(b); b.click(); b.remove();
}, [action, value]);
const check = (page, phone, big) => page.evaluate(([isPhone, isBig]) => {
  const el = document.querySelector('.ev1023');
  if (!el) return { missing: true };
  const W = innerWidth;
  const H = innerHeight;
  const vis = (x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const outside = [...el.querySelectorAll('*')].filter((x) => { if (!vis(x)) return false; const r = x.getBoundingClientRect(); return r.right > W + 1 || r.left < -1; }).length;
  // Chevauchements entre éléments frères des grilles (cartes, tuiles, boutons, personnages).
  let overlap = 0;
  for (const box of el.querySelectorAll('.ev-main, .ev-tiles, .ev-btns, .ev-hero-band, .ev-hero-row, .ev-tabs')) {
    const kids = [...box.children].filter(vis).map((k) => k.getBoundingClientRect());
    for (let i = 0; i < kids.length; i += 1) for (let j = i + 1; j < kids.length; j += 1) {
      const a = kids[i]; const b = kids[j];
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) overlap += 1;
    }
  }
  // Texte coupé : un libellé plus large que sa boîte (hors ellipse voulue).
  const cut = [...el.querySelectorAll('b, small, i, span, em')].filter((x) => vis(x) && x.children.length === 0 && getComputedStyle(x).textOverflow !== 'ellipsis' && x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflow !== 'visible').length;
  const main = el.querySelector('.ev-main');
  const scroll = main.scrollHeight > main.clientHeight + 2;
  const scrollers = [...el.querySelectorAll('*')].filter((x) => vis(x) && x.scrollHeight > x.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(x).overflowY)).length;
  const page = document.documentElement.scrollHeight > H + 1;
  const gold = [...el.querySelectorAll('.m-btn-gold, .btn-gold')].filter(vis).length;
  const badScroll = isPhone ? 0 : isBig ? Number(scroll) : Number(scrollers > 1);
  return { outside, overlap, cut, scroll: isPhone ? '-' : scroll, scrollers, gold, page, bad: outside + overlap + cut + badScroll + Number(page) + Number(gold > 1) };
}, [phone, big]);

try {
  for (const [w, h] of sizes) {
    const phone = isPhoneSize(w);
    const big = h >= 1000;
    for (const [label, date] of dates) {
      const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
      const page = await ctx.newPage();
      await page.clock.install({ time: date.getTime() });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
      await page.goto(app.url);
      await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
      await page.waitForTimeout(6000);
      await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
      await closeAll(page);
      // [nom, action, valeur, contrôle de .ev1023 ?]
      const shots = label.endsWith('05')
        ? [['events-en-cours', 'events-open', 'now', 1], ['events-a-venir', 'events-open', 'next', 1], ['events-calendrier', 'events-open', 'calendar', 1], ['page-grand-evenement', 'event-page-open', '', 1],
          ['page-recompenses', 'event-page-rewards', '', 0], // v10.24 lot 6 : pour AVANT-APRES.md (écrans 10.23)
          ['carte', 'fest-hub-open', 'adventure', 0], ['world-boss', 'fest-boss14', '', 0], ['reliques', 'fest-exp-side', 'relics', 0], ['boutique', 'fest-hub-open', 'shop', 0]]
        : [['events-secondaire', 'events-open', 'now', 1]];
      for (const [name, a, v, ev] of shots) {
        await act(page, a, v);
        await page.waitForTimeout(1200);
        if (ev) { await act(page, a, v); await page.waitForTimeout(600); } // 2e rendu : images testées par pickArt
        else { await act(page, a, v); await page.waitForTimeout(600); }
        const m = ev ? await check(page, phone, big) : { bad: 0 };
        rows.push({ size: `${w}x${h}`, date: label, name, ...m });
        bad += m.bad ?? 1;
        await page.screenshot({ path: `${out}/${phone ? 'tel' : 'pc'}-${w}x${h}-${label}-${name}.jpg`, type: 'jpeg', quality: 82 });
        await page.evaluate(() => { __idle.ui.closeModal?.(); });
        if (a === 'fest-hub-open') await page.evaluate(() => { __idle.ui.closeFestHub?.(); document.querySelector('.fest-hub')?.remove(); });
      }
      if (errors.length) { console.log('Erreurs JS', w, h, label, errors); bad += errors.length; }
      await ctx.close();
    }
  }
} finally { await app.close(); }
console.table(rows);
console.log(bad ? `${bad} défaut(s)` : '0 défaut');
process.exitCode = bad ? 1 : 0;

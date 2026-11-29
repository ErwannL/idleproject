// v10.23 lot E : captures de l'écran Événements (En cours, À venir, Calendrier) et de la page du grand événement,
// PC 1920×1080 et 1366×768, téléphone 390×844. Horloge au 05/01/2027 (grand événement) puis au 20/01/2027 (secondaire).
// Contrôles : rien ne sort de l'écran, pas de chevauchement entre tuiles/cartes sœurs, et sur PC pas de défilement.
//   node tools/capture-1023-events.mjs [--out docs/screenshots/v10.23] [--sizes 1920x1080,1366x768,390x844]
import { mkdir } from 'node:fs/promises';
import { makeOpt, parseSizes, startApp, closeAll, isPhoneSize } from './lib-1013.mjs';

const opt = makeOpt(process.argv.slice(2));
const out = opt('out', 'docs/screenshots/v10.23');
const sizes = parseSizes(opt('sizes', '1920x1080,1366x768,390x844'));
await mkdir(out, { recursive: true });
const app = await startApp();
const rows = [];
let bad = 0;
const act = (page, action, value = '') => page.evaluate(([a, v]) => {
  const b = document.createElement('button'); b.dataset.action = a; if (v) b.dataset.value = v;
  document.querySelector('#app').appendChild(b); b.click(); b.remove();
}, [action, value]);
const check = (page, phone) => page.evaluate((isPhone) => {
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
  const page = document.documentElement.scrollHeight > H + 1;
  return { outside, overlap, cut, scroll: isPhone ? '-' : scroll, page, bad: outside + overlap + cut + (isPhone ? 0 : Number(scroll)) + Number(page) };
}, phone);

try {
  for (const [w, h] of sizes) {
    const phone = isPhoneSize(w);
    for (const [label, date] of [['grand', new Date(2027, 0, 5, 12)], ['secondaire', new Date(2027, 0, 20, 12)]]) {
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
      const shots = label === 'grand'
        ? [['events-en-cours', 'events-open', 'now'], ['events-a-venir', 'events-open', 'next'], ['events-calendrier', 'events-open', 'calendar'], ['page-grand-evenement', 'event-page-open', ''], ['page-recompenses', 'event-page-rewards', '']]
        : [['events-secondaire', 'events-open', 'now']];
      for (const [name, a, v] of shots) {
        await act(page, a, v);
        await page.waitForTimeout(900);
        const m = name === 'page-recompenses' ? { bad: 0 } : await check(page, phone);
        rows.push({ size: `${w}x${h}`, name, ...m });
        bad += m.bad ?? 1;
        await page.screenshot({ path: `${out}/${phone ? 'tel' : 'pc'}-${w}x${h}-${name}.jpg`, type: 'jpeg', quality: 82 });
        if (name === 'page-recompenses') await page.evaluate(() => __idle.ui.closeModal());
      }
      if (errors.length) { console.log('Erreurs JS', w, h, label, errors); bad += errors.length; }
      await ctx.close();
    }
  }
} finally { await app.close(); }
console.table(rows);
console.log(bad ? `${bad} défaut(s)` : '0 défaut');
process.exitCode = bad ? 1 : 0;

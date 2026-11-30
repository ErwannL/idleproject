// v10.26.0 (F4, F6, G) : bannière de l'événement sans héros dessinés + vrais portraits, liste des événements,
// Invocation (bannière Hivria), Expédition (force demandée / force actuelle).
//   node tools/shot-1026-event.mjs [--sizes 1920x1080,1366x768,390x844] [--out docs/screenshots/v10.26.0] [--tag apres]
// Date : 30/11/2026 (vraie date : l'avant-première « La Nuit du Grand Gel » est ouverte). Expédition : état vert (partie de
// fin de jeu) puis état rouge (dernières étapes, gardien plus fort que le héros : « expedition-rouge »).
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { closeAll, makeOpt, parseSizes, startApp } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1920x1080,1366x768,390x844'));
const out = opt('out', 'docs/screenshots/v10.26.0');
const tag = opt('tag', 'apres');
await mkdir(out, { recursive: true });
const app = await startApp();
let bad = 0;
async function open(w, h, d, fresh = false) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date(...d) });
  if (!fresh) await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.clock.runFor(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  return { ctx, page, errors };
}
const shot = async (page, name, w, h) => { await page.screenshot({ path: join(out, `${name}-${tag}-${w}x${h}.jpg`), type: 'jpeg', quality: 82 }); };
const click = (page, sel) => page.evaluate((s) => { const el = document.querySelector(s); if (el) el.click(); return Boolean(el); }, sel);
for (const [w, h] of sizes) {
  // 1) 30/11 : liste des événements + Invocation
  let { ctx, page, errors } = await open(w, h, [2026, 10, 30, 15]);
  await page.evaluate(() => window.__idle.ui.openTab('event'));
  await page.clock.runFor(2500);
  await shot(page, 'evenements-30-11', w, h);
  await closeAll(page); await page.keyboard.press('Escape'); await page.clock.runFor(500);
  await page.evaluate(() => window.__idle.ui.openTab('summon'));
  await page.clock.runFor(1500);
  await click(page, '[data-value="hivria"], [data-banner="hivria"]');
  await page.clock.runFor(800);
  await shot(page, 'invocation', w, h);
  if (errors.length) { bad += 1; console.log(w, h, errors.slice(0, 3)); }
  await ctx.close();
  // 2) 30/11/2026 : page de l'événement, liste, Expédition
  ({ ctx, page, errors } = await open(w, h, [2026, 10, 30, 15]));
  await page.evaluate(() => window.__idle.ui.openTab('event'));
  await page.clock.runFor(2500);
  await page.evaluate(() => window.__idle.ui.openTab('event'));
  await page.clock.runFor(1500);
  await shot(page, 'evenement-page', w, h);
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'events-open'; b.dataset.value = 'now'; document.querySelector('#app').appendChild(b); b.click(); b.remove(); });
  await page.clock.runFor(800);
  await shot(page, 'evenements-liste', w, h);
  await closeAll(page); await page.keyboard.press('Escape'); await page.clock.runFor(500);
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'fest-hub-open'; b.dataset.value = 'adventure'; document.querySelector('#app').appendChild(b); b.click(); b.remove(); });
  await page.clock.runFor(1500);
  await page.evaluate(() => document.querySelector('.fh-fight')?.scrollIntoView({ block: 'center' }));
  await page.clock.runFor(300);
  const info = await page.evaluate(() => ({ power: document.querySelector('.fh-power')?.textContent?.replace(/\s+/g, ' ').trim() ?? '', overflowX: document.documentElement.scrollWidth > window.innerWidth + 1 }));
  console.log(`${w}x${h} expédition`, JSON.stringify(info));
  await shot(page, 'expedition', w, h);
  // État rouge : partie neuve (héros de départ, autre navigateur), étape 29 de l'Expédition : le gardien est plus fort.
  await ctx.close();
  ({ ctx, page, errors } = await open(w, h, [2026, 10, 30, 15], true));
  await page.evaluate(async () => {
    const m = await import('./src/core/fest.js');
    const rec = m.festRecord(window.__idle.state);
    if (rec) rec.cleared = 28;
    const b = document.createElement('button'); b.dataset.action = 'fest-hub-open'; b.dataset.value = 'adventure'; document.querySelector('#app').appendChild(b); b.click(); b.remove();
  });
  await page.clock.runFor(1500);
  await page.evaluate(() => document.querySelector('.fh-fight')?.scrollIntoView({ block: 'center' }));
  await page.clock.runFor(300);
  const red = await page.evaluate(() => document.querySelector('.fh-fight')?.textContent?.replace(/\s+/g, ' ').trim() ?? '');
  console.log(`${w}x${h} expédition rouge`, JSON.stringify(red));
  if (!/manque/i.test(red)) { bad += 1; console.log('  ← état rouge absent'); }
  await shot(page, 'expedition-rouge', w, h);
  if (errors.length || info.overflowX) { bad += 1; console.log(w, h, errors.slice(0, 3)); }
  await ctx.close();
}
await app.close();
console.log(bad ? `${bad} défaut(s)` : 'aucun défaut');
process.exit(bad ? 1 : 0);

// v10.27.0 (partie E) : bannière du Grand Gel ≠ tuile World Boss. Page de l'événement, liste des événements, en-tête du
// hub Expédition. --tag avant sert les anciennes images (copies passées par --old) à la place des nouvelles.
//   node tools/shot-1027-art.mjs [--sizes 1920x1080,2560x1440,390x844] [--out docs/screenshots/v10.27.0/art] [--tag apres] [--old <dossier>]
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { closeAll, makeOpt, parseSizes, startApp } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1920x1080,2560x1440,390x844'));
const out = opt('out', 'docs/screenshots/v10.27.0/art');
const tag = opt('tag', 'apres');
const old = opt('old', '');
await mkdir(out, { recursive: true });
const app = await startApp();
let bad = 0;
for (const [w, h] of sizes) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  if (old) {
    for (const f of ['key.png', 'banner.png', 'tile_boss.png']) {
      const body = await readFile(join(old, `old_${f}`));
      await page.route(`**/art1024/2027-01/${f}*`, (r) => r.fulfill({ body, contentType: 'image/png' }));
    }
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date(2026, 11, 1, 15) });
  await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.clock.runFor(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  const shot = (name) => page.screenshot({ path: join(out, `${name}-${tag}-${w}x${h}.jpg`), type: 'jpeg', quality: 88 });
  const act = (a, v) => page.evaluate(([a, v]) => { const b = document.createElement('button'); b.dataset.action = a; b.dataset.value = v; document.querySelector('#app').appendChild(b); b.click(); b.remove(); }, [a, v]);
  await page.evaluate(() => window.__idle.ui.openTab('event'));
  await page.clock.runFor(2500);
  await page.evaluate(() => window.__idle.ui.openTab('event'));
  await page.clock.runFor(1500);
  await shot('evenement-page');
  const imgs = await page.evaluate(() => [...document.querySelectorAll('img, [style*="background"]')].map((e) => e.src || e.getAttribute('style')).filter((s) => /2027-01\/(key|banner|tile_boss)/.test(s || '')).length);
  await act('events-open', 'now');
  await page.clock.runFor(800);
  await shot('evenements-liste');
  await closeAll(page); await page.keyboard.press('Escape'); await page.clock.runFor(500);
  await act('fest-hub-open', 'adventure');
  await page.clock.runFor(1500);
  await shot('expedition-hub');
  const ox = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  console.log(`${w}x${h} images grand gel trouvées: ${imgs}, débordement X: ${ox}`);
  if (errors.length) { bad += 1; console.log(w, h, errors.slice(0, 3)); }
  await ctx.close();
}
await app.close();
process.exit(bad ? 1 : 0);

// v10.24.4 : captures et contrôles. Page de l'événement (30/11, avant-première) et ses 6 tuiles, combats de Brèche et de
// Survie (ui/fight-show.js), mesure de fluidité écran ouvert / fermé, invocation (bannière Hivria).
//   node tools/shot-10244.mjs [--sizes 412x915,390x844,1920x1080,1366x768] [--out docs/screenshots/v10.24.4]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { closeAll, makeOpt, parseSizes, startApp } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '412x915,390x844,1920x1080,1366x768'));
const out = opt('out', 'docs/screenshots/v10.24.4');
await mkdir(out, { recursive: true });
const app = await startApp();
const report = [];
const TILES = ['adventure', 'boss', 'survival', 'challenges', 'missions', 'shop'];

async function boot(w, h, date) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 160)}`); });
  await page.clock.install({ time: date });
  await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.waitForTimeout(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  return { ctx, page, errors };
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const shot = async (page, name, tag) => { const p = join(out, `${name}-${tag}.jpg`); await page.screenshot({ path: p, type: 'jpeg', quality: 82 }); return p; };
async function click(page, sel) {
  const loc = page.locator(sel).filter({ visible: true }).first();
  if (!(await loc.count())) return false;
  try { await loc.click({ timeout: 3000 }); } catch { await loc.click({ force: true, timeout: 2000 }).catch(() => null); }
  return true;
}
async function openEventPage(page) {
  await page.evaluate(() => window.__idle.ui.openTab('event'));
  await page.waitForTimeout(1800);
  await closeAll(page);
  if (!(await page.locator('.ev-tiles').count())) await click(page, '[data-action="event-page-open"]');
  await page.waitForTimeout(800);
}
const canvasSig = (page) => page.evaluate(() => {
  const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  if (!c) return null;
  const t = document.createElement('canvas'); t.width = 64; t.height = 64;
  const g = t.getContext('2d'); g.drawImage(c, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data; let s = 0; for (let i = 0; i < d.length; i += 1) s = (s * 31 + d[i]) >>> 0; return s;
});
async function perf(page) {
  return page.evaluate(() => new Promise((res) => {
    let lt = 0, ltMs = 0, mut = 0;
    const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) { lt += 1; ltMs += e.duration; } });
    try { po.observe({ type: 'longtask', buffered: false }); } catch { /* rien */ }
    const mo = new MutationObserver((r) => { mut += r.length; });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { po.disconnect(); mo.disconnect(); res({ longTasks: lt, longTaskMs: Math.round(ltMs), mutations: mut }); }, 5000);
  }));
}
async function fightShots(page, tag, name, startSel, fightSel) {
  const r = {};
  if (startSel) { await click(page, startSel); await page.waitForTimeout(900); }
  // une bénédiction proposée ? on la prend
  if (await click(page, '[data-action="rift-pick"]')) await page.waitForTimeout(800);
  r.clicked = await click(page, fightSel);
  await page.waitForTimeout(700);
  r.overlay = await page.locator('.fs-overlay').count() > 0;
  r.mid = await shot(page, `${name}-mi`, tag);
  await page.waitForTimeout(2600);
  r.result = await page.evaluate(() => document.querySelector('.fs-result')?.textContent?.trim() ?? null);
  r.end = await shot(page, `${name}-fin`, tag);
  await page.waitForTimeout(2500);
  r.after = await shot(page, `${name}-apres`, tag);
  await closeAll(page);
  return r;
}

for (const [w, h] of sizes) {
  const tag = `${w}x${h}`;
  const R = { size: tag, shots: [] };
  const { ctx, page, errors } = await boot(w, h, new Date(2026, 10, 30, 15));
  // 1) page de l'événement + 6 tuiles (vrais clics)
  await openEventPage(page);
  R.shots.push(await shot(page, 'evenement', tag));
  R.overflowEvent = await overflow(page);
  R.smallText = await page.evaluate(() => [...document.querySelectorAll('.ev1023 *, .fest-hub *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 11)
    .slice(0, 6).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}:${getComputedStyle(e).fontSize}:${e.textContent.trim().slice(0, 20)}`));
  R.smallTaps = await page.evaluate(() => [...document.querySelectorAll('.ev1023 button, .ev1023 [data-action]')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.height < 40 || r.width < 40); })
    .slice(0, 8).map((b) => `${b.className}:${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`));
  R.goldButtons = await page.evaluate(() => [...document.querySelectorAll('.m-btn-gold, .btn-gold')].filter((b) => b.getClientRects().length).length);
  // 2) perf écran ouvert, puis fermé
  R.perfOpen = await perf(page);
  const s0 = await canvasSig(page); await page.waitForTimeout(500); R.canvasChangesOpen = s0 !== (await canvasSig(page));
  for (const t of TILES) {
    await openEventPage(page);
    const ok = await click(page, `.ev-tile.t-${t}`);
    await page.waitForTimeout(1300);
    R.shots.push(await shot(page, `tuile-${t}`, tag));
    if (!ok) R[`tile_${t}`] = 'absente';
    if (await overflow(page)) R[`overflow_${t}`] = true;
    await closeAll(page);
    await page.evaluate(() => { try { window.__idle.ui.closeModal(); } catch { /* rien */ } });
    await click(page, '.fh-close, .ev-close');
    await page.waitForTimeout(400);
  }
  // fermeture complète
  for (let i = 0; i < 3; i += 1) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  await page.evaluate(() => { const u = window.__idle.ui; try { u.closeModal(); } catch { /* rien */ } document.querySelector('[data-action="fest-hub-close"]')?.click(); document.querySelector('[data-action="events-close"]')?.click(); });
  await page.waitForTimeout(800);
  R.perfClosed = await perf(page);
  const s1 = await canvasSig(page); await page.waitForTimeout(500); R.canvasChangesClosed = s1 !== (await canvasSig(page));
  R.shots.push(await shot(page, 'jeu-ferme', tag));
  // 3) Survie : onglet via la tuile, départ si besoin, combat
  await openEventPage(page);
  await click(page, '.ev-tile.t-survival');
  await page.waitForTimeout(1200);
  R.survival = await fightShots(page, tag, 'survie', (await page.locator('[data-action="fest-survival"][data-value="fight"]').count()) ? null : '.sv-unit', '[data-action="fest-survival"][data-value="fight"]');
  await page.evaluate(() => { document.querySelector('[data-action="fest-hub-close"]')?.click(); document.querySelector('[data-action="events-close"]')?.click(); });
  // 4) invocation (bannière Hivria)
  await page.evaluate(() => { const u = window.__idle.ui; u.view.summonPool = 'limited'; u.openTab('summon'); });
  await page.waitForTimeout(1500); await closeAll(page);
  R.shots.push(await shot(page, 'invocation-hivria', tag));
  R.overflowSummon = await overflow(page);
  R.errors = errors.slice();
  await ctx.close();
  // 5) Brèche : 30/11 d'abord, sinon Festival (15/12)
  for (const [k, d] of [['30-11', new Date(2026, 10, 30, 15)], ['15-12', new Date(2026, 11, 15, 15)]]) {
    const b = await boot(w, h, d);
    await b.page.evaluate(() => { try { window.__idle.ui.openTab('event'); } catch { /* rien */ } });
    await b.page.waitForTimeout(1200); await closeAll(b.page);
    await b.page.evaluate(() => { if (!window.__idle.ui.festHub) (document.querySelector('[data-action="fest-hub-open"]') ?? document.querySelector('.ev-tile.t-adventure'))?.click(); });
    await b.page.waitForTimeout(800);
    const hasTab = await click(b.page, '[data-action="fest-hub-tab"][data-value="rift"]');
    await b.page.waitForTimeout(800);
    if (!hasTab && !(await b.page.locator('[data-action="rift-start"], [data-action="rift-fight"]').count())) { await b.ctx.close(); continue; }
    const start = (await b.page.locator('[data-action="rift-fight"]').count()) ? null : '[data-action="rift-start"]';
    R.rift = { date: k, ...(await fightShots(b.page, tag, `breche-${k}`, start, '[data-action="rift-fight"]')) };
    R.errors.push(...b.errors);
    await b.ctx.close();
    if (R.rift.overlay) break;
  }
  report.push(R);
  console.log(JSON.stringify(R, null, 1));
}
await app.close();

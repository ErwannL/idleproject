// v10.31 (H) : Narvalorn en jeu (World Boss ouvert sur la vraie scène) : taille à l'écran, repères et captures PC / téléphone.
// Usage : node tools/shot-1031-narv.mjs --out <dossier> [--sizes 1920x1080,412x915] ; PHONE_DPR=2.625 pour le téléphone.
// Écrit aussi <out>/metrics.json (k, x, y de la scène, pointe de la corne et tête à l'écran).
import { join } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { startApp, closeAll, makeOpt, parseSizes } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1920x1080,412x915'));
const out = opt('out', '/tmp/shot-narv');
const attack = opt('attack', 'narv_horn');
const times = opt('times', '0.8,1.0,1.15,1.3').split(',').map(Number);
await mkdir(out, { recursive: true });
const app = await startApp();
const metrics = {};
for (const [w, h] of sizes) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? Number(process.env.PHONE_DPR ?? 2.625) : 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.clock.install({ time: new Date(2026, 11, 1, 15) });
  await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.clock.runFor(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  await page.evaluate(async () => {
    const m = await import('./src/ui/world-boss.js');
    m.openWorldBoss(window.__idle.state, { start: () => ({ event: 'shot', day: 'shot', attempt: 1, seed: 7, maxHp: 1e300, bossId: 'frost_colossus' }), finish: () => null, left: () => 0, closed: () => {} });
  });
  await page.clock.runFor(2500);
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await page.clock.runFor(100);
  const read = () => page.evaluate(() => {
    const s = window.__wbScene, d = s.drawn, a = s.art, cv = s.canvas.getBoundingClientRect();
    const sc = cv.width / s.r.width;
    const px = (p) => { const [x, y] = s.at(p[0], p[1]); return [Math.round((cv.left + x * sc) * 10) / 10, Math.round((cv.top + y * sc) * 10) / 10]; };
    const bn = [...document.querySelectorAll('header, .wb-top, .wb-head, [class*="wb"][class*="top"], [class*="wb"][class*="head"]')].map((e) => { const r = e.getBoundingClientRect(); return { c: e.className, top: Math.round(r.top), bottom: Math.round(r.bottom) }; }).filter((r) => r.bottom > 0);
    return { frame: a.frame, k: Math.round(d.k * 1e4) / 1e4, screenK: Math.round(d.k * sc * 1e4) / 1e4, hornTip: px(a.marks.horn), head: px(a.head), crest: a.crest ? px(a.crest) : null, canvasTop: Math.round(cv.top), banners: bn, scene: [s.r.width, s.r.height] };
  });
  await page.evaluate(() => { const s = window.__wbScene; s.anim = null; s.attacks = []; for (let i = 0; i < 40; i++) s.frame(1 / 60); });
  metrics[`${w}x${h}`] = { idle: await read() };
  await page.screenshot({ path: join(out, `narv-idle-${w}x${h}.png`) });
  await page.evaluate((id) => { const s = window.__wbScene; s.special({ type: 'ability', id, name: id, damage: 123456, time: s.fight.time, enemyId: s.fight.boss?.id }); s.__t0 = s.r.time; }, attack);
  for (const at of times) {
    await page.evaluate((at) => { const s = window.__wbScene; let g = 0; while (s.r.time - s.__t0 < at && g++ < 2000) s.frame(1 / 60); }, at);
    metrics[`${w}x${h}`][`${attack}@${at}`] = { ...(await read()), anim: await page.evaluate(() => `${window.__wbScene.drawn?.name}#${window.__wbScene.drawn?.i + 1}`) };
    await page.screenshot({ path: join(out, `narv-${attack}-${String(at).replace('.', '_')}s-${w}x${h}.png`) });
  }
  if (errs.length) metrics[`${w}x${h}`].errors = errs;
  await ctx.close();
}
await writeFile(join(out, 'metrics.json'), JSON.stringify(metrics, null, 1));
await app.close();
console.log(JSON.stringify(metrics));

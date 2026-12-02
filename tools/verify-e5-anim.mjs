// v10.31 E5 : preuve que les persos passent de « sprite fixe » à « animé » quand les animations à la demande arrivent.
// Les fichiers art-anim*-extra.js sont retenus DELAY ms ; on enregistre (drawImage) les images distinctes dessinées
// par position avant / après leur arrivée. Usage : node tools/verify-e5-anim.mjs <dossier> <arene|summon|wb>
import { mkdir } from 'node:fs/promises';
import { startApp } from './lib-1013.mjs';
const OUT = process.argv[2] ?? '/tmp/e5a', MODE = process.argv[3] ?? 'arene', DELAY = +(process.env.E5_DELAY ?? 25000); await mkdir(OUT, { recursive: true });
const app = await startApp(); const W = 412, H = 915;
const ctx = await app.browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
const page = await ctx.newPage(); const errors = []; let arrived = 0;
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.route(/art-anim(-allies)?-extra\.js/, async (route) => { await new Promise((r) => setTimeout(r, DELAY)); arrived = Date.now(); await route.continue(); });
await page.addInitScript((s) => { if (!sessionStorage.getItem('c')) { localStorage.setItem('idle-rpg.save', s); sessionStorage.setItem('c', '1'); } }, JSON.stringify(app.fixture));
await page.addInitScript(() => {
  const ids = new WeakMap(); let n = 0; window.__rec = { on: false, m: {} };
  const orig = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) {
    if (window.__rec.on && a.length >= 2 && (img instanceof HTMLCanvasElement || img instanceof ImageBitmap) && img.width <= 160 && img.width >= 16 && this.canvas.width > 200) {
      if (!ids.has(img)) ids.set(img, ++n);
      const t = this.getTransform(); const dx = Math.round((t.e + a[a.length >= 8 ? 4 : 0]) / 40), dy = Math.round((t.f + a[a.length >= 8 ? 5 : 1]) / 40);
      const k = `${dx},${dy}`; (window.__rec.m[k] ??= new Set()).add(ids.get(img));
    }
    return orig.call(this, img, ...a);
  };
});
await page.goto(app.url); await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
await page.evaluate(() => { try { __idle.ui.closeModal(); } catch {} document.querySelectorAll('.prologue2, #boot, .tour').forEach((e) => e.remove()); });
async function openWb() {
  await page.evaluate(async () => { const m = await import('/src/ui/world-boss.js'); const a = __idle.actions; return m.openWorldBoss(__idle.state, { start: () => { const st = a.eventBossStart() ?? a.revengeStart() ?? a.auroraxStart(); if (st) st.maxHp = st.maxHp * 1e30; return st; }, finish: (s, r) => a.revengeFinish(s, r), left: () => 0, closed: () => __idle.ui.invalidate() }); });
  await page.waitForSelector('.wb-overlay canvas', { timeout: 15000 }); await page.waitForTimeout(2500);
}
const T0 = Date.now();
const count = () => page.evaluate(async () => { const m = await import('/src/render/ally-anim.js'); return Object.values(m.ALLY_ANIMS).reduce((s, a) => s + Object.keys(a).length, 0); });
console.log('animations alliées avant ouverture :', await count());
if (MODE === 'arene') {
  await page.evaluate(() => { __idle.ui.openTab('arena'); }); await page.waitForTimeout(500);
  await page.evaluate(() => { __idle.state.arena.cards.best = 9; __idle.ui.closePanel(); __idle.ui.arenaFight(10); });
  await page.waitForSelector('.arena-map .am-canvas', { timeout: 15000 });
} else if (MODE === 'wb') {
  await openWb();
} else {
  await page.evaluate(() => { __idle.ui.openTab('summon'); }); await page.waitForTimeout(1200);
  await page.evaluate(() => { const b = [...document.querySelectorAll('[data-action="summon"]')].find((e) => e.getBoundingClientRect().width > 0); b?.click(); });
  await page.waitForTimeout(2500); await page.screenshot({ path: `${OUT}/summon-reveal.png` });
  for (let i = 0; i < 4; i++) { await page.mouse.click(W / 2, H / 2); await page.waitForTimeout(700); }
}
const FAST = !!process.env.E5_FAST;
const SEL = { arene: '.arena-map .am-canvas', wb: '.wb-overlay canvas', summon: '#scene' }[MODE];
const sum = (m) => Object.entries(m).map(([k, s]) => [k, s.size]);
async function phase(name) {
  await page.evaluate(() => { window.__rec.m = {}; window.__rec.on = true; });
  await page.screenshot({ path: `${OUT}/${MODE}-${name}-a.png` }); if (!FAST) { await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/${MODE}-${name}-b.png` }); }
  for (let i = 0; i < 4; i++) { await page.locator(SEL).first().screenshot({ path: `${OUT}/${MODE}-${name}-c${i}.png` }); await page.waitForTimeout(FAST ? 150 : 350); }
  await page.waitForTimeout(FAST ? 100 : 800);
  const r = await page.evaluate(() => { window.__rec.on = false; return Object.entries(window.__rec.m).map(([k, s]) => [k, s.size]); });
  const mov = r.filter(([, n]) => n > 1);
  console.log(`${name} : ${r.length} emplacements dessinés, ${mov.length} avec plusieurs images distinctes (max ${Math.max(0, ...r.map(([, n]) => n))}) ; anims alliées ${await count()} ; extras arrivés : ${arrived ? 'oui' : 'non'}`);
}
await phase('avant');
while (!arrived) await page.waitForTimeout(300);
await page.waitForTimeout(FAST ? 100 : 800);
if (MODE === 'wb') { await page.waitForSelector('.wb-close', { timeout: 30000 }); await page.click('.wb-close'); await page.waitForSelector('.wb-overlay', { state: 'detached', timeout: 10000 }); await openWb(); } // 2e combat, animations arrivées
console.log('animations alliées après arrivée :', await count());
await phase('apres');
console.log('erreurs JS :', JSON.stringify(errors)); await app.close();

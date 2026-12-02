// v10.31 E5 : vérifie que l'Arène, une bannière d'invocation et le World Boss déclenchent le chargement des animations
// supplémentaires, que les persos s'affichent / s'animent et qu'aucune erreur JS n'apparaît.
// Usage : node tools/verify-e5.mjs <dossier de captures> <arene|summon|wb>   (W/H : taille, PHONE_DPR)
import { mkdir, readFile } from 'node:fs/promises';
import { startApp } from './lib-1013.mjs';
const OUT = process.argv[2] ?? '/tmp/e5', MODE = process.argv[3] ?? 'arene'; await mkdir(OUT, { recursive: true });
const app = await startApp(); const W = Number(process.env.W ?? 412), H = Number(process.env.H ?? 915), phone = W <= 600;
const ctx = await app.browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2.625 : 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage(); const errors = []; const extras = []; const t0 = { v: 0 };
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('response', (r) => { if (/art-anim(-allies)?-extra\.js/.test(r.url())) extras.push(`${r.url().split('/').pop()}@+${((Date.now() - t0.v) / 1000).toFixed(1)}s`); });
await page.addInitScript((s) => { if (!sessionStorage.getItem('c')) { localStorage.setItem('idle-rpg.save', s); sessionStorage.setItem('c', '1'); } }, JSON.stringify(app.fixture));
t0.v = Date.now(); await page.goto(app.url);
await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
console.log(`ui prêt à +${((Date.now() - t0.v) / 1000).toFixed(1)}s, extras déjà chargés :`, extras.length);
await page.evaluate(() => { try { __idle.ui.closeModal(); } catch {} document.querySelectorAll('.prologue2, #boot, .tour').forEach((e) => e.remove()); });
const shot = (n) => page.screenshot({ path: `${OUT}/${MODE}-${n}.png` });
if (MODE === 'arene') {
  await page.evaluate(() => { __idle.ui.openTab('arena'); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { __idle.state.arena.cards.best = 9; __idle.ui.closePanel(); __idle.ui.arenaFight(10); });
  await page.waitForSelector('.arena-map .am-canvas', { timeout: 15000 });
  await page.waitForFunction(() => document.querySelector('.arena-map')?.scene?.t >= 1.6, null, { timeout: 60000 });
} else if (MODE === 'wb') {
  const r = await page.evaluate(async () => { const m = await import('/src/ui/world-boss.js'); const a = __idle.actions; return m.openWorldBoss(__idle.state, { start: () => a.eventBossStart() ?? a.revengeStart() ?? a.auroraxStart(), finish: (s, r) => a.revengeFinish(s, r), left: () => 0, closed: () => __idle.ui.invalidate() }); });
  console.log('openWorldBoss ->', r);
  await page.waitForSelector('.wb-overlay canvas', { timeout: 15000 }); await page.waitForTimeout(2500);
} else {
  await page.evaluate(() => { __idle.ui.openTab('summon'); }); await page.waitForTimeout(1200);
  const n = await page.evaluate(() => { const b = [...document.querySelectorAll('[data-action="summon"]')].find((e) => e.getBoundingClientRect().width > 0); if (!b) return 0; b.click(); return 1; });
  console.log('clic invocation :', n); await page.waitForTimeout(2500);
}
console.log(`${MODE} : extras = ${extras.join(', ') || 'aucun'}`);
await shot(1); await page.waitForTimeout(1500); await shot(2);
await page.waitForTimeout(2000);
console.log(`extras finaux : ${extras.join(', ')}`);
console.log('erreurs JS :', JSON.stringify(errors));
await app.close();

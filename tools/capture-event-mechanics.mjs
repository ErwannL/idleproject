// v10.24.1 : captures des effets en combat ajoutés aux World Boss du mois : Rugissement d'Ignarok (équipe étourdie 1 s)
// et Plongée de Narvalorn (33 % : 2 s sous la glace, puis il jaillit). La Plongée est déclenchée par le vrai moteur
// (barre passée sous 33 %) ; le Rugissement pose l'étourdissement comme core/world-boss.js (stunUntil + événement).
//   NODE_PATH=$(npm root -g) node tools/capture-event-mechanics.mjs [--out docs/screenshots/v10.24.1] [--sizes 1920x1080,390x844]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { EVENT_BOSSES } from '../src/data/grand-bosses.js';
import { makeOpt, parseSizes, startApp, closeAll, isPhoneSize } from './lib-1013.mjs';

const opt = makeOpt(process.argv.slice(2));
const out = opt('out', 'docs/screenshots/v10.24.1');
const sizes = parseSizes(opt('sizes', '1920x1080,390x844'));
await mkdir(out, { recursive: true });
const app = await startApp();
const problems = [];

async function open(width, height) {
  const phone = isPhoneSize(width);
  const ctx = await app.browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const jsErrors = [];
  page.on('pageerror', (e) => jsErrors.push(e.message));
  await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.waitForTimeout(5000);
  await closeAll(page);
  return { page, ctx, jsErrors };
}

async function start(page, bid) {
  await page.evaluate(([id]) => {
    const a = __idle.actions;
    a.festBossStart = () => ({ event: 'fete', day: 'x', attempt: 1, seed: 21, maxHp: 1e200, bossId: id });
    a.festBossFinish = () => null; a.festBossLeft = () => 3;
    window.__wbScene = null;
    const btn = document.createElement('button'); btn.dataset.action = 'fest-boss'; (__idle.ui.root ?? document.getElementById('panel-body') ?? document.body).appendChild(btn); btn.click(); btn.remove();
  }, [bid]);
  await page.waitForFunction(() => window.__wbScene, null, { timeout: 8000 });
  await page.waitForTimeout(2500);
}

async function quit(page) {
  await page.evaluate(() => { document.querySelector('.wb-quit')?.click(); });
  await page.waitForTimeout(600);
  await closeAll(page);
}

for (const [w, h] of sizes) {
  const tag = `${w}x${h}`;
  const { page, ctx, jsErrors } = await open(w, h);
  const shot = (name) => page.screenshot({ path: join(out, `${name}-${tag}.jpg`), type: 'jpeg', quality: 82 });
  // Rugissement d'Ignarok.
  await start(page, 'ash_king');
  const roar = EVENT_BOSSES[1].fight.abilities[2];
  await page.evaluate((ab) => {
    const f = __wbScene.fight;
    f.world.stunUntil = f.world.time + ab.stun;
    f.out.push({ type: 'ability', id: ab.id, name: ab.name, phase: 1, damage: Math.round(f.world.heroStats.maxHp * ab.hit), time: f.time, enemyId: f.boss.id, stun: ab.stun });
  }, roar);
  await page.waitForTimeout(550);
  const st = await page.evaluate(() => { const f = __wbScene.fight; return { stunned: f.world.time < f.world.stunUntil }; });
  if (!st.stunned) problems.push(`${tag} : équipe pas étourdie à la capture`);
  await shot('ash_king-etourdissement');
  await quit(page);
  // Plongée de Narvalorn : le moteur la lance quand la barre passe sous 33 %.
  await start(page, 'frost_colossus');
  await page.evaluate(() => { const f = __wbScene.fight; f.phase = 1; f.run.damage = f.maxHp * 0.7; });
  await page.waitForTimeout(1000);
  const dv = await page.evaluate(() => { const f = __wbScene.fight; return { dive: Boolean(f.dive), hidden: Boolean(f.boss?.hidden), alpha: __wbScene.titanAlpha }; });
  if (!dv.dive || !dv.hidden || dv.alpha > 0.2) problems.push(`${tag} : Plongée ${JSON.stringify(dv)}`);
  await shot('frost_colossus-plongee');
  await page.waitForFunction(() => __wbScene.fight.out.some((e) => e.type === 'diveHit'), null, { timeout: 5000 });
  await page.waitForTimeout(350);
  await shot('frost_colossus-jaillit');
  await quit(page);
  console.log(tag, JSON.stringify(st), JSON.stringify(dv));
  if (jsErrors.length) { console.log('erreurs JS', [...new Set(jsErrors)].slice(0, 5)); problems.push(...jsErrors); }
  await ctx.close();
}
await app.close();
console.log(problems.length ? `PROBLÈMES :\n${problems.join('\n')}` : 'OK : étourdissement et Plongée visibles, aucune erreur JS.');
process.exitCode = problems.length ? 1 : 0;

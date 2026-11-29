// v10.24 (§ 1) : captures de contrôle des World Boss du mois (Narvalorn, Ignarok, Sylvamante, Nyxapode), lancés comme
// tools/capture-aurora-boss.mjs. Pour chaque boss et chaque taille : repos, jet (2e attaque, planche throw), souffle
// (3e attaque, planche beam) et phase 3 (33 % : forme de colère *3). Vérifie à chaque image : tête du boss dans la scène,
// héros jamais recouvert (bord gauche du corps après le héros), aucune erreur JS.
//   NODE_PATH=$(npm root -g) node tools/capture-event-bosses.mjs [--out docs/screenshots/v10.24] [--sizes 1920x1080,1366x768,390x844] [--boss frost_colossus,…]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { EVENT_BOSSES } from '../src/data/grand-bosses.js';
import { makeOpt, parseSizes, parseList, startApp, closeAll, isPhoneSize } from './lib-1013.mjs';

const opt = makeOpt(process.argv.slice(2));
const out = opt('out', 'docs/screenshots/v10.24');
const sizes = parseSizes(opt('sizes', '1920x1080,1366x768,390x844'));
const ids = parseList(opt('boss', EVENT_BOSSES.filter((b) => b.drawn).map((b) => b.id).join(',')));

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
  return { page, ctx, jsErrors, phone };
}

// Cadrage : tête dans la scène, héros non recouvert (px de la scène).
const frame = (page) => page.evaluate(() => {
  const s = window.__wbScene, d = s?.drawn;
  if (!d) return null;
  const left = d.x + s.look.box[0] * d.k;
  const hero = s.heroX() + 14 * 1.4;
  const [hx, hy] = s.art.head;
  const head = [Math.round(d.x + hx * d.k), Math.round(d.y + hy * d.k)];
  const shift = Number.isFinite(s.r.fixedShift) ? s.r.fixedShift : (s.r.viewShift ?? 0);
  return { left: Math.round(left), hero: Math.round(hero), head, k: +d.k.toFixed(2), anim: d.name, width: s.r.width, shift: Math.round(shift),
    covers: left < hero, headOut: head[1] < 0 || head[0] + shift > s.r.width || head[0] + shift < 0 };
});

async function fight(g, b, tag) {
  const { page } = g;
  await page.evaluate(([bid]) => {
    const a = __idle.actions;
    a.festBossStart = () => ({ event: 'fete', day: 'x', attempt: 1, seed: 21, maxHp: 1e200, bossId: bid });
    a.festBossFinish = () => null; a.festBossLeft = () => 3;
    window.__wbScene = null;
    const btn = document.createElement('button'); btn.dataset.action = 'fest-boss'; (__idle.ui.root ?? document.getElementById('panel-body') ?? document.body).appendChild(btn); btn.click(); btn.remove();
  }, [b.id]);
  await page.waitForFunction(() => window.__wbScene, null, { timeout: 8000 });
  await page.waitForTimeout(2500);
  const shot = async (name) => {
    const f = await frame(page);
    if (!f || f.covers || f.headOut) problems.push(`${b.id} ${tag} ${name} : ${JSON.stringify(f)}`);
    console.log(tag, b.id, name, JSON.stringify(f));
    await page.screenshot({ path: join(out, `${b.id}-${tag}-${name}.jpg`), type: 'jpeg', quality: 82 });
  };
  await shot('repos');
  const ev = (s, type, phase) => page.evaluate((e) => { const f = __wbScene.fight; f.out.push({ ...e, damage: Math.round(f.world.heroStats.maxHp * e.hit), time: f.time }); }, { type, id: s.id, name: s.name, hit: s.hit, phase });
  await ev(b.fight.abilities[1], 'ability', 1);
  await page.waitForTimeout(1250);
  await shot('jet');
  await page.waitForTimeout(1800);
  await ev(b.fight.abilities[2], 'ability', 1);
  await page.waitForTimeout(1150);
  await shot('souffle');
  await page.waitForTimeout(2200);
  await page.evaluate(() => { __wbScene.fight.phase = 2; });
  await ev(b.fight.phases[1], 'phase', 2);
  await page.waitForTimeout(3200);
  await shot('phase3');
  await page.evaluate(() => { document.querySelector('.wb-quit')?.click(); });
  await page.waitForTimeout(600);
  await closeAll(page);
}

for (const [w, h] of sizes) {
  const tag = `${w}x${h}`;
  const g = await open(w, h);
  for (const id of ids) await fight(g, EVENT_BOSSES.find((x) => x.id === id), tag);
  if (g.jsErrors.length) { console.log('erreurs JS', [...new Set(g.jsErrors)].slice(0, 5)); problems.push(...g.jsErrors); }
  await g.ctx.close();
}
await app.close();
console.log(problems.length ? `PROBLÈMES :\n${problems.join('\n')}` : 'OK : tête visible, héros jamais recouvert, aucune erreur JS.');
process.exitCode = problems.length ? 1 : 0;

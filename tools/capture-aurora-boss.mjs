// v10.22 (3.3) : captures de contrôle des 4 world boss du Festival des Aurores (Grimgel, Brasko, Glacéris, Aurorax),
// lancés comme tools/capture-titans.mjs (Fête lancée sur le boss). Pour chaque boss et chaque taille : une image au repos
// (silhouette à sa taille) puis ses 5 compétences déclenchées une à une, prises au moment fort, réunies en planche.
// Téléphone : vérifie à chaque image que le boss ne recouvre jamais le héros (bord gauche du corps ≥ héros + marge).
//   node tools/capture-aurora-boss.mjs [--out docs/screenshots/v10.22/boss] [--sizes 1366x768,390x844] [--boss grimgel,…]
import { mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { AURORA_BOSSES } from '../src/data/grand-bosses.js';
import { makeOpt, parseSizes, parseList, startApp, closeAll, isPhoneSize } from './lib-1013.mjs';

const opt = makeOpt(process.argv.slice(2));
const out = opt('out', 'docs/screenshots/v10.22/boss');
const sizes = parseSizes(opt('sizes', '1366x768,390x844'));
const ids = parseList(opt('boss', AURORA_BOSSES.map((b) => b.id).join(',')));
const PEAK = {
  grimgel_charge: 0.85, grimgel_arrows: 0.9, grimgel_tusks: 0.7, grimgel_collapse: 1.1, grimgel_avalanche: 1.2,
  brasko_gift: 1.0, brasko_lantern: 1.0, brasko_roar: 0.75, brasko_lights: 1.6, brasko_sack: 1.3,
  glaceris_whip: 0.65, glaceris_ink: 1.0, glaceris_break: 0.9, glaceris_eye: 1.0, glaceris_vortex: 1.5,
  aurorax_breath: 0.9, aurorax_stars: 0.9, aurorax_claw: 0.75, aurorax_sky: 2.0, aurorax_total: 1.3,
};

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

// Le boss recouvre-t-il le héros ? (pixels de la scène : bord gauche du corps dessiné / héros grandi ×1,4)
const overlap = (page) => page.evaluate(() => {
  const s = window.__wbScene, d = s?.drawn;
  if (!d) return null;
  const box = s.look.box;
  const left = d.x + box[0] * d.k;
  const hero = s.heroX() + 14 * 1.4; // moitié du héros grandi
  return { left: Math.round(left), hero: Math.round(hero), phone: Boolean(s.phone), covers: left < hero };
});

async function fight(g, b, tag) {
  const { page } = g;
  await page.evaluate(([bid]) => {
    const a = __idle.actions;
    a.festBossStart = () => ({ event: 'aurores', day: 'x', attempt: 1, seed: 21, maxHp: 1e200, bossId: bid });
    a.festBossFinish = () => null; a.festBossLeft = () => 3;
    window.__wbScene = null;
    const btn = document.createElement('button'); btn.dataset.action = 'fest-boss'; (__idle.ui.root ?? document.getElementById('panel-body') ?? document.body).appendChild(btn); btn.click(); btn.remove();
  }, [b.id]);
  await page.waitForFunction(() => window.__wbScene, null, { timeout: 8000 });
  await page.waitForTimeout(2500);
  const idle = join(out, `${b.id}-${tag}.jpg`);
  await page.screenshot({ path: idle, type: 'jpeg', quality: 80 });
  const check = async (when) => { const o = await overlap(page); if (g.phone && (!o || o.covers)) problems.push(`${b.id} ${tag} ${when} : ${JSON.stringify(o)}`); return o; };
  console.log(tag, b.id, 'repos', JSON.stringify(await check('repos')));
  const kit = [...b.fight.abilities, ...b.fight.phases];
  const shots = [];
  for (let i = 0; i < kit.length; i++) {
    const s = kit[i];
    await page.evaluate((ev) => { const f = __wbScene.fight; f.out.push({ ...ev, damage: Math.round(f.world.heroStats.maxHp * ev.hit), time: f.time }); },
      { type: i < 3 ? 'ability' : 'phase', id: s.id, name: s.name, hit: s.hit, phase: i < 3 ? Math.max(1, i) : i - 2 });
    await page.waitForTimeout(Math.round((PEAK[s.id] ?? 1) * 1000));
    const file = join(out, `tmp-${b.id}-${tag}-${i}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 80 });
    await check(s.id);
    shots.push(file);
    await page.waitForTimeout(1600);
  }
  await page.evaluate(() => { document.querySelector('.wb-quit')?.click(); });
  await page.waitForTimeout(600);
  await closeAll(page);
  const sheet = join(out, `${b.id}-${tag}-competences.jpg`);
  const scale = g.phone ? 'scale=iw*0.6:-2' : 'scale=iw*0.4:-2';
  const chain = shots.map((_, i) => `[${i}:v]${scale}[v${i}]`).join(';') + `;${shots.map((_, i) => `[v${i}]`).join('')}hstack=inputs=${shots.length}`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...shots.flatMap((f) => ['-i', f]), '-filter_complex', chain, '-q:v', '5', sheet]);
  for (const f of shots) await rm(f);
  return [idle, sheet];
}

for (const [w, h] of sizes) {
  const tag = `${w}x${h}`;
  const g = await open(w, h);
  for (const id of ids) console.log(tag, id, await fight(g, AURORA_BOSSES.find((x) => x.id === id), tag));
  if (g.jsErrors.length) { console.log('erreurs JS', [...new Set(g.jsErrors)].slice(0, 5)); problems.push(...g.jsErrors); }
  await g.ctx.close();
}
await app.close();
console.log(problems.length ? `PROBLÈMES :\n${problems.join('\n')}` : 'OK : sur téléphone, le boss ne recouvre jamais le héros ; aucune erreur JS.');
process.exitCode = problems.length ? 1 : 0;

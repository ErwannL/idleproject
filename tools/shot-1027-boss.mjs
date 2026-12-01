// v10.27.0 (partie C) : captures image par image des attaques des World Boss du mois (Narvalorn, Ignarok, Sylvamante,
// Nyxapode). Usage : node tools/shot-1027-boss.mjs [--sizes 1920x1080,390x844] [--boss frost_colossus,...] [--only id,...]
// La partie tourne sur une horloge figée (page.clock) ; la scène du World Boss est ouverte par la vraie action
// `fest-boss14-fight`, puis chaque attaque est lancée sur la scène (scene.special) et avancée image par image.
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { startApp, closeAll, makeOpt, parseSizes, parseList } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1920x1080,390x844'));
const out = opt('out', 'docs/screenshots/v10.27.0/boss');
const onlyBoss = parseList(opt('boss', 'frost_colossus,ash_king,sylvan_abomination,void_archon'));
const only = parseList(opt('only', ''));
const allFrames = opt('frames', '') === 'all';
await mkdir(out, { recursive: true });
// Date d'ouverture du World Boss de chaque mois (01/12/2026 : avant-première de Narvalorn).
const DATES = { frost_colossus: [2026, 11, 1, 15], ash_king: [2027, 1, 2, 15], sylvan_abomination: [2027, 2, 2, 15], void_archon: [2027, 3, 2, 15] };
// Images à capturer (temps en s après le début de l'attaque). Narvalorn : plusieurs images par attaque.
const NARV = {
  narv_tail: [0.2, 0.4, 0.6, 0.85, 1.1, 1.5],
  narv_horn: [0.4, 0.8, 1.0, 1.15, 1.5, 2.0],
  narv_spout: [0.5, 0.9, 1.2, 1.5, 1.8, 2.3],
  narv_song: [0.3, 0.7, 1.1, 2.0, 3.2],
  narv_iceberg: [0.3, 0.7, 1.0, 1.2, 1.6],
  narv_breakice: [0.4, 0.8, 1.1, 1.6, 3.0],
  narv_dive: [0.3, 1.0, 2.2, 2.6],
};
// Autres boss : une image au moment où l'effet de l'attaque est le plus lisible.
const ONE = { igna_claws: 0.42, igna_sting: 0.85, igna_roar: 1.0, igna_mane: 0.9, igna_darts: 0.75, mante_scythes: 0.55, mante_swarm: 0.95, mante_prayer: 1.62, mante_hatch: 0.95, mante_dance: 0.7, nyx_bite: 0.38, nyx_rings: 1.0, nyx_venom: 1.12, nyx_coil: 1.1, nyx_eclipse: 1.5 };
const app = await startApp();
const errors = [];
for (const boss of onlyBoss) for (const [w, h] of sizes) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${boss} ${w}x${h} : ${e.message}`));
  await page.clock.install({ time: new Date(...DATES[boss]) });
  await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.clock.runFor(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  // Vrai bouton « Combattre » si le World Boss est ouvert pour cette partie ; sinon (étape de déblocage non atteinte,
  // essais du jour épuisés) la même fenêtre de combat est ouverte directement sur ce boss.
  await page.evaluate(async (boss) => {
    const b = document.createElement('button'); b.dataset.action = 'fest-boss14-fight'; document.querySelector('#app').appendChild(b); b.click(); b.remove();
    if (window.__wbScene) return;
    const m = await import('./src/ui/world-boss.js');
    m.openWorldBoss(window.__idle.state, { start: () => ({ event: 'shot', day: 'shot', attempt: 1, seed: 7, maxHp: 1e300, bossId: boss }), finish: () => null, left: () => 0, closed: () => {} });
  }, boss);
  await page.clock.runFor(2500); // le combat démarre, l'équipe se place
  // La boucle de l'écran est arrêtée : seules les images avancées ici comptent (pas de tick du combat entre deux captures).
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await page.clock.runFor(100);
  const id = await page.evaluate(() => window.__wbScene?.fight.bossId);
  if (id !== boss) { errors.push(`${boss} ${w}x${h} : boss ouvert = ${id}`); await ctx.close(); continue; }
  if (opt('debug', '')) console.log(boss, w, h, await page.evaluate(() => { const s = window.__wbScene, r = s.r; return JSON.stringify({ W: r.width, H: r.height, G: r.groundY, hero: s.heroX(), slots: [...(r.layout?.slots.values() ?? [])].map((x) => Math.round(x.cx)), box: s.bossBox(), drawn: s.drawn, css: s.canvas.getBoundingClientRect().width }); }));
  const def = await page.evaluate(() => { const f = window.__wbScene.fight; return { abilities: f.cfg.abilities.map((a) => ({ id: a.id, name: a.name, ...(a.stun ? { stun: a.stun } : {}), ...(a.slow ? { slow: a.slow.seconds } : {}), ...(a.interrupt ? { charge: a.interrupt.seconds } : {}) })), phases: f.cfg.phases.map((p, i) => ({ id: p.id, name: p.name, phase: i + 1, ...(p.dive ? { dive: p.dive.seconds } : {}) })) }; });
  const list = [...def.abilities.map((a) => ({ ...a, type: 'ability' })), ...def.phases.map((p) => ({ ...p, type: 'phase' }))].filter((a) => !only.length || only.includes(a.id));
  for (const a of list) {
    const times = boss === 'frost_colossus' || allFrames ? (NARV[a.id] ?? [0.3, 0.7, 1.1, 1.6]) : [ONE[a.id] ?? 0.9];
    // Remise à zéro : plus d'effet ni d'animation en cours ; le combat reste figé (aucun tick) pendant la séquence.
    await page.evaluate(() => { const s = window.__wbScene; s.anim = null; s.attacks = []; if (s.titanFx) s.titanFx.list = []; s.r.effects.length = 0; s.r.hitstop = 0; s.r.slowmo = 0; s.titanDx = 0; s.titanTilt = 0; s.titanDy = 0; for (let i = 0; i < 40; i++) s.frame(1 / 60); });
    await page.evaluate((a) => {
      const s = window.__wbScene;
      const ev = { ...a, damage: 123456, time: s.fight.time, enemyId: s.fight.boss?.id };
      if (a.type === 'phase' && a.dive) { s.fight.dive = { until: 1e9 }; }
      s.special(ev);
      s.__t = 0; s.__t0 = s.r.time;
    }, a);
    let t = 0;
    for (const at of times) {
      // Avance jusqu'au temps de SCÈNE voulu (les arrêts sur image des coups ralentissent la scène, comme en jeu).
      await page.evaluate(({ a, at }) => { const s = window.__wbScene; let guard = 0; while (s.r.time - s.__t0 < at && guard++ < 2000) { s.__t = s.r.time - s.__t0; if (a.dive && s.fight.dive && s.__t >= 2) { s.fight.dive = null; s.special({ type: 'diveHit', id: a.id, name: a.name, damage: 123456 }); } if (a.charge && !s.__hit && s.__t >= a.charge) { s.__hit = true; s.special({ type: 'chargeHit', id: a.id, name: a.name, damage: 123456 }); } s.frame(1 / 60); } }, { a, at });
      t = at;
      await page.screenshot({ path: join(out, `${boss}-${a.id}-${String(at.toFixed(2)).replace('.', '_')}s-${w}x${h}.png`) });
    }
    await page.evaluate(() => { const s = window.__wbScene; s.__hit = false; s.fight.dive = null; for (let i = 0; i < 180; i++) s.frame(1 / 60); });
  }
  await ctx.close();
}
await app.close();
if (errors.length) { console.log(errors.join('\n')); process.exitCode = 1; } else console.log('ok');

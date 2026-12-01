// v10.27.0 (B, D) : captures de l'Expédition (vrai combat, marche, Combat rapide, 3 régions) et des Défis.
//   node tools/shot-1027-fest.mjs [--sizes 1920x1080,2560x1440,390x844] [--out docs/screenshots/v10.27.0/fest] [--only expe,defis]
// Date : 01/12/2026 15 h (avant-première « La Nuit du Grand Gel »), Bram et Hivria dans l'équipe.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { makeOpt, parseSizes, startApp } from './lib-1013.mjs';
import { act, openFest } from './lib-1027-fest.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1920x1080,2560x1440,390x844'));
const out = opt('out', 'docs/screenshots/v10.27.0/fest');
const only = opt('only', 'expe,combat,defis,calm').split(',');
await mkdir(out, { recursive: true });
const app = await startApp();
let bad = 0;
const shot = (page, name, w, h) => page.screenshot({ path: join(out, `${name}-${w}x${h}.jpg`), type: 'jpeg', quality: 86 });
const check = async (page, w, h, label) => {
  const r = await page.evaluate(() => {
    const cut = [];
    for (const el of document.querySelectorAll('.fest-hub *, .fb-overlay *')) {
      if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
      const cs = getComputedStyle(el);
      if (el.children.length === 0 && el.textContent.trim() && (el.scrollWidth > el.clientWidth + 1) && cs.overflow === 'hidden' && cs.textOverflow !== 'ellipsis') cut.push(el.className || el.tagName);
      const fs = parseFloat(cs.fontSize);
      if (el.children.length === 0 && el.textContent.trim() && fs < 12 && !document.getElementById('app').classList.contains('m-phone')) cut.push(`petit:${el.className}:${fs}`);
    }
    const gold = [...document.querySelectorAll('.fest-hub:not(.fh-recede) .m-btn-gold, .fb-overlay .m-btn-gold')].filter((b) => b.offsetParent).length;
    return { cut: [...new Set(cut)].slice(0, 6), gold, overflowX: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  console.log(`${w}x${h} ${label}`, JSON.stringify(r));
  if (r.cut.length || r.gold > 1 || r.overflowX) bad += 1;
};
// Progression de l'Expédition : étapes franchies et étoiles par étape.
const setup = (page, cleared, stars = {}) => page.evaluate(async ([c, st]) => {
  const m = await import('./src/core/fest.js');
  const x = await import('./src/core/event-relics.js');
  const f = m.currentFest();
  const rec = m.festRecord(window.__idle.state);
  const e = x.expRecord(window.__idle.state, f);
  rec.cleared = c;
  Object.assign(e.stars, st);
  window.__idle.ui.invalidate();
}, [cleared, stars]);
const STARS = { 1: 3, 2: 3, 3: 2, 4: 3, 5: 1, 6: 3 };

for (const [w, h] of sizes) {
  if (only.includes('expe')) {
    const { ctx, page, errors } = await openFest(app, w, h);
    await setup(page, 6, STARS);
    await act(page, 'fest-hub-open', 'adventure'); await page.clock.runFor(1500);
    await shot(page, 'expedition-apres', w, h); await check(page, w, h, 'carte');
    // Combat rapide : étape 4 (3 étoiles) choisie sur la Carte.
    await act(page, 'fest-stage-sel', '4'); await page.clock.runFor(600);
    if (w <= 600) await page.evaluate(() => document.querySelector('.fh-fight')?.scrollIntoView({ block: 'center' }));
    await shot(page, 'combat-rapide-fiche', w, h); await check(page, w, h, 'rapide');
    await page.evaluate(() => document.querySelector('[data-action="fest-quick"]')?.click()); await page.clock.runFor(400);
    await shot(page, 'combat-rapide-fait', w, h);
    const quick = await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
    console.log(`${w}x${h} rapide :`, quick);
    if (errors.length) { bad += 1; console.log(errors.slice(0, 4)); }
    await ctx.close();
  }
  if (only.includes('combat')) {
    // Vrai combat de l'étape 7, image par image (__fbManual), puis fin, retour à la Carte et marche du héros.
    const { ctx, page, errors } = await openFest(app, w, h);
    await setup(page, 6, STARS);
    await act(page, 'fest-hub-open', 'adventure'); await page.clock.runFor(1200);
    const coins0 = await page.evaluate(async () => (await import('./src/core/fest.js')).festRecord(window.__idle.state).coins);
    await page.evaluate(() => { window.__fbManual = true; });
    await page.evaluate(() => document.querySelector('.fh-fight [data-action="fest-fight"]').click());
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__fbFrame(80)); await page.waitForTimeout(300);
    await shot(page, 'combat-expedition-en-cours', w, h); await check(page, w, h, 'combat');
    console.log(`${w}x${h} combat`, JSON.stringify(await page.evaluate(() => window.__festBattle())));
    await page.evaluate(() => window.__fbFrame(60 * 6)); await page.waitForTimeout(900);
    await shot(page, 'combat-expedition-fin', w, h); await check(page, w, h, 'fin');
    const coins1 = await page.evaluate(async () => (await import('./src/core/fest.js')).festRecord(window.__idle.state).coins);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    const coins2 = await page.evaluate(async () => (await import('./src/core/fest.js')).festRecord(window.__idle.state).coins);
    const cleared = await page.evaluate(async () => (await import('./src/core/fest.js')).festRecord(window.__idle.state).cleared);
    console.log(`${w}x${h} monnaie ${coins0} → ${coins1} → ${coins2} · étapes ${cleared}`);
    if (coins1 <= coins0 || coins2 !== coins1 || cleared !== 7) { bad += 1; console.log('  ← récompense ou étape incorrecte'); }
    await page.addStyleTag({ content: '.fh-walker, .fh-walker .fh-hero { animation-play-state: paused !important; }' });
    await page.clock.runFor(150);
    await shot(page, 'marche-1', w, h);
    await page.clock.runFor(500);
    await shot(page, 'marche-2', w, h);
    await page.clock.runFor(1100);
    await shot(page, 'marche-coche', w, h);
    if (errors.length) { bad += 1; console.log(errors.slice(0, 4)); }
    await ctx.close();
    // Partie neuve (héros faible) : combat qui dure, puis défaite à l'étape 9.
    const fresh = await openFest(app, w, h, { fresh: true });
    await setup(fresh.page, 8);
    await act(fresh.page, 'fest-hub-open', 'adventure'); await fresh.page.clock.runFor(1200);
    await fresh.page.evaluate(() => { window.__fbManual = true; });
    await fresh.page.evaluate(() => document.querySelector('.fh-fight [data-action="fest-fight"]').click());
    await fresh.page.waitForTimeout(400);
    await fresh.page.evaluate(() => window.__fbFrame(60 * 9)); await fresh.page.waitForTimeout(300);
    await shot(fresh.page, 'combat-neuf-en-cours', w, h);
    console.log(`${w}x${h} neuf`, JSON.stringify(await fresh.page.evaluate(() => window.__festBattle())));
    await fresh.page.evaluate(() => window.__fbFrame(60 * 40)); await fresh.page.waitForTimeout(900);
    await shot(fresh.page, 'combat-neuf-fin', w, h); await check(fresh.page, w, h, 'neuf fin');
    if (fresh.errors.length) { bad += 1; console.log(fresh.errors.slice(0, 4)); }
    await fresh.ctx.close();
  }
  if (only.includes('defis')) {
    const { ctx, page, errors } = await openFest(app, w, h, { date: [2026, 11, 8, 15] });
    await act(page, 'fest-hub-open', 'adventure'); await page.clock.runFor(800);
    await page.evaluate(() => document.querySelector('[data-action="fest-challenge"][data-value=""]')?.click()); await page.clock.runFor(800);
    await shot(page, 'defis', w, h); await check(page, w, h, 'défis');
    if (w <= 600) { await page.evaluate(() => document.querySelector('.fest-hub .fh-main').scrollTo(0, 99999)); await page.clock.runFor(300); await shot(page, 'defis-bas', w, h); }
    // Bulle d'un modificateur
    await page.evaluate(() => { document.querySelector('.fest-hub .fh-main').scrollTo(0, 0); document.querySelector('.fd-mod')?.focus(); }); await page.clock.runFor(300);
    await shot(page, 'defis-bulle', w, h);
    // Préparer l'équipe → Compagnons, filtre Mages
    await page.evaluate(() => document.querySelector('[data-action="fest-team-prep"]')?.click()); await page.clock.runFor(1500);
    await shot(page, 'preparer-equipe', w, h);
    const filt = await page.evaluate(() => document.querySelector('.dc-fbtn, .mt-role')?.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    console.log(`${w}x${h} filtre :`, filt);
    // Équipe de Mages : le défi se joue (vrai combat)
    await page.evaluate(() => { const s = window.__idle.state; s.companions.equipped = ['hivria', ...s.companions.equipped.filter((id) => !['bram', 'hivria', 'squire', 'mercenary', 'ranger'].includes(id))]; window.__idle.ui.invalidate(); });
    await page.clock.runFor(8000);
    await page.evaluate(() => { try { window.__idle.ui.closePanel(); } catch { /* rien */ } });
    await act(page, 'fest-hub-open', 'challenges'); await page.clock.runFor(800);
    await shot(page, 'defis-equipe-ok', w, h); await check(page, w, h, 'défis ok');
    await page.evaluate(() => { window.__fbManual = true; });
    await page.evaluate(() => document.querySelector('[data-action="fest-challenge"][data-value="mages_only"]')?.click()); await page.waitForTimeout(400);
    await page.evaluate(() => window.__fbFrame(70)); await page.waitForTimeout(300);
    await shot(page, 'defi-combat-en-cours', w, h); await check(page, w, h, 'défi combat');
    await page.evaluate(() => window.__fbFrame(60 * 70)); await page.waitForTimeout(900);
    await shot(page, 'defi-combat-fin', w, h);
    await page.keyboard.press('Escape'); await page.clock.runFor(600);
    await shot(page, 'defis-apres', w, h);
    if (errors.length) { bad += 1; console.log(errors.slice(0, 4)); }
    await ctx.close();
  }
  if (only.includes('calm')) { // « Réduire les animations » : bilan tout de suite, image fixe
    const { ctx, page, errors } = await openFest(app, w, h, { calm: true });
    await act(page, 'fest-hub-open', 'adventure'); await page.clock.runFor(1200);
    await page.evaluate(() => document.querySelector('.fh-fight [data-action="fest-fight"]').click()); await page.clock.runFor(500);
    await shot(page, 'combat-calme', w, h);
    if (errors.length) { bad += 1; console.log(errors.slice(0, 4)); }
    await ctx.close();
  }
}
await app.close();
console.log(bad ? `${bad} défaut(s)` : 'aucun défaut');
process.exit(bad ? 1 : 0);

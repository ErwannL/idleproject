// v10.22 (intégration) : contrôle FINAL du Festival des Aurores, toutes parties branchées (prompt, partie 4).
// PC 1366×768 et 1920×1080, téléphone 390×844 ; date simulée (horloge Playwright) au 24/12 (régions et boss ouverts,
// pêche ouverte, Carte finie) ; capture JPEG (qualité 80) de chaque page :
//   page de l'événement, Carte, World boss ×4, Brèche, Pêche, Histoire, Missions, Boutique, Passe, Calendrier, Équipement (PC).
// Contrôles : aucune erreur JS ; rien ne dépasse en largeur ; sur PC, la page de l'événement (et la Carte, la boutique,
// le World boss) sans barre de défilement ; aucune flèche dorée visible par-dessus un écran plein cadre ; téléphone : un
// vrai combat contre chacun des 4 boss, le boss ne recouvre jamais le héros, et Aurorax est lisible (≥ 35 % de la scène).
//   node tools/shot-1022-final.mjs [--sizes 1366x768,1920x1080,390x844] [--out docs/screenshots/v10.22/final]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { closeAll, makeOpt, parseSizes, startApp } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1366x768,1920x1080,390x844'));
const out = opt('out', 'docs/screenshots/v10.22/final');
const DATE = [2026, 11, 24, 15];
const BOSSES = ['grimgel', 'brasko', 'glaceris', 'aurorax'];
await mkdir(out, { recursive: true });
const app = await startApp();
let bad = 0;
const fail = (msg) => { bad += 1; console.log(`  ← DÉFAUT : ${msg}`); };

const measure = (page) => page.evaluate(() => {
  const box = document.querySelector('.aurora-mode') ?? document.querySelector('.fest-hub');
  const main = box?.querySelector('.au-body') ?? box?.querySelector('.fh-main');
  const r = box?.getBoundingClientRect();
  const outside = r ? [...box.querySelectorAll('button, b, small, .au-item, .au-tile, .au-region, .au-card')].filter((e) => {
    if (e.closest('.au-calgrid, .au-eps')) return false; // frises qui défilent d'elles-mêmes
    const b = e.getBoundingClientRect();
    return b.width && (b.right > r.right + 1 || b.left < r.left - 1);
  }).map((e) => e.className || e.textContent.slice(0, 20)).slice(0, 3) : [];
  const arrow = [...document.querySelectorAll('.gold-arrow')].some((a) => getComputedStyle(a).display !== 'none');
  return { open: Boolean(box), scrollY: main ? main.scrollHeight - main.clientHeight : -1, overflowX: document.documentElement.scrollWidth > window.innerWidth + 1, outside, arrow };
});

for (const [w, h] of sizes) {
  const phone = w <= 600;
  const tag = `${w}x${h}`;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date(...DATE) });
  await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.clock.runFor(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  await page.evaluate(async () => {
    const m = await import('./src/core/fest.js');
    const rec = m.festRecord(window.__idle.state);
    Object.assign(rec, { cleared: 40, coins: 1240 });
    rec.fest.earned = 1180;
    rec.fest.summons = 30;
    window.__idle.ui.adviceArrow?.(); // la flèche dorée du conseil : elle ne doit jamais rester sur un écran plein cadre
  });
  const shot = async (name, opts = {}) => {
    await page.clock.runFor(1200);
    await closeAll(page);
    const info = await measure(page);
    const pcNoScroll = !phone && opts.noScroll;
    const ko = !info.open || info.overflowX || info.outside.length || (pcNoScroll && info.scrollY > 1) || info.arrow;
    console.log(`${tag} ${name}`, JSON.stringify(info));
    if (ko) fail(`${tag} ${name}`);
    await page.screenshot({ path: join(out, `${name}-${tag}.jpg`), type: 'jpeg', quality: 80 });
  };
  const hub = (t) => page.evaluate((tab) => import('./src/ui/fest-hub.js').then((m) => (window.__idle.ui.festHub ? m.festHubTab(window.__idle.ui, tab) : m.openFestHub(window.__idle.ui, tab))), t);
  const click = (action, value = '') => page.evaluate(([a, v]) => {
    const root = window.__idle.ui.root ?? document.getElementById('app');
    const b = document.createElement('button'); b.dataset.action = a; if (v) b.dataset.value = v;
    b.style.display = 'none'; root.appendChild(b); b.click(); b.remove();
  }, [action, value]);

  await hub('home'); await shot('evenement', { noScroll: true });
  await hub('map'); await shot('carte', { noScroll: true });
  for (const id of BOSSES) { await click('aurora-boss-view', id); await shot(`worldboss-${id}`, { noScroll: true }); }
  await hub('shop'); await shot('boutique', { noScroll: true });
  await hub('pass'); await shot('passe');
  await hub('calendar'); await shot('calendrier');
  for (const [mode, name] of [['rift', 'breche'], ['fishing', 'peche'], ['story', 'histoire'], ['missions', 'missions']]) {
    await hub('home');
    await click(`aurora-${mode}`);
    await shot(name);
    await click(`aurora-${mode}`, 'close');
  }
  // Vrais combats depuis l'écran World boss : bon boss chargé ; téléphone : jamais sur le héros, Aurorax lisible.
  for (const id of BOSSES) {
    await hub('boss');
    await click('aurora-boss-view', id);
    await page.evaluate(() => { window.__wbScene = null; });
    const open = await page.evaluate((bid) => { const b = document.querySelector(`.fh-attack[data-value="${bid}"]:not([disabled])`); if (b) b.click(); return Boolean(b); }, id);
    if (!open) { console.log(`${tag} combat ${id} : fermé ce jour-là (fenêtre du calendrier)`); continue; }
    await page.clock.runFor(2500);
    const o = await page.evaluate(() => {
      const s = window.__wbScene, d = s?.drawn;
      if (!d) return null;
      const box = s.look.box;
      const left = d.x + box[0] * d.k;
      return { boss: s.fight.bossId, phone: Boolean(s.phone), left: Math.round(left), hero: Math.round(s.heroX() + 14 * 1.4), share: Math.round((100 * box[2] * d.k) / s.r.width), covers: left < s.heroX() + 14 * 1.4 };
    });
    console.log(`${tag} combat ${id}`, JSON.stringify(o));
    if (!o || o.boss !== id) fail(`${tag} combat ${id} : mauvais boss`);
    else if (phone && (o.covers || (id === 'aurorax' && o.share < 35))) fail(`${tag} combat ${id} : cadrage téléphone`);
    if (phone || id === 'aurorax') await page.screenshot({ path: join(out, `combat-${id}-${tag}.jpg`), type: 'jpeg', quality: 80 });
    await page.evaluate(() => document.querySelector('.wb-quit')?.click());
    await page.clock.runFor(800);
    await page.evaluate(() => document.querySelector('.wb-close')?.click());
    await page.clock.runFor(500);
  }
  if (!phone) {
    await page.evaluate(() => import('./src/ui/fest-hub.js').then((m) => m.closeFestHub(window.__idle.ui)));
    await page.evaluate(() => window.__idle.ui.openTab('inventory'));
    await page.clock.runFor(1500);
    await closeAll(page);
    const eq = await page.evaluate(() => { const b = document.querySelector('#panel-body'); return { scrollY: b ? b.scrollHeight - b.clientHeight : -1, overflowX: document.documentElement.scrollWidth > window.innerWidth + 1, whos: Boolean(document.querySelector('.de-whos')) }; });
    console.log(`${tag} equipement`, JSON.stringify(eq));
    if (eq.overflowX || eq.scrollY > 1 || !eq.whos) fail(`${tag} équipement`);
    await page.screenshot({ path: join(out, `equipement-${tag}.jpg`), type: 'jpeg', quality: 80 });
  }
  if (errors.length) fail(`${tag} erreurs JS : ${[...new Set(errors)].slice(0, 3).join(' | ')}`);
  await ctx.close();
}
await app.close();
console.log(bad ? `${bad} défaut(s)` : '0 défaut');
process.exit(bad ? 1 : 0);

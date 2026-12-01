// v10.27.0 (F, G, H) : niveau d'équipe des compagnons, vérification des mises à jour, finitions (Carte, Apparences,
// fiche de Bram « Vie (Arène) », Classement/Guilde téléphone, Bastion PC).
//   node tools/shot-1027-misc.mjs [--sizes 1920x1080,2560x1440,390x844] [--out docs/screenshots/v10.27.0/misc] [--tag apres]
// Date : 01/12/2026. Partie de fin de jeu avec Bram et Hivria dans l'équipe (état modifié). GitHub simulé (page.route).
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { closeAll, makeOpt, parseSizes, startApp } from './lib-1013.mjs';

const opt = makeOpt(process.argv);
const sizes = parseSizes(opt('sizes', '1920x1080,2560x1440,390x844'));
const out = opt('out', 'docs/screenshots/v10.27.0/misc');
const tag = opt('tag', 'apres');
await mkdir(out, { recursive: true });
const app = await startApp();
let bad = 0;

// Réponses GitHub simulées : 'uptodate' (release = version lancée), 'preparing' (tag plus récent sans release), 'offline'.
async function mockGithub(page, mode) {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  const cur = await page.evaluate(() => window.__idle.ui.desktop?.version ?? '10.27.0').catch(() => '10.27.0');
  const [a, b, c] = cur.split('.').map(Number);
  const next = `${a}.${b}.${c + 1}`;
  await page.route(/api\.github\.com|data\.jsdelivr\.com/, async (route) => {
    await new Promise((r) => setTimeout(r, 1500)); // réseau lent : on voit « Vérification… »
    if (mode === 'offline') return route.abort('internetdisconnected');
    const url = route.request().url();
    if (url.includes('/tags')) return route.fulfill({ json: [{ name: `v${mode === 'preparing' ? next : cur}` }, { name: `v${cur}` }] });
    if (url.includes('/releases/latest')) return route.fulfill({ json: { tag_name: `v${cur}`, html_url: 'https://github.com/x/y', body: '', assets: [{ name: `IdleRPG-${cur}-setup.exe`, browser_download_url: 'https://github.com/x', size: 1 }] } });
    return route.fulfill({ json: { versions: [{ version: cur }] } });
  });
}

async function open(w, h) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date(2026, 11, 1, 15) });
  await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.clock.runFor(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  // Bram et Hivria possédés et dans l'équipe (niveau d'équipe 20).
  await page.evaluate(() => {
    const s = window.__idle.state;
    s.companions.owned.bram = { ...(s.companions.owned.bram ?? {}), stars: 3, level: 20, skills: { passive: 2, active: 1, ultimate: 1 } };
    s.companions.owned.hivria = { ...(s.companions.owned.hivria ?? {}), stars: 2, level: 20 };
    s.companions.equipped = ['bram', 'hivria', ...s.companions.equipped.filter((id) => id !== 'bram' && id !== 'hivria')].slice(0, 4);
    s.companions.teamLevel = { ally: 20, pet: 20 };
    window.__idle.ui.invalidate?.();
  });
  await page.clock.runFor(500);
  return { ctx, page, errors, phone };
}
const shot = async (page, name, w, h) => { await page.screenshot({ path: join(out, `${name}-${tag}-${w}x${h}.jpg`), type: 'jpeg', quality: 84 }); };
const tab = async (page, t) => { await page.evaluate((x) => { try { window.__idle.ui.openTab(x); } catch { /* */ } }, t); await page.clock.runFor(1500); await closeAll(page); await page.clock.runFor(300); };
const act = (page, action, value = '') => page.evaluate(([a, v]) => { const b = document.createElement('button'); b.dataset.action = a; b.dataset.value = v; (document.querySelector('#panel-body') ?? document.querySelector('#app')).appendChild(b); b.click(); b.remove(); }, [action, value]);
const text = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' | '), sel);

for (const [w, h] of sizes) {
  const { ctx, page, errors, phone } = await open(w, h);
  // F + H : Compagnons, fiche de Bram.
  await tab(page, 'companions');
  if (phone) await shot(page, 'compagnons-liste', w, h);
  await act(page, 'companion-sel', 'bram'); await page.clock.runFor(800);
  console.log(`${w}x${h} bram:`, await text(page, '.dc-slv, .dc-st3, .dc-prog, .dc-tlv, .mt-unit-lv, .m-stats2, .mt-prog'));
  await shot(page, 'compagnons-bram', w, h);
  await act(page, 'companion-sel', 'hivria'); await page.clock.runFor(800);
  await shot(page, 'compagnons-hivria', w, h);
  await closeAll(page); await page.keyboard.press('Escape');
  // G : Paramètres › Général, trois réponses GitHub simulées.
  await tab(page, 'options');
  for (const mode of ['uptodate', 'preparing', 'offline']) {
    await mockGithub(page, mode);
    await page.evaluate(() => { document.querySelector('[data-action="check-update"]')?.scrollIntoView({ block: 'center' }); });
    await page.evaluate(() => document.querySelector('[data-action="check-update"]')?.click());
    await page.clock.runFor(50);
    const busy = await text(page, '[data-action="check-update"]');
    if (mode === 'uptodate') await shot(page, 'maj-verification', w, h);
    for (let i = 0; i < 30; i++) { await page.clock.runFor(200); await page.waitForTimeout(150); }
    await page.evaluate(() => { document.querySelector('[data-action="check-update"]')?.scrollIntoView({ block: 'center' }); });
    const msg = await text(page, '.v1027-upd');
    console.log(`${w}x${h} maj ${mode}: bouton pendant="${busy}" → ${msg}`);
    if (!msg || /Pas encore/.test(msg)) { bad += 1; console.log('  ← pas de message'); }
    await shot(page, `maj-${mode}`, w, h);
  }
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  // H : Carte, Apparences, Bastion (PC), Classement et Guilde.
  await tab(page, 'campaign'); await shot(page, 'carte', w, h);
  await tab(page, 'looks'); await shot(page, 'apparences', w, h);
  await tab(page, 'camp');
  await page.evaluate(() => { const s = window.__idle.state; const ui = window.__idle.ui; const id = s.companions.equipped[0];
    ui.view.bastionView = 'map'; ui.view.bastionKick = { placed: [{ companionId: id, building: 'forge', pct: 12 }], build: null }; ui.invalidate(); });
  await page.clock.runFor(800);
  await shot(page, 'bastion', w, h);
  await tab(page, 'ranking'); await shot(page, 'classement', w, h);
  if (phone) { await page.evaluate(() => { const f = document.querySelector('#panel-body .mp-frame, #panel-body .m-frame, #panel-body'); if (f) f.scrollTop = 99999; }); await page.clock.runFor(300); await shot(page, 'classement-bas', w, h); }
  await tab(page, 'guild'); await shot(page, 'guilde', w, h);
  if (phone) { await page.evaluate(() => { const f = document.querySelector('#panel-body .mp-frame, #panel-body .m-frame, #panel-body'); if (f) f.scrollTop = 99999; }); await page.clock.runFor(300); await shot(page, 'guilde-bas', w, h); }
  if (errors.length) { bad += 1; console.log(w, h, errors.slice(0, 3)); }
  await ctx.close();
}
await app.close();
console.log(bad ? `${bad} problème(s)` : 'OK');
process.exit(bad ? 1 : 0);

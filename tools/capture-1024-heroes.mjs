// v10.24 lot 3 : captures de Bram et Hivria (dessins PixelLab) dans l'Invocation (bannière + révélation), l'Équipe,
// la Boutique de l'événement (« Copie : Bram »), l'écran Événements et le combat. Horloge au 05/01/2027.
//   node tools/capture-1024-heroes.mjs [--out docs/screenshots/v10.24] [--sizes 1920x1080,1366x768,390x844]
// v10.24.1 : --date 2027-04-05 --reveal nyx --tag avril (Orin et Nyx d'avril ; défaut : janvier, Hivria).
import { mkdir } from 'node:fs/promises';
import { makeOpt, parseSizes, startApp, closeAll, isPhoneSize, openTab } from './lib-1013.mjs';

const opt = makeOpt(process.argv.slice(2));
const out = opt('out', 'docs/screenshots/v10.24');
const sizes = parseSizes(opt('sizes', '1920x1080,1366x768,390x844'));
const [cy, cm, cd] = opt('date', '2027-01-05').split('-').map(Number);
const revealId = opt('reveal', 'hivria');
const suffix = opt('tag', '') ? `-${opt('tag', '')}` : '';
const REVEAL = { hivria: 'Hivria', nyx: 'Nyx' };
await mkdir(out, { recursive: true });
const app = await startApp();
const save = structuredClone(app.fixture);
save.companions.owned.bram = { stars: 2, level: 40 };
save.companions.owned.hivria = { stars: 1, level: 40 };
save.companions.owned.orin = { stars: 2, level: 40 }; // v10.24.1
save.companions.owned.nyx = { stars: 1, level: 40 };
save.companions.equipped = cm === 4 ? ['orin', 'nyx', 'ranger'] : ['bram', 'hivria', 'ranger'];
const act = (page, action, value = '') => page.evaluate(([a, v]) => {
  const b = document.createElement('button'); b.dataset.action = a; if (v) b.dataset.value = v;
  document.querySelector('#app').appendChild(b); b.click(); b.remove();
}, [action, value]);
let bad = 0;
try {
  for (const [w, h] of sizes) {
    const phone = isPhoneSize(w);
    const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date(cy, cm - 1, cd, 12).getTime() });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const missing = [];
    page.on('response', (r) => { if (r.status() >= 400 && /bram|hivria|orin|nyx/.test(r.url())) missing.push(r.url()); });
    await page.addInitScript((s) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', s); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(save));
    await page.goto(app.url);
    await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
    await page.waitForTimeout(6000);
    await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
    await closeAll(page);
    const tag = `${phone ? 'tel' : 'pc'}-${w}x${h}`;
    const shot = (n) => page.screenshot({ path: `${out}/${tag}-heros${suffix}-${n}.jpg`, type: 'jpeg', quality: 82 });
    await shot('combat');
    await openTab(page, 'summon'); await shot('invocation');
    await page.evaluate(async ([id, name]) => { const m = await import('/src/ui/summon-fx.js'); m.playSummonReveal([{ id, name, rarity: 'legendary', kind: 'ally', isNew: true }]); }, [revealId, REVEAL[revealId]]);
    await page.waitForTimeout(800); await page.click('.summon-fx').catch(() => {}); await page.waitForTimeout(1500); await shot('revelation');
    await page.evaluate(() => document.querySelector('.summon-fx')?.remove());
    await openTab(page, 'companions'); await shot('equipe');
    await act(page, 'close-panel'); await act(page, 'close-sheet'); await closeAll(page); await page.waitForTimeout(600);
    await act(page, 'fest-hub-open', 'shop'); await page.waitForTimeout(1200); await shot('boutique');
    await act(page, 'fest-hub-close'); await page.waitForTimeout(600);
    await act(page, 'events-open', 'now'); await page.waitForTimeout(1200); await shot('evenements');
    const n = errors.length + missing.length;
    if (n) console.log(tag, errors, missing);
    bad += n;
    await ctx.close();
  }
} finally { await app.close(); }
console.log(bad ? `${bad} défaut(s)` : '0 défaut');
process.exitCode = bad ? 1 : 0;

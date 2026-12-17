// v10.48 : captures de l'écran de combat (et d'onglets choisis) sur les 8 formats de l'audit v10.47.
//   node tools/audit-v1048/combat.mjs --tag avant|apres [--out docs/screenshots/v10.48/combat] [--sizes ...] [--tabs event,skills] [--lang fr|en|ko]
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { makeOpt, parseSizes, parseList, startApp, closeAll, openTab } from '../lib-1013.mjs';
import { audit1016Init } from '../audit-1016.mjs';
const opt = makeOpt(process.argv.slice(2));
const tag = opt('tag', 'apres'), out = resolve(opt('out', 'docs/screenshots/v10.48/combat'));
const tabs = parseList(opt('tabs', ''));
const lang = opt('lang', '');
const game = opt('game', 'endgame');
await mkdir(out, { recursive: true });
const app = await startApp();
const errs = [];
for (const [w, h] of parseSizes(opt('sizes', '360x640,390x844,412x915,844x390,800x600,1024x600,1366x768,1920x1080'))) {
  const mobile = Math.min(w, h) <= 500; // 844x390 = téléphone tenu à l'horizontale
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  await page.addInitScript(audit1016Init);
  const jsErrors = []; page.on('pageerror', (e) => jsErrors.push(e.message));
  await page.addInitScript(([save, lang, game]) => {
    if (sessionStorage.getItem('audit')) return;
    if (game === 'endgame') { const s = JSON.parse(save); if (lang) { s.settings = s.settings || {}; s.settings.lang = lang; } localStorage.setItem('idle-rpg.save', JSON.stringify(s)); }
    else localStorage.removeItem('idle-rpg.save');
    if (lang) localStorage.setItem('idle-rpg.lang', lang);
    sessionStorage.setItem('audit', '1');
  }, [JSON.stringify(app.fixture), lang, game]);
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.waitForTimeout(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${tag}-${w}x${h}-combat.png` });
  for (const t of tabs) {
    await closeAll(page); await openTab(page, t); await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/${tag}-${w}x${h}-${t}${lang ? '-' + lang : ''}.png` });
  }
  errs.push(...jsErrors.map((e) => `${w}x${h}: ${e}`));
  await ctx.close();
}
await app.close();
console.log(errs.length ? `ERREURS:\n${errs.join('\n')}` : '0 erreur JS', '\ncaptures :', out);

// v10.27.0 (B, D) : outils des captures de l'Expédition et des Défis (tools/shot-1027-fest.mjs).
// Partie de fin de jeu (tests/fixtures/endgame.json) avec Bram et Hivria dans l'équipe ; date : 01/12/2026 15 h
// (avant-première « La Nuit du Grand Gel » ouverte).
import { closeAll } from './lib-1013.mjs';

export async function openFest(app, w, h, { fresh = false, date = [2026, 11, 1, 15], calm = false } = {}) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? Number(process.env.PHONE_DPR ?? 1) : 1, ...(phone ? { isMobile: true, hasTouch: true } : {}), reducedMotion: calm ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });
  await page.clock.install({ time: new Date(...date) });
  if (!fresh) await page.addInitScript((save) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', save); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(app.fixture));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.clock.runFor(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  // Bram et Hivria dans l'équipe (avec deux compagnons de la partie).
  await page.evaluate(() => {
    const s = window.__idle.state;
    s.companions.owned.bram ??= { stars: 3, level: 20 };
    s.companions.owned.hivria ??= { stars: 3, level: 20 };
    s.companions.equipped = ['bram', 'hivria', ...s.companions.equipped.filter((id) => id !== 'bram' && id !== 'hivria')].slice(0, Math.max(3, s.companions.equipped.length));
    window.__idle.ui.invalidate();
  });
  await page.clock.runFor(9000); // annonce « Lien » (Bram + Hivria) terminée
  await closeAll(page);
  return { ctx, page, errors };
}

export const act = (page, action, value = '') => page.evaluate(([a, v]) => {
  const b = document.createElement('button'); b.dataset.action = a; b.dataset.value = v;
  (document.querySelector('.fest-hub') ?? document.querySelector('#app')).appendChild(b); b.click(); b.remove();
}, [action, value]);

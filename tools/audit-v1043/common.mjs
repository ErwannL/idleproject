import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); // v10.43 : playwright du dépôt (npm i --no-save playwright)
export const { chromium } = require('playwright');
export const REPO = process.env.REPO ?? new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
export const OUT = process.env.OUT ?? `${REPO}/.audit-out`; // v10.43 : dossier de sortie (non suivi)
const { startServer } = await import(`${REPO}/tools/serve.mjs`);
export async function start() {
  const server = await startServer(0);
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  return { server, url, browser, close: async () => { await browser.close(); server.close(); } };
}
export async function page(app, w, h, { save = null, fresh = true, phone = w <= 600 } = {}) {
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2.625 : 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/net::|Failed to load resource|ascendrya\.com/.test(m.text())) errors.push('console: ' + m.text().slice(0, 300)); });
  if (save) await p.addInitScript((s) => { if (!sessionStorage.getItem('a')) { localStorage.setItem('idle-rpg.save', s); sessionStorage.setItem('a', '1'); } }, save);
  else if (fresh) await p.addInitScript(() => { if (!sessionStorage.getItem('a')) { localStorage.clear(); sessionStorage.setItem('a', '1'); } });
  // v10.44 : QPREF=auto|high|medium|low impose le réglage « Qualité de la scène » (comparaison avant/après de la qualité auto)
  if (process.env.QPREF) await p.addInitScript((q) => { try { const k = 'idle-rpg.device'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || '{}'), sceneQuality: q })); } catch {} }, process.env.QPREF);
  await p.goto(app.url);
  await p.waitForFunction(() => window.__idle?.ui, null, { timeout: 60000 });
  return { p, ctx, errors, phone };
}
export const closeAll = (p) => p.evaluate(() => {
  document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"], #modal:not(.hidden) [data-action="offline-claim"]').forEach((b) => b.click());
  try { __idle.ui.closeModal(); } catch {}
  document.querySelectorAll('.prologue2, #boot, .tour').forEach((e) => e.remove());
});

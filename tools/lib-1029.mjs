import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, ''); // à placer dans tools/
const { startServer } = await import(ROOT + '/tools/serve.mjs');
export const { chromium } = createRequire(ROOT + '/package.json')('playwright');
export async function boot({ w = 412, h = 915, dpr = 2.625, save = null, out = '/tmp/shots/x' } = {}) {
  await mkdir(out, { recursive: true });
  const server = await startServer(0); const browser = await chromium.launch();
  const phone = w <= 600;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: phone, hasTouch: phone });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (save) { const s = typeof save === 'string' && !save.startsWith('{') ? await readFile(save, 'utf8') : save;
    await page.addInitScript((s) => { if (!sessionStorage.getItem('x')) { localStorage.setItem('idle-rpg.save', s); sessionStorage.setItem('x', '1'); } }, s); }
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.waitForTimeout(save ? 6000 : 3000);
  let n = 0;
  const shot = async (name, full = false) => { await page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 72, fullPage: full }); };
  const tap = async (sel) => { const r = await page.evaluate((sel) => { const e = typeof sel === 'string' ? [...document.querySelectorAll(sel)].find((e) => e.getBoundingClientRect().width > 0) : null; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + b.height / 2; const hit = document.elementFromPoint(x, y); return { x, y, blocked: hit && !e.contains(hit) ? (hit.className?.toString() || hit.tagName).slice(0, 50) : '' }; }, sel); if (!r) return 'absent'; await page.touchscreen.tap(r.x, r.y); await page.waitForTimeout(700); return r.blocked ? 'masqué par ' + r.blocked : 'ok'; };
  const closeAll = () => page.evaluate(() => { document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"], #modal:not(.hidden) [data-action="offline-claim"]').forEach((b) => b.click()); try { __idle.ui.closeModal(); } catch {} document.querySelectorAll('.prologue2, #boot, .tour').forEach((e) => e.remove()); });
  return { page, ctx, browser, server, errors, shot, tap, closeAll, close: async () => { await browser.close(); server.close(); } };
}
// Liste des éléments visibles qui en recouvrent d'autres / textes coupés dans une zone
export const audit = (page, root = 'body') => page.evaluate((root) => {
  const R = document.querySelector(root) ?? document.body; const out = { cut: [], tiny: [], offcenter: [] };
  for (const e of R.querySelectorAll('*')) {
    if (!e.offsetParent || !e.textContent.trim()) continue;
    const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); if (b.width < 2 || b.bottom < 0 || b.top > innerHeight) continue;
    const leaf = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
    if (leaf && e.scrollWidth > e.clientWidth + 2 && cs.overflow !== 'visible') out.cut.push(`${e.className || e.tagName}: « ${e.textContent.trim().slice(0, 40)} » (${e.scrollWidth}>${e.clientWidth}${cs.textOverflow === 'ellipsis' ? ' …' : ''})`);
    if (leaf && parseFloat(cs.fontSize) < 11) out.tiny.push(`${e.className || e.tagName}: « ${e.textContent.trim().slice(0, 30)} » ${cs.fontSize}`);
  }
  out.cut = [...new Set(out.cut)].slice(0, 25); out.tiny = [...new Set(out.tiny)].slice(0, 25);
  return out;
}, root);

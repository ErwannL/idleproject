// Scripts de l'audit v10.47 (dossier audit-v10.47/scripts), chemins rendus relatifs : lancer depuis la racine du dépôt.
// Sorties dans $AUDIT_OUT (défaut /tmp/audit) : shots/ et data/.
import { createRequire } from 'node:module';
const require = createRequire(process.cwd() + '/node_modules/');
export const { chromium } = require('playwright');
const { startServer } = await import(process.cwd() + '/tools/serve.mjs');
export async function start() {
  const server = await startServer(0);
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch({ args: ['--no-sandbox', '--enable-precise-memory-info'] });
  return { server, url, browser, close: async () => { await browser.close(); server.close(); } };
}
export async function page(app, w, h, { save = null, fresh = true, now = false } = {}) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const p = await ctx.newPage();
  const errors = [];
  p.on('crash', () => errors.push('CRASH renderer ' + new Date().toISOString())); p.on('close', () => console.log('PAGE CLOSED'));
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  if (save) await p.addInitScript(([s, now]) => { if (!sessionStorage.getItem('a')) { if (now) { const o = JSON.parse(s); o.lastSaved = Date.now(); s = JSON.stringify(o); } localStorage.setItem('idle-rpg.save', s); sessionStorage.setItem('a', '1'); } }, [save, now]);
  else if (fresh) await p.addInitScript(() => { if (!sessionStorage.getItem('a')) { localStorage.clear(); sessionStorage.setItem('a', '1'); } });
  await p.goto(app.url);
  await p.waitForFunction(() => window.__idle?.ui, null, { timeout: 60000 });
  return { p, ctx, errors, phone };
}
// Visible elements overlapping check: returns pairs of visible "floating" elements (bubbles/toasts) intersecting
export const overlapProbe = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.1 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
  const sel = '.toast, .res-bubble, .howto-card, .learn-card, .best-card, .news-bubble, .bubble, [class*="bubble"], [class*="toast"], #next-action, .tuto-tip, [class*="popup"], .unlock-card';
  const els = [...document.querySelectorAll(sel)].filter(vis).filter((e) => !e.parentElement?.closest(sel));
  const R = els.map((e) => ({ e, r: e.getBoundingClientRect(), n: (e.id ? '#' + e.id : '.' + [...e.classList].slice(0, 2).join('.')) + ' «' + (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50) + '»' }));
  const out = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i].r, b = R[j].r; const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (ix > 6 && iy > 6) out.push([R[i].n, R[j].n, Math.round(ix * iy)]); }
  return { count: R.length, list: R.map((x) => x.n), overlaps: out };
};
// Text overflow / offscreen / tiny targets in the open panel
export const uiProbe = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05; };
  const btns = [...document.querySelectorAll('button, [data-action], [role="button"]')].filter(vis);
  const small = [], off = [], covered = [], clipped = [], tinyText = [];
  for (const b of btns) {
    const r = b.getBoundingClientRect();
    const t = (b.textContent || b.getAttribute('aria-label') || b.title || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue;
    if (r.right > innerWidth + 2 || r.left < -2) off.push(t || b.className);
    if (Math.min(r.width, r.height) < 32) small.push(`${t || b.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
    const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    const top = document.elementFromPoint(cx, cy);
    if (top && top !== b && !b.contains(top) && !top.contains(b)) { const c = top.closest('button,[data-action]'); covered.push(`${t || b.className} ⟵ ${(c || top).className?.toString().slice(0, 30)} «${(c || top).textContent?.trim().slice(0, 25)}»`); }
  }
  for (const e of document.querySelectorAll('#panel-body *, #hud *, .m-body *')) {
    if (!vis(e) || e.children.length) continue;
    const cs = getComputedStyle(e);
    if (e.scrollWidth > e.clientWidth + 2 && (cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis') && e.textContent.trim()) clipped.push(e.textContent.trim().slice(0, 40));
    const fs = parseFloat(cs.fontSize); if (e.textContent.trim() && fs < 10) tinyText.push(`${fs}px «${e.textContent.trim().slice(0, 25)}»`);
  }
  return { buttons: btns.length, small: small.slice(0, 40), smallN: small.length, off, covered: covered.slice(0, 30), coveredN: covered.length, clipped: clipped.slice(0, 20), clippedN: clipped.length, tinyText: [...new Set(tinyText)].slice(0, 15), tinyN: tinyText.length };
};

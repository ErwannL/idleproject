// v10.31 site : erreurs JS (langues, extensions, bouton Copier) — test navigateur réel.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve('site');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
test('site.js : aucune variable locale « track »', () => {
  const src = fs.readFileSync(path.join(ROOT, 'site.js'), 'utf8');
  const decl = [...src.matchAll(/\b(?:const|let|var)\s+(?:\{[^}]*\btrack\b[^}]*\}|\[[^\]]*\btrack\b[^\]]*\]|track\b)/g)];
  assert.equal(decl.length, 1);
  assert.ok(!/\(\s*track\s*[,)=]|,\s*track\s*\)\s*=>/.test(src));
});
test('navigateur : langues, filtre des erreurs, bouton Copier', async (t) => {
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'); let f = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('{}'); }
    r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
  });
  await new Promise((r) => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}`;
  const br = await chromium.launch();
  t.after(async () => { await br.close(); srv.close(); });
  const open = async (failMode, init) => {
    const ctx = await br.newContext({ viewport: { width: 412, height: 915 } }); const page = await ctx.newPage();
    const out = { page, errs: [], sent: [], enHits: 0 };
    page.on('pageerror', (e) => out.errs.push(e.message));
    await page.addInitScript(() => { window.__ur = []; addEventListener('unhandledrejection', (e) => window.__ur.push(String(e.reason))); });
    if (init) await page.addInitScript(init);
    await page.route('**/api/site/track', (rt) => { out.sent.push(rt.request().postData() || ''); rt.fulfill({ status: 204 }); });
    await page.route('**/i18n/en.js*', (rt) => { out.enHits += 1; (failMode === 'always' || (failMode === 'once' && out.enHits === 1)) ? rt.abort() : rt.continue(); });
    await page.goto(base + '/?lang=en', { waitUntil: 'load' });
    return out;
  };
  const a = await open('always'); await a.page.waitForTimeout(5000);
  assert.deepEqual(a.errs, []); assert.deepEqual(await a.page.evaluate(() => window.__ur), []);
  assert.ok((await a.page.locator('h1').first().innerText()).length > 3);
  await a.page.screenshot({ path: process.env.SHOTS + '/crit1-always-fail.png' });
  const b = await open('once'); await b.page.waitForTimeout(3000);
  assert.deepEqual(b.errs, []); assert.ok(b.enHits >= 2);
  assert.ok(await b.page.evaluate(() => document.title.length > 5));
  await b.page.screenshot({ path: process.env.SHOTS + '/crit2-retry-ok.png' });
  const c = await open('none');
  await c.page.evaluate(() => { const e = new Error('Invalid call to menus.update(). Menu item not found.'); e.stack = 'Error: x\n    at moz-extension://abc/bg.js:1:1'; Promise.reject(e); });
  await c.page.evaluate(() => { const e = new Error('Invalid call to menus.update(). Menu item not found.'); e.stack = 'Error: x\n    at https://other.example/ext.js:1:1'; Promise.reject(e); });
  await c.page.waitForTimeout(500); await c.page.evaluate(() => dispatchEvent(new Event('pagehide'))); await c.page.waitForTimeout(500);
  assert.ok(!c.sent.join('').includes('menus.update'));
  await c.page.evaluate(() => { const e = new Error('vraie erreur site'); e.stack = `Error: vraie erreur site\n    at ${location.origin}/site.js:10:1`; Promise.reject(e); });
  await c.page.waitForTimeout(300); await c.page.evaluate(() => { dispatchEvent(new Event('pagehide')); document.dispatchEvent(new Event('visibilitychange')); });
  await c.page.waitForTimeout(500);
  assert.ok(c.sent.join('').includes('vraie erreur site'), 'vraie erreur envoyée');
  await c.page.screenshot({ path: process.env.SHOTS + '/crit3-4-filter.png' });
  const d = await open('none', () => { localStorage.setItem('ascendrya-myref', 'ABCDE'); });
  await d.page.evaluate(() => { document.documentElement.innerHTML; });
  const btn = d.page.locator('#inv-copy');
  if (await btn.count()) { await btn.click({ force: true }); await d.page.waitForTimeout(300); }
  assert.deepEqual(d.errs, []);
  await d.page.screenshot({ path: process.env.SHOTS + '/crit6-copy.png' });
  console.log('inv-copy présent:', await btn.count());
});

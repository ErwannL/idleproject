// v10.34 : Événement › Récompenses et chaque onglet de la fête (Expédition, World Boss, Brèche, Survie, Missions, Boutique, Défis),
// défilés tout en bas aux 4 tailles (partie de fin) : le dernier élément est entier, au-dessus du fondu et de la barre du bas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

let hasPlaywright = true;
try { createRequire(import.meta.url).resolve('playwright'); } catch { hasPlaywright = false; }

test('CSS : la grille de l\'Expédition (PC) prend la hauteur de son contenu', () => {
  assert.match(readFileSync('src/ui/v1033-fin-combat.css', 'utf8'), /fh-tab-adventure \.fh-adv \{ height: auto; min-height: max\(560px, 100%\); grid-template-rows: minmax\(560px, auto\); \}/);
});

// Défile la zone tout en bas ; renvoie le bas du dernier élément, le haut du fondu et le haut de la barre du bas.
const measure = () => {
  const rw = document.querySelector('#modal:not(.hidden) #modal-card .ev-rw-page');
  const host = rw || document.querySelector('.fest-hub .fh-main');
  if (!host) return { err: 'zone absente' };
  let z = host; while (z && !(z.scrollHeight > z.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(z).overflowY))) z = z.parentElement;
  z = z || host; z.scrollTop = z.scrollHeight;
  const zb = z.getBoundingClientRect(); const a = getComputedStyle(host, '::after');
  let lb = -1, last = '';
  for (const e of host.querySelectorAll('*')) { if (!e.offsetParent) continue; const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) continue; if (b.bottom > lb) { lb = b.bottom; last = e.className || e.tagName; } }
  const bars = [...document.querySelectorAll('.fest-hub .fh-nav')].filter((n) => n.offsetParent).map((n) => n.getBoundingClientRect().top).filter((t) => t > innerHeight / 2);
  const barTop = Math.min(zb.bottom, innerHeight, ...bars);
  const fadeTop = a.content !== 'none' ? zb.bottom - parseFloat(a.height) : barTop;
  return { last, lb: Math.round(lb), fadeTop: Math.round(fadeTop), barTop: Math.round(barTop) };
};

test('rendu réel : en bas de chaque zone, dernier élément entier, hors du fondu et de la barre (4 tailles)', { skip: !hasPlaywright && 'playwright absent', timeout: 900000 }, async () => {
  const { startApp, openGame } = await import('../tools/lib-1013.mjs');
  const app = await startApp(); const bad = [];
  try {
    for (const [w, h] of [[1920, 1080], [1366, 768], [390, 844], [360, 800]]) {
      const g = await openGame(app, 'endgame', w, h); const p = g.page;
      const close = async () => { for (let k = 0; k < 4; k++) { const c = await p.evaluate(() => { const b = [...document.querySelectorAll('#modal [data-action="close-modal"],.fh-close,.ev-close')].find((e) => e.offsetParent); if (b) { b.click(); return true; } return false; }); if (!c) break; await p.waitForTimeout(400); } };
      const page = async () => { await close(); await p.evaluate(() => __idle.ui.openTab('event', { eventDoors: true })); await p.waitForTimeout(900); await p.evaluate(() => document.querySelector('[data-action="event-page-open"]')?.click()); await p.waitForTimeout(1100); };
      const act = async (s) => { const ok = await p.evaluate((q) => { const e = document.querySelector(q); if (!e) return false; e.click(); return true; }, s); await p.waitForTimeout(1200); return ok; };
      const check = async (n) => { const m = await p.evaluate(measure); if (m.err || m.lb > m.fadeTop + 0.5 || m.lb > m.barTop) bad.push(`${w}x${h} ${n} ${JSON.stringify(m)}`); };
      // v10.48 (audit v10.47, n° 12) : en décembre, la fête du mois est le Festival des Aurores (pas de page de grand événement :
      // ni « Récompenses » ni onglets .fh-nav) ; on contrôle alors le bas de chacun de ses écrans de la même façon.
      await close(); await p.evaluate(() => __idle.ui.openTab('event', { eventDoors: true })); await p.waitForTimeout(900);
      if (await p.evaluate(() => Boolean(document.querySelector('#panel .fest-aurora')))) {
        await act('#panel [data-action="fest-hub-open"]');
        await act('.fh-aurora [data-action="aurora-tab"][data-value="home"]');
        const tabs = await p.evaluate(() => [...new Set([...document.querySelectorAll('.fh-aurora .fh-main [data-action="aurora-tab"]')].map((e) => e.dataset.value))].filter((v) => v !== 'home'));
        assert.ok(tabs.length >= 4, `${w}x${h} écrans du Festival : ${tabs}`);
        for (const t of ['home', ...tabs]) {
          await act('.fh-aurora [data-action="aurora-tab"][data-value="home"]');
          if (t !== 'home') await act(`.fh-aurora .fh-main [data-action="aurora-tab"][data-value="${t}"]`);
          await check(`Festival ${t}`);
        }
        await g.ctx.close();
        continue;
      }
      await page(); assert.ok(await act('[data-action="event-page-rewards"]')); await check('Récompenses');
      for (const t of ['adventure', 'boss', 'rift', 'survival', 'missions', 'shop', 'challenges']) {
        await page(); await act('.ev-tile.t-adventure');
        if (!(await act(`[data-action="fest-hub-tab"][data-value="${t}"]`))) await act(`[data-value="${t}"]`);
        await check(t);
        if (t === 'challenges' && w <= 390) { // Défis : chaque élément de la rangée « Récompense » tient entièrement dans sa carte
        const out = await p.evaluate(() => {
          const r = [];
          for (const c of document.querySelectorAll('.fest-hub .fd-card')) {
            const cb = c.getBoundingClientRect();
            for (const e of c.querySelectorAll('.fd-gift, .fd-gift *')) {
              const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) continue;
              if (b.left < cb.left - 0.5 || b.right > cb.right + 0.5 || b.top < cb.top - 0.5 || b.bottom > cb.bottom + 0.5) r.push(`${c.getAttribute('aria-label')} ${e.className || e.tagName} ${Math.round(b.right)}>${Math.round(cb.right)}`);
              if (e.matches('small, b') && parseFloat(getComputedStyle(e).fontSize) < 12) r.push(`${c.getAttribute('aria-label')} police < 12 px`);
            }
          }
          return { n: document.querySelectorAll('.fest-hub .fd-card').length, r };
        });
        assert.ok(out.n > 0, `${w}x${h} aucune carte Défis`);
        for (const x of out.r) bad.push(`${w}x${h} Défis hors carte : ${x}`);
        }
      }
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.deepEqual(bad, []);
});

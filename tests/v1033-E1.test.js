// v10.33.0 (E.1) : pour chaque menu, sur 4 tailles, partie de fin et partie neuve :
//   - aucun bouton doré sous la barre du bas (une fois défilé au plus bas, il est atteignable : rien ne le recouvre) ;
//   - aucun texte coupé par « … » (text-overflow: ellipsis et scrollWidth > clientWidth) ;
//   - aucune carte d'info / d'apprentissage posée sur le héros.
// Rapport des échecs : mettre V1033_E1_OUT=/chemin/E1-echecs.md pour l'écrire.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { ALL_TABS, startApp, openGame, closeAll } from '../tools/lib-1013.mjs';

const SIZES = [[1920, 1080], [1366, 768], [390, 844], [360, 800]];
const GAMES = ['endgame', 'fresh'];

function inPage() {
  const out = [];
  const nm = (e) => `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} « ${(e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 28)} »`;
  const shown = (e) => {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    for (let n = e; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    }
    return true;
  };
  const scope = document.querySelector('#modal:not(.hidden)') ?? document.querySelector('#panel');
  // 1. boutons dorés vs barre du bas (#tabs quand elle est horizontale et en bas)
  const tabs = document.querySelector('#tabs');
  const tr = tabs?.getBoundingClientRect();
  const barTop = tr && shown(tabs) && tr.width > tr.height && tr.top > innerHeight / 2 ? tr.top : innerHeight;
  const sel = '.m-btn-gold, .btn-gold, [class*="btn-gold"]';
  for (const b of scope ? scope.querySelectorAll(sel) : []) {
    if (!shown(b)) continue;
    b.scrollIntoView({ block: 'nearest' });
    const r = b.getBoundingClientRect();
    const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    const hit = document.elementFromPoint(cx, cy);
    if (r.bottom > barTop + 1) out.push({ k: 'or-sous-barre', msg: `${nm(b)} bas ${Math.round(r.bottom)} > barre ${Math.round(barTop)} (au plus bas du conteneur)` });
    else if (r.top >= innerHeight || (hit && !b.contains(hit) && !hit.contains(b))) out.push({ k: 'or-inatteignable', msg: `${nm(b)} recouvert par ${hit ? nm(hit) : 'rien'}` });
  }
  // 2. texte coupé par ellipsis
  for (const e of document.querySelectorAll('#panel *, #modal:not(.hidden) *, #topbar *, #tabs *')) {
    if (!e.textContent.trim() || !shown(e) || e.closest('.mq, .mq-box')) continue;
    const cs = getComputedStyle(e);
    if (cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.push({ k: 'ellipsis', msg: `${nm(e)} ${e.scrollWidth}>${e.clientWidth}` });
  }
  // 3. cartes posées sur le héros
  const rd = window.__idle?.renderer, cv = document.querySelector('#scene');
  if (rd && cv && rd.layout?.heroH && Number.isFinite(rd.heroScreenX)) {
    const c = cv.getBoundingClientRect(), s = rd.scale || 1, h = rd.layout.heroH * s;
    const hero = { l: c.left + rd.heroScreenX - h * 0.35, r: c.left + rd.heroScreenX + h * 0.35, b: c.top + rd.groundY * s, t: c.top + rd.groundY * s - h };
    for (const e of document.querySelectorAll('.learn-card, .howto-card, .res-bubble, .best-card, .info-card, .news-line, #tuto-layer .tuto-bubble, .bastion-card, .tour')) {
      if (!shown(e)) continue;
      const r = e.getBoundingClientRect();
      if (r.left < hero.r && r.right > hero.l && r.top < hero.b && r.bottom > hero.t) out.push({ k: 'carte-sur-héros', msg: `${nm(e)} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] sur héros [${Math.round(hero.l)},${Math.round(hero.t)},${Math.round(hero.r)},${Math.round(hero.b)}]` });
    }
  }
  return out;
}

test('v10.33 E.1 : chaque menu, 4 tailles, 2 parties : or sous la barre, texte en « … », carte sur le héros', { timeout: 175000 }, async () => {
  const app = await startApp();
  const fails = [];
  try {
    for (const game of GAMES) {
      await Promise.all(SIZES.map(async ([w, h]) => {
        const { page, jsErrors } = await openGame(app, game, w, h);
        const size = `${w}x${h}`;
        for (const tab of ['(combat)', ...ALL_TABS]) {
          if (tab !== '(combat)') {
            const ok = await page.evaluate((t) => { try { __idle.ui.openTab(t, t === 'event' ? { eventDoors: true } : null); } catch { /* inconnu */ } return true; }, tab).then(() => page.waitForTimeout(450)).then(() => page.evaluate((t) => __idle.ui.tab === t && !document.querySelector('#panel')?.classList.contains('hidden'), tab));
            if (!ok) { await closeAll(page); continue; } // pas débloqué
          }
          for (const it of await page.evaluate(inPage)) fails.push({ game, size, tab, ...it });
          await closeAll(page);
        }
        if (jsErrors.length) fails.push({ game, size, tab: '-', k: 'erreur-js', msg: jsErrors[0] });
        await page.context().close();
      }));
    }
  } finally { await app.close(); }
  const uniq = [...new Map(fails.map((f) => [`${f.game}|${f.size}|${f.tab}|${f.k}|${f.msg}`, f])).values()];
  if (process.env.V1033_E1_OUT) {
    const rows = uniq.map((f) => `- [${f.k}] menu **${f.tab}**, ${f.size}, partie ${f.game} : ${f.msg}`);
    writeFileSync(process.env.V1033_E1_OUT, `# E.1 : échecs (${uniq.length})\n\n${rows.join('\n') || 'aucun'}\n`);
  }
  assert.equal(uniq.length, 0, `${uniq.length} échec(s) :\n${uniq.slice(0, 40).map((f) => `${f.k} ${f.tab} ${f.size} ${f.game} ${f.msg}`).join('\n')}`);
});

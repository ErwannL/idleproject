// v10.33.1 (fin Boutique / Objectifs / Forge) : rien caché sous le pied doré. Mesure réelle aux 4 tailles (partie de fin) :
// chaque liste défilée jusqu'en bas, son dernier élément est entier au-dessus du pied doré et de la barre du bas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const SIZES = [[1920, 1080], [1366, 768], [390, 844], [360, 800]];
const TABS = ['shop', 'daybook', 'inventory', 'forge'];

// Défile chaque zone qui défile du panneau jusqu'en bas ; renvoie les zones dont le dernier élément touche un pied ou sort de la zone.
const bottomCheck = (page) => page.evaluate(() => {
  const foots = [...document.querySelectorAll('#panel .gold-dock, #panel-foot, #tabs')].filter((e) => e.getBoundingClientRect().height > 0);
  const scs = [...document.querySelectorAll('#panel *')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 100);
  for (const sc of scs) sc.scrollTop = sc.scrollHeight;
  return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const bad = [];
    for (const sc of scs) {
      const sb = sc.getBoundingClientRect();
      const els = [...sc.querySelectorAll('*')].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 4 && b.width > 4 && !e.closest('.gold-dock, #panel-foot') && !e.children.length && getComputedStyle(e).visibility !== 'hidden'; });
      let last = null; for (const e of els) if (!last || e.getBoundingClientRect().bottom > last.getBoundingClientRect().bottom) last = e;
      if (!last) continue;
      const lb = last.getBoundingClientRect();
      const hit = foots.filter((f) => !f.contains(last)).map((f) => f.getBoundingClientRect()).some((f) => f.top < lb.bottom - 1 && f.bottom > lb.top && f.left < lb.right && f.right > lb.left);
      if (hit || lb.bottom > sb.bottom + 1) bad.push(`${sc.id || sc.className} › ${last.textContent.trim().slice(0, 30)} (bas ${Math.round(lb.bottom)}, zone ${Math.round(sb.bottom)})`);
    }
    r(bad);
  })));
});

test('Boutique, Objectifs, Équipement, Forge (4 tailles, chaque mode) : le dernier élément de chaque liste est au-dessus du pied doré', { timeout: 600000 }, async () => {
  const { startApp, openGame, openTab, listModes, clickMode } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  const errs = [];
  try {
    for (const [w, h] of SIZES) {
      const g = await openGame(app, 'endgame', w, h);
      for (const t of TABS) {
        assert.ok(await openTab(g.page, t), `${w}x${h} : ${t} ouvert`);
        const modes = [null, ...await listModes(g.page)];
        for (const m of modes) {
          if (m) { await openTab(g.page, t); await clickMode(g.page, m); }
          for (const b of await bottomCheck(g.page)) errs.push(`${w}x${h} ${t}${m ? ` › ${m.label}` : ''} : ${b}`);
        }
      }
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.deepEqual(errs, []);
});

test('Objectifs (PC 1920/1366) : « Ça dort » amené à l\'écran reste entier au-dessus du pied doré', { timeout: 300000 }, async () => {
  const { startApp, openGame, openTab } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  try {
    for (const [w, h] of SIZES.filter(([x]) => x > 600)) {
      const g = await openGame(app, 'endgame', w, h);
      assert.ok(await openTab(g.page, 'daybook'));
      const r = await g.page.evaluate(() => new Promise((res) => {
        const s = document.querySelector('#panel .mp-sleep'); if (!s) { res(null); return; }
        s.scrollIntoView({ block: 'end' });
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const d = s.closest('.mp-frame')?.querySelector(':scope > .gold-dock');
          res({ sleep: s.getBoundingClientRect().bottom, dock: d ? d.getBoundingClientRect().top : Infinity });
        }));
      }));
      if (r) assert.ok(r.sleep <= r.dock + 1, `${w}x${h} : « Ça dort » (bas ${r.sleep}) sous le pied doré (haut ${r.dock})`);
      await g.ctx.close();
    }
  } finally { await app.close(); }
});

test('Forge › Fusionner (téléphone, aucun groupe) : la règle « 5 objets de la même place… » n\'est dite qu\'une fois (pied doré)', () => {
  const src = readFileSync(new URL('../src/ui/panels/forge.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('function phoneFuse'), src.indexOf('const keep = fusionKeep', src.indexOf('function phoneFuse')));
  const noGroups = body.split('\n').find((l) => l.includes('if (!groups.length)'));
  assert.ok(noGroups && !/même place/.test(noGroups), 'la carte sans groupe ne répète pas la règle du pied');
  assert.match(readFileSync(new URL('../src/ui/primary-action.js', import.meta.url), 'utf8'), /forgeFuse: \['Voir mon équipement', 'inventory', null, 'Il faut 5 objets de la même place et de la même rareté'\]/);
  const css = readFileSync(new URL('../src/ui/v1033-fin-boutique.css', import.meta.url), 'utf8');
  assert.match(css, /scroll-padding-bottom: 96px/);
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /v1033-fin-boutique\.css/);
});

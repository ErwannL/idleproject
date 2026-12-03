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

test('Forge › Fusionner (PC et téléphone, 4 tailles) : la règle « … de la même place et de la même rareté » n\'est écrite qu\'une fois à l\'écran', { timeout: 300000 }, async () => {
  const { startApp, openGame, openTab, listModes, clickMode } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  const errs = [];
  try {
    for (const game of ['endgame', 'fresh']) for (const [w, h] of SIZES) {
      const g = await openGame(app, game, w, h);
      assert.ok(await openTab(g.page, 'forge'));
      const m = (await listModes(g.page)).find((x) => /Fusionner/.test(x.label));
      if (m) await clickMode(g.page, m);
      const n = await g.page.evaluate(() => (document.querySelector('#panel').innerText.match(/même place et de la même rareté/g) ?? []).length);
      if (n !== 1) errs.push(`${game} ${w}x${h} : ${n} fois`);
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.deepEqual(errs, []);
});

test('Forge › Fusionner (avec ou sans groupe) : la ligne « maintenant » et la raison du pied ne répètent pas la règle', () => {
  const src = readFileSync(new URL('../src/ui/panels/forge.js', import.meta.url), 'utf8');
  const fuseLine = src.slice(src.indexOf('    fuse: sure ?'), src.indexOf('    craft: full ?'));
  assert.doesNotMatch(fuseLine, /même place/, 'ligne « maintenant » de la carte 3 (PC)');
  const pa = readFileSync(new URL('../src/ui/primary-action.js', import.meta.url), 'utf8');
  assert.doesNotMatch(pa.split('\n').find((l) => l.includes('forgeFuse:')), /même place/, 'raison du pied doré');
  const phone = src.slice(src.indexOf('function phoneFuse'), src.indexOf('function phoneCraft') > 0 ? src.indexOf('function phoneCraft') : undefined);
  assert.equal((phone.match(/même place/g) ?? []).length, 1, 'téléphone : une seule phrase, avec ou sans groupe');
  const css = readFileSync(new URL('../src/ui/v1033-fin-boutique.css', import.meta.url), 'utf8');
  assert.match(css, /scroll-padding-bottom: 96px/);
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /v1033-fin-boutique\.css/);
});

test('Objectifs (PC 1920/1366) : chaque titre de section atteint par défilement est entier, et au repos aucun texte n\'est à moitié sous le pied', { timeout: 300000 }, async () => {
  const { startApp, openGame, openTab } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  const errs = [];
  try {
    for (const [w, h] of SIZES.filter(([x]) => x > 600)) {
      const g = await openGame(app, 'endgame', w, h);
      assert.ok(await openTab(g.page, 'daybook'));
      const r = await g.page.evaluate(async () => {
        const out = []; const fr = document.querySelector('#panel .mp-frame'); const dock = fr?.querySelector(':scope > .gold-dock');
        const raf = () => new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
        const straddle = (tag) => { if (!dock) return; const d = dock.getBoundingClientRect();
          for (const e of fr.querySelectorAll('b, small, span, p, h3, h4, .mp-sub')) { if (dock.contains(e) || !e.textContent.trim() || e.children.length) continue; const b = e.getBoundingClientRect(); if (b.height < 4) continue;
            if (b.top < d.bottom - 1 && b.bottom > d.top + 1 && b.left < d.right && b.right > d.left) out.push(`${tag} : « ${e.textContent.trim().slice(0, 24)} » sous le pied`); } };
        for (const h of fr.querySelectorAll('.obj-sec > .mp-sub, .mp-sleep > small')) {
          for (const block of ['start', 'end']) { h.scrollIntoView({ block }); await raf(); straddle(`titre ${h.textContent.trim().slice(0, 16)} (${block})`); }
        }
        for (const f of [0, 0.25, 0.5, 0.75, 1]) { fr.scrollTop = (fr.scrollHeight - fr.clientHeight) * f; await raf(); straddle(`repos ${f}`); }
        return out;
      });
      errs.push(...r.map((x) => `${w}x${h} ${x}`));
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.deepEqual(errs, []);
});

// v10.33.1 (fin Boutique / Objectifs / Forge) : rien caché sous le pied doré. Mesure réelle aux 4 tailles (partie de fin) :
// chaque liste défilée jusqu'en bas, son dernier élément est entier au-dessus du pied doré et de la barre du bas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const SIZES = [[1920, 1080], [1366, 768], [390, 844], [360, 800]];
const TABS = ['shop', 'daybook', 'inventory', 'forge', 'encyclopedia', 'stats', 'options'];

// Pose chaque zone qui défile du panneau à la fraction `f` (0 = repos, 0.5 = défilé, 1 = bas) et relève les défauts :
// - un élément lisible coupé par un pied (pied doré, #panel-foot, barre du bas) ;
// - un élément lisible coupé net par le bas de sa zone qui défile sans fondu (mask-image) ;
// - en bas (f = 1), le dernier élément pas entier au-dessus du pied et du fondu.
const restCheck = (page, f) => page.evaluate((f) => {
  const foots = [...document.querySelectorAll('#panel .gold-dock, #panel-foot, #tabs')].filter((e) => e.getBoundingClientRect().height > 0);
  const scs = [...document.querySelectorAll('#panel *')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 100);
  for (const sc of scs) sc.scrollTop = (sc.scrollHeight - sc.clientHeight) * f;
  return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const bad = [];
    const leaves = [...document.querySelectorAll('#panel-body *')].filter((e) => { if (e.children.length || !e.textContent.trim()) return false; const b = e.getBoundingClientRect(); return b.height > 4 && b.width > 4 && getComputedStyle(e).visibility !== 'hidden'; });
    // partie visible : le rectangle coupé par chaque ancêtre qui rogne (une partie cachée par le défilement ne compte pas)
    const vis = (e) => { const r = e.getBoundingClientRect(); let t = r.top, bo = r.bottom; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflowY !== 'visible' || cs.overflowX !== 'visible') { const ar = a.getBoundingClientRect(); t = Math.max(t, ar.top); bo = Math.min(bo, ar.bottom); } } return { top: t, bottom: bo, left: r.left, right: r.right, height: bo - t }; };
    for (const e of leaves) {
      const b = vis(e); if (b.height < 4) continue;
      for (const ft of foots) { if (ft.contains(e)) continue; const d = ft.getBoundingClientRect(); if (b.top < d.top - 1 && b.bottom > d.top + 1 && b.left < d.right && b.right > d.left) bad.push(`« ${e.textContent.trim().slice(0, 24)} » coupé par ${ft.id || ft.className}`); }
    }
    for (const sc of scs) {
      const sb = sc.getBoundingClientRect(); const masked = getComputedStyle(sc).maskImage !== 'none' || getComputedStyle(sc).webkitMaskImage !== 'none';
      if (f < 1 && !masked && leaves.some((e) => { if (!sc.contains(e)) return false; const b = e.getBoundingClientRect(); return b.top < sb.bottom - 1 && b.bottom > sb.bottom + 1; })) bad.push(`${sc.id || sc.className} : texte coupé net en bas, sans fondu`);
      if (f === 1) {
        const els = [...sc.querySelectorAll('*')].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 4 && b.width > 4 && !e.closest('.gold-dock, #panel-foot') && !e.children.length && getComputedStyle(e).visibility !== 'hidden'; });
        let last = null; for (const e of els) if (!last || e.getBoundingClientRect().bottom > last.getBoundingClientRect().bottom) last = e;
        if (!last) continue;
        const lb = last.getBoundingClientRect();
        const hit = foots.filter((ft) => !ft.contains(last)).map((ft) => ft.getBoundingClientRect()).some((d) => d.top < lb.bottom - 1 && d.bottom > lb.top && d.left < lb.right && d.right > lb.left);
        const fade = masked ? 28 : 0;
        if (hit || lb.bottom > sb.bottom - fade + 1) bad.push(`${sc.id || sc.className} › dernier « ${last.textContent.trim().slice(0, 30)} » (bas ${Math.round(lb.bottom)}, zone ${Math.round(sb.bottom)}, fondu ${fade})`);
      }
    }
    r([...new Set(bad)]);
  })));
}, f);

test('Boutique, Objectifs, Équipement, Forge, Encyclopédie, Statistiques, Options (4 tailles, chaque mode, au repos / défilé / en bas) : rien de lisible coupé par un pied ou net par un bord', { timeout: 1200000 }, async () => {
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
          for (const f of [0, 0.5, 1]) for (const b of await restCheck(g.page, f)) errs.push(`${w}x${h} ${t}${m ? ` › ${m.label}` : ''} @${f} : ${b}`);
        }
      }
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.deepEqual(errs, []);
});

test('Forge › Fusionner (PC et téléphone, 4 tailles) : la règle « … de la même place et de la même rareté » n\'est écrite qu\'une fois à l\'écran', { timeout: 300000 }, async () => {
  const { startApp, openGame, openTab, listModes, clickMode, closeAll } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  const errs = []; let seenGroups = false;
  try {
    for (const game of ['endgame', 'fresh', 'groups']) for (const [w, h] of SIZES) {
      const g = await openGame(app, game === 'fresh' ? 'fresh' : 'endgame', w, h);
      if (game === 'groups') await g.page.evaluate(() => { // avec groupes : 6 copies Rares d'un même objet, non portées
        // La sauvegarde endgame a un sac VIDE : ce qu'il contient ici dépend du butin tombé pendant l'attente (moins sous charge).
        // Modèle = toujours un vrai objet (l'arme portée, baseId connu) : un faux objet sans baseId faisait planter le rendu de la
        // Forge (itemBase(undefined).signature) → panneau vide → « 0 fois » au hasard.
        const st = __idle.state; st.ui.autoRecycle = 'off';
        const src = { ...st.equipment.weapon, upgrades: 0, boosts: {} };
        for (let k = 0; k < 6; k++) st.inventory.push({ ...src, rarity: 'rare', locked: false, uid: `t${k}`, id: `t${k}-${Date.now()}` });
        __idle.ui.render?.();
      });
      if (game === 'fresh') await g.page.evaluate(() => { const st = __idle.state; st.stage = 21; st.maxStage = Math.max(st.maxStage, 21); st.autoAdvance = false; __idle.ui.render?.(); }); // partie neuve, étape 21
      let open = await openTab(g.page, 'forge');
      if (open && !await g.page.$('#panel-body [data-action="forge-seg"][data-value="fuse"]')) { await closeAll(g.page); open = await openTab(g.page, 'forge'); } // une fenêtre (nouvel objet…) a pu passer devant
      if (!open) { await g.ctx.close(); continue; } // Forge pas encore ouverte
      const m = (await listModes(g.page)).find((x) => /Fusionner/.test(x.label));
      if (m) await clickMode(g.page, m);
      await g.page.waitForFunction(() => __idle.ui.view.forgeSeg === 'fuse' && /Fusionner/.test(document.querySelector('#panel-body [data-action="forge-seg"][data-value="fuse"][aria-pressed="true"], #panel-body .on[data-value="fuse"], #panel-body .active[data-value="fuse"]')?.textContent ?? ''), null, { timeout: 5000 }).catch(() => {});
      await g.page.waitForTimeout(600);
      await g.page.waitForFunction(() => /même place/.test(document.querySelector('#panel')?.innerText ?? ''), null, { timeout: 4000 }).catch(() => {}); // rendu du mode
      const n = await g.page.evaluate(() => (document.querySelector('#panel').innerText.replace(/\s+/g, ' ').match(/même place et de la même rareté/g) ?? []).length);
      if (g.jsErrors.length) errs.push(`${game} ${w}x${h} : erreur JS ${g.jsErrors[0]}`);
      const grp = await g.page.evaluate(() => !!document.querySelector('#panel [data-action="fuse"], #panel [data-action="fuse-all"], #panel [data-action="fuse-open"]'));
      if (n !== 1) errs.push(`${game}${grp ? ' (groupes)' : ''} ${w}x${h} : ${n} fois`);
      if (game === 'groups') seenGroups ||= grp;
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.ok(seenGroups, 'le cas « avec groupes » a bien été affiché');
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

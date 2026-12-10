// v10.34 (listes) : Boutique, Objectifs, Forge, Encyclopédie, Statistiques, Options — aucune coupe nette en haut ni en bas d'une zone qui défile.
// Mesure réelle aux 4 tailles, partie de fin, partie neuve étape 21 et Forge avec groupes de fusion ; chaque mode, au repos / à mi-défilement / en bas.
// Une ligne de texte ou une carte (bord, fond) à cheval sur le haut ou le bas d'une zone qui défile doit être sous un fondu d'au moins 24 px
// (lu dans mask-image) ; en bas de la liste, le fondu bas est effacé et le dernier élément est entier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const SIZES = [[1920, 1080], [1366, 768], [390, 844], [360, 800]];
const TABS = ['shop', 'daybook', 'forge', 'encyclopedia', 'stats', 'options'];
const MIN_FADE = 24;

const edgeCheck = (page, f) => page.evaluate(({ f, MIN_FADE }) => {
  const scs = [...document.querySelectorAll('#panel *')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 60);
  // Course de mesure : un rendu du jeu (tick, « il y a 7 s »…) ou la fin d'une entrée d'onglet peut changer la hauteur du contenu ou
  // relancer les animations après le défilement ; la position visée est alors dépassée et le fondu (piloté par le défilement,
  // une image de retard) ne correspond plus. On re-défile et on attend que hauteur, position et fondu soient stables sur 3 images de suite.
  const place = () => { for (const sc of scs) sc.scrollTop = (sc.scrollHeight - sc.clientHeight) * f; };
  const sig = () => scs.map((sc) => `${sc.scrollHeight}|${sc.clientHeight}|${Math.round(sc.scrollTop)}|${getComputedStyle(sc).maskImage}|${sc.getAnimations().filter((a) => a.pending).length}`).join(';');
  const settle = () => new Promise((done) => {
    let last = '', same = 0, frames = 0;
    const step = () => { place(); const s = sig(); same = s === last ? same + 1 : 0; last = s;
      if (same >= 3 || ++frames > 120) done(); else requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  return settle().then(() => new Promise((r) => requestAnimationFrame(() => {
    const bad = [];
    for (const sc of scs) {
      const cs = getComputedStyle(sc); const m = String(cs.maskImage !== 'none' ? cs.maskImage : cs.webkitMaskImage);
      const top = +(m.match(/^linear-gradient\((?:to bottom, )?(?:rgba\(0, 0, 0, 0\)|transparent) 0px, rgb\(0, 0, 0\) (\d+(?:\.\d+)?)px/)?.[1] ?? 0);
      const bot = +(m.match(/calc\(100% - (\d+(?:\.\d+)?)px\), (?:rgba\(0, 0, 0, 0\)|transparent)\)$/)?.[1] ?? 0);
      const sb = sc.getBoundingClientRect();
      const seen = (e) => { const s = getComputedStyle(e); if (s.visibility === 'hidden' || +s.opacity === 0) return false; const b = e.getBoundingClientRect(); if (b.height < 6 || b.width < 6) return false;
        if (!e.children.length && e.textContent.trim()) return true; // ligne de texte
        return b.height > 12 && (parseFloat(s.borderTopWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor)); }; // carte
      const els = [...sc.querySelectorAll('*')].filter(seen);
      const name = (e) => (e.textContent.trim().slice(0, 24) || e.className.toString().slice(0, 24));
      const cutTop = els.find((e) => { const b = e.getBoundingClientRect(); return b.top < sb.top - 1 && b.bottom > sb.top + 2; });
      const cutBot = els.find((e) => { const b = e.getBoundingClientRect(); return b.top < sb.bottom - 2 && b.bottom > sb.bottom + 1; });
      const id = (sc.id || sc.className).toString().slice(0, 30);
      if (cutTop && top < MIN_FADE) bad.push(`${id} : « ${name(cutTop)} » coupé net en haut (fondu ${top} px)`);
      if (cutBot && bot < MIN_FADE) bad.push(`${id} : « ${name(cutBot)} » coupé net en bas (fondu ${bot} px)`);
      if (f === 1 && sc.scrollHeight - sc.clientHeight > 60) { // en bas : plus de fondu bas, dernier élément entier
        if (bot > 1) bad.push(`${id} : en bas de la liste, le fondu bas reste (${bot} px)`);
        if (cutBot) bad.push(`${id} : en bas de la liste, « ${name(cutBot)} » coupé`);
      }
      if (f === 0 && top > 1) bad.push(`${id} : au repos, un fondu haut (${top} px) estompe la première ligne`);
    }
    r(bad);
  })));
}, { f, MIN_FADE });

test('listes (6 écrans × 4 tailles × fin / neuve étape 21 / Forge avec groupes, chaque mode, repos / mi / bas) : aucune coupe nette en haut ni en bas', { timeout: 2400000 }, async () => {
  const { startApp, openGame, openTab, listModes, clickMode } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  const errs = []; let checked = 0;
  try {
    for (const game of ['endgame', 'fresh', 'groups']) for (const [w, h] of SIZES) {
      const g = await openGame(app, game === 'fresh' ? 'fresh' : 'endgame', w, h);
      if (game === 'fresh') await g.page.evaluate(() => { const st = __idle.state; st.stage = 21; st.maxStage = Math.max(st.maxStage, 21); st.autoAdvance = false; __idle.ui.render?.(); });
      if (game === 'groups') await g.page.evaluate(() => { const st = __idle.state; st.ui.autoRecycle = 'off'; const src = st.inventory.find((i) => i.rarity === 'common') ?? st.inventory[0];
        for (let k = 0; k < 6; k++) st.inventory.push({ ...src, rarity: 'rare', locked: false, uid: `t${k}`, id: `t${k}-${Date.now()}` }); __idle.ui.render?.(); });
      for (const t of game === 'groups' ? ['forge'] : TABS) {
        if (!await openTab(g.page, t)) { assert.ok(game === 'fresh', `${w}x${h} ${t} ouvert`); continue; }
        for (const m of [null, ...await listModes(g.page)]) {
          if (m) { await openTab(g.page, t); if (!await clickMode(g.page, m)) continue; }
          for (const f of [0, 0.5, 1]) { checked++; for (const b of await edgeCheck(g.page, f)) errs.push(`${game} ${w}x${h} ${t}${m ? ` › ${m.label}` : ''} @${f} : ${b}`); }
        }
      }
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.ok(checked > 200, `${checked} vues contrôlées`);
  assert.deepEqual(errs, []);
});

test('v1034-listes.css est chargé après v1033-fin-boutique.css et porte les deux fondus pilotés par le défilement', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.indexOf('v1034-listes.css') > html.indexOf('v1033-fin-boutique.css') && html.indexOf('v1033-fin-boutique.css') > 0);
  const css = readFileSync(new URL('../src/ui/v1034-listes.css', import.meta.url), 'utf8');
  assert.match(css, /animation-timeline: scroll\(self\), scroll\(self\)/);
  assert.match(css, /var\(--v1034-ft\)/);
  assert.match(css, /var\(--v1034-fb\)/);
});

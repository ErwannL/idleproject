// v10.44 : menus qui s'ouvrent vite et qualité automatique de la scène.
// - ouverture d'un menu sans lectures de taille forcées (after-paint.js, taille de #app en mémoire) ;
// - qualité de la scène (render/scene-quality.js) : règles 30 i/s × 5 s / 50 i/s × 30 s, jamais liée à la simulation ;
// - dans le vrai jeu (téléphone 390 × 844 et PC 1366 × 768) : les 4 menus les plus lents s'ouvrent, gardent leur défilement,
//   leurs onglets du haut et leur placement ; le réglage « Qualité de la scène » change la toile sans toucher au jeu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUALITY_STEPS, QUALITY_RULES, qualityK, fixedLevel, createQualityGovernor } from '../src/render/scene-quality.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('qualité de la scène : chaque cran a moins de pixels que le précédent, jamais moins de 1', () => {
  assert.deepEqual(QUALITY_STEPS, [1, 0.75, 0.5]);
  assert.equal(qualityK(5, 0), 5);
  assert.equal(qualityK(5, 1), 4);
  assert.equal(qualityK(5, 2), 3);
  assert.equal(qualityK(2, 1), 1); // 2 × 0,75 = 1,5 → 2 : forcé un cran plus bas
  assert.equal(qualityK(2, 2), 1);
  assert.equal(qualityK(1, 2), 1);
  for (let k = 1; k <= 8; k++) for (let lv = 1; lv < 3; lv++) {
    assert.ok(Number.isInteger(qualityK(k, lv)));
    assert.ok(qualityK(k, lv) <= qualityK(k, lv - 1));
    if (k > lv) assert.ok(qualityK(k, lv) < qualityK(k, lv - 1), `k=${k} cran ${lv}`);
  }
  assert.equal(fixedLevel('auto'), null);
  assert.equal(fixedLevel('high'), 0);
  assert.equal(fixedLevel('medium'), 1);
  assert.equal(fixedLevel('low'), 2);
  assert.equal(fixedLevel(undefined), null);
});

// Fait tourner le régulateur `secs` secondes à `fps` images/s.
const run = (g, fps, secs, inCombat = true, t0 = 0) => {
  const changes = []; let t = t0;
  for (let i = 0; i < Math.round(fps * secs); i++) { t += 1000 / fps; const r = g.sample(1000 / fps, inCombat, t); if (r !== null) changes.push([Math.round(t / 1000), r]); }
  return { changes, t };
};

test('qualité automatique : sous 30 i/s pendant 5 s en combat → un cran plus bas ; 30 s au-dessus de 50 → un cran plus haut', () => {
  const g = createQualityGovernor();
  assert.deepEqual(run(g, 25, 4.5).changes, [], 'moins de 5 s : rien');
  const g2 = createQualityGovernor();
  const a = run(g2, 20, 5.2);
  assert.deepEqual(a.changes.map((c) => c[1]), [1], '5 s sous 30 : cran 1');
  const b = run(g2, 20, 5.2, true, a.t);
  assert.deepEqual(b.changes.map((c) => c[1]), [2], '5 s de plus : cran 2');
  const c = run(g2, 20, 30, true, b.t);
  assert.deepEqual(c.changes, [], 'jamais plus bas que le cran 2');
  const d = run(g2, 58, 29, true, c.t);
  assert.deepEqual(d.changes, [], '29 s au-dessus de 50 : pas encore');
  const e = run(g2, 58, 2, true, d.t);
  assert.deepEqual(e.changes.map((x) => x[1]), [1], '30 s au-dessus de 50 : un cran plus haut');
  // 40 i/s (entre les deux seuils) : rien ne bouge
  const f = run(g2, 40, 60, true, e.t);
  assert.deepEqual(f.changes, []);
  assert.equal(QUALITY_RULES.lowFps, 30); assert.equal(QUALITY_RULES.lowSeconds, 5);
  assert.equal(QUALITY_RULES.highFps, 50); assert.equal(QUALITY_RULES.highSeconds, 30);
});

test('qualité automatique : hors combat (menu, écran couvrant, fenêtre cachée) rien n\'est compté ; pas de va-et-vient', () => {
  const g = createQualityGovernor();
  let t = 0;
  for (let s = 0; s < 20; s++) { // 20 s à 10 i/s, mais en alternant 3 s en combat et 1 s sous un menu : jamais 5 s d'affilée
    const inCombat = s % 4 !== 3;
    for (let i = 0; i < 10; i++) { t += 100; assert.equal(g.sample(100, inCombat, t), null); }
  }
  // une image de plus d'une seconde (onglet en arrière-plan) remet à zéro
  const g2 = createQualityGovernor(); t = 0;
  for (let i = 0; i < 40; i++) { t += 100; g2.sample(100, true, t); }
  g2.sample(5000, true, t += 5000);
  for (let i = 0; i < 20; i++) { t += 100; assert.equal(g2.sample(100, true, t), null); }
  // redescendre moins d'une minute après être remonté bloque les remontées pendant 5 minutes
  const g3 = createQualityGovernor();
  let r = run(g3, 20, 5.2); r = run(g3, 58, 30.5, true, r.t); assert.equal(g3.level, 0);
  r = run(g3, 20, 6.5, true, r.t); assert.equal(g3.level, 1); // (la 1re seconde mélange encore des images à 58 i/s)
  r = run(g3, 58, 60, true, r.t); assert.equal(g3.level, 1, 'bloqué après un va-et-vient');
  r = run(g3, 58, 250, true, r.t); assert.equal(g3.level, 0, 'remonte après 5 minutes');
});

test('NE CASSE PAS L\'IDLE : la qualité de la scène ne touche ni tick() ni l\'état de la partie', () => {
  const src = read('src/main.js');
  const frame = src.slice(src.indexOf('function frame(ts)'), src.indexOf('requestAnimationFrame(frame);\n}'));
  assert.ok(frame.indexOf('tick();') > 0 && frame.indexOf('tick();') < frame.indexOf('quality.sample'), 'tick() avant la qualité');
  assert.ok(!/quality[^;\n]*tick\(\)/.test(frame), 'tick() jamais conditionné par la qualité');
  const apply = src.slice(src.indexOf('function applySceneQuality'), src.indexOf('window.__sceneQuality'));
  assert.ok(apply.length > 50);
  assert.ok(!/\bstate\b/.test(apply), 'applySceneQuality ne lit ni n\'écrit la partie');
  const q = read('src/render/scene-quality.js');
  assert.ok(!/state|tick|world/.test(q.replace(/\/\/.*$/gm, '')), 'scene-quality.js ne connaît pas la simulation');
  // le réglage est un réglage de l'appareil (prefs.js), pas un champ de sauvegarde : aucune migration nécessaire
  assert.match(read('src/ui/prefs.js'), /sceneQuality: 'auto'/);
  assert.match(read('src/render/scene.js'), /this\.k = qualityK\(k, this\.qualityLevel \?\? 0\);/);
  // la taille à l'écran de la toile reste celle de la pleine qualité (k), seule sa densité baisse (this.k)
  assert.match(read('src/render/scene.js'), /this\.canvas\.style\.width = `\$\{\(this\.width \* k\) \/ dpr\}px`;/);
});

test('ouverture d\'un menu : plus de lecture de taille forcée dans openTab / syncPage / renderPanel', () => {
  const ui = read('src/ui/ui.js');
  const page = read('src/ui/page.js');
  assert.match(read('src/ui/after-paint.js'), /export function afterPaint\(key, fn\)/);
  // taille de #app gardée par le ResizeObserver
  assert.match(ui, /this\._rootBox = \{ w: root\.clientWidth, h: root\.clientHeight \}/);
  assert.match(page, /function rootW\(ui\) \{ return ui\?\.rootBox \? ui\.rootBox\(\)\.w/);
  assert.ok(!/root\?\.clientWidth \?\? 9999\) <= 600/.test(page), 'pageActive ne relit plus clientWidth');
  // placement de la page et bornes des fiches : mesurés une fois par forme d'écran, revérifiés après l'image
  assert.match(page, /afterPaint\('page-place'/);
  assert.match(ui, /afterPaint\('sheet-bounds'/);
  // icônes animées et onglets du haut : après l'image, lectures groupées
  assert.match(ui, /afterPaint\('sync-icons', \(\) => uiFx\.syncIcons\(this\.root\)\)/);
  assert.ok(!/^\s*uiFx\.syncIcons\(this\.root\);/m.test(ui), 'plus d\'appel direct à syncIcons');
  // défilement du panneau : connu par l'événement scroll, écrit seulement s'il change
  assert.match(ui, /addEventListener\('scroll', \(\) => \{ this\.bodyScrollY = body\.scrollTop; \}/);
  assert.match(ui, /if \(this\.bodyScrollY === undefined \|\| wantY !== this\.bodyScrollY\) \{ body\.scrollTop = wantY;/);
  // relance d'animation sans relecture quand la classe n'est pas posée
  assert.match(read('src/ui/ui-vfx.js'), /if \(el\.classList\.contains\(cls\)\) \{ el\.classList\.remove\(cls\); void el\.offsetWidth; \}/);
});

test('afterPaint : une mesure par clé, jouée après l\'image ; setVar n\'écrit que si la valeur change', async () => {
  const calls = [];
  const raf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 1);
  try {
    const { afterPaint, setVar } = await import(`../src/ui/after-paint.js?t=${Date.now()}`);
    afterPaint('a', () => calls.push('a1'));
    afterPaint('a', () => calls.push('a2')); // remplace la première
    afterPaint('b', () => calls.push('b'));
    assert.deepEqual(calls, [], 'rien tout de suite');
    await new Promise((r) => setTimeout(r, 30));
    assert.deepEqual(calls, ['a2', 'b']);
    const writes = [];
    const el = { style: { setProperty: (n, v) => writes.push(`${n}=${v}`) } };
    setVar(el, '--x', '1px'); setVar(el, '--x', '1px'); setVar(el, '--x', '2px');
    assert.deepEqual(writes, ['--x=1px', '--x=2px']);
  } finally { globalThis.requestAnimationFrame = raf; }
});

test('textes ajoutés traduits (anglais, coréen)', async () => {
  const { EXACT_1044: en } = await import('../src/i18n/en-1044.js');
  const { EXACT_1044: ko } = await import('../src/i18n/ko-1044.js');
  const used = [read('src/ui/panels/profile-m.js'), read('src/main.js')].join('\n');
  for (const k of Object.keys(en)) { assert.ok(ko[k], `coréen : ${k}`); assert.ok(used.includes(k.replace(/'/g, "\\'")) || used.includes(k), `texte utilisé : ${k}`); }
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ko).sort());
  assert.match(read('src/i18n/en.js'), /import \{ EXACT_1044 \} from '\.\/en-1044\.js';/);
  assert.match(read('src/i18n/ko.js'), /import \{ EXACT_1044 \} from '\.\/ko-1044\.js';/);
});

test('vrai jeu : les menus lents s\'ouvrent, gardent défilement, onglets et placement ; qualité de la scène sans effet sur le jeu', { timeout: 420000 }, async () => {
  const { startApp, openGame } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  const problems = [];
  try {
    for (const [w, h] of [[390, 844], [1366, 768]]) {
      const g = await openGame(app, 'endgame', w, h); const { page } = g;
      const open = (t) => page.evaluate(async (t) => {
        const ui = __idle.ui; const t0 = performance.now(); ui.userAt = t0; ui.openTab(t);
        for (let i = 0; i < 120 && !(ui.lastRender >= t0 && ui.morphTab === ui.tab); i++) await new Promise((r) => requestAnimationFrame(r));
        await new Promise((r) => setTimeout(r, 250));
        const body = document.getElementById('panel-body');
        return { tab: ui.tab, rendered: ui.lastRender >= t0, kids: body.children.length, scroll: body.scrollTop, max: body.scrollHeight - body.clientHeight,
          sub: [...document.querySelectorAll('#panel-subtabs .subtab')].map((b) => b.dataset.sub + (b.classList.contains('active') ? '*' : '')).join(),
          bottom: getComputedStyle(document.getElementById('app')).getPropertyValue('--page-bottom').trim(), page: ui.root.classList.contains('page-ui') };
      }, t);
      for (const t of ['inventory', 'upgrades', 'looks', 'daybook']) {
        const r = await open(t);
        if (!r.rendered || r.kids === 0) problems.push(`${w} ${t} : panneau vide`);
        if (r.tab === t && !r.sub.includes(`${t}*`) && r.sub) problems.push(`${w} ${t} : onglet du haut non allumé (${r.sub})`);
        if (r.page && !r.bottom) problems.push(`${w} ${t} : page non placée`);
      }
      // défilement mémorisé par onglet : Améliorations descendu, Équipement, retour → même position
      await open('upgrades');
      const y = await page.evaluate(() => { const b = document.getElementById('panel-body'); b.scrollTop = Math.min(300, b.scrollHeight - b.clientHeight); return b.scrollTop; });
      await page.waitForTimeout(200);
      await open('inventory');
      const back = await open('upgrades');
      if (Math.abs(back.scroll - y) > 2) problems.push(`${w} défilement non retrouvé : ${back.scroll} au lieu de ${y}`);
      const other = await open('looks');
      if (other.scroll !== 0 && other.max > 0) problems.push(`${w} Apparences ne s'ouvre pas en haut (${other.scroll})`);
      // réglage « Qualité de la scène » : basse → toile ≈ 2 fois moins dense, même taille à l'écran ; la partie avance pareil
      await page.evaluate(() => __idle.ui.closePanel());
      // v10.44 : départ en « Haute » (fixe) : en auto, une machine lente (CI) a déjà pu baisser la qualité toute seule.
      await page.evaluate(() => { __idle.ui.setDevicePref('sceneQuality', 'high'); });
      await page.waitForTimeout(800);
      const before = await page.evaluate(() => { const c = document.getElementById('scene'); return { w: c.width, cssW: c.getBoundingClientRect().width, play: __idle.state.playSeconds }; });
      await page.evaluate(() => { __idle.ui.setDevicePref('sceneQuality', 'low'); });
      await page.waitForTimeout(1500);
      const after = await page.evaluate(() => { const c = document.getElementById('scene'); return { w: c.width, cssW: c.getBoundingClientRect().width, play: __idle.state.playSeconds, q: window.__sceneQuality() }; });
      if (!(after.w < before.w)) problems.push(`${w} qualité basse : toile ${before.w} → ${after.w}`);
      if (Math.abs(after.cssW - before.cssW) > 1) problems.push(`${w} qualité basse : taille à l'écran changée ${before.cssW} → ${after.cssW}`);
      if (!(after.play - before.play > 0.8)) problems.push(`${w} la partie n'avance plus (${before.play} → ${after.play})`);
      // le réglage est visible dans Paramètres › Interface
      await page.evaluate(() => __idle.ui.openTab('options', { optTab: 'interface' }));
      await page.waitForTimeout(900);
      const shown = await page.evaluate(() => [...document.querySelectorAll('[data-key="sceneQuality"]')].map((b) => b.textContent.trim() + (b.classList.contains('on') || b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join());
      if (!/Basse\*/.test(shown)) problems.push(`${w} réglage absent ou non coché : « ${shown} »`);
      await page.evaluate(() => { __idle.ui.setDevicePref('sceneQuality', 'auto'); __idle.ui.closePanel(); });
      await page.waitForTimeout(800);
      const auto = await page.evaluate(() => ({ w: document.getElementById('scene').width, q: window.__sceneQuality() }));
      // en auto, le cran est celui du régulateur (selon la vitesse de la machine) : la toile suit ce cran.
      const want = auto.q.level === 0 ? before.w : null;
      if (!auto.q.auto) problems.push(`${w} retour en auto : réglage non repris`);
      if (want != null ? auto.w !== want : !(auto.w < before.w)) problems.push(`${w} retour en auto : toile ${auto.w} (cran ${auto.q.level}, haute ${before.w})`);
      if (g.jsErrors.length) problems.push(`${w} erreurs JS : ${g.jsErrors.join(' | ')}`);
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.deepEqual(problems, []);
});

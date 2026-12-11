// Mesure des performances par scénario (combat seul, menu, fenêtre secondaire, changements rapides, fiche d'objet, effets).
// Usage : node perf-menus.mjs <label> <WxH[:cpu]>,... [secondes]
import { start, page, closeAll, REPO, OUT } from './common.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const label = process.argv[2] ?? 'avant';
const configs = (process.argv[3] ?? '390x844:4,1366x768:1').split(',');
const SECS = Number(process.argv[4] ?? 10);
const save = readFileSync(`${REPO}/tests/fixtures/endgame.json`, 'utf8');
const app = await start();
const out = {};
const SWITCH_TABS = ['inventory', 'upgrades', 'skills', 'forge', 'companions', 'summon', 'shop', 'contracts'];

const instrument = () => {
  const I = window.__idle; const ui = I.ui, r = I.renderer;
  const pm = window.__pm = { render: 0, renderMs: 0, panel: 0, panelMs: 0, upd: 0, updMs: 0, fxMax: 0, fxSum: 0, fxN: 0 };
  const wrap = (obj, name, cnt, ms) => { const f = obj[name].bind(obj); obj[name] = function (...a) { const t = performance.now(); try { return f(...a); } finally { pm[cnt] += 1; pm[ms] += performance.now() - t; } }; };
  wrap(r, 'render', 'render', 'renderMs');
  wrap(ui, 'renderPanel', 'panel', 'panelMs');
  wrap(ui, 'update', 'upd', 'updMs');
  // objets d'effets vivants (toutes les listes du moteur de rendu)
  const count = () => { let n = 0; for (const v of Object.values(r)) if (Array.isArray(v)) n += v.length; return n; };
  const loop = () => { const n = count(); pm.fxMax = Math.max(pm.fxMax, n); pm.fxSum += n; pm.fxN += 1; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
};
const resetPm = () => { const pm = window.__pm; for (const k of Object.keys(pm)) pm[k] = 0; };

const SCEN = {
  '1-combat': async (p) => { await p.evaluate(() => __idle.ui.closePanel()); },
  '2-menu': async (p) => { await p.evaluate(() => __idle.ui.openTab('inventory')); },
  '3-secondaire': async (p) => { await p.evaluate(() => __idle.ui.openTab('companions')); await p.waitForTimeout(600);
    const ok = await p.evaluate(() => { const b = document.querySelector('#panel [data-action="companion-sel"]'); if (b) { b.click(); return b.dataset.action; } return null; });
    return ok; },
  '4-changements': null, // spécial
  '5-fiche-objet': async (p) => { await p.evaluate(() => __idle.ui.openTab('inventory')); await p.waitForTimeout(600);
    return p.evaluate(() => { const b = document.querySelector('#panel [data-action="select-item"]'); if (b) { b.click(); return true; } return false; }); },
  '6-effets-x2': async (p) => { await p.evaluate(() => { __idle.ui.closePanel(); __idle.state.ui.speed = 2; }); },
};

for (const cfg of configs) {
  const [sz, thr = '1'] = cfg.split(':');
  const [w, h] = sz.split('x').map(Number);
  const { p, ctx, errors, phone } = await page(app, w, h, { save });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable');
  await p.waitForTimeout(6000);
  await closeAll(p); await p.waitForTimeout(500); await closeAll(p);
  await p.evaluate(instrument);
  if (Number(thr) > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(thr) });
  const res = {};
  const ONLY = process.env.SCEN?.split(',');
  for (const rep of Array.from({ length: Number(process.env.REPS ?? 1) }, (_, i) => i)) for (const [name, fn] of Object.entries(SCEN)) {
    if (ONLY && !ONLY.includes(name)) continue;
    await p.evaluate(() => { __idle.state.ui.speed = 1; });
    let note = null;
    if (fn) note = await fn(p);
    await p.waitForTimeout(name === '1-combat' ? Number(process.env.WARM ?? 1500) : 1500); // v10.44 : WARM=15000 laisse la qualité automatique de la scène se régler (combat)
    const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const s0 = await p.evaluate(() => { const st = __idle.state; return { play: st.playSeconds, kills: st.records.kills, gold: st.gold }; });
    await p.evaluate(resetPm);
    const t0 = Date.now();
    // boucle de mesure des images
    const framesP = p.evaluate((ms) => new Promise((res) => { const t = []; let last = performance.now(); const end = last + ms; const f = (now) => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else res(t); }; requestAnimationFrame(f); }), SECS * 1000);
    if (!fn) { // changements rapides : un onglet toutes les 300 ms
      let i = 0; while (Date.now() - t0 < SECS * 1000 - 200) { const t = SWITCH_TABS[i++ % SWITCH_TABS.length]; await p.evaluate((t) => __idle.ui.openTab(t), t); await p.waitForTimeout(300); }
      note = `${i} ouvertures`;
    }
    const t = await framesP;
    const real = (Date.now() - t0) / 1000;
    const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const s1 = await p.evaluate(() => { const st = __idle.state; return { play: st.playSeconds, kills: st.records.kills, gold: st.gold, heap: performance.memory.usedJSHeapSize, pm: { ...window.__pm }, nodes: document.getElementsByTagName('*').length, scene: (() => { const c = document.getElementById('scene'); return c ? `${c.width}x${c.height}` : null; })(), tab: __idle.ui.tab, quality: window.__sceneQuality?.().level ?? null }; });
    const st = [...t].sort((a, b) => a - b);
    const avg = t.reduce((a, b) => a + b, 0) / t.length;
    const d = (k) => m1[k] - m0[k];
    const pm = s1.pm;
    res[`${name}#${rep}`] = {
      note,
      tab: s1.tab,
      fps: Math.round(1000 / avg),
      p95ms: Math.round(st[Math.floor(st.length * 0.95)]),
      worstMs: Math.round(st[st.length - 1]),
      longFrames: t.filter((x) => x > 50).length,
      cpuPct: Math.round(100 * d('TaskDuration') / real), // part du fil principal occupée
      scriptPct: Math.round(100 * d('ScriptDuration') / real),
      layoutPct: Math.round(100 * (d('LayoutDuration') + d('RecalcStyleDuration')) / real),
      layoutsPerS: Math.round(d('LayoutCount') / real),
      stylesPerS: Math.round(d('RecalcStyleCount') / real),
      sceneDrawsPerS: Math.round(pm.render / real), sceneMsPerS: Math.round(pm.renderMs / real),
      panelRendersPerS: +(pm.panel / real).toFixed(1), panelMsPerS: Math.round(pm.panelMs / real),
      uiUpdatesPerS: Math.round(pm.upd / real), uiUpdateMsPerS: Math.round(pm.updMs / real),
      fxObjAvg: pm.fxN ? Math.round(pm.fxSum / pm.fxN) : 0, fxObjMax: pm.fxMax,
      simRatio: +((s1.play - s0.play) / real).toFixed(2), // secondes de combat simulées par seconde réelle
      killsPerS: +((s1.kills - s0.kills) / real).toFixed(2),
      heapMB: Math.round(s1.heap / 1e6), nodes: s1.nodes, listeners: m1.JSEventListeners, scene: s1.scene, quality: s1.quality,
    };
    console.log(cfg, name, rep, JSON.stringify(res[`${name}#${rep}`]).slice(0, 90));
    await p.evaluate(() => __idle.ui.closePanel());
  }
  res.errors = errors;
  out[`${sz} cpu/${thr}`] = res;
  await ctx.close();
}
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/perf-${label}.json`, JSON.stringify(out, null, 1));
await app.close();

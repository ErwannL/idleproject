// Temps d'ouverture de chaque menu (de l'appel à l'image affichée) et mémoire après N cycles. Usage : node latency.mjs <label> <WxH:cpu> [cycles]
import { start, page, closeAll, REPO, OUT } from './common.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
mkdirSync(OUT, { recursive: true });
const [label = 'x', cfg = '390x844:4', cyc = '3'] = process.argv.slice(2);
const [sz, thr = '1'] = cfg.split(':'); const [w, h] = sz.split('x').map(Number);
const TABS = ['inventory', 'upgrades', 'skills', 'tree', 'forge', 'companions', 'summon', 'shop', 'contracts', 'daybook', 'dungeons', 'event', 'looks', 'expeditions', 'camp'];
const save = readFileSync(`${REPO}/tests/fixtures/endgame.json`, 'utf8');
const app = await start(); const { p, ctx, errors } = await page(app, w, h, { save });
const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable');
await p.waitForTimeout(6000); await closeAll(p); await p.waitForTimeout(500); await closeAll(p);
if (process.env.NOCSS) await p.evaluate(() => { document.querySelector('link[href*="v1043"]').disabled = true; });
if (Number(thr) > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(thr) });
const lat = {}; const latFull = {}; const mem = [];
const gc = async () => { await cdp.send('HeapProfiler.collectGarbage'); return p.evaluate(() => ({ heap: Math.round(performance.memory.usedJSHeapSize / 1e5) / 10, nodes: document.getElementsByTagName('*').length })); };
mem.push({ cycle: 0, ...(await gc()), listeners: (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSEventListeners').value });
for (let c = 1; c <= Number(cyc); c++) {
  for (const t of TABS) {
    // v10.44 : deux mesures. « 2 images » (celle du rapport v10.43) et « contenu affiché » : comme un vrai toucher (userAt),
    // jusqu'à l'image qui suit le premier rendu du panneau de CET onglet (avant, l'image d'après pouvait encore montrer l'ancien
    // contenu). Un onglet qui ne s'ouvre pas en panneau (Événement pendant une fête : sa propre page) s'arrête à 2 images.
    const [ms, full] = await p.evaluate((t) => new Promise((res) => {
      const ui = __idle.ui; const t0 = performance.now(); let two = 0; let n = 0;
      ui.userAt = t0; ui.openTab(t);
      const f = () => { n += 1; const now = performance.now(); if (n === 2) two = now - t0;
        if ((n >= 2 && (!ui.tab || (ui.lastRender >= t0 && ui.morphTab === ui.tab))) || now - t0 > 4000) requestAnimationFrame(() => res([two, performance.now() - t0]));
        else requestAnimationFrame(f); };
      requestAnimationFrame(f);
    }), t);
    (lat[t] ??= []).push(Math.round(ms)); (latFull[t] ??= []).push(Math.round(full));
    await p.waitForTimeout(250);
    await p.evaluate(() => __idle.ui.closePanel()); await p.waitForTimeout(100);
  }
  mem.push({ cycle: c, ...(await gc()), listeners: (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSEventListeners').value });
}
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const res = { latencyMedianMs: Object.fromEntries(Object.entries(lat).map(([k, v]) => [k, med(v)])), mem, errors };
console.error(JSON.stringify(latFull));
res.avgMs = Math.round(Object.values(res.latencyMedianMs).reduce((a, b) => a + b, 0) / TABS.length);
res.contentMedianMs = Object.fromEntries(Object.entries(latFull).map(([k, v]) => [k, med(v)]));
res.contentAvgMs = Math.round(Object.values(res.contentMedianMs).reduce((a, b) => a + b, 0) / TABS.length);
console.log(label, cfg, JSON.stringify(res));
writeFileSync(`${OUT}/latency-${label}-${sz}-${thr}.json`, JSON.stringify(res, null, 1));
await ctx.close(); await app.close();

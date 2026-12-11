// v10.44 : de quoi est fait le temps d'ouverture d'UN menu (script, style, mise en page, et fonctions les plus coûteuses).
// Usage : node open-profile.mjs <WxH:cpu> <onglet,...> [ouvertures]   (REPO=<dossier> pour mesurer une autre copie)
import { start, page, closeAll, REPO, OUT } from './common.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
mkdirSync(OUT, { recursive: true });
const [cfg = '390x844:4', tabsArg = 'inventory', nArg = '8'] = process.argv.slice(2);
const [sz, thr = '1'] = cfg.split(':'); const [w, h] = sz.split('x').map(Number);
const save = readFileSync(`${REPO}/tests/fixtures/endgame.json`, 'utf8');
const app = await start(); const { p, ctx, errors } = await page(app, w, h, { save });
const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable');
await p.waitForTimeout(6000); await closeAll(p); await p.waitForTimeout(500); await closeAll(p);
if (Number(thr) > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(thr) });
const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
const out = [];
for (const tab of tabsArg.split(',')) {
  // une ouverture « à froid » pour charger images et icônes, puis la mesure
  await p.evaluate((t) => __idle.ui.openTab(t), tab); await p.waitForTimeout(800); await p.evaluate(() => __idle.ui.closePanel()); await p.waitForTimeout(300);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 }); await cdp.send('Profiler.start');
  const m0 = await metrics(); const lat = [];
  for (let i = 0; i < Number(nArg); i++) {
    lat.push(Math.round(await p.evaluate((t) => new Promise((res) => { const t0 = performance.now(); __idle.ui.openTab(t); requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t0))); }), tab)));
    await p.waitForTimeout(250); await p.evaluate(() => __idle.ui.closePanel()); await p.waitForTimeout(150);
  }
  const m1 = await metrics(); const { profile } = await cdp.send('Profiler.stop');
  const n = Number(nArg); const per = (k) => Math.round(1000 * (m1[k] - m0[k]) / n);
  const byId = new Map(profile.nodes.map((x) => [x.id, x])); const parent = new Map();
  for (const x of profile.nodes) for (const c of x.children ?? []) parent.set(c, x.id);
  const key = (x) => `${x.callFrame.functionName || '(anon)'} ${x.callFrame.url.split('/').slice(-2).join('/')}:${x.callFrame.lineNumber + 1}`;
  const incl = new Map(); const self = new Map(); let total = 0;
  profile.samples.forEach((id, i) => {
    const t = profile.timeDeltas[i] ?? 0; total += t; const k0 = key(byId.get(id)); self.set(k0, (self.get(k0) ?? 0) + t);
    const seen = new Set(); let cur = id; while (cur) { const k = key(byId.get(cur)); if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) ?? 0) + t); } cur = parent.get(cur); }
  });
  const top = (m, k) => [...m].filter(([name]) => !/^\((root|idle|program)\)/.test(name)).sort((a, b) => b[1] - a[1]).slice(0, k).map(([name, t]) => `${String(Math.round(t / 1000 / n)).padStart(5)} ms  ${name}`);
  const sorted = [...lat].sort((a, b) => a - b);
  const row = { tab, medianMs: sorted[Math.floor(n / 2)], lat, perOpenMs: { script: per('ScriptDuration'), style: per('RecalcStyleDuration'), layout: per('LayoutDuration'), task: per('TaskDuration') } };
  out.push(row);
  const txt = `== ${cfg} ${tab} (${n} ouvertures, par ouverture, fenêtre de 400 ms comprise) ==\n${JSON.stringify(row)}\n-- inclusif --\n${top(incl, 40).join('\n')}\n-- propre --\n${top(self, 20).join('\n')}\n`;
  console.log(txt);
  writeFileSync(`${OUT}/open-${process.env.TAG ?? 'x'}-${sz}-${thr}-${tab}.txt`, txt);
}
console.log(JSON.stringify(out)); if (errors.length) console.log('ERREURS', errors);
await ctx.close(); await app.close();

// v10.44 : trace d'UNE ouverture de menu (depuis le combat) : chaque recalcul de style / mise en page, sa durée et la
// fonction JavaScript qui l'a forcé. Usage : node open-trace.mjs <WxH:cpu> <onglet,...> [depuis]  (depuis = onglet déjà ouvert, sinon le combat)
import { start, page, closeAll, REPO, OUT } from './common.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
mkdirSync(OUT, { recursive: true });
const [cfg = '390x844:4', tabsArg = 'inventory', from = ''] = process.argv.slice(2);
const [sz, thr = '1'] = cfg.split(':'); const [w, h] = sz.split('x').map(Number);
const save = readFileSync(`${REPO}/tests/fixtures/endgame.json`, 'utf8');
const app = await start(); const { p, ctx, errors } = await page(app, w, h, { save });
const cdp = await ctx.newCDPSession(p);
await p.waitForTimeout(6000); await closeAll(p); await p.waitForTimeout(500); await closeAll(p);
if (Number(thr) > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(thr) });
const lines = [];
for (const tab of tabsArg.split(',')) {
  for (const t of [tab, from].filter(Boolean)) { await p.evaluate((x) => __idle.ui.openTab(x), t); await p.waitForTimeout(700); }
  if (!from) await p.evaluate(() => __idle.ui.closePanel());
  await p.waitForTimeout(500);
  const events = [];
  cdp.on('Tracing.dataCollected', (d) => events.push(...d.value));
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline.stack', transferMode: 'ReportEvents' });
  const ms = await p.evaluate((t) => new Promise((res) => { performance.mark('open0'); const t0 = performance.now(); __idle.ui.openTab(t); requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t0))); }), tab);
  await p.waitForTimeout(100);
  await cdp.send('Tracing.end'); await done; cdp.removeAllListeners('Tracing.dataCollected');
  const mark = events.find((e) => e.name === 'open0');
  const t0 = mark?.ts ?? Math.min(...events.filter((e) => e.ts).map((e) => e.ts));
  const end = t0 + ms * 1000;
  const sel = events.filter((e) => e.ph === 'X' && e.ts >= t0 && e.ts <= end && ['UpdateLayoutTree', 'Layout', 'FunctionCall', 'Paint', 'EvaluateScript', 'ParseHTML', 'RasterTask'].includes(e.name));
  const sum = {}; for (const e of sel) sum[e.name] = (sum[e.name] ?? 0) + e.dur / 1000;
  lines.push(`== ${cfg} ${from || 'combat'} → ${tab} : ${Math.round(ms)} ms ==`);
  lines.push(`totaux (ms) : ${Object.entries(sum).map(([k, v]) => `${k} ${Math.round(v)}`).join(' · ')}`);
  for (const e of sel.filter((x) => x.name === 'UpdateLayoutTree' || x.name === 'Layout').sort((a, b) => a.ts - b.ts)) {
    const st = e.args?.beginData?.stackTrace ?? e.args?.data?.stackTrace ?? [];
    const who = st.slice(0, 3).map((f) => `${f.functionName || '(anon)'}@${(f.url || '').split('/').pop()}:${f.lineNumber + 1}`).join(' < ');
    const n = e.args?.elementCount ?? e.args?.beginData?.dirtyObjects ?? '';
    lines.push(`${String(Math.round((e.ts - t0) / 1000)).padStart(5)} ms  ${e.name.padEnd(16)} ${String(Math.round(e.dur / 1000)).padStart(4)} ms  ${n ? `[${n}] ` : ''}${who || '(image)'}`);
  }
}
const txt = lines.join('\n'); console.log(txt); if (errors.length) console.log('ERREURS', errors);
writeFileSync(`${OUT}/trace-${process.env.TAG ?? 'x'}-${sz}-${thr}.txt`, txt);
await ctx.close(); await app.close();

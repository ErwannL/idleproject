// Profil CPU (fonctions les plus coûteuses) pour un scénario. Usage : node profile.mjs <WxH> <scenario: combat|inventory|item|companions> [secs]
import { start, page, closeAll, REPO, OUT } from './common.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
mkdirSync(OUT, { recursive: true });
const [sz = '390x844', scen = 'inventory', secs = '6'] = process.argv.slice(2);
const [w, h] = sz.split('x').map(Number);
const save = readFileSync(`${REPO}/tests/fixtures/endgame.json`, 'utf8');
const app = await start();
const { p, ctx } = await page(app, w, h, { save });
const cdp = await ctx.newCDPSession(p);
await p.waitForTimeout(6000); await closeAll(p); await p.waitForTimeout(500); await closeAll(p);
if (scen !== 'combat' && scen !== 'switch') await p.evaluate((t) => __idle.ui.openTab(t === 'item' ? 'inventory' : t), scen);
await p.waitForTimeout(800);
if (scen === 'item') await p.evaluate(() => document.querySelector('#panel [data-action="select-item"]')?.click());
await p.waitForTimeout(1000);
if (process.env.THR) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THR) });
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
await cdp.send('Profiler.start');
if (scen === 'switch') { const T = ['inventory', 'upgrades', 'skills', 'forge', 'companions', 'summon', 'shop', 'contracts']; const t0 = Date.now(); let i = 0; while (Date.now() - t0 < Number(secs) * 1000) { await p.evaluate((t) => __idle.ui.openTab(t), T[i++ % T.length]); await p.waitForTimeout(300); } }
else await p.waitForTimeout(Number(secs) * 1000);
const { profile } = await cdp.send('Profiler.stop');
// temps propre par fonction et temps total (inclusif) par fonction
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const self = new Map();
const dts = profile.timeDeltas; const counts = new Map();
profile.samples.forEach((id, i) => counts.set(id, (counts.get(id) ?? 0) + (dts[i] ?? 0)));
const parent = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const key = (n) => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').slice(-2).join('/')}:${n.callFrame.lineNumber + 1}`;
const incl = new Map();
let total = 0;
for (const [id, t] of counts) {
  total += t; const n = byId.get(id); self.set(key(n), (self.get(key(n)) ?? 0) + t);
  const seen = new Set(); let cur = id; while (cur) { const k = key(byId.get(cur)); if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) ?? 0) + t); } cur = parent.get(cur); }
}
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => `${(100 * t / total).toFixed(1).padStart(5)}%  ${k}`);
const txt = `== ${sz} ${scen} ${secs}s ==\n-- inclusif --\n${top(incl, 45).join('\n')}\n-- propre --\n${top(self, 25).join('\n')}\n`;
console.log(txt);
writeFileSync(`${OUT}/profile-${sz}-${scen}-${process.env.TAG ?? 'avant'}.txt`, txt);
await ctx.close(); await app.close();

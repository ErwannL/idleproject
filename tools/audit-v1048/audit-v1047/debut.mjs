import { start, page, overlapProbe } from './common.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const [w, h] = process.argv[2].split('x').map(Number);
const MIN = Number(process.argv[3] ?? 10);
const SPEEDUP_AFTER = Number(process.argv[4] ?? 4); // minutes real at x1, then x5
const tag = `${w}x${h}`; const dir = `${process.env.AUDIT_OUT ?? '/tmp/audit'}/shots/debut-${tag}`; mkdirSync(dir, { recursive: true });
const app = await start();
const { p, errors } = await page(app, w, h);
const log = []; const bossLog = []; let tipShot = 0; let lastTip = ''; const seals = []; let lastSeal = ''; let shotN = 0; const overl = []; let ovShots = 0;
const t0 = Date.now(); let sped = false;
const shot = async (name) => { await p.screenshot({ path: `${dir}/${String(++shotN).padStart(2, '0')}-${name}.png` }); };
await p.waitForTimeout(2500); await shot('boot');
while (Date.now() - t0 < MIN * 60000) {
  await p.waitForTimeout(2000);
  const el = Math.round((Date.now() - t0) / 1000);
  if (!sped && el > SPEEDUP_AFTER * 60) { await p.evaluate(() => { const s = __idle.state; s.cheats ??= {}; s.cheats.speeds = [2, 5]; s.ui.speed = 5; }); sped = true; log.push(`${el}s vitesse x5`); }
  const r = await p.evaluate(() => {
    const out = { clicked: [] };
    const sfx = document.querySelector('.summon-fx'); if (sfx) { sfx.click(); sfx.click(); out.clicked.push('summon-close'); }
    const layer = document.getElementById('tuto-layer');
    const f = layer?.querySelector('.tuto-finger:not([hidden])');
    if (f && layer.target && layer.target.isConnected) { layer.target.click(); out.clicked.push('finger:' + (layer.target.id || layer.target.className?.toString().slice(0, 30))); }
    const seal = document.querySelector('#next-action:not(.hidden)');
    out.seal = seal ? (seal.dataset.kind + ' : ' + (document.getElementById('next-action-text')?.textContent || seal.textContent).trim().replace(/\s+/g, ' ')) : '';
    const mb = [...document.querySelectorAll('#modal:not(.hidden) button, #modal:not(.hidden) [data-action]')].filter((b) => b.offsetParent && /^(Super|OK|Continuer|Récupérer|Fermer|J'ai compris|Compris|Suivant|Génial|Merci|Tout récupérer|C'est parti|Allons-y|Équiper)/i.test(b.textContent.trim()));
    if (!f && mb.length) { out.clicked.push('modal:' + mb[0].textContent.trim().slice(0, 20)); out.modalShown = document.querySelector('#modal:not(.hidden)').textContent.trim().replace(/\s+/g, ' ').slice(0, 80); mb[0].click(); }
    else if (seal && !f) { seal.click(); out.clicked.push('seal'); }
    for (const b of document.querySelectorAll('#modal:not(.hidden) [data-action="offline-claim"], .best-card.first-item button, .howto-card button, .learn-card button')) { if (b.offsetParent) { out.clicked.push('card:' + b.textContent.trim().slice(0, 20)); b.click(); break; } }
    const s = __idle.state;
    out.st = { stage: s.stage, max: s.maxStage, lvl: s.level, gold: Math.round(s.gold), gems: s.gems, done: (s.unlocks?.done ?? []).join(','), tab: __idle.ui.tab, modal: !document.getElementById('modal')?.classList.contains('hidden'), modalTxt: document.querySelector('#modal:not(.hidden)')?.textContent.trim().replace(/\s+/g, ' ').slice(0, 120) };
    return out;
  });
  const bx = await p.evaluate(() => { const w = __idle.world, s = __idle.state; const b = w.enemies.find((e) => e.boss); return { boss: !!b, hp: Math.round(w.hero.hp), st: s.stage, tip: s.bossTip ? { ...s.bossTip } : null, left: s.bossRetry?.left ?? null, mapTip: null }; });
  if (bx.boss && !globalThis.__bossOn) { globalThis.__bossOn = true; bossLog.push(`${el}s boss ${bx.st} apparaît, héros ${bx.hp} PV`); }
  if (!bx.boss) globalThis.__bossOn = false;
  const tipKey = JSON.stringify(bx.tip);
  if (bx.tip && tipKey !== lastTip) { lastTip = tipKey; bossLog.push(`${el}s bossTip ${tipKey} left=${bx.left}`); if (bx.tip.kind && tipShot < 3) { tipShot++; await shot(`conseil-combat-${el}s`); await p.evaluate(() => __idle.ui.openTab('campaign')); await p.waitForTimeout(900); const t = await p.evaluate(() => document.querySelector('.retry-tip')?.textContent.trim().replace(/\s+/g, ' ')); bossLog.push(`${el}s CARTE ${t}`); await shot(`conseil-carte-${el}s`); await p.evaluate(() => __idle.ui.closePanel()); } }
  const ov = await p.evaluate(overlapProbe);
  if (r.seal !== lastSeal) { seals.push(`${el}s [${r.st.stage}/${r.st.lvl}] ${r.seal}`); lastSeal = r.seal; }
  if (ov.overlaps.length) { overl.push({ el, ov: ov.overlaps }); if (ovShots < 6) { ovShots++; await shot(`chevauchement-${el}s`); } }
  if (r.modalShown) log.push(`${el}s MODALE ${r.modalShown}`);
  if (el % 30 < 2) log.push(`${el}s ${JSON.stringify(r.st)} clicks=${r.clicked.join('|')} bulles=${ov.count}`);
  if (el % 60 < 2) await shot(`t${el}s`);
}
await shot('fin');
const mem = await p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null);
const final = await p.evaluate(() => { const s = __idle.state; return { stage: s.stage, max: s.maxStage, lvl: s.level, done: s.unlocks?.done, owned: Object.keys(s.companions.owned), gems: s.gems, wallet: s.economy?.wallet }; });
writeFileSync(`${dir}/log.json`, JSON.stringify({ tag, final, mem, errors, seals, overl, log, bossLog }, null, 1));
console.log(JSON.stringify({ tag, final, mem, errors: errors.length, seals: seals.length, overlapsSeen: overl.length }));
await app.close();

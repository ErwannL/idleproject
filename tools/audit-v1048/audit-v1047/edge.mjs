// Cas limites v10.47 : sauvegardes, absence, menus rapides, ressources insuffisantes, sac plein, doubles clics, fermeture.
import { start, page } from './common.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const R = process.cwd() + '/tests/fixtures/';
const dir = (process.env.AUDIT_OUT ?? '/tmp/audit') + '/shots/edge'; mkdirSync(dir, { recursive: true });
const out = {}; const app = await start();
const snap = (p) => p.evaluate(() => { const s = __idle.state; const w = s.economy?.wallet ?? {}; const bad = []; const walk = (o, path, d) => { if (d > 4 || !o) return; for (const [k, v] of Object.entries(o)) { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(path + k); else if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, path + k + '.', d + 1); } }; walk(s, '', 0); return { gold: s.gold, gems: s.gems, tl: w.ticketLimited, tp: w.ticketPermanent, pet: w.ticketPet, stage: s.stage, max: s.maxStage, inv: s.inventory.length, stash: s.stash?.length ?? 0, summons: s.summon?.total, copies: Object.values(s.companions.owned).reduce((a, c) => a + (c.stars ?? 0), 0), kills: s.records?.kills ?? s.kills, nonFinite: bad.slice(0, 10), modal: document.querySelector('#modal:not(.hidden)')?.textContent.trim().replace(/\s+/g, ' ').slice(0, 200) ?? null }; });
const closeAll = (p) => p.evaluate(() => { document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"]').forEach((b) => b.click()); try { __idle.ui.closeModal(); } catch {} document.querySelectorAll('.prologue2, #boot, .tour').forEach((e) => e.remove()); });
const stored = (p) => p.evaluate(() => { const j = JSON.parse(localStorage.getItem('idle-rpg.save')); return { gems: j.gems, summons: j.summon?.total, copies: Object.values(j.companions.owned).reduce((a, c) => a + (c.stars ?? 0), 0), lastSaved: j.lastSaved, gold: j.gold }; });

// 1. Chargement des 3 sauvegardes du dépôt + sauvegarde corrompue + sauvegarde d'une version future
for (const f of ['endgame', 'compte-7-jours', 'bastion-age4-plein']) {
  const { p, errors, ctx } = await page(app, 1366, 768, { save: readFileSync(R + f + '.json', 'utf8'), now: true });
  await p.waitForTimeout(3000); out['load-' + f] = { src: await p.evaluate(() => __idle.loadSource), ...(await snap(p)), errors }; await ctx.close();
}
{ const { p, errors, ctx } = await page(app, 1366, 768, { save: '{"version":13,"gold":"abc",' }); await p.waitForTimeout(3000); out['load-corrompue'] = { src: await p.evaluate(() => __idle.loadSource), errors, keys: await p.evaluate(() => Object.keys(localStorage)) }; await p.screenshot({ path: dir + '/01-sauvegarde-corrompue.png' }); await ctx.close(); }
{ const j = JSON.parse(readFileSync(R + 'compte-7-jours.json', 'utf8')); j.version = 99; const { p, errors, ctx } = await page(app, 1366, 768, { save: JSON.stringify(j), now: true }); await p.waitForTimeout(3000); out['load-future'] = { src: await p.evaluate(() => __idle.loadSource), errors, toast: await p.evaluate(() => document.body.innerText.match(/(récente|newer|version)[^\n]{0,120}/i)?.[0] ?? null) }; await p.screenshot({ path: dir + '/02-sauvegarde-future.png' }); await ctx.close(); }

// 2. Retour après absence : 8 h, 3 jours, 7 jours, 30 jours ; horloge reculée d'un jour
for (const [label, h] of [['8h', 8], ['3j', 72], ['7j', 168], ['30j', 720], ['horloge-reculee', -24]]) {
  const j = JSON.parse(readFileSync(R + 'compte-7-jours.json', 'utf8')); j.lastSaved = Date.now() - h * 3600e3;
  const { p, errors, ctx } = await page(app, 390, 844, { save: JSON.stringify(j) });
  const before = { gold: j.gold, gems: j.gems, inv: j.inventory.length };
  await p.waitForTimeout(5000);
  await p.screenshot({ path: `${dir}/10-absence-${label}.png` });
  out['absence-' + label] = { before, after: await snap(p), errors };
  await ctx.close();
}

// 3. Menus en rafale pendant le combat (390×844) : 300 changements en ~40 s
{
  const { p, errors, ctx } = await page(app, 390, 844, { save: readFileSync(R + 'compte-7-jours.json', 'utf8'), now: true });
  await p.waitForTimeout(4000); await closeAll(p);
  const a = await snap(p); const h0 = await p.evaluate(() => performance.memory.usedJSHeapSize);
  const T = ['inventory', 'upgrades', 'skills', 'tree', 'forge', 'companions', 'camp', 'expeditions', 'campaign', 'dungeons', 'summon', 'shop', 'daybook', 'options', null];
  const t0 = Date.now(); let n = 0;
  while (n < 300) { const t = T[n % T.length]; await p.evaluate((t) => { try { if (t) __idle.ui.openTab(t); else __idle.ui.closePanel?.() ?? __idle.ui.openTab(null); } catch (e) { window.__e = (window.__e ?? 0) + 1; } }, t); n++; await p.waitForTimeout(100); }
  const dt = (Date.now() - t0) / 1000; await p.waitForTimeout(2000);
  const b = await snap(p); const h1 = await p.evaluate(() => performance.memory.usedJSHeapSize);
  out['menus-rafale'] = { switches: n, seconds: dt, killsDelta: b.kills - a.kills, stageA: a.stage, stageB: b.stage, heapMB: [Math.round(h0 / 1e6), Math.round(h1 / 1e6)], exceptions: await p.evaluate(() => window.__e ?? 0), errors };
  await p.screenshot({ path: dir + '/20-apres-rafale.png' });
  // 4. Ressources insuffisantes : invocation et achat sans rien
  await closeAll(p);
  const r4 = await p.evaluate(() => { const s = __idle.state; s.gems = 0; s.economy.wallet.ticketLimited = 0; s.economy.wallet.ticketPermanent = 0; s.economy.wallet.ticketPet = 0; const g = s.gold; s.gold = 0; const res = { summonGems: __idle.actions.summon(10, 'gems', 'limited'), summonTicket: __idle.actions.summon(1, 'ticketLimited', 'limited'), buyBest: (() => { try { return __idle.actions.buyBest(); } catch (e) { return 'EXC ' + e.message; } })(), gemsAfter: s.gems, goldAfter: s.gold }; s.gold = g; return res; });
  await p.evaluate(() => __idle.ui.openTab('summon')); await p.waitForTimeout(800);
  const btn = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-action="summon"]')].filter((x) => x.offsetParent); return b.map((x) => ({ t: x.textContent.trim().replace(/\s+/g, ' ').slice(0, 40), dis: x.disabled || x.classList.contains('disabled') || x.getAttribute('aria-disabled') })); });
  if (btn.length) await p.evaluate(() => [...document.querySelectorAll('[data-action="summon"]')].find((x) => x.offsetParent)?.click());
  await p.waitForTimeout(600); await p.screenshot({ path: dir + '/30-invocation-sans-ressources.png' });
  out['ressources-insuffisantes'] = { ...r4, buttons: btn, toast: await p.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map((e) => e.textContent.trim()).filter(Boolean).slice(-3)), errors: [...errors] };
  // 5. Sac plein : 160 objets ajoutés
  await closeAll(p);
  const r5 = await p.evaluate(() => { const s = __idle.state; const before = { inv: s.inventory.length, stash: s.stash.length, found: s.records.itemsFound }; let thrown = 0; for (let i = 0; i < 160; i++) { try { __idle.addRandomItem('rare'); } catch { thrown++; } } return { before, after: { inv: s.inventory.length, stash: s.stash.length, held: (s.inbox ?? []).length, found: s.records.itemsFound }, thrown }; });
  await p.evaluate(() => __idle.ui.openTab('inventory')); await p.waitForTimeout(1000); await p.screenshot({ path: dir + '/40-sac-plein.png' });
  out['sac-plein'] = { ...r5, bagLabel: await p.evaluate(() => document.body.innerText.match(/\d+\s*\/\s*100/)?.[0] ?? null), errors: [...errors] };
  // 6. Double clic « Tout récupérer » : récompenses comptées 2 fois ?
  await closeAll(p);
  const r6 = await p.evaluate(async () => { const s = __idle.state; const a = { gems: s.gems, gold: s.gold }; const b = [...document.querySelectorAll('[data-action="claim-all"], [data-action="claimAll"], #claim-all, .claim-all')].find((x) => x.offsetParent); if (!b) return { found: false }; b.click(); b.click(); b.click(); await new Promise((r) => setTimeout(r, 400)); return { found: true, dGems: s.gems - a.gems, label: b.textContent.trim().slice(0, 40) }; });
  out['double-clic-recuperer'] = r6;
  await ctx.close();
}

// 7. Fermeture juste après une invocation : (a) rechargement normal, (b) plantage du moteur de rendu (pas de pagehide)
for (const mode of ['reload', 'crash']) {
  const j = JSON.parse(readFileSync(R + 'compte-7-jours.json', 'utf8')); j.gems = 20000;
  const { p, ctx, errors } = await page(app, 390, 844, { save: JSON.stringify(j), now: true });
  await p.waitForTimeout(4000); await closeAll(p);
  const before = await snap(p);
  await p.evaluate(() => __idle.actions.summon(10, 'gems', 'limited'));
  const mem = await snap(p); const disk = await stored(p);
  if (mode === 'reload') { await p.reload(); await p.waitForFunction(() => window.__idle?.state, null, { timeout: 60000 }); await p.waitForTimeout(2000); out['fermeture-' + mode] = { before: { gems: before.gems, copies: before.copies }, memory: { gems: mem.gems, copies: mem.copies }, diskRightAfter: disk, afterReload: await snap(p).then((s) => ({ gems: s.gems, copies: s.copies, summons: s.summons })) }; }
  else { out['fermeture-' + mode] = { before: { gems: before.gems, copies: before.copies }, memory: { gems: mem.gems, copies: mem.copies }, diskRightAfter: disk, note: 'diskRightAfter = ce qui survit à un arrêt brutal' }; }
  await ctx.close();
}
// 8. Fermeture pendant un achat d'amélioration ×Max puis arrêt brutal : écrit tout de suite ?
{
  const { p, ctx } = await page(app, 390, 844, { save: readFileSync(R + 'compte-7-jours.json', 'utf8'), now: true });
  await p.waitForTimeout(4000); await closeAll(p);
  const g0 = await stored(p); await p.evaluate(() => __idle.actions.buyBest()); const g1 = await stored(p);
  out['achat-ecrit-immediatement'] = { goldDiskBefore: g0.gold, goldDiskAfter: g1.gold };
  await ctx.close();
}
writeFileSync((process.env.AUDIT_OUT ?? '/tmp/audit') + '/data/edge.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 9000));
await app.close();

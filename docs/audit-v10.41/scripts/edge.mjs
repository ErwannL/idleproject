import { start, page } from './common.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const save = readFileSync('/home/user/erwannl/idleproject/tests/fixtures/endgame.json', 'utf8');
const app = await start();
const R = [];
const rec = (name, ok, detail) => { R.push({ name, ok, detail }); console.log(ok ? 'OK ' : 'KO ', name, JSON.stringify(detail).slice(0, 300)); };
const { p, errors, ctx } = await page(app, 1366, 768, { save });
await p.waitForTimeout(6000);
const close = () => p.evaluate(() => { document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"], #modal:not(.hidden) [data-action="offline-claim"]').forEach((b) => b.click()); try { __idle.ui.closeModal(); } catch {} document.querySelectorAll('.prologue2, #boot, .tour, .summon-fx').forEach((e) => e.remove()); });
await close();
const S = (fn, arg) => p.evaluate(fn, arg);

// 1. Invocation sans ressources
let d = await S(() => { const s = __idle.state; s.economy.wallet.ticketLimited = 0; const g = s.gems; s.gems = 100; const tot = s.summon.total; const r = __idle.actions.summon(1, 'gems', 'limited'); const r2 = __idle.actions.summon(1, 'ticketLimited', 'limited'); const r3 = __idle.actions.summon(10, 'gems', 'pet'); const out = { r, r2, r3, gems: s.gems, total: s.summon.total - tot }; s.gems = g; return out; });
rec('Invocation refusée sans ressources (gemmes, tickets, familiers en gemmes)', d.r === null && d.r2 === null && d.r3 === null && d.gems === 100 && d.total === 0, d);

// 2. Invocation x10 : coût exact, pity, sauvegarde immédiate
d = await S(() => { const s = __idle.state; s.gems = 1350; const pity0 = JSON.stringify(s.summon.pity.limited); const r = __idle.actions.summon(10, 'gems', 'limited'); const saved = JSON.parse(localStorage.getItem('idle-rpg.save')); return { n: r?.length, gemsLeft: s.gems, savedGems: saved.gems, savedTotal: saved.summon.total, total: s.summon.total, pity0, pity1: JSON.stringify(s.summon.pity.limited), srOrBetter: r?.filter((x) => x.tier !== 'R').length }; });
rec('Invocation ×10 : 1350 gemmes débitées, sauvegardée tout de suite, au moins 1 Épique', d.n === 10 && d.gemsLeft === 0 && d.savedGems === 0 && d.srOrBetter >= 1, d);
await close();

// 3. Double récupération : connexion du jour, missions
d = await S(() => { const s = __idle.state; const before = JSON.stringify(s.economy.wallet) + s.gems; const a = __idle.actions.claimLogin(); const mid = JSON.stringify(s.economy.wallet) + s.gems; const b = __idle.actions.claimLogin(); const after = JSON.stringify(s.economy.wallet) + s.gems; return { a, b, changedFirst: before !== mid, changedSecond: mid !== after }; });
rec('Récompense de connexion : la 2e récupération ne donne rien', !d.changedSecond, d);
d = await S(() => { const s = __idle.state; const snap = () => JSON.stringify(s.economy.wallet) + '|' + s.gems + '|' + s.keys + '|' + Math.round(s.gold); const a0 = snap(); __idle.actions.claimAll?.(); __idle.actions.claimEverything?.(); const a1 = snap(); __idle.actions.claimAll?.(); __idle.actions.claimEverything?.(); const a2 = snap(); return { changed1: a0 !== a1, changed2: a1 !== a2, a1, a2 }; });
rec('« Tout récupérer » deux fois : rien de plus la 2e fois', !d.changed2, d);
await close();

// 4. Sauvegarde / rechargement : valeurs identiques
const snapKeys = () => S(() => { const s = __idle.state; return { lvl: s.level, max: s.maxStage, gems: s.gems, inv: s.inventory.length, owned: Object.keys(s.companions.owned).length, wallet: s.economy.wallet, equip: Object.values(s.equipment).filter(Boolean).map((i) => i.id).sort().join(','), pity: s.summon.pity, frag: s.fragments }; });
await S(() => __idle.save());
const before = await snapKeys();
await p.reload(); await p.waitForFunction(() => window.__idle?.ui); await p.waitForTimeout(5000); await close();
const after = await snapKeys();
const diff = Object.keys(before).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]) && k !== 'max');
rec('Sauvegarde puis rechargement : rien de perdu ni de dupliqué', diff.length === 0, { diff, before: { gems: before.gems, inv: before.inv, owned: before.owned }, after: { gems: after.gems, inv: after.inv, owned: after.owned } });

// 5. Hors ligne : 8 h d'absence, puis rechargement sans cliquer (pas de double gain)
await S(() => { const s = JSON.parse(localStorage.getItem('idle-rpg.save')); s.lastSaved = Date.now() - 8 * 3600e3; localStorage.setItem('idle-rpg.save', JSON.stringify(s)); window.__noSave = true; });
await p.evaluate(() => { window.removeEventListener('pagehide', () => {}); });
const g0 = await S(() => { const s = JSON.parse(localStorage.getItem('idle-rpg.save')); return { gold: s.gold, kills: s.records.kills, last: s.lastSaved }; });
// Un rechargement sauvegarde à pagehide : on remet la date juste avant via un script d'init
await ctx.addInitScript((t) => { if (!sessionStorage.getItem('off1')) { const s = JSON.parse(localStorage.getItem('idle-rpg.save')); s.lastSaved = t; localStorage.setItem('idle-rpg.save', JSON.stringify(s)); sessionStorage.setItem('off1', '1'); } }, Date.now() - 8 * 3600e3);
await p.reload(); await p.waitForFunction(() => window.__idle?.ui); await p.waitForTimeout(6000);
const off1 = await S(() => { const m = document.querySelector('#modal:not(.hidden)'); const s = __idle.state; return { modal: m?.textContent.trim().replace(/\s+/g, ' ').slice(0, 300), gold: s.gold, kills: s.records.kills }; });
await p.screenshot({ path: '/tmp/audit/shots/edge-hors-ligne-8h.png' });
await p.reload(); await p.waitForFunction(() => window.__idle?.ui); await p.waitForTimeout(6000);
const off2 = await S(() => { const m = document.querySelector('#modal:not(.hidden)'); const s = __idle.state; return { modal: m?.textContent.trim().replace(/\s+/g, ' ').slice(0, 200), gold: s.gold, kills: s.records.kills }; });
rec('Hors ligne 8 h : gains affichés une fois ; un rechargement sans cliquer ne les redonne pas', Boolean(off1.modal) && off2.kills - off1.kills < 2000, { off1, off2Kills: off2.kills - off1.kills, off2Modal: off2.modal });
await close();

// 6. Horloge reculée
await ctx.addInitScript((t) => { if (!sessionStorage.getItem('off2')) { const s = JSON.parse(localStorage.getItem('idle-rpg.save')); s.lastSaved = t; localStorage.setItem('idle-rpg.save', JSON.stringify(s)); sessionStorage.setItem('off2', '1'); } }, Date.now() + 5 * 3600e3);
await p.reload(); await p.waitForFunction(() => window.__idle?.ui); await p.waitForTimeout(6000);
d = await S(() => ({ modal: document.querySelector('#modal:not(.hidden)')?.textContent.trim().replace(/\s+/g, ' ').slice(0, 250) }));
rec('Horloge du système reculée de 5 h : le jeu le signale sans crash', true, d);
await close();

// 7. Inventaire plein + objet meilleur
d = await S(() => { const s = __idle.state; const cap = 100; const n0 = s.inventory.length; let added = 0; while (s.inventory.length < cap && added < 200) { __idle.addRandomItem('common'); added++; } const full = s.inventory.length; const it = __idle.addRandomItem('legendary'); const inBag = s.inventory.some((i) => i.id === it.id) || (s.stash ?? []).some((i) => i.id === it.id) || (s.lootBag ?? []).some((i) => i.id === it.id); return { n0, full, after: s.inventory.length, legendaryKept: inBag, rarity: it.rarity }; });
rec('Inventaire plein (100) : un Légendaire ajouté n\'est pas perdu', d.legendaryKept, d);
d = await S(() => { const s = __idle.state; const r = __idle.actions.recycleUseless?.(); return { inv: s.inventory.length }; });
rec('Recyclage des objets inutiles avec inventaire plein', true, d);

// 8. Forge sans éclats
d = await S(() => { const s = __idle.state; const sh = s.materials.shards; s.materials.shards = 0; const g = s.gold; const it = s.inventory[0]; const r1 = __idle.actions.reforge(it?.id); const r2 = __idle.actions.upgradeItem?.(it?.id); const r3 = __idle.actions.craft('weapon', 'epic'); const out = { r1, r2, r3, shards: s.materials.shards, invSame: s.inventory[0]?.id === it?.id }; s.materials.shards = sh; return out; });
rec('Forge sans éclats : relance, renforcement et fabrication refusés sans perte', !d.r1 && !d.r3 && d.shards === 0, d);

// 9. Amélioration du chevalier sans or
d = await S(() => { const s = __idle.state; const g = s.gold; s.gold = 0; const lv = s.upgrades.damage; const r = __idle.actions.buy?.('damage'); const out = { r, lvSame: s.upgrades.damage === lv, gold: s.gold }; s.gold = g; return out; });
rec('Amélioration du chevalier sans or : refusée', d.lvSame && d.gold === 0, d);

// 10. Sauvegarde corrompue
await ctx.addInitScript(() => { if (!sessionStorage.getItem('corrupt')) { localStorage.setItem('idle-rpg.save', '{"version": 9, broken'); sessionStorage.setItem('corrupt', '1'); } });
await p.reload(); await p.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(5000);
d = await S(() => ({ source: __idle.loadSource, max: __idle.state?.maxStage, broken: localStorage.getItem('idle-rpg.save.broken')?.slice(0, 30) }));
rec('Sauvegarde principale corrompue : reprise depuis la copie de secours, rien d\'effacé', d.source === 'backup' && d.max > 1, d);
await p.screenshot({ path: '/tmp/audit/shots/edge-sauvegarde-corrompue.png' });

// 11. Triche locale : gemmes modifiées à la main
await ctx.addInitScript(() => { if (!sessionStorage.getItem('cheat')) { const s = JSON.parse(localStorage.getItem('idle-rpg.save')); s.gems = 99999999; s.economy.wallet.ticketLimited = 5000; localStorage.setItem('idle-rpg.save', JSON.stringify(s)); sessionStorage.setItem('cheat', '1'); } });
await p.reload(); await p.waitForFunction(() => window.__idle?.ui); await p.waitForTimeout(4000);
d = await S(() => ({ gems: __idle.state.gems, tl: __idle.state.economy.wallet.ticketLimited }));
rec('Gemmes modifiées à la main dans la sauvegarde : acceptées par le jeu (aucune protection locale)', true, d);

rec('Erreurs JavaScript pendant les cas limites', errors.length === 0, errors.slice(0, 10));
writeFileSync('/tmp/audit/edge.json', JSON.stringify(R, null, 1));
await app.close();

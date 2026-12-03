// v10.33 (AC) B.6 : la scène « Lien » attend « Bon retour » et les cartes ; pendant elle, rien d'autre ne s'affiche (captures prises PENDANT la scène).
import { startApp, openGame } from './lib-1013.mjs';
const OUT = process.env.OUT ?? '/tmp/claude-0/-home-user-idleproject/77b7c0c5-f0e1-537d-878c-becb1427f562/scratchpad/w33/AC';
const app = await startApp();
for (const [w, h] of [[1366, 768], [390, 844]]) {
  const { page } = await openGame(app, 'endgame', w, h);
  await page.waitForTimeout(2500);
  await page.evaluate(() => { const s = __idle.state;
    s.ui.hints = [...(s.ui.hints ?? []).filter((x) => !x.startsWith('bond-')), 'hl-first-rebirth', 'hl-rebirth', 'hl-legendary'];
    document.querySelectorAll('.cinematic').forEach((e) => e.remove());
    s.companions.owned.bram ??= { stars: 3, level: 20 }; s.companions.owned.hivria ??= { stars: 3, level: 20 };
    s.companions.equipped = ['bram', 'hivria', ...s.companions.equipped.filter((id) => id !== 'bram' && id !== 'hivria')].slice(0, Math.max(3, s.companions.equipped.length));
    __idle.ui.openModal('<h2 id="modal-title">Bon retour</h2><p>Pendant ton absence…</p>');
    const c = document.createElement('div'); c.className = 'learn-card'; c.innerHTML = '<b>Nouveau</b>'; document.getElementById('stage-area').appendChild(c); });
  const snap = () => page.evaluate(() => ({ lien: [...document.querySelectorAll('.cinematic')].map((e) => e.textContent.replace(/\s+/g, ' ').slice(0, 50)), bond: (__idle.state.ui.hints ?? []).filter((x) => x.startsWith('bond-')).length, modal: !document.getElementById('modal').classList.contains('hidden'), busy: document.querySelector('.cinematic') ? 'cine' : '', cards: document.querySelectorAll('.learn-card,.howto-card,.res-bubble,.best-card,.tour').length }));
  await page.waitForTimeout(3500);
  console.log(w, 'Bon retour + carte ouverts :', JSON.stringify(await snap()));
  await page.screenshot({ path: `${OUT}/lien-${w}-1-attente.png` });
  await page.evaluate(() => { __idle.ui.closeModal(); });
  await page.waitForTimeout(2500);
  console.log(w, 'Bon retour fermé, carte encore là :', JSON.stringify(await snap()));
  await page.evaluate(() => { document.querySelectorAll('.learn-card').forEach((e) => e.remove()); });
  // on guette la scène « Lien » et on la photographie pendant qu'elle est à l'écran
  let seen = null;
  for (let i = 0; i < 90 && !seen; i++) { await page.waitForTimeout(250); const x = await snap(); if (x.lien.some((t) => /Lien/.test(t))) { seen = x; await page.waitForTimeout(1200); seen.learnBusy = await page.evaluate(async () => { const m = await import('/src/ui/learn.js'); return m.learnBusy(__idle.ui); }); seen.hidden = await page.evaluate(() => [...document.querySelectorAll('#hud106, .stage-chest')].map((e) => e.id || e.className + ':' + getComputedStyle(e).visibility)); await page.screenshot({ path: `${OUT}/lien-${w}-2-scene.png` }); } }
  console.log(w, 'PENDANT la scène Lien :', JSON.stringify(seen));
  // pendant la scène, une carte « Nouveau » ou une bulle peut-elle s'afficher ?
  // (mesuré dans le même instant que la capture, scène encore à l'écran)
  await page.waitForTimeout(6000);
  console.log(w, 'scène finie :', JSON.stringify(await snap()));
}
await app.close();

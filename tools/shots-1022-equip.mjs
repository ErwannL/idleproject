// v10.22 (1) : captures de l'Équipement PC (1366×768, 1920×1080). node tools/shots-1022-equip.mjs avant|apres
import { startApp, openGame, openTab } from './lib-1013.mjs';
const tag = process.argv[2] || 'apres';
const app = await startApp();
try {
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const g = await openGame(app, 'endgame', w, h);
    await openTab(g.page, 'inventory');
    const m = await g.page.evaluate(() => {
      const b = document.querySelector('#panel-body'); const ws = document.querySelector('.de-whos'); const w = document.querySelector('.em-who');
      return { scroll: b.scrollHeight - b.clientHeight, whos: ws && getComputedStyle(ws).gridTemplateColumns, who: w && [w.offsetWidth, w.offsetHeight], live: !!document.querySelector('.de-who .eq-live:not([style*=none])') && getComputedStyle(document.querySelector('.de-who .eq-live')).display };
    });
    console.log(w, h, JSON.stringify(m));
    await g.page.screenshot({ path: `docs/screenshots/v10.22/equipement/${tag}-${w}x${h}.jpg`, type: 'jpeg', quality: 80 });
    await g.ctx.close();
  }
} finally { await app.close(); }

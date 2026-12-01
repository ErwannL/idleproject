// v10.28 : tour complet rapide — tous les onglets, PC 1920×1080 et téléphone 390×844, erreurs JS et débordements.
import { startApp, openGame, openTab, ALL_TABS } from './lib-1013.mjs';
import { mkdir } from 'node:fs/promises';
const out = process.env.OUT ?? '/tmp/tour'; await mkdir(out, { recursive: true });
const app = await startApp();
const SIZES = (process.env.SIZES ?? '390x844,1920x1080').split(',').map((x) => x.split('x').map(Number));
for (const [w, h] of SIZES) {
  const g = await openGame(app, 'endgame', w, h);
  for (const t of ALL_TABS) {
    const ok = await openTab(g.page, t);
    const r = await g.page.evaluate(() => {
      const b = document.querySelector('#panel-body'); if (!b) return null;
      const cut = [...b.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.textContent.trim() && e.offsetParent && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow === 'hidden' && getComputedStyle(e).textOverflow !== 'ellipsis').map((e) => e.className || e.tagName).slice(0, 4);
      return { cut, overX: document.documentElement.scrollWidth > innerWidth + 1 };
    });
    console.log(`${w} ${t} ${ok ? 'ouvert' : 'fermé'} ${JSON.stringify(r)}`);
    if (ok) await g.page.screenshot({ path: `${out}/${w}-${t}.jpg`, type: 'jpeg', quality: 70 });
  }
  console.log(w, 'erreurs JS', JSON.stringify([...new Set(g.jsErrors)].slice(0, 5)));
  await g.ctx.close();
}
await app.close();

// v10.31 M : captures de la Survie sur une vraie carte (tools/shot-1031-survie.mjs <dossier> <w> <h>).
import { startApp } from './lib-1013.mjs';
import { openFest, act } from './lib-1027-fest.mjs';
const [out, w, h] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])];
const app = await startApp();
const { page, errors } = await openFest(app, w, h);
const tag = `${w}`;
await act(page, 'fest-survival', '');
await page.clock.runFor(800);
await page.screenshot({ path: `${out}/${tag}-1-choix.png` });
const names = await page.evaluate(() => [...document.querySelectorAll('.sv-unit b')].map((b) => ({ t: b.textContent, cut: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 })));
console.log('noms', names.length, 'coupés', names.filter((n) => n.cut).map((n) => n.t));
const pets = await page.evaluate(() => { const s = window.__idle.state; return [...document.querySelectorAll('.sv-unit')].map((b) => b.dataset.value); });
console.log('choix', pets.join(','));
await act(page, 'fest-survival', 'start|' + pets[0].split('|')[1]);
await page.clock.runFor(800);
await page.screenshot({ path: `${out}/${tag}-2-carte.png` });
await act(page, 'fest-survival', 'fight');
for (const [i, ms, real] of [[3, 150, 500], [4, 900, 900], [5, 700, 300], [6, 900, 300], [7, 1200, 300], [8, 1500, 300]]) { await page.clock.runFor(ms); await page.waitForTimeout(real); await page.screenshot({ path: `${out}/${tag}-${i}-combat.png` }); }
const info = await page.evaluate(() => ({ foes: [...document.querySelectorAll('.sa-foe')].map((f) => `${f.dataset.side}:${f.style.left}:${f.className.includes('dead')}`), wave: document.querySelector('.sa-wave')?.textContent, hearts: document.querySelector('.sa-lives')?.getAttribute('aria-label') }));
console.log(JSON.stringify(info), errors);
await app.close();

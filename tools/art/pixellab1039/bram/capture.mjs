// v10.39.0 (agent 2) : fiche Compagnons de Bram et Hivria au niveau 1 et au niveau 20 (éveillé), avant / après, dans le vrai jeu.
// « avant » : les images de v10.38 (tools/art/pixellab1039/bram/avant/) servies à la place des nouvelles.
// Usage : node tools/art/pixellab1039/bram/capture.mjs [dossier de sortie]
import { mkdir, readFile } from 'node:fs/promises';
import { startApp, openGame, openTab, closeAll } from '../../../lib-1013.mjs';

const OUT = process.argv[2] ?? '_prompt-v10.39/captures/compagnons-bram';
const AV = 'tools/art/pixellab1039/bram/avant';
const SIZES = [[1920, 1080], [1366, 768], [390, 844], [347, 768]];
await mkdir(OUT, { recursive: true });
const app = await startApp();
const report = [];
for (const mode of ['avant', 'apres']) {
  for (const [w, h] of SIZES) {
    const g = await openGame(app, 'endgame', w, h);
    const errors = [];
    g.page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    if (mode === 'avant') {
      await g.page.route(/assets\/hd\/px\/(awake\/|thumb\/)?ally_(bram|hivria)\.webp/, async (route) => {
        const m = route.request().url().match(/px\/(awake\/|thumb\/)?(ally_\w+)\.webp/);
        route.fulfill({ contentType: 'image/webp', body: await readFile(`${AV}/${m[1] ? m[1].replace('/', '_') : ''}${m[2]}.webp`) });
      });
    }
    for (const id of ['bram', 'hivria']) {
      for (const lvl of [1, 20]) {
        await g.page.evaluate(([id, lvl]) => {
          const s = __idle.state; s.companions.owned[id] = { stars: 1, level: lvl }; s.companions.teamLevel = { ally: lvl };
          const v = __idle.ui.view; v.companionSel = id; v.sheetOpen = 'companion'; v.skillPop = null; v.unitTab = 'skills'; v.unitShow = null;
        }, [id, lvl]);
        await openTab(g.page, 'companions');
        await g.page.click(`[data-value="${id}"]`).catch(() => {}); // téléphone : la fiche s'ouvre au toucher de la carte
        await g.page.waitForTimeout(900);
        const info = await g.page.evaluate(() => {
          const i = [...document.querySelectorAll('.dc-art-img, .dc-art-in img, .up-art')].find((x) => x.offsetParent);
          if (!i) return null; const b = i.getBoundingClientRect(); const p = i.closest('.dc-art-in, .mt-portrait-btn')?.getBoundingClientRect();
          return { src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, img: [b.x, b.y, b.width, b.height].map(Math.round), box: p && [p.x, p.y, p.width, p.height].map(Math.round) };
        });
        const file = `${OUT}/${mode}-${id}-niv${lvl}-${w}x${h}.png`;
        const clip = info?.box ? { x: Math.max(0, info.box[0] - 20), y: Math.max(0, info.box[1] - 40), width: Math.min(w - Math.max(0, info.box[0] - 20), info.box[2] + 40), height: Math.min(h - Math.max(0, info.box[1] - 40), info.box[3] + 80) } : undefined;
        await g.page.screenshot({ path: file, ...(clip ? { clip } : {}) });
        await g.page.screenshot({ path: `${OUT}/${mode}-${id}-niv${lvl}-${w}x${h}-ecran.jpg`, type: 'jpeg', quality: 80 });
        report.push({ mode, id, lvl, size: `${w}x${h}`, ...info });
      }
    }
    report.push({ mode, size: `${w}x${h}`, consoleErrors: errors, jsErrors: g.jsErrors });
    await closeAll(g.page);
    await g.ctx.close();
  }
}
await app.close();
console.log(JSON.stringify(report, null, 1));

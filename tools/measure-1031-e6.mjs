// v10.31 (E6) : compare l'ancien fillEarth (recopie de la toile) au nouveau (bande en mémoire) : pixels + temps de dessin.
import { boot } from './lib-1029.mjs';
const OUT = process.env.OUT ?? '/tmp/shots/e6';
const sizes = [{ n: 'pc1920', w: 1920, h: 1080, dpr: 1 }, { n: 'tel412', w: 412, h: 915, dpr: 2.625 }];
for (const sz of sizes) {
  const app = await boot({ w: sz.w, h: sz.h, dpr: sz.dpr, save: 'tests/fixtures/endgame.json', out: OUT });
  const { page } = app;
  await app.closeAll();
  const res = await page.evaluate(async (MODE) => {
    const { SceneRenderer } = await import('/src/render/scene.js');
    const P = SceneRenderer.prototype, newFE = P.fillEarth, newRender = P.render;
    const oldFE = function (ctx) {
      const k = this.k ?? 1;
      const top = (this.groundY + 4) * k, band = (18 - 6) * k, bottom = this.height * k;
      if (bottom - (top + band) < 2 || band <= 0) return;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let y = top + band; y < bottom; y += band) ctx.drawImage(this.canvas, 0, top, this.canvas.width, band, 0, y, this.canvas.width, band);
      const g = ctx.createLinearGradient(0, top + band, 0, bottom);
      g.addColorStop(0, 'rgba(10,8,6,0.35)'); g.addColorStop(1, 'rgba(10,8,6,0.75)');
      ctx.fillStyle = g; ctx.fillRect(0, top + band, this.canvas.width, bottom - top - band); ctx.restore();
    };
    if (MODE !== 'pixels') { P.fillEarth = MODE === 'avant' ? oldFE : newFE; let tot = 0, cnt = 0; P.render = function (...a) { const t = performance.now(); const r = newRender.apply(this, a); tot += performance.now() - t; cnt++; return r; }; await new Promise((r) => setTimeout(r, 5000)); return { [MODE]: { ms_par_image: +(tot / cnt).toFixed(3), images: cnt } }; }
    // 1. pixels : sur 40 images, nouveau vs ancien appliqués au même fond.
    let maxDiff = 0, frames = 0, bad = 0, fedCalls = 0;
    P.fillEarth = function (ctx, bg, scroll) {
      const cv = this.canvas, c = cv.getContext('2d');
      const before = c.getImageData(0, 0, cv.width, cv.height);
      newFE.call(this, ctx, bg, scroll);
      const a = c.getImageData(0, 0, cv.width, cv.height);
      c.putImageData(before, 0, 0);
      oldFE.call(this, ctx);
      const b = c.getImageData(0, 0, cv.width, cv.height);
      let m = 0, n = 0;
      for (let i = 0; i < a.data.length; i++) { const d = Math.abs(a.data[i] - b.data[i]); if (d > m) m = d; if (d > 2) n++; }
      maxDiff = Math.max(maxDiff, m); bad += n; frames++;
      c.putImageData(a, 0, 0);
    };
    await new Promise((r) => setTimeout(r, 2500));
    const cmp = { frames, maxDiff, badChannels: bad };
    // 2. temps : mesure de render() avec l'un puis l'autre.
    const times = {};
    for (const [name, fn] of [['avant', oldFE], ['apres', newFE]]) {
      P.fillEarth = fn;
      let tot = 0, cnt = 0;
      P.render = function (...a) { const t = performance.now(); const r = newRender.apply(this, a); tot += performance.now() - t; cnt++; return r; };
      await new Promise((r) => setTimeout(r, 3000));
      times[name] = { ms_par_image: +(tot / cnt).toFixed(3), images: cnt };
      P.render = newRender;
    }
    // 3. temps de fillEarth seul sur une toile de la taille du combat.
    P.fillEarth = newFE;
    return { cmp, times };
  }, process.env.MODE ?? 'pixels');
  console.log(sz.n, JSON.stringify(res), 'erreurs:', app.errors.join('|'));
  await page.evaluate(async () => { const { SceneRenderer } = await import('/src/render/scene.js'); });
  await app.shot('combat-' + sz.n);
  await app.close();
}

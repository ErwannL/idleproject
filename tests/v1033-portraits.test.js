// v10.33.1 : portraits du héros dans leur case (Équipement PC et téléphone, Fiche, Apparences, Compagnons).
// Bug : le héros animé était posé à échelle fixe (×2, pieds ancrés) : dans les cases de 34–52 px de jeu il était coupé
// (casque collé en haut, bas coupé). Règle générique : boîte des pixels utiles (union du cycle) centrée avec marge.
// Le test navigateur dessine chaque classe et chaque skin dans le jeu et mesure les pixels rendus contre la case.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { portraitFit } from '../src/ui/animator.js';
import { CLASSES } from '../src/data/classes.js';
import { HEROES } from '../src/data/heroes.js';

test('portraitFit : centre la boîte utile avec une marge, sans jamais dépasser', () => {
  for (const [cw, ch] of [[68, 68], [104, 104], [192, 174], [128, 116]]) {
    for (const [w, h] of [[60, 48], [40, 70], [90, 90], [20, 30], [150, 60]]) {
      const f = portraitFit(cw, ch, w, h);
      assert.ok(f.x >= 2 && f.y >= 2, `marge ${cw}x${ch} ${w}x${h}`);
      assert.ok(f.x + f.dw <= cw - 2 && f.y + f.dh <= ch - 2, `dépasse ${cw}x${ch} ${w}x${h}`);
      assert.ok(Math.abs(f.x - (cw - f.x - f.dw)) <= 1 && Math.abs(f.y - (ch - f.y - f.dh)) <= 1, 'centré');
      assert.ok(Math.max(f.dw / cw, f.dh / ch) >= 0.8, 'remplit la case (même échelle pour tous)');
    }
  }
});

test('animator : tous les portraits du héros passent par le cadrage générique (plus d’échelle fixe ancrée aux pieds)', () => {
  const src = readFileSync('src/ui/animator.js', 'utf8');
  assert.doesNotMatch(src, /HERO_ANCHOR/);
  assert.match(src, /function drawHero\([^]*?fitDraw\(/);
  assert.doesNotMatch(src, /canvas\.dataset\.big && drawHeroLikeScene/);
  const css = readFileSync('src/ui/layout109.css', 'utf8');
  assert.match(css, /\.mp-look-pic:has\(> img\.look-hd\) > canvas\.anim \{ display: none; \}/);
});

let pw = null;
try { pw = (await import('../tools/lib-1013.mjs')); } catch { /* playwright absent */ }

test('navigateur : chaque classe et chaque skin tient dans sa case (téléphone 390x844, PC 1366x768)', { skip: !pw && 'playwright absent', timeout: 600000 }, async () => {
  const app = await pw.startApp();
  const bad = [];
  try {
    for (const [w, h] of [[390, 844], [1366, 768]]) {
      const g = await pw.openGame(app, 'endgame', w, h);
      const p = g.page;
      await pw.openTab(p, 'inventory');
      const combos = [...CLASSES.map((c) => [c.id, 'knight']), ...HEROES.filter((x) => x.id !== 'knight').map((x) => ['knight', x.id])];
      for (const [c, hid] of combos) {
        await p.evaluate(([c, hid]) => { const s = __idle.state; s.heroClass = c; s.heroes.active = hid; __idle.ui.openTab('inventory'); }, [c, hid]);
        // Sous charge (suite complète en parallèle), l'animation tourne moins vite : on attend que les images du héros
        // soient chargées et dessinées, puis on mesure l'union des images sur plusieurs secondes ; une case en défaut est
        // remesurée sur une fenêtre plus longue (mêmes critères) avant d'être retenue.
        await p.waitForFunction(() => {
          const cvs = [...document.querySelectorAll('#panel canvas[data-anim^="hero"]')].filter((cv) => cv.offsetParent && !cv.dataset.big);
          return cvs.length > 0 && [...document.images].every((i) => i.complete) && cvs.every((cv) => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) return true; return false; });
        }, null, { timeout: 30000, polling: 100 });
        await p.waitForTimeout(400);
        const measure = (n) => p.evaluate(async (n) => {
          const cvs = [...document.querySelectorAll('#panel canvas[data-anim^="hero"]')].filter((cv) => cv.offsetParent && !cv.dataset.big);
          const u = cvs.map(() => null);
          for (let k = 0; k < n; k++) {
            cvs.forEach((cv, i) => {
              const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
              for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 20) {
                const b = u[i] ?? [x, y, x, y]; u[i] = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
              }
            });
            await new Promise((r) => setTimeout(r, 120));
          }
          return cvs.map((cv, i) => {
            const r = cv.getBoundingClientRect(); const host = cv.parentElement.getBoundingClientRect(); const k = r.width / cv.width;
            return { cls: cv.parentElement.className, cw: cv.width, ch: cv.height, b: u[i], css: u[i] && [r.left + u[i][0] * k, r.top + u[i][1] * k, r.left + (u[i][2] + 1) * k, r.top + (u[i][3] + 1) * k], host: [host.left, host.top, host.right, host.bottom] };
          });
        }, n);
        const check = (m) => {
          const out = [];
          for (const x of m) {
            const tag = `${w}x${h} ${c}/${hid} ${x.cls}`;
            if (!x.b) { out.push(`${tag} vide`); continue; }
            if (x.b[0] <= 0 || x.b[1] <= 0 || x.b[2] >= x.cw - 1 || x.b[3] >= x.ch - 1) out.push(`${tag} coupé ${x.b}`);
            if (x.css[0] < x.host[0] || x.css[1] < x.host[1] || x.css[2] > x.host[2] + 0.5 || x.css[3] > x.host[3] + 0.5) out.push(`${tag} déborde de la case`);
            const fill = Math.max((x.b[2] - x.b[0] + 1) / x.cw, (x.b[3] - x.b[1] + 1) / x.ch);
            if (fill < 0.75) out.push(`${tag} trop petit ${fill.toFixed(2)}`);
            if (Math.abs(x.b[0] - (x.cw - 1 - x.b[2])) > 3 || Math.abs(x.b[1] - (x.ch - 1 - x.b[3])) > 3) out.push(`${tag} décentré ${x.b}`);
          }
          return out;
        };
        let m = await measure(15);
        let errs = check(m);
        if (errs.length) { m = await measure(60); errs = check(m); }
        bad.push(...errs);
        assert.ok(m.length > 0, `aucun portrait ${w}x${h}`);
      }
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.deepEqual(bad, []);
});

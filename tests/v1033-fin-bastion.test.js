// v10.33.1 (fin Bastion) : défauts vus au tour du Bastion (partie de fin), un test par défaut, mesure réelle des rectangles.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const withApp = async (fn) => {
  const { startApp } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  try { await fn(app); } finally { await app.close(); }
};
const SIZES = [[1920, 1080], [1366, 768], [412, 915], [390, 844], [360, 800]];
const PC = SIZES.filter(([w]) => w > 600);
async function openBastion(app, w, h) {
  const { openGame, openTab } = await import('../tools/lib-1013.mjs');
  const g = await openGame(app, 'endgame', w, h);
  assert.ok(await openTab(g.page, 'camp'), `${w} : Bastion ouvert`);
  return g;
}
const view = (page, v) => page.evaluate((v) => document.querySelector(`#panel-body [data-action="bastion-view"][data-value="${v}"]`)?.click(), v).then(() => page.waitForTimeout(600));

// Rectangle de chaque étiquette de la carte (pastille et texte réel du nom, par un Range).
const tagRects = (page) => page.evaluate(() => [...document.querySelectorAll('#panel-body .bs-plot')].map((p) => {
  const t = p.querySelector('.bs-tag'); const n = p.querySelector('.bs-nm') || t; if (!t || t.getBoundingClientRect().width < 1) return null;
  const rg = document.createRange(); rg.selectNodeContents(n); const a = t.getBoundingClientRect(); const x = rg.getBoundingClientRect();
  return { id: p.dataset.building, l: Math.min(a.left, x.left), r: Math.max(a.right, x.right), t: a.top, b: a.bottom, box: [a.left, a.right], txt: [x.left, x.right], px: parseFloat(getComputedStyle(n).fontSize) * (p.getBoundingClientRect().width / (p.offsetWidth || 1)) /* réduction de la carte, mesurée sur le bâtiment (plus large, moins d'arrondi) */, cut: n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflow !== 'visible' };
}).filter(Boolean));

test('carte du Bastion (PC 1920/1366, téléphone 412/390/360) : aucune étiquette n\'en touche une autre, aucune coupée, 12 px réels (réduction de la carte comprise) (Enchantement / Ménagerie)', async () => {
  await withApp(async (app) => {
    for (const [w, h] of SIZES) {
      const g = await openBastion(app, w, h); await view(g.page, 'map');
      const tags = await tagRects(g.page);
      assert.ok(tags.length >= 10, `${w} : étiquettes trouvées`);
      for (const a of tags) {
        assert.ok(!a.cut, `${w} : ${a.id} coupé`);
        assert.ok(a.px >= 11.95, `${w} : ${a.id} affiché à ${a.px.toFixed(1)} px réels (< 12)`);
        assert.ok(a.txt[0] >= a.box[0] - 1 && a.txt[1] <= a.box[1] + 1, `${w} : le nom ${a.id} déborde de sa pastille (${a.txt} hors ${a.box})`);
        for (const b of tags) if (a !== b && a.id < b.id) {
          const gapX = Math.max(b.l - a.r, a.l - b.r); const gapY = Math.max(b.t - a.b, a.t - b.b);
          assert.ok(gapX >= 3 || gapY >= 1, `${w} : ${a.id} et ${b.id} se touchent (écart ${gapX.toFixed(1)} px)`);
        }
      }
      await g.ctx.close();
    }
  });
});

test('Ouvriers / fiche (PC 1920/1366, téléphone 390/360) : le bouton « ? » ne recouvre pas « +1 XP par minute de travail… »', async () => {
  await withApp(async (app) => {
    for (const [w, h] of SIZES) {
      const g = await openBastion(app, w, h);
      for (const v of ['workers', 'map']) {
        await view(g.page, v);
        if (v === 'map') {
          // la fiche de la Bibliothèque : ouverte par son bouton de la carte, puis on attend sa ligne d'XP (le téléphone l'ouvre en feuille animée)
          await g.page.waitForSelector('#panel-body [data-action="bastion-open"][data-value="library"]', { timeout: 5000 });
          await g.page.evaluate(() => document.querySelector('#panel-body [data-action="bastion-open"][data-value="library"]').click());
          await g.page.waitForFunction(() => [...document.querySelectorAll('.bs-wrate')].some((e) => e.getBoundingClientRect().width > 0), null, { timeout: 8000 }).catch(() => {});
        }
        await g.page.waitForTimeout(500);
        const rows = await g.page.evaluate(() => [...document.querySelectorAll('.bs-wrate')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => {
          const s = e.querySelector('small'); const rg = document.createRange(); rg.selectNodeContents(s);
          const b = e.querySelector('.bs-whelp').getBoundingClientRect();
          const over = [...rg.getClientRects()].some((r) => r.width > 0 && r.right > b.left + 0.5 && r.left < b.right && r.top < b.bottom && b.top < r.bottom);
          return { txt: s.textContent, over, font: parseFloat(getComputedStyle(s).fontSize) };
        }));
        if (v === 'map') assert.ok(rows.length >= 1, `${w} : ligne d'XP de la Bibliothèque trouvée`);
        for (const r of rows) { assert.ok(!r.over, `${w} ${v} : « ? » sur « ${r.txt} »`); assert.ok(r.font >= 12, `${w} : ${r.font} px`); }
      }
      await g.ctx.close();
    }
  });
});

test('carte du Bastion (PC 1920/1366) : le temps du chantier n\'est plus caché par le portrait de l\'ouvrier', async () => {
  await withApp(async (app) => {
    for (const [w, h] of PC) {
      const g = await openBastion(app, w, h); await view(g.page, 'map');
      const hidden = await g.page.evaluate(() => [...document.querySelectorAll('#panel-body .bs-plot .bs-job .bs-time')].filter((t) => t.getBoundingClientRect().width > 0).map((t) => {
        const r = t.getBoundingClientRect(); const plot = t.closest('.bs-plot'); const pw = plot.querySelector('.bs-wport'); if (!pw) return null;
        const q = pw.getBoundingClientRect(); const meet = r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom;
        const zj = Number(getComputedStyle(t.closest('.bs-job')).zIndex) || 0; const zp = Number(getComputedStyle(pw).zIndex) || 0;
        return meet && zj <= zp ? `${t.textContent} (${r.left.toFixed(0)}-${r.right.toFixed(0)} sous ${q.left.toFixed(0)}-${q.right.toFixed(0)})` : null;
      }).filter(Boolean));
      assert.deepEqual(hidden, [], `${w} : temps recouvert`);
      await g.ctx.close();
    }
  });
});

test('fiche (PC 1366/1920) : la bulle d\'aide ne recouvre pas le titre, rien ne voile « +N % vitesse de… »', async () => {
  await withApp(async (app) => {
    for (const [w, h] of PC) {
      const g = await openBastion(app, w, h);
      for (const id of ['enchant', 'menagerie', 'library']) {
        await view(g.page, 'map');
        await g.page.evaluate((id) => document.querySelector(`#panel-body [data-action="bastion-open"][data-value="${id}"]`)?.click(), id);
        await g.page.waitForTimeout(500);
        const r = await g.page.evaluate(() => {
          const t = document.querySelector('.d-bs-side .bs-tip'); const hd = document.querySelector('.d-bs-side .bs-shead');
          const a = t?.getBoundingClientRect(); const b = hd?.getBoundingClientRect();
          const tipOver = Boolean(a && b && a.height && a.bottom > b.top + 1 && a.top < b.bottom);
          const side = document.querySelector('.d-bs-side'); const veil = side ? getComputedStyle(side, '::after') : null;
          const sp = document.querySelector('.d-bs-side .bs-wspeed b')?.getBoundingClientRect(); const sr = side?.getBoundingClientRect();
          const veiled = Boolean(veil && veil.display !== 'none' && veil.content !== 'none' && sp && sp.bottom > sr.bottom - 56);
          return { tipOver, veiled };
        });
        assert.ok(!r.tipOver, `${w} ${id} : bulle sur le titre`);
        assert.ok(!r.veiled, `${w} ${id} : voile du bas sur la ligne de vitesse`);
      }
      await g.ctx.close();
    }
  });
});

test('téléphone 390/360 : la carte entière et la dernière ligne des Ouvriers s\'atteignent au-dessus du pied doré', async () => {
  await withApp(async (app) => {
    for (const [w, h] of SIZES.filter(([x]) => x <= 600)) {
      const g = await openBastion(app, w, h);
      for (const [v, sel] of [['map', '.bs-world'], ['workers', '#panel-body .bs-wrow, #panel-body .m-tile, #panel-body button']]) {
        await view(g.page, v);
        const r = await g.page.evaluate((sel) => {
          document.querySelectorAll('#panel, #panel *').forEach((e) => { if (e.scrollHeight > e.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6; });
          const last = [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().height > 0 && !e.closest('.gold-dock')).at(-1).getBoundingClientRect();
          const dock = [...document.querySelectorAll('#panel .gold-dock')].find((e) => e.getBoundingClientRect().height > 0)?.getBoundingClientRect();
          return { bottom: last.bottom, limit: dock ? dock.top : innerHeight };
        }, sel);
        assert.ok(r.bottom <= r.limit + 1, `${w} ${v} : bas ${r.bottom} sous ${r.limit}`);
      }
      await g.ctx.close();
    }
  });
});

test('téléphone 412/390/360, carte AU REPOS (sans toucher) : la carte entière et toutes ses étiquettes au-dessus du pied doré', async () => {
  await withApp(async (app) => {
    for (const [w, h] of SIZES.filter(([x]) => x <= 600)) {
      const g = await openBastion(app, w, h); await view(g.page, 'map');
      // le jeu montre la carte entière après sa mise en page (2 passages, le dernier à 350 ms) : sous charge, on attend ce moment (3 s au plus)
      await g.page.waitForFunction(() => { const d = [...document.querySelectorAll('#panel .gold-dock')].find((x) => x.getBoundingClientRect().height > 0); const m = document.querySelector('#panel-body .bs-world'); return m && d && m.getBoundingClientRect().bottom <= d.getBoundingClientRect().top; }, null, { timeout: 3000 }).catch(() => {});
      await g.page.waitForTimeout(400);
      const r = await g.page.evaluate(() => {
        const dock = [...document.querySelectorAll('#panel .gold-dock')].find((d) => d.getBoundingClientRect().height > 0);
        const limit = Math.min(dock ? dock.getBoundingClientRect().top : innerHeight, document.querySelector('.m-tabbar, #m-tabbar, nav')?.getBoundingClientRect().top ?? innerHeight);
        const map = document.querySelector('#panel-body .bs-world').getBoundingClientRect();
        const cut = [...document.querySelectorAll('#panel-body .bs-plot .bs-tag')].filter((t) => t.getBoundingClientRect().bottom > limit).map((t) => t.textContent.trim());
        return { limit, mapBottom: map.bottom, cut };
      });
      assert.deepEqual(r.cut, [], `${w} : étiquettes sous le pied doré (bas ${r.limit})`);
      assert.ok(r.mapBottom <= r.limit + 1, `${w} : bas de la carte ${r.mapBottom} sous ${r.limit}`);
      await g.ctx.close();
    }
  });
});

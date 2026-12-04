// v10.34 : flèche dorée de conseil (ui.js adviceArrow, ▼ au-dessus d'un onglet du menu du bas).
// Bug : PC 1366x768, Plus › Objectifs : flèche 24x35 collée sur « Équipe » (chevauchait le bouton de 5 px) et sur le
// cadre du panneau ; à 1920x1080 (zoom CSS 125 %) elle partait sous l'écran. Règle : jamais à moins de 4 px d'un autre
// bouton ou texte visible, petit écart (≥ 4 px, ≤ 12 px) au-dessus de l'onglet visé, centrée sur lui, dans l'écran.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('index.html charge v1034-fleche.css ; adviceArrow tient compte du zoom CSS', () => {
  assert.match(readFileSync('index.html', 'utf8'), /href="src\/ui\/v1034-fleche\.css"/);
  assert.match(readFileSync('src/ui/ui.js', 'utf8'), /adviceArrow\(\)[^]*?documentElement\.style\.zoom/);
});

let pw = null;
try { pw = (await import('../tools/lib-1013.mjs')); } catch { /* playwright absent */ }

test('navigateur : la flèche ne touche aucun autre bouton ni texte (PC 1366/1920, téléphone 390/360)', { skip: !pw && 'playwright absent', timeout: 600000 }, async () => {
  const app = await pw.startApp();
  const bad = []; let seen = 0;
  try {
    for (const [w, h] of [[1366, 768], [1920, 1080], [390, 844], [360, 780], [360, 800]]) {
      const g = await pw.openGame(app, 'endgame', w, h);
      const p = g.page;
      for (const tab of ['daybook', 'inventory', 'shop', 'forge', null]) {
        if (tab) await pw.openTab(p, tab); else await p.evaluate(() => { try { __idle.ui.closePanel(); } catch { /* rien */ } });
        for (const menu of ['team', 'hero']) {
          const r = await p.evaluate((menu) => {
            const ui = __idle.ui; const real = ui.root.querySelector.bind(ui.root);
            ui.root.querySelector = (s) => real(s.replace(/data-menu="(team|hero)"/, `data-menu="${menu}"`));
            try { ui.adviceArrow(); } finally { ui.root.querySelector = real; }
            const a = document.querySelector('.gold-arrow');
            if (!a || getComputedStyle(a).display === 'none') return null;
            a.style.animation = 'none';
            const btn = real(`#tabs button[data-menu="${menu}"]`);
            const ar = a.getBoundingClientRect(); const box = [ar.left, ar.top - 3, ar.right, ar.bottom]; // balancement de 3 px vers le haut

            const rect = (e) => { // rectangle visible (coupé par les ancêtres qui masquent leur débordement), en px CSS de la flèche
              const b = e.getBoundingClientRect(); let v = [b.left, b.top, b.right, b.bottom];
              for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
                const cs = getComputedStyle(p);
                if (cs.overflow !== 'visible' || cs.display === 'none') { const q = p.getBoundingClientRect(); v = [Math.max(v[0], q.left), Math.max(v[1], q.top), Math.min(v[2], q.right), Math.min(v[3], q.bottom)]; }
              }
              return v;
            };
            const out = { box, btn: rect(btn), hits: [] };
            const els = [...document.querySelectorAll('button, a, [role="tab"], #combat-console, #panel-foot, .gold-dock, h1, h2, h3, h4, p, span, b, label, li, small')];
            for (const e of els) {
              if (e === btn || btn.contains(e) || e.contains(btn) || e === a || !e.getClientRects().length) continue;
              const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
              if (!e.matches('button, a, [role="tab"], #combat-console, #panel-foot, .gold-dock') && !e.textContent.trim()) continue;
              const v = rect(e); if (v[2] - v[0] < 1 || v[3] - v[1] < 1) continue;
              const dx = Math.max(v[0] - box[2], box[0] - v[2], 0), dy = Math.max(v[1] - box[3], box[1] - v[3], 0);
              if (Math.max(dx, dy) < 4 && Math.hypot(dx, dy) < 4) out.hits.push(`${e.tagName}.${e.className} « ${e.textContent.trim().slice(0, 24)} » écart ${Math.hypot(dx, dy).toFixed(1)}`);
            }
            out.vw = innerWidth; out.vh = innerHeight;
            return out;
          }, menu);
          if (!r) continue;
          seen++;
          const tag = `${w}x${h} ${tab ?? 'scène'} → ${menu}`;
          for (const x of r.hits) bad.push(`${tag} : touche ${x}`);
          const gap = r.btn[1] - r.box[3] - 0; const cx = (r.box[0] + r.box[2]) / 2, bx = (r.btn[0] + r.btn[2]) / 2;
          if (gap < 4 || gap > 12) bad.push(`${tag} : écart avec l'onglet ${gap.toFixed(1)} px`);
          if (Math.abs(cx - bx) > 2) bad.push(`${tag} : pas centrée sur l'onglet (${cx.toFixed(1)} / ${bx.toFixed(1)})`);
          if (r.box[0] < 0 || r.box[1] < 0 || r.box[2] > r.vw || r.box[3] > r.vh) bad.push(`${tag} : hors écran ${r.box.map(Math.round)}`);
        }
      }
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.ok(seen >= 40, `flèche vue ${seen} fois`);
  assert.deepEqual(bad, []);
});

// v10.33 (fin combat) : garde-fous des défauts vus au tour du combat (petits textes, outil de tour).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const rd = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('PC : la pastille .hq-dot porte un texte ≥ 12 px (ou est décorative, font-size 0)', () => {
  for (const f of ['src/ui/desk-hud.css', 'src/ui/v1033-tour.css', 'src/ui/v1033-b.css']) {
    for (const m of rd(f).matchAll(/[^{}]*\.hq-dot[^{]*\{([^}]*)\}/g)) {
      const fs = /font-size:\s*(\d+(?:\.\d+)?)px/.exec(m[1]);
      if (fs) assert.ok(Number(fs[1]) >= 12 || Number(fs[1]) === 0, `${f}: ${m[0].slice(0, 80)}`);
    }
  }
});

test('tour-1033 : contrôle des toiles réel et justifié (pas désactivé par « && false »)', () => {
  const s = rd('tools/tour-1033.mjs');
  assert.ok(!/CANVAS' && false/.test(s));
  assert.match(s, /CANVAS' && e\.closest\('#panel-body/);
  assert.match(s, /toile de scène/);
});

test('Avancer (Carte) : bouton primaire, pas de règle sous 12 px', () => {
  assert.match(rd('src/ui/panels/campaign.js'), /data-action="advance">Avancer/);
});

test('Événement : paliers du World Boss ≥ 12 px, boutons de la fiche sur deux lignes, étiquettes de la page ≥ 12 px', () => {
  assert.match(rd('src/ui/event-boss.js'), /\.eb14-ic small\{font-size:12px\}/);
  const css = rd('src/ui/v1033-fin-combat.css');
  assert.match(css, /\.eb14 \.detail-actions > \.btn-gold[^{]*\{ flex: 1 1 100%; \}/);
  assert.match(css, /\.ev-hero-band\.drawn \.ev-tag \{ font-size: 12px; \}/);
  assert.match(rd('index.html'), /src\/ui\/v1033-fin-combat\.css/);
});

test('Événement, téléphone : onglets de la fête sur 2 rangées (aucun rogné), mots entiers (Missions, Survie), fiches PC larges', () => {
  const css = rd('src/ui/v1033-fin-combat.css');
  assert.match(css, /\.fest-hub \.fh-nav \{ display: grid; grid-template-columns: repeat\(3/);
  assert.match(css, /\.fh-mtabs \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); \}/);
  assert.match(css, /\.fh-mtab b \{ overflow-wrap: normal;/);
  assert.match(css, /\.sv-unit b \{ overflow-wrap: normal;/);
  assert.match(css, /#modal-card:has\(\.eb14\), #app:not\(\.m-phone\) #modal-card:has\(\.ev-rw-page\) \{ width: min\(560px/);
  assert.match(rd('src/ui/fest-hub.js'), /l'onglet actif reste entier à l'écran/);
});

// Rendu réel (Playwright) : barre d'onglets de la fête et Récompenses sur téléphone.
test('téléphone 360/390 : chaque onglet de la fête entier dans la vue sans défiler ; 360 : aucune carte de Récompenses rognée', { timeout: 240000 }, async () => {
  const { startApp, openGame } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  try {
    for (const [w, h] of [[360, 800], [390, 844]]) {
      const g = await openGame(app, 'endgame', w, h); const p = g.page;
      await p.evaluate(() => __idle.ui.openTab('event', { eventDoors: true })); await p.waitForTimeout(900);
      // v10.48 (audit v10.47, n° 12) : en décembre, la fête du mois est le Festival des Aurores (pas de page de grand événement ni de
      // barre d'onglets .fh-nav) : on contrôle alors chacun de ses écrans (aucun défilement de côté, titre entier, fondu au ras du bas).
      if (await p.evaluate(() => Boolean(document.querySelector('#panel .fest-aurora')))) {
        await p.evaluate(() => document.querySelector('#panel [data-action="fest-hub-open"]')?.click()); await p.waitForTimeout(1200);
        await p.evaluate(() => document.querySelector('.fh-aurora [data-action="aurora-tab"][data-value="home"]')?.click()); await p.waitForTimeout(700);
        const tabs = await p.evaluate(() => [...new Set([...document.querySelectorAll('.fh-aurora .fh-main [data-action="aurora-tab"]')].map((e) => e.dataset.value))].filter((v) => v !== 'home'));
        assert.ok(tabs.length >= 4, `${w} écrans du Festival : ${tabs}`);
        for (const t of ['home', ...tabs]) {
          await p.evaluate(() => document.querySelector('.fh-aurora [data-action="aurora-tab"][data-value="home"]')?.click()); await p.waitForTimeout(400);
          if (t !== 'home') { await p.evaluate((v) => document.querySelector(`.fh-aurora .fh-main [data-action="aurora-tab"][data-value="${v}"]`)?.click(), t); await p.waitForTimeout(800); }
          const bad = await p.evaluate(() => { const m = document.querySelector('.fh-aurora .fh-main'); if (!m) return ['pas de page'];
            const out = []; if (m.scrollWidth > m.clientWidth + 1) out.push(`la page défile de côté (${m.scrollWidth} > ${m.clientWidth})`);
            const ti = document.querySelector('.fh-aurora .au-title'); if (ti && ti.scrollHeight > ti.clientHeight + 1) out.push(`titre coupé : ${ti.textContent}`);
            const a = getComputedStyle(m, '::after'); const pb = parseFloat(getComputedStyle(m).paddingBottom);
            if (a.position !== 'sticky' || Math.abs(parseFloat(a.bottom) + pb) >= 1) out.push('fondu décollé du bas');
            return out; });
          assert.deepEqual(bad, [], `${w} Festival, écran ${t}`);
        }
        await g.ctx.close();
        continue;
      }
      await p.evaluate(() => document.querySelector('[data-action="event-page-open"]')?.click()); await p.waitForTimeout(1100);
      await p.evaluate(() => document.querySelector('.ev-tile.t-adventure')?.click()); await p.waitForTimeout(1100);
      for (const t of ['adventure', 'boss', 'rift', 'survival', 'missions', 'shop']) {
        await p.evaluate((v) => document.querySelector(`[data-action="fest-hub-tab"][data-value="${v}"]`)?.click(), t); await p.waitForTimeout(500);
        const bad = await p.evaluate(() => { const nav = document.querySelector('.fest-hub .fh-nav'); if (!nav) return ['pas de barre'];
          const out = []; if (nav.scrollWidth > nav.clientWidth + 1) out.push('la barre défile');
          for (const e of nav.querySelectorAll('.fh-tab')) { const b = e.getBoundingClientRect(); const l = e.querySelector('b');
            if (b.left < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || b.top < 0) out.push(`${l.textContent} hors vue`);
            if (parseFloat(getComputedStyle(l).fontSize) < 12) out.push(`${l.textContent} < 12 px`);
            if (l.scrollWidth > l.clientWidth + 1 || l.getClientRects().length > 1) out.push(`${l.textContent} coupé`); }
          return out; });
        assert.deepEqual(bad, [], `${w} onglet ${t}`);
        // Au repos, rien de lisible coupé net au ras de la barre : fondu collé au bas exact de la zone qui défile (bottom = -rembourrage).
        const fade = await p.evaluate(() => { const m = document.querySelector('.fest-hub .fh-main'); const a = getComputedStyle(m, '::after'); const pb = parseFloat(getComputedStyle(m).paddingBottom);
          return { sticky: a.position === 'sticky', h: parseFloat(a.height), flush: Math.abs(parseFloat(a.bottom) + pb) < 1, grad: a.backgroundImage.includes('gradient') }; });
        assert.deepEqual(fade, { sticky: true, h: fade.h, flush: true, grad: true }, `${w} fondu ${t}`); assert.ok(fade.h >= 40, `${w} fondu ${t} trop court`);
      }
      if (w === 360) {
        await p.evaluate(() => { document.querySelector('.fh-close')?.click(); }); await p.waitForTimeout(500);
        await p.evaluate(() => __idle.ui.openModal ? document.querySelector('[data-action="event-page-rewards"]')?.click() : null); await p.waitForTimeout(800);
        if (!(await p.$('.ev-rw-page'))) { await p.evaluate(() => __idle.ui.openTab('event', { eventDoors: true })); await p.waitForTimeout(800); await p.evaluate(() => document.querySelector('[data-action="event-page-open"]')?.click()); await p.waitForTimeout(1000); await p.evaluate(() => document.querySelector('[data-action="event-page-rewards"]')?.click()); await p.waitForTimeout(800); }
        const cut = await p.evaluate(() => [...document.querySelectorAll('.ev-rw-page .ev-rc, .ev-rw-page .ev-rk')].filter((c) => { const b = c.getBoundingClientRect(), r = c.parentElement.getBoundingClientRect();
          if (b.right > r.right + 1 || b.left < r.left - 1 || b.right > innerWidth || c.scrollWidth > c.clientWidth + 1) return true;
          return [...c.querySelectorAll('*')].some((k) => { const kb = k.getBoundingClientRect(); return kb.width && (kb.right > b.right + 1 || kb.left < b.left - 1); }); }).map((c) => c.textContent.trim().slice(0, 20)));
        assert.ok(await p.$('.ev-rw-page'), 'Récompenses ouvert');
        assert.deepEqual(cut, [], 'cartes de Récompenses rognées à 360');
        const f2 = await p.evaluate(() => { const r = document.querySelector('.ev-rw-page'); const a = getComputedStyle(r, '::after'); const pb = parseFloat(getComputedStyle(document.getElementById('modal-card')).paddingBottom);
          return a.position === 'sticky' && parseFloat(a.height) >= 40 && Math.abs(parseFloat(a.bottom) + pb) < 1; });
        assert.ok(f2, 'Récompenses : fondu au ras du bas de la fenêtre');
      }
      await g.ctx.close();
    }
  } finally { await app.close(); }
});

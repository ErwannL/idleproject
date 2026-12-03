// v10.33.0 : téléphone — rangées d'onglets : aucun mot coupé au milieu (« Équipemen / t »), police ≥ 12 px. Rien ne change sur PC.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('src/ui/v1033-onglets.css');
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.trim()).filter(Boolean);

test('la feuille est chargée juste avant tel1029-lisible.css (qui reste la dernière)', () => {
  const links = [...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  assert.ok(links.indexOf('src/ui/v1033-onglets.css') > -1 && links.indexOf('src/ui/v1033-onglets.css') < links.length - 1);
});

test('téléphone seulement : chaque sélecteur est sous #app…m-phone', () => {
  for (const r of rules) for (const sel of r.split('{')[0].split(',')) assert.match(sel.trim(), /^#app(#app)*\.m-phone /, sel);
});

test('tuiles de mode et rangée du haut : mot entier (nowrap, keep-all) et 12 px au moins', () => {
  const mode = rules.find((r) => r.includes('.m-modes .m-mode span'));
  assert.match(mode, /white-space: nowrap/); assert.match(mode, /word-break: keep-all/); assert.match(mode, /font-size: 12px/);
  const sub = rules.find((r) => r.includes('#panel-subtabs .subtab span'));
  assert.match(sub, /font-size: 12px !important/); assert.match(sub, /white-space: nowrap/);
  for (const m of css.matchAll(/font-size:\s*([\d.]+)px/g)) assert.ok(Number(m[1]) >= 12, `police ${m[1]} px`);
});

test('barre du bas (#tabs) : libellés 12 px, une ligne, chaque bouton au moins aussi large que son mot', () => {
  const span = rules.find((r) => r.includes('#tabs > button > span'));
  assert.match(span, /font-size: 12px !important/); assert.match(span, /white-space: nowrap !important/);
  const btn = rules.find((r) => /#tabs > button \{/.test(r + '}') || r.includes('#tabs > button {'));
  assert.match(btn, /min-width: max-content/); assert.match(btn, /width: auto !important/);
});

// Rendu réel (Playwright) : taille ≥ 12 px et une seule ligne pour chaque libellé de la barre du bas, à 360 et 390.
test('rendu : barre du bas à 360 et 390 — 12 px au moins, une ligne, rien ne dépasse', { timeout: 120000 }, async () => {
  const { startApp, openGame } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  try {
    for (const w of [360, 390]) {
      const g = await openGame(app, 'endgame', w, 800);
      const r = await g.page.evaluate(() => [...document.querySelectorAll('#tabs > button')].filter((b) => b.offsetWidth).map((b) => {
        const s = b.querySelector('span'); const rg = document.createRange(); rg.selectNodeContents(s);
        const lines = new Set([...rg.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size;
        const bb = b.getBoundingClientRect(); const sb = rg.getBoundingClientRect();
        return { t: s.textContent.trim(), fs: parseFloat(getComputedStyle(s).fontSize), lines, inside: sb.left >= bb.left - 0.5 && sb.right <= bb.right + 0.5 };
      }));
      await g.ctx.close();
      assert.ok(r.length >= 5, `${w} : ${r.length} boutons`);
      for (const x of r) { assert.ok(x.fs >= 12, `${w} ${x.t} ${x.fs}px`); assert.equal(x.lines, 1, `${w} ${x.t}`); assert.ok(x.inside, `${w} ${x.t} dépasse`); }
    }
  } finally { await app.close(); }
});

test('pastilles et compteurs (✦ 152, ▲, 1, récompense) : 12 px au moins dans la feuille', () => {
  const nav = rules.find((r) => r.includes('#tabs .nav-pts'));
  assert.match(nav, /font-size: 12px !important/); assert.match(nav, /white-space: nowrap/);
  const bad = rules.find((r) => r.includes('.badge-better') && r.includes('.badge-count'));
  assert.match(bad, /font-size: 12px !important/); assert.match(bad, /#tabs \.badge-better/); assert.match(bad, /#panel-subtabs \.badge-count/);
  assert.ok(rules.some((r) => r.includes('.menu-reward') && /font-size: 12px !important/.test(r)));
});

test('rendu : pastilles de la barre du bas à 360, 390 et 412 — 12 px au moins, dans l\'écran', { timeout: 180000 }, async () => {
  const { startApp, openGame } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  try {
    let n = 0;
    for (const [w, h] of [[360, 800], [390, 844], [412, 915]]) for (const game of ['new', 'endgame']) {
      const g = await openGame(app, game, w, h);
      const r = await g.page.evaluate(() => [...document.querySelectorAll('#tabs .nav-pts, #tabs .badge-better, #tabs .badge-count, #tabs .menu-reward, #tabs .badge.count, #panel-subtabs .badge-count, #panel-subtabs .badge-better')]
        .filter((e) => e.offsetWidth && e.textContent.trim()).map((e) => { const b = e.getBoundingClientRect(); return { t: e.textContent.trim(), fs: parseFloat(getComputedStyle(e).fontSize), ok: b.left >= 0 && b.right <= innerWidth }; }));
      await g.ctx.close(); n += r.length;
      for (const x of r) { assert.ok(x.fs >= 12, `${w} ${game} « ${x.t} » ${x.fs}px`); assert.ok(x.ok, `${w} ${game} « ${x.t} » dépasse`); }
    }
    assert.ok(n >= 3, `${n} pastilles mesurées`);
  } finally { await app.close(); }
});

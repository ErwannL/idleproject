// v10.47 : refonte des menus (bordures fines, texte sombre sur l'or, onglets de même largeur, ✕ dans le cadre).
// Habillage seulement : la feuille src/ui/v1047-menus.css ; vérifiée aussi dans le vrai jeu (Chrome sans écran) si Playwright est là.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = read('src/ui/v1047-menus.css');
const noComments = css.replace(/\/\*[^]*?\*\//g, '');
const rules = [...noComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
const splitSel = (s) => { const out = []; let d = 0, cur = ''; for (const c of s) { if (c === '(') d += 1; if (c === ')') d -= 1; if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; } return [...out, cur]; };
let playwright = null;
try { playwright = createRequire(import.meta.url)('playwright'); } catch { /* pas de navigateur : seuls les tests de source tournent */ }

test('v10.47 menus : feuille chargée juste après v1047-combat.css, avant le bloc final ; tel1029 reste la dernière', () => {
  const links = [...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  const i = links.indexOf('src/ui/v1047-menus.css');
  assert.ok(i > 0);
  assert.equal(links[i - 1], 'src/ui/v1047-combat.css');
  let k = i + 1; while (/^src\/ui\/v1048-/.test(links[k])) k += 1; // v10.48 : v1048-finitions.css et v1048-equipement-nuit.css se glissent juste après
  assert.equal(links[k], 'src/ui/v1042-audit.css');
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
});

test('v10.47 menus : règles à 10 identifiants (devant v1047-combat à 9), aucune animation, aucune valeur de jeu', () => {
  for (const r of rules) for (const sel of splitSel(r.sel)) {
    const s = sel.trim();
    if (/^#app [#.]/.test(s)) continue; // jetons (variables) posés sur #panel / #modal / fiches
    assert.match(s, /^#app#app#app#app#app#app#app#app#app#app[.:\s]/, s);
  }
  assert.doesNotMatch(noComments, /animation|@keyframes|transition\s*:/);
});

test('v10.47 menus : plus de contour noir dans les menus (jetons adoucis), bordures 1,5 px, texte sombre sur l\'or', () => {
  const tok = rules.find((r) => r.sel.startsWith('#app #panel, #app #modal'));
  assert.ok(tok, 'jetons redéfinis dans les menus');
  assert.match(tok.body, /--c-contour: rgba\(6, 10, 28, 0\.5\)/);
  assert.match(tok.body, /--c-icone-contour: drop-shadow\(0 1px 1px/);
  assert.doesNotMatch(tok.body, /#1a1020/);
  assert.ok(rules.some((r) => /#panel-subtabs \.subtab,/.test(r.sel) && /border-width: 1\.5px !important/.test(r.body)));
  assert.ok(rules.some((r) => /\.m-title-in b/.test(r.sel) && /color: var\(--v47-brun\)/.test(r.body)));
  // La barre du bas et l'écran de combat gardent leur style (jetons posés seulement sur les menus).
  assert.doesNotMatch(tok.sel, /#tabs|#combat|#hud/);
});

test('v10.47 menus : vrai jeu, téléphone 360/390/412 : onglets d\'un menu de même largeur, ✕ dans le cadre, rien de coupé', { skip: !playwright, timeout: 240000 }, async () => {
  const { startServer } = await import('../tools/serve.mjs');
  const server = await startServer(0);
  const url = `http://localhost:${server.address().port}/`;
  const save = read('tests/fixtures/endgame.json');
  const browser = await playwright.chromium.launch();
  const bad = [];
  try {
    for (const [w, h] of [[360, 740], [390, 844], [412, 915]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      await page.addInitScript((r) => { if (!sessionStorage.getItem('t')) { localStorage.setItem('idle-rpg.save', r); sessionStorage.setItem('t', '1'); } }, save);
      await page.goto(url);
      await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
      await page.waitForTimeout(3000);
      for (const tab of ['inventory', 'upgrades', 'forge', 'companions', 'summon', 'shop']) {
        const r = await page.evaluate((t) => {
          document.querySelectorAll('#modal:not(.hidden) [data-action="close-modal"], #modal:not(.hidden) [data-action="offline-claim"]').forEach((b) => b.click());
          try { __idle.ui.closeModal(); } catch { /* rien */ }
          document.querySelectorAll('.tour, .prologue2, #boot').forEach((e) => e.remove());
          __idle.ui.openTab(t);
          return new Promise((ok) => setTimeout(() => {
            const subs = [...document.querySelectorAll('#panel-subtabs:not(.hidden):not(.m-many) .subtab')].map((b) => b.getBoundingClientRect().width).filter((x) => x > 1);
            const x = document.querySelector('#panel-close')?.getBoundingClientRect();
            const fr = document.querySelector('#panel-body > .m-frame')?.getBoundingClientRect();
            const cut = [...document.querySelectorAll('#panel-subtabs .subtab :is(.sub-long, .sub-short)')].filter((s) => s.offsetWidth && s.scrollWidth > s.clientWidth + 1).map((s) => s.textContent);
            ok({ subs, out: x && fr && x.width ? Math.round(x.right - fr.right) : null, cut });
          }, 900));
        }, tab);
        if (r.subs.length > 1 && Math.max(...r.subs) - Math.min(...r.subs) > 2) bad.push(`${w}x${h} ${tab} : onglets ${r.subs.map(Math.round).join('/')}`);
        if (r.out !== null && r.out > 0) bad.push(`${w}x${h} ${tab} : ✕ dépasse du cadre de ${r.out} px`);
        if (r.cut.length) bad.push(`${w}x${h} ${tab} : libellés coupés ${r.cut.join(', ')}`);
      }
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  assert.deepEqual(bad, []);
});

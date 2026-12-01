// v10.20 (partie 8) : garde-fou PC / téléphone.
// 1. Statique : toute règle des feuilles v10.20 est préfixée par sa plateforme (#app:not(.m-phone) sur PC, #app.m-phone sur téléphone) ;
//    combat1020.css, commune aux deux, ne touche qu'au bandeau « Moment fort » (jamais à la mise en page des pages).
// 2. Dans le vrai jeu (Playwright, partie de fin) : PC 1366×768 et 1920×1080, chaque onglet de Héros, Équipe, Aventure et Objectifs :
//    page d'au moins 90 % de la largeur, #panel-body qui ne défile pas, aucun bouton recouvert au point de clic ; 405×896 : règles de
//    la partie 6 (#panel-body défile de 0 ou d'au moins 80 px). Ici sans les sous-modes (essentiel) : l'outil complet, modes compris
//    et 1280×720 à 2560×1440 + 1170×1350, est `node tools/pc-guard.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const PC_FILES = ['src/ui/pages1020.css', 'src/ui/pc1020-fc.css', 'src/ui/pc1020-pages.css', 'src/ui/pc1023.css', 'src/ui/pc1025.css', 'src/ui/pc1025-event.css', 'src/ui/pc1025-pages.css', 'src/ui/pc1025-layout.css', 'src/ui/pc1027-fest.css', 'src/ui/pc1027-boss.css', 'src/ui/pc1027-misc.css']; // v10.23 : + pc1023.css ; v10.25 : + pc1025*.css
const PHONE_FILES = ['src/ui/telephone1020.css']; // v10.23 : telephone1023.css (une règle) est contrôlée par tests/v1023-a.test.js
const COMMON_FILES = ['src/ui/combat1020.css'];

// Sélecteurs de toutes les règles de style d'une feuille (dans @media / @container / @supports compris ; @keyframes ignorés).
export function cssSelectors(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  let i = 0;
  const block = (depth) => {
    let prelude = '';
    while (i < src.length) {
      const c = src[i++];
      if (c === '{') {
        const p = prelude.trim(); prelude = '';
        if (/^@(media|supports|container|layer)\b/.test(p)) { block(depth + 1); continue; }
        // corps d'une règle (ou d'un @keyframes / @font-face) : sauter jusqu'à l'accolade fermante correspondante
        let d = 1; while (i < src.length && d) { if (src[i] === '{') d++; else if (src[i] === '}') d--; i++; }
        if (!p.startsWith('@')) out.push(...splitSel(p));
      } else if (c === '}') { if (depth) return; } else if (c === ';' && prelude.trim().startsWith('@')) prelude = ''; else prelude += c;
    }
  };
  block(0);
  return out;
}
function splitSel(p) {
  const parts = []; let d = 0, cur = '';
  for (const c of p) { if (c === '(') d++; else if (c === ')') d--; if (c === ',' && !d) { parts.push(cur.trim()); cur = ''; } else cur += c; }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

test('partie 8 : lecteur de sélecteurs (contrôle du contrôle)', () => {
  const s = cssSelectors('/* a, b */ #app.x a, #app.y :is(b, c) { x: 1 } @media (max-width: 9px) { #app.z d { y: 2 } } @keyframes k { 0% { o: 1 } }');
  assert.deepEqual(s, ['#app.x a', '#app.y :is(b, c)', '#app.z d']);
});

test('partie 8 : chaque règle PC v10.20 est sous #app:not(.m-phone)', () => {
  for (const f of PC_FILES) {
    const sels = cssSelectors(readFileSync(f, 'utf8'));
    assert.ok(sels.length > 5, `${f} : ${sels.length} sélecteurs`);
    for (const s of sels) assert.match(s, /^(#app)+(\.[\w-]+)*:not\(\.m-phone\)/, `${f} : « ${s} » n'est pas préfixé par #app:not(.m-phone)`);
  }
});

test('partie 8 : chaque règle téléphone v10.20 est sous #app.m-phone', () => {
  for (const f of PHONE_FILES) {
    const sels = cssSelectors(readFileSync(f, 'utf8'));
    assert.ok(sels.length > 5, `${f} : ${sels.length} sélecteurs`);
    for (const s of sels) assert.match(s, /^(#app)+(\.[\w-]+)*\.m-phone\b/, `${f} : « ${s} » n'est pas préfixé par #app.m-phone`);
  }
});

test('partie 8 : combat1020.css (commun) ne touche qu\'au bandeau « Moment fort », pas à la mise en page des pages', () => {
  for (const f of COMMON_FILES) {
    const sels = cssSelectors(readFileSync(f, 'utf8'));
    assert.ok(sels.length > 0);
    for (const s of sels) {
      assert.match(s, /\.cinematic\.banner/, `${f} : « ${s} » ne vise pas le bandeau`);
      assert.doesNotMatch(s, /#panel|panel-body|\.m-frame|\.mp-frame|\.pg\b|page-ui|#page-mini/, `${f} : « ${s} » touche à la mise en page des pages`);
    }
  }
});

test('partie 8 : les feuilles v10.20 sont chargées par index.html', () => {
  const html = readFileSync('index.html', 'utf8');
  for (const f of [...PC_FILES, ...PHONE_FILES, ...COMMON_FILES]) assert.ok(html.includes(`href="${f}"`), f);
});

// --- Dans le vrai jeu -----------------------------------------------------------------------------------------------
let hasPlaywright = true;
try { createRequire(import.meta.url)('playwright'); } catch { hasPlaywright = false; }

test('partie 8 : vrai jeu — PC 1366×768 et 1920×1080 (pages ≥ 90 %, #panel-body fixe, aucun bouton recouvert) et téléphone 405×896', { skip: !hasPlaywright && 'playwright absent', timeout: 900000 }, async () => {
  const { startApp } = await import('../tools/lib-1013.mjs');
  const { guardSize, GUARD_TABS } = await import('../tools/pc-guard.mjs');
  const app = await startApp();
  try {
    const found = [];
    for (const [w, h] of [[1366, 768], [1920, 1080], [405, 896]]) found.push(...await guardSize(app, w, h, GUARD_TABS, { modes: false }));
    assert.deepEqual(found.map((x) => `${x.size} ${x.view} : ${x.msg}`), []);
  } finally { await app.close(); }
});

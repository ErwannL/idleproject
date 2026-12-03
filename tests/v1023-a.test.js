// v10.23 (A) : corrections de la 10.22 — contrôles statiques (les contrôles dans le vrai jeu : tools/check-1023-a.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Copie du lecteur de tests/pc-guard.test.js (l'importer relancerait ses contrôles Playwright).
function cssSelectors(css) {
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


test('A3/A5 : pc1023.css ne touche qu\'au PC, telephone1023.css qu\'au téléphone', () => {
  for (const s of cssSelectors(readFileSync('src/ui/pc1023.css', 'utf8'))) assert.match(s, /^(#app)+(\.[\w-]+)*:not\(\.m-phone\)/, s);
  const tel = cssSelectors(readFileSync('src/ui/telephone1023.css', 'utf8'));
  assert.ok(tel.length >= 1);
  for (const s of tel) assert.match(s, /^(#app)+\.m-phone\b/, s);
  assert.ok(tel.every((s) => s.includes('[data-menu="summon"]')), 'A4 : seul le bouton Invocation change');
});

// v10.33.1 : une seule rangée (un bouton par tirage, tickets puis gemmes), toujours dans la carte (data-nodock).
test('A1 : rangée des boutons dans la carte (data-nodock), un bouton par tirage', () => {
  const src = readFileSync('src/ui/panels/summon.js', 'utf8');
  assert.match(src, /class="m-sum-row main one" data-nodock data-gold-top>/);
  assert.match(src, /const pay = mPayOne\(state, pool\)/);
});

test('A2 : fest-hub-open ferme aussi le panneau pleine page du PC', () => {
  const src = readFileSync('src/ui/ui.js', 'utf8');
  const line = src.split('\n').find((l) => l.includes("case 'fest-hub-open'"));
  assert.match(line, /page-ui/);
});

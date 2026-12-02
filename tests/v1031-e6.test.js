// v10.31 (E6) : fillEarth ne relit plus la toile de la scène ; la terre est préparée une fois et réutilisée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/render/scene.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('  fillEarth('), src.indexOf('  // Particules d'));
test('fillEarth ne dessine pas la toile de la scène', () => {
  assert.ok(!/drawImage\(this\.canvas/.test(body));
  assert.ok(/earthSlices\(/.test(body));
});
test('la clé de cache ne contient que la taille et la zone, jamais le défilement', () => {
  const m = body.match(/const skey = `([^`]*)`/);
  assert.ok(m, 'clé trouvée');
  assert.ok(/bg\.ground/.test(m[1]) && /cw/.test(m[1]) && /\$\{k\}/.test(m[1]) && /band/.test(m[1]));
  assert.ok(!/scroll|time|ex|fy/.test(m[1].replace(/\$\{k\}/g, '')));
  assert.ok(/e\.skey !== skey/.test(body) && /e\.slices\.clear\(\)/.test(body));
});
test('le défilement ne fait que poser les images en cache (aucune recomposition)', () => {
  assert.ok(/e\.slices\.get\(sk\)/.test(body));
  assert.ok(/ctx\.drawImage\(p\.sl/.test(body));
});

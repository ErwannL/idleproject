// v10.20 : plus aucune fenêtre du navigateur (alert, confirm, prompt) dans le jeu, le site ni l'admin : on utilise les
// fenêtres maison (openModal dans le jeu, askConfirm / showText dans l'admin).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
function files(dir) {
  return readdirSync(join(ROOT, dir)).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(join(ROOT, p)).isDirectory()) return files(p);
    return /\.(m?js|cjs|html)$/.test(n) ? [p] : [];
  });
}

test('aucun alert(), confirm() ni prompt() du navigateur dans src/, site/ et desktop/', () => {
  const bad = [];
  for (const f of [...files('src'), ...files('site'), ...files('desktop')]) {
    readFileSync(join(ROOT, f), 'utf8').split('\n').forEach((line, i) => {
      if (/^\s*(\/\/|\*)/.test(line)) return;
      if (/(^|[^\w.$])(window\.)?(alert|confirm|prompt)\s*\(/.test(line)) bad.push(`${f}:${i + 1}: ${line.trim().slice(0, 90)}`);
    });
  }
  assert.deepEqual(bad, []);
});

test('l\'admin a ses fenêtres maison (askConfirm, showText) et le jeu confirme la Guilde dans ses propres fenêtres', () => {
  const admin = readFileSync(join(ROOT, 'site/admin/index.html'), 'utf8');
  assert.match(admin, /function askConfirm\(/);
  assert.match(admin, /function showText\(/);
  const ui = readFileSync(join(ROOT, 'src/ui/ui.js'), 'utf8');
  assert.match(ui, /case 'guild-kick-ok'/);
  assert.match(ui, /case 'guild-leave-ok'/);
});

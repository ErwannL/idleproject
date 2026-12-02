import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('3e passe : un bâtiment verrouillé montre une pastille cadenas grisée au même endroit que portrait / +', () => {
  const js = fs.readFileSync('src/ui/panels/camp.js', 'utf8');
  const css = fs.readFileSync('src/ui/v1031-bastion.css', 'utf8');
  assert.match(js, /class="bs-lockb"/);
  assert.match(css, /\.bs-plot\.locked \.bs-lockb/);
  assert.match(css, /max-height: 800px[\s\S]*d-bs-free/);
});

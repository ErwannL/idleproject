// v10.42 : prompt 1 de l'audit v10.41 — vérifications d'ensemble (le détail est dans tests/v1042-audit-*.test.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { GAME_VERSION } from '../src/version.js';

test('version 10.42.0 partout', () => {
  assert.equal(GAME_VERSION, '10.42.0');
  assert.equal(JSON.parse(readFileSync('package.json', 'utf8')).version, '10.42.0');
  assert.match(readFileSync('docs/RELEASE_NOTES.md', 'utf8'), /^<!--[^\n]*-->\n\n## Ascendrya v10\.42\.0/);
});

test('livrables du prompt 1 présents', () => {
  for (const f of ['BILAN.md', 'tools/sim-audit.mjs', 'docs/mesures/v10.42-avant.json', 'docs/mesures/v10.42-avant.md',
    'docs/mesures/v10.42-debutant.md', 'src/core/migrations-v1042.js', 'src/core/boss-tip.js', 'src/core/reward-toasts.js']) {
    assert.ok(existsSync(f), f);
  }
  for (const f of ['sim', 'toasts', 'coherence', 'ui']) assert.ok(existsSync(`tests/v1042-audit-${f}.test.js`), f);
});

test('pullsOf compte 150 gemmes par invocation', () => {
  assert.match(readFileSync('src/core/store.js', 'utf8'), /pullsOf\(give, gemsPerPull = GEMS_PER_PULL\)/);
});

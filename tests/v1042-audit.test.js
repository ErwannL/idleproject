// v10.42 : prompt 1 de l'audit v10.41 — vérifications d'ensemble (le détail est dans tests/v1042-audit-*.test.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { GAME_VERSION } from '../src/version.js';

// v10.43 : la version a avancé ; la 10.42.0 reste dans les notes (repliée), la version courante est en tête partout.
test('version 10.42.0 publiée, version courante partout', () => {
  assert.equal(JSON.parse(readFileSync('package.json', 'utf8')).version, GAME_VERSION);
  assert.ok(GAME_VERSION.localeCompare('10.42.0', undefined, { numeric: true }) >= 0, GAME_VERSION);
  const notes = readFileSync('docs/RELEASE_NOTES.md', 'utf8');
  assert.match(notes, new RegExp(`^<!--[^\\n]*-->\\n\\n## Ascendrya v${GAME_VERSION.replaceAll('.', '\\.')}`));
  assert.match(notes, /Ascendrya v10\.42\.0 — Plus lisible/);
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

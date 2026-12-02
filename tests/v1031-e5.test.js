// v10.31 E5 : les animations supplémentaires (~9 Mo) ne sont plus importées au démarrage mais à la demande.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (f) => readFileSync(new URL(`../src/render/${f}`, import.meta.url), 'utf8');

test('E5 : aucun import statique ni immédiat des fichiers art-anim-*extra', () => {
  for (const f of ['scene.js', 'sprites.js', 'ally-anim.js', 'skill-fx.js', 'anim-lazy.js']) {
    assert.doesNotMatch(src(f), /^import .*art-anim(-allies)?-extra/m, f);
  }
  // l'import dynamique est dans une fonction (loadEnemyExtra / loadAllyExtra), pas au niveau du module
  assert.match(src('sprites.js'), /export function loadEnemyExtra/);
  assert.match(src('ally-anim.js'), /export function loadAllyExtra/);
});

test('E5 : Arène, Boss d\'arène, World Boss, vitrine, grand événement et invocation demandent les animations', () => {
  for (const f of ['arena-scene.js', 'world-boss-scene.js', 'showcase-scene.js', 'fest-battle-scene.js']) assert.match(src(f), /ensureAnimExtras\(\)/, f);
  assert.match(readFileSync(new URL('../src/ui/summon-fx.js', import.meta.url), 'utf8'), /ensureAnimExtras\(\)/);
});

test('E5 : sous Node (sans navigateur) le chargement renvoie null sans erreur', async () => {
  const { loadEnemyExtra } = await import('../src/render/sprites.js');
  assert.equal(await loadEnemyExtra(), null);
});

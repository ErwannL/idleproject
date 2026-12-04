// v10.32 (B) : saccades téléphone — placeRow sans lecture de mise en page, bande recopiée à ×2 max et 12 fois/s max.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('placeRow (téléphone) : chemin rapide avant tout getBoundingClientRect, via ResizeObserver', () => {
  const s = read('src/ui/hud-quests.js');
  const body = s.slice(s.indexOf('  placeRow() {'));
  const fast = body.slice(0, body.indexOf('const A = area?.getBoundingClientRect()'));
  assert.match(fast, /this\.mphone/);
  assert.match(fast, /ResizeObserver/);
  assert.doesNotMatch(fast.replace(/\/\/.*/g, ''), /getBoundingClientRect/);
  assert.match(fast, /return 4/);
});

test('copyBand : densité ≤ 2 et au plus 30 recopies par seconde (v10.34.0), cadres relus 2 fois/s', async () => {
  const s = read('src/ui/page.js');
  assert.match(s, /BAND_MAX_DENSITY = 2;/);
  assert.match(s, /BAND_MIN_GAP_MS = 1000 \/ 30;/);
  assert.match(s, /BAND_RECT_MS = 500;/);
  assert.match(s, /Math\.min\(BAND_MAX_DENSITY, px\)/);
  assert.doesNotMatch(s, /const pw = Math\.round\(bw \* px\)/);
});

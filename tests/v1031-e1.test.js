import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('v10.31 E1 / v10.34.0 : la scène sous une page est dessinée à 30 images/s, la vignette ne recopie que les images neuves', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../src/ui/page.js', import.meta.url), 'utf8');
  assert.match(main, /const PAGE_SCENE_FPS = 30;/);
  assert.match(main, /sceneDt >= 1 \/ PAGE_SCENE_FPS/);
  assert.doesNotMatch(main, /sceneDt >= 1 \/ 35/);
  assert.match(page, /copyKey === lastCopyKey/);
  assert.match(page, /mini = document\.createElement\('canvas'\); lastCopyKey = '';/);
});

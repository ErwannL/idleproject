// v10.33.0 (B.1) : PC — aucun cadre ne se pose sur un autre sur la scène (Chemin du héros, titre « Monde n — … »,
// bandeau « Moment fort », ligne d'info quand une fenêtre est ouverte). Contrôle visuel : Playwright (desk-audit).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const text = (p) => readFileSync(p, 'utf8');
const css = text('src/ui/v1033-chemin.css');
const js = text('src/ui/hud-quests.js');

test('B.1 : la feuille est chargée, après v1033-b.css', () => {
  const html = text('index.html');
  const a = html.indexOf('src/ui/v1033-b.css'), b = html.indexOf('src/ui/v1033-chemin.css');
  assert.ok(a > 0 && b > a, 'v1033-chemin.css chargée après v1033-b.css');
});

test('B.1 : toutes les règles sont PC seulement (jamais .m-phone)', () => {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.split('{')[0].trim()).filter(Boolean);
  assert.ok(rules.length >= 6);
  for (const sel of rules) assert.match(sel, /:not\(\.m-phone\)/, `règle PC seulement : ${sel}`);
});

test('B.1 : fenêtre ouverte — Chemin du héros collé sous la carte de zone, événements dessous', () => {
  assert.match(js, /set\('--hq-top', `\$\{zb\}px`\)/, 'le Chemin commence au bas de la carte de zone');
  assert.match(js, /const evTop = zb \+ \(lh \? lh \+ 8 : 8\)/, 'les événements passent sous le Chemin');
  assert.match(css, /ev-under:not\(\.m-phone\) #hud106 #hq-left \{ top: var\(--hq-top/);
  assert.match(css, /ev-under:not\(\.m-phone\) #zone-card::before \{ border-radius: 14px 14px 0 0/, 'un seul cadre');
});

test('B.1 : titre de monde, Moment fort et ligne d\'info rangés dans la place libre', () => {
  assert.match(js, /placeFree\(\) \{/);
  assert.match(js, /if \(!area \|\| this\.mphone/, 'rien sur téléphone');
  assert.match(css, /#banner \{ left: var\(--free-l/);
  assert.match(css, /\.cinematic\.banner \{ padding-left: var\(--free-l/);
  assert.match(css, /#news:not\(\.empty\) \{ top: var\(--col-b-vp/);
});

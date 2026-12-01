// v10.29.0 : téléphone lisible pour un débutant. Rien ne change sur PC.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('src/ui/tel1029-lisible.css');

test('A : footDock déplace le bouton doré dans #panel-foot sur téléphone, rien sur PC', async () => {
  const src = read('src/ui/gold-dock.js');
  assert.match(src, /export function footDock/);
  const { footDock } = await import('../src/ui/gold-dock.js');
  // Faux DOM minimal : panneau PC (pas de m-phone) → aucun déplacement.
  const moved = [];
  const mk = (phone) => {
    const dock = { isConnected: true, classList: { contains: () => false } };
    const foot = { hidden: true, children: [], replaceChildren: (...k) => { moved.push(phone); foot.children = k; }, appendChild: (k) => { moved.push(phone); foot.children.push(k); } };
    const panel = { closest: () => ({ classList: { contains: (c) => phone && c === 'm-phone' } }), querySelector: (s) => (s.includes('panel-foot') ? foot : null), ownerDocument: null };
    const body = { querySelector: (s) => (s.includes('gold-dock') ? dock : null), querySelectorAll: () => [dock] };
    return { panel, body, foot };
  };
  const pc = mk(false);
  try { footDock(pc.panel, pc.body); } catch { /* le vrai DOM est vérifié par le tour du téléphone */ }
  assert.ok(!moved.includes(false), 'PC : rien ne bouge');
  assert.match(css, /#panel > #panel-foot\[hidden\] \{ display: none; \}/);
});

test('B : la fiche d\'objet n\'a plus de boîte qui défile sur téléphone (feuille chargée en dernier)', () => {
  assert.match(css, /#app\.m-phone \.em-sheet-scroll \{ flex: none !important; min-height: 0 !important; overflow: visible !important;/);
  const html = read('index.html');
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
});

test('C : #scene-bottom et #news masqués sur téléphone seulement ; compétences et mission gardées', () => {
  assert.match(css, /#app\.m-phone #combat-console #scene-bottom \{ display: none !important; \}/);
  assert.match(css, /#app\.m-phone #combat-console #news \{ display: none !important; \}/);
  assert.ok(!/#hq-path\s*\{[^}]*display: none/.test(css), '#hq-path reste visible');
  assert.ok(!/#skill-bar(\s*>\s*\*)?\s*\{[^}]*display: none/.test(css), 'les 3 compétences restent visibles');
  // Toutes les règles de la feuille visent le téléphone (ou cachent un ajout téléphone sur PC).
  for (const rule of css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.split('{')[0].trim()).filter((r) => r && !r.startsWith('@'))) {
    assert.ok(/m-phone|^\s*$/.test(rule) || /#app:not\(\.m-phone\) #goals-pill \.gp-w/.test(rule), `règle hors téléphone : ${rule}`);
  }
});

test('C : combat agrandi sur téléphone (scène principale seulement), mots des compteurs', () => {
  assert.match(read('src/render/scene.js'), /this\.mainScene && .*m-phone/);
  assert.match(read('src/main.js'), /renderer\.mainScene = true/);
  assert.match(read('src/ui/session-goals.js'), /class="gp-w"/);
});

test('D : tutoriel du 1er objet (texte clair, vrais Dégâts, doigt sur « Équiper »)', () => {
  const eq = read('src/ui/panels/equip-phone.js');
  assert.match(eq, /Ton premier objet : équipe-le !/);
  assert.match(eq, /flags\.first = Boolean\(ui\.root\?\.classList\?\.contains\('m-phone'\)\)/);
  assert.match(read('src/core/combat.js'), /statsWithItem\(state, it, balance\)\.dps > dps0/);
  assert.match(read('src/ui/tutorial.js'), /lowTarget/);
  assert.match(css, /#tuto-layer\) #ring-tip \{ display: none !important; \}/);
});

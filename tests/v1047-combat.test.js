// v10.47 : refonte de l'écran de combat (téléphone d'abord, PC propre) — sources, emplacements libres, prix lisible, cadrage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h }) : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };
const { createNewState: newState } = await import('../src/core/state.js');
const { UI } = await import('../src/ui/ui.js');
const road = await import('../src/core/road.js');
const scene = await import('../src/render/scene.js');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('v10.47 : feuille chargée juste avant le bloc final (v1042-audit … tel1029-lisible), avec des règles plus fortes', () => {
  const links = [...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  const i = links.indexOf('src/ui/v1047-combat.css');
  assert.ok(i > 0);
  assert.equal(links[i - 1], 'src/ui/v1046-finitions.css');
  assert.equal(links[i + 1], 'src/ui/v1047-menus.css'); // v10.47 : la feuille des menus suit celle du combat
  assert.equal(links[i + 2], 'src/ui/v1048-finitions.css'); // v10.48 : finitions de l'audit v10.47
  assert.equal(links[i + 3], 'src/ui/v1048-equipement-nuit.css'); // v10.48 : essai désactivé par défaut
  assert.equal(links[i + 4], 'src/ui/v1042-audit.css');
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  const css = read('src/ui/v1047-combat.css');
  assert.match(css, /#combat-console #loot-bag \{[^}]*overflow: visible !important/, 'coffre : pastilles plus rognées');
  assert.match(css, /grid-template-areas: "atk seal chest" "wave wave wave" !important/, 'console : 2 rangées');
  assert.match(css, /#skill-bar \.skill-empty/, 'emplacement libre stylé');
});

test('v10.47 : trois emplacements de sorts toujours visibles (cadenas + niveau, ou « + » à choisir)', () => {
  const st = newState();
  const fake = { emptySkillSlots: UI.prototype.emptySkillSlots };
  st.level = 1;
  const one = [{ id: 'quick' }];
  assert.deepEqual(fake.emptySkillSlots(st, one), [5, 12], 'niveau 1 : les deux sorts suivants (niv. 5 et 12)');
  st.level = 6;
  assert.deepEqual(fake.emptySkillSlots(st, one), [0, 12], 'niveau 6 : Tourbillon à apprendre, puis cadenas niv. 12');
  assert.deepEqual(fake.emptySkillSlots(st, [{ id: 'quick' }, { id: 'whirl' }, { id: 'cry' }]), [], 'barre pleine : aucune place libre');
  const src = read('src/ui/ui.js');
  assert.match(src, /old of bar\.querySelectorAll\('\.skill-btn, \.skill-empty'\)/, 'les places libres sont reconstruites avec la barre');
  assert.match(src, /class="skill-empty\$\{lv \? ' locked' : ''\}" type="button" data-action="open-tab" data-value="skills"/, 'appui = Compétences');
});

test('v10.47 : rencontre « Marchand nain » : prix de la clé lisible (plus 16 chiffres)', () => {
  const st = newState();
  st.maxStage = 461;
  st.road = { open: { id: 'dwarf', name: '', element: '', at: 0 } };
  const v = road.encounterView(st);
  assert.ok(v, 'rencontre « Marchand nain »');
  const key = v.options.find((o) => o.do === 'key');
  assert.ok(key, 'option « Acheter la clé »');
  assert.doesNotMatch(key.cost, /\d{7,}/, `prix brut : ${key.cost}`);
});

test('v10.47 : cadrage du téléphone — scène d\'au moins 180 px logiques, sol posé sur la console', () => {
  assert.equal(scene.TALL_MIN_VIEW, 180);
  assert.equal(scene.TALL_MAIN_LIFT, 0.8);
  const src = read('src/render/scene.js');
  assert.match(src, /Math\.min\(tallCap, Math\.ceil\(scale \* dpr - 0\.15\)\)/);
  assert.match(src, /tall \? \(this\.mainScene \? TALL_MAIN_LIFT : 0\.68\)/);
});

test('v10.47 : textes ajoutés traduits (anglais, coréen)', async () => {
  const { EXACT_1047: en, patterns1047: pen } = await import('../src/i18n/en-1047.js');
  const { EXACT_1047: ko, patterns1047: pko } = await import('../src/i18n/ko-1047.js');
  assert.equal(en['Emplacement libre : choisir un sort'], 'Free slot: choose a skill');
  assert.ok(ko['Emplacement libre, choisir un sort']);
  for (const p of [pen(), pko()]) assert.ok(p.some(([re]) => re.test('Emplacement libre : prochain sort au niveau 12')));
  assert.match(read('src/i18n/en.js'), /import \{ EXACT_1047, patterns1047 \} from '\.\/en-1047\.js';/);
  assert.match(read('src/i18n/ko.js'), /import \{ EXACT_1047, patterns1047 \} from '\.\/ko-1047\.js';/);
});

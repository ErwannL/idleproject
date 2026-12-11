// v10.43.0 (prompt 1 de l'audit mobile et performance v10.43) : version, fiche d'objet qui ne se contredit plus (D-2),
// cadrage PC étroit (A-2 : 1024 × 600, 700 × 900, tablette 768 × 1024) et orientation Android.
// Le contrôle dans le vrai jeu : tools/audit-v1043/responsive.mjs (captures dans docs/captures-v1043/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, {
  get: (t, k) => (k === 'getImageData' || k === 'createImageData'
    ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h })
    : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const { GAME_VERSION } = await import('../src/version.js');
const { createNewState } = await import('../src/core/state.js');
const { generateItem } = await import('../src/core/loot.js');
const { Rng } = await import('../src/core/rng.js');
const { levelForStage } = await import('../src/core/combat.js');
const { equipAdvice, equipItem } = await import('../src/core/inventory.js');
const { computeHeroStats, statsWithItem } = await import('../src/core/stats.js');
const { withInherited } = await import('../src/core/forge.js');
const { compareListPct, mixedNote } = await import('../src/ui/panels/equip-sheet.js');
const phone = await import('../src/ui/panels/equip-phone.js');
const css = read('src/ui/v1043-cadrage.css');

// Une partie avec 7 places remplies au hasard, puis 60 objets du sac au hasard (toutes places), même graine à chaque fois.
function randomBag(seed) {
  const s = createNewState(Date.UTC(2026, 11, 11, 12));
  s.maxStage = 40; s.records.bestStage = 40;
  const rng = new Rng(seed);
  const level = levelForStage(40);
  for (const slot of ['weapon', 'helmet', 'armor', 'amulet', 'ring', 'bracelet', 'boots']) {
    try { const it = generateItem(s, rng, { level, slot }); s.inventory.push(it); equipItem(s, it.id); } catch { /* place absente : ignorée */ }
  }
  const bag = [];
  for (let i = 0; i < 60; i++) { const it = generateItem(s, rng, { level: level + (i % 7) - 3 }); s.inventory.push(it); bag.push(it); }
  return { s, bag };
}

// v10.44 : la version a avancé ; la note 10.43.0 reste (repliée) et la version courante est partout.
test('version 10.43.0 publiée, version courante partout (package.json, jeu, notes de version)', () => {
  assert.ok(GAME_VERSION.localeCompare('10.43.0', undefined, { numeric: true }) >= 0, GAME_VERSION);
  assert.equal(JSON.parse(read('package.json')).version, GAME_VERSION);
  assert.equal(JSON.parse(read('package-lock.json')).version, GAME_VERSION);
  const notes = read('docs/RELEASE_NOTES.md');
  assert.match(notes, new RegExp(`^<!--[^\\n]*-->\\n\\n## Ascendrya v${GAME_VERSION.replace(/\./g, '\\.')}`));
  assert.match(notes, /Ascendrya v10\.43\.0/, 'la note 10.43.0 existe toujours');
  assert.match(notes, /<summary>Ascendrya v10\.42\.0/, 'la 10.42.0 est repliée');
  for (const lang of ['English', '한국어']) assert.ok(notes.slice(0, notes.indexOf('\n<details>')).includes(lang), `note en ${lang}`);
});

test('D-2 : la Puissance (le bilan du verdict) ouvre la liste, puis Dégâts/s et Survie ; plus de « Vie » seule', () => {
  const { s, bag } = randomBag(11);
  let seen = 0;
  for (const it of bag) {
    const rows = compareListPct(s, it);
    if (!rows.length) continue;
    seen += 1;
    const labels = rows.map((r) => r.label);
    assert.ok(!labels.includes('Vie'), it.name);
    const order = ['Puissance', 'Dégâts/s', 'Survie'].filter((l) => labels.includes(l));
    assert.deepEqual(labels.slice(0, order.length), order, `${it.name} : ${labels.join(', ')}`);
  }
  assert.ok(seen > 20, `assez d'objets comparés (${seen})`);
});

test('D-2 : la ligne Puissance et le verdict disent la même chose (Puissance en hausse ⇔ meilleur, hors égalité)', () => {
  for (const seed of [3, 11, 29]) {
    const { s, bag } = randomBag(seed);
    const cur = computeHeroStats(s);
    for (const it of bag) {
      const adv = equipAdvice(s, it);
      if (!adv.forHero || adv.who === 'unit') continue;
      const next = statsWithItem(s, withInherited(s, it));
      const ratio = next.combatPower / cur.combatPower;
      if (Math.abs(ratio - 1) < 1e-3) continue; // égalité : départagée par les bonus secondaires
      assert.equal(adv.who === 'hero', ratio > 1, `${it.name} : puissance ×${ratio.toFixed(4)}, verdict ${adv.who}`);
    }
  }
});

test('D-2 : la phrase « … : meilleur / moins bon au total » n\'apparaît que si Dégâts/s et Survie vont en sens contraire, et suit le verdict', () => {
  let mixed = 0;
  for (const seed of [3, 11, 29]) {
    const { s, bag } = randomBag(seed);
    const cur = computeHeroStats(s);
    for (const it of bag) {
      const adv = equipAdvice(s, it);
      if (!adv.forHero || adv.who === 'unit') continue;
      const next = statsWithItem(s, withInherited(s, it));
      const d = next.dps - cur.dps, h = next.effectiveHp - cur.effectiveHp;
      const opposite = Math.abs(d) > cur.dps * 1e-6 && Math.abs(h) > cur.effectiveHp * 1e-6 && (d > 0) !== (h > 0);
      const note = mixedNote(s, it);
      assert.equal(Boolean(note), opposite, `${it.name} : « ${note} »`);
      if (note) {
        mixed += 1;
        assert.equal(/meilleur au total/.test(note), adv.who === 'hero', `${it.name} : « ${note} » / ${adv.who}`);
        assert.equal(/^Plus solide/.test(note), h > 0);
      }
    }
  }
  assert.ok(mixed > 0, 'au moins un objet « plus solide, moins de dégâts » ou l\'inverse');
});

test('D-2 : le bouton « Équiper » est doré seulement si l\'objet est meilleur (téléphone et PC, même verdict)', async () => {
  const inventoryPanel = (await import('../src/ui/panels/inventory.js')).default;
  const phoneUi = (view) => ({ view: { open: new Set(), closed: new Set(), ...view }, tabVisible: {}, root: { classList: { contains: () => true }, clientWidth: 390 } });
  const { s, bag } = randomBag(29);
  let better = 0, other = 0;
  for (const it of bag.slice(0, 30)) {
    const adv = equipAdvice(s, it);
    if (!adv.forHero || adv.who === 'unit') continue;
    const html = inventoryPanel.render(phoneUi({ selectedItemId: it.id, sheetOpen: 'item', itemTab: 'equip' }), s);
    const gold = /class="m-btn-gold[^"]*"[^>]*data-action="equip"/.test(html);
    assert.equal(gold, adv.who === 'hero', `${it.name} : doré ${gold}, verdict ${adv.who}`);
    if (adv.who === 'hero') better += 1; else other += 1;
  }
  assert.ok(better > 0 && other > 0, `les deux cas sont vus (${better} meilleurs, ${other} non)`);
  // PC (ancienne fiche equip-sheet.js) : même règle, écrite dans le code
  const sheet = read('src/ui/panels/equip-sheet.js');
  assert.match(sheet, /const better = forHero && !target && equipAdvice\(state, item\)\.who === 'hero';/);
  assert.match(sheet, /<button class="btn\$\{better \? ' btn-gold' : ''\}" data-action="equip"/);
});

test('A-2 : PC de moins de 1100 px, la fiche d\'objet passe sous le personnage et le Sac, et le cadre défile jusqu\'à elle', () => {
  const block = css.slice(css.indexOf('/* 7.'), css.indexOf('/* 8.'));
  assert.match(block, /@media \(max-width: 1099px\)/);
  assert.match(block, /:not\(\.m-phone\):not\(\.page-narrow\) #panel \.m-frame\.de > \.de-cols > \.de-det \{ grid-column: 1 \/ -1 !important; grid-row: 2 !important;/);
  assert.doesNotMatch(block, /\.m-phone[^)]/, 'rien pour le téléphone');
  const ui = read('src/ui/ui.js');
  assert.match(ui, /case 'select-item': this\.deskDetPending = true;/);
  assert.match(ui, /if \(this\.deskDetPending\) \{ this\.deskDetPending = false; showDeskDetails\(this\.root\); \}/, 'appelé après le rendu');
  assert.match(ui, /function showDeskDetails\(root\) \{\n\s*if \(!root \|\| root\.classList\?\.contains\('m-phone'\) \|\| window\.innerWidth >= 1100\) return;/);
});

test('A-2 : Apparences (noms sur 2 lignes), titre souple et « + » seul sous 120 px, pastilles de l\'équipe dans le portrait', () => {
  assert.match(css, /\.d-looks \.d-cols2 \.m-grid \{ grid-template-columns: repeat\(auto-fill, minmax\(64px, 1fr\)\) !important;/);
  assert.match(css, /\.d-looks \.m-tilewrap > small \{ display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;/);
  assert.match(css, /@container mframe \(max-width: 700px\) \{\n\s*#app#app#app:not\(\.m-phone\) \.m-frame > \.m-title \.m-title-in b \{ font-size: clamp\(/);
  assert.match(css, /\.dc-presets button\.dc-save span::before \{ content: '\+';/);
  assert.match(read('src/ui/panels/companions-desk.js'), /mBtn\('\+ Enregistrer', \{ action: 'save-loadout', value: i, cls: 'dc-preset dc-save'/);
  assert.match(css, /\.dc-frame \.dc-u-btn > \.dc-bang \{ top: 2px !important; right: 2px !important;/);
  // aucune règle de ce lot ne touche le PC large : tout ce qui vise le PC est sous une media query ou un @container étroit
  const pc = css.slice(css.indexOf('/* 7.'), css.indexOf('/* 11.'));
  for (const [i, line] of pc.split('\n').entries()) {
    if (/^#app[^{]*\{/.test(line) && !/dc-presets \{ container-type/.test(line)) assert.fail(`règle PC hors media query, ligne ${i} : ${line}`);
  }
});

test('Android : le téléphone reste en portrait (MainActivity), la tablette peut tourner', () => {
  const act = read('android/app/src/main/java/com/ascendrya/app/MainActivity.java');
  assert.match(act, /if \(getResources\(\)\.getConfiguration\(\)\.smallestScreenWidthDp < 600\) \{\n\s*setRequestedOrientation\(ActivityInfo\.SCREEN_ORIENTATION_USER_PORTRAIT\);/);
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.doesNotMatch(manifest, /screenOrientation/, 'pas de verrou dans le manifeste : il bloquerait aussi les tablettes');
  assert.match(manifest, /android:name="\.MainActivity"/);
});

test('textes ajoutés : anglais et coréen', async () => {
  const en = (await import('../src/i18n/en-1043.js')).EXACT_1043;
  const ko = (await import('../src/i18n/ko-1043.js')).EXACT_1043;
  for (const k of ['Plus solide, moins de dégâts : meilleur au total.', 'Plus solide, moins de dégâts : moins bon au total.',
    'Plus de dégâts, moins solide : meilleur au total.', 'Plus de dégâts, moins solide : moins bon au total.', 'Survie', 'Enregistrer l\'équipe']) {
    assert.ok(en[k], `anglais : ${k}`);
    assert.ok(ko[k], `coréen : ${k}`);
  }
  assert.match(read('src/i18n/en.js'), /import \{ EXACT_1043 \} from '\.\/en-1043\.js';/);
  assert.match(read('src/i18n/ko.js'), /import \{ EXACT_1043 \} from '\.\/ko-1043\.js';/);
});

test('P1 combat téléphone (maquette « c + a ») : décor ×2 et personnages ×1,25 seulement sur la scène principale d\'un téléphone haut', async () => {
  const sc = await import('../src/render/scene.js');
  assert.equal(sc.TALL_PHONE_MIN_H, 800);
  assert.equal(sc.TALL_PHONE_ZOOM, 1.25);
  assert.ok(Number.isInteger(sc.TALL_PHONE_DECOR) && sc.TALL_PHONE_DECOR === 2, 'facteur entier : pixels nets');
  const src = read('src/render/scene.js');
  assert.match(src, /this\.tallPhone = tall && Boolean\(this\.mainScene\) && typeof innerHeight !== 'undefined' && innerHeight > TALL_PHONE_MIN_H;/);
  // `tall` n'est vrai que pour une fenêtre de moins de 700 px de large : le PC ne change pas
  assert.match(src, /const tall = cssWidth < 560 && cssHeight > cssWidth \* 1\.1 && \(typeof innerWidth === 'undefined' \|\| innerWidth < 700\);/);
  assert.match(src, /const big = this\.tallPhone && !front && l\.anchor !== 'top'/);
});
